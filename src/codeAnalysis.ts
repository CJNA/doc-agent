import { createPrefixedLogger } from "./logger.js";
import type { FileInfo, CodebaseAnalysis, ExtractedEndpoint, ExtractedModel } from "./types.js";

const logger = createPrefixedLogger("doc-agent:analysis");

const extractEndpoints = (files: FileInfo[]): ExtractedEndpoint[] => {
  const endpoints: ExtractedEndpoint[] = [];
  const routerFiles = files.filter((f) => f.relativePath.includes("/routers/"));

  for (const file of routerFiles) {
    const routerName = file.relativePath.split("/").pop()?.replace(".ts", "") ?? "unknown";

    // Match: procedureName: privateProcedure.input(...).query/mutation(...)
    const procedureRegex = /(\w+):\s*(public|private|admin)Procedure[\s\S]*?\.(query|mutation)\s*\(/g;
    let match: RegExpExecArray | null;

    while ((match = procedureRegex.exec(file.content)) !== null) {
      const procedureType = match[3];
      if (procedureType !== "query" && procedureType !== "mutation") {
        continue;
      }
      endpoints.push({
        name: match[1],
        type: procedureType,
        router: routerName,
      });
    }
  }

  logger.info({ count: endpoints.length }, "Extracted endpoints");
  return endpoints;
};

const extractModels = (files: FileInfo[]): ExtractedModel[] => {
  const models: ExtractedModel[] = [];
  const schemaFile = files.find((f) => f.relativePath.includes("schema.prisma"));

  if (!schemaFile) {
    logger.warn({}, "No schema.prisma file found");
    return models;
  }

  const modelRegex = /model\s+(\w+)\s*\{([^}]+)\}/g;
  let match: RegExpExecArray | null;

  while ((match = modelRegex.exec(schemaFile.content)) !== null) {
    const modelName = match[1];
    const modelBody = match[2];

    const fields = modelBody
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("//") && !line.startsWith("@@"));

    const relations = fields.filter((f) => f.includes("@relation"));

    models.push({
      name: modelName,
      fields: fields.filter((f) => !f.includes("@relation")),
      relations,
    });
  }

  logger.info({ count: models.length }, "Extracted models");
  return models;
};

const extractStructure = (files: FileInfo[]) => ({
  routers: files.filter((f) => f.relativePath.includes("/routers/")).map((f) => f.relativePath),
  services: files.filter((f) => f.relativePath.includes("/manage/") || f.relativePath.includes("/services/")).map((f) => f.relativePath),
});

export const analyzeCodebase = (files: FileInfo[]): CodebaseAnalysis => ({
  endpoints: extractEndpoints(files),
  models: extractModels(files),
  structure: extractStructure(files),
});

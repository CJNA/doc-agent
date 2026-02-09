import { readFile } from "fs/promises";
import { resolve } from "path";
import { pathToFileURL } from "url";
import type { DocAgentConfig } from "./types.js";
import { createPrefixedLogger } from "./logger.js";

const logger = createPrefixedLogger("config");

const REQUIRED_FIELDS: Array<keyof DocAgentConfig> = [
  "projectName",
  "projectDescription",
  "includePatterns",
  "excludePatterns",
  "outputDir",
];

const validateConfig = (config: unknown): DocAgentConfig => {
  if (!config || typeof config !== "object") {
    throw new Error("Config must be an object");
  }

  const c = config as Record<string, unknown>;

  for (const field of REQUIRED_FIELDS) {
    if (c[field] === undefined || c[field] === null) {
      throw new Error(`Missing required config field: ${field}`);
    }
  }

  if (!Array.isArray(c.includePatterns) || c.includePatterns.length === 0) {
    throw new Error("includePatterns must be a non-empty array");
  }

  return {
    projectName: c.projectName as string,
    projectDescription: c.projectDescription as string,
    includePatterns: c.includePatterns as string[],
    excludePatterns: (c.excludePatterns as string[]) ?? [],
    internalDomainPatterns: (c.internalDomainPatterns as string[]) ?? [],
    outputDir: c.outputDir as string,
    sourceWatchPaths: (c.sourceWatchPaths as string[]) ?? [],
    contextFilePath: c.contextFilePath as string | undefined,
  };
};

export const loadConfig = async (projectRoot: string): Promise<DocAgentConfig> => {
  const configPath = resolve(projectRoot, "doc-agent.config.ts");

  // Try loading as a TypeScript/ESM module first
  try {
    const configUrl = pathToFileURL(configPath).href;
    const mod = await import(configUrl);
    const raw = mod.default ?? mod.config ?? mod;
    const config = validateConfig(raw);
    logger.info({ projectName: config.projectName }, "Loaded config");
    return config;
  } catch (esmError) {
    // Fall back to reading JSON config
    const jsonPath = resolve(projectRoot, "doc-agent.config.json");
    try {
      const content = await readFile(jsonPath, "utf-8");
      const raw = JSON.parse(content);
      const config = validateConfig(raw);
      logger.info({ projectName: config.projectName }, "Loaded JSON config");
      return config;
    } catch {
      logger.error(
        { err: esmError },
        `Failed to load config from ${configPath} or ${jsonPath}`
      );
      throw new Error(
        `Could not load doc-agent config. Place a doc-agent.config.ts (ESM default export) or doc-agent.config.json in your project root.`
      );
    }
  }
};

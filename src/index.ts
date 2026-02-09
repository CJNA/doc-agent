import "./loadEnv.js";
import { writeFile, readFile, mkdir } from "fs/promises";
import { execSync } from "child_process";
import { resolve } from "path";
import { createPrefixedLogger } from "./logger.js";
import { loadConfig } from "./config.js";
import { discoverFiles } from "./fileDiscovery.js";
import { analyzeCodebase } from "./codeAnalysis.js";
import { generateAllDocs } from "./docGenerator.js";
import type { DocAgentConfig } from "./types.js";

const logger = createPrefixedLogger("doc-agent");

const getProjectRoot = (): string => {
  // Use git root if available, otherwise cwd
  try {
    return execSync("git rev-parse --show-toplevel", { encoding: "utf-8" }).trim();
  } catch {
    return process.cwd();
  }
};

const readExisting = async (filePath: string): Promise<string> => {
  try {
    return await readFile(filePath, "utf-8");
  } catch (error: unknown) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return "";
    }
    throw error;
  }
};

const writeIfChanged = async (filePath: string, newContent: string): Promise<boolean> => {
  const existing = await readExisting(filePath);
  if (existing === newContent) {
    return false;
  }
  await writeFile(filePath, newContent);
  return true;
};

const getCurrentCommit = (projectRoot: string): string => {
  try {
    return execSync("git rev-parse HEAD", { encoding: "utf-8", cwd: projectRoot }).trim();
  } catch {
    return "";
  }
};

const hasSourceChanges = (sinceCommit: string, config: DocAgentConfig, projectRoot: string): boolean => {
  if (config.sourceWatchPaths.length === 0) {
    return true;
  }
  try {
    const diffOutput = execSync(
      `git diff --name-only ${sinceCommit} HEAD -- ${config.sourceWatchPaths.join(" ")}`,
      { encoding: "utf-8", cwd: projectRoot }
    ).trim();
    return diffOutput.length > 0;
  } catch {
    return true;
  }
};

const shouldSkipGeneration = async (lastRunFile: string, config: DocAgentConfig, projectRoot: string): Promise<boolean> => {
  if (process.argv.includes("--force")) {
    logger.info({}, "Force flag set, skipping change detection");
    return false;
  }

  if (process.env.CI === "true" || process.env.GITHUB_ACTIONS === "true") {
    logger.info({}, "Running in CI, skipping change detection");
    return false;
  }

  const lastCommit = (await readExisting(lastRunFile)).trim();
  if (!lastCommit) {
    logger.info({}, "No previous run found, will generate");
    return false;
  }

  const changed = hasSourceChanges(lastCommit, config, projectRoot);
  if (!changed) {
    logger.info({ lastCommit }, "No source changes since last run");
    return true;
  }

  logger.info({ lastCommit }, "Source files changed since last run");
  return false;
};

// Post-generation validation - detect hallucinated secrets
const SUSPICIOUS_PATTERNS = [
  /sk_(live|test)_[A-Za-z0-9]{20,}/,
  /AKIA[A-Z0-9]{16}/,
  /postgres(ql)?:\/\/[^:]+:[^@\s]+@(?!HOST|localhost|example\.com)[^\s/]+/i,
  /mongodb:\/\/[^:]+:[^@\s]+@(?!HOST|localhost|example\.com)[^\s/]+/i,
  /SG\.[A-Za-z0-9_-]{20,}/,
  /eyJ[A-Za-z0-9_-]{100,}/,
  /ghp_[A-Za-z0-9]{36,}/,
];

const buildDomainSuspiciousPatterns = (config: DocAgentConfig): RegExp[] =>
  config.internalDomainPatterns.map(
    (domain) => new RegExp(`https?://[a-z0-9-]+\\.${domain.replace(/\./g, "\\.")}`, "i")
  );

const validateGeneratedContent = (content: string, filename: string, config: DocAgentConfig): void => {
  const allPatterns = [...SUSPICIOUS_PATTERNS, ...buildDomainSuspiciousPatterns(config)];

  for (const pattern of allPatterns) {
    if (pattern.test(content)) {
      logger.error({ filename, pattern: pattern.source }, "Generated content contains suspicious pattern");
      throw new Error(`Generated ${filename} failed security validation - potential secret detected`);
    }
  }
  logger.info({ filename, length: content.length }, "Generated content passed security validation");
};

const run = async () => {
  const startTime = Date.now();
  const projectRoot = getProjectRoot();

  logger.info({ projectRoot }, "Starting documentation generation");

  const config = await loadConfig(projectRoot);
  const outputDir = resolve(projectRoot, config.outputDir);
  const lastRunFile = resolve(outputDir, ".last-run-commit");

  // Step 0: Check if source files changed
  if (await shouldSkipGeneration(lastRunFile, config, projectRoot)) {
    logger.info({}, "Skipping generation - no source changes detected");
    return;
  }

  // Step 1: Discover files
  logger.info({}, "Discovering files...");
  const files = await discoverFiles(projectRoot, config);
  logger.info({ fileCount: files.length }, "Files discovered");

  // Step 2: Analyze codebase
  logger.info({}, "Analyzing codebase...");
  const analysis = analyzeCodebase(files);
  logger.info({ endpoints: analysis.endpoints.length, models: analysis.models.length }, "Analysis complete");

  // Step 3: Generate documentation
  logger.info({}, "Generating documentation with Claude...");
  const docs = await generateAllDocs(analysis, files, config);

  // Step 4: Validate generated content
  logger.info({}, "Validating generated content...");
  validateGeneratedContent(docs.readme, "README.md", config);
  validateGeneratedContent(docs.api, "API.md", config);
  validateGeneratedContent(docs.architecture, "ARCHITECTURE.md", config);
  validateGeneratedContent(docs.setup, "SETUP.md", config);

  // Step 5: Write output
  logger.info({}, "Writing documentation files...");
  await mkdir(outputDir, { recursive: true });

  const writeResults = await Promise.all([
    writeIfChanged(resolve(outputDir, "README.md"), docs.readme),
    writeIfChanged(resolve(outputDir, "API.md"), docs.api),
    writeIfChanged(resolve(outputDir, "ARCHITECTURE.md"), docs.architecture),
    writeIfChanged(resolve(outputDir, "SETUP.md"), docs.setup),
  ]);

  const fileNames = ["README.md", "API.md", "ARCHITECTURE.md", "SETUP.md"];
  const updated = fileNames.filter((_, i) => writeResults[i]);
  const skipped = fileNames.filter((_, i) => !writeResults[i]);

  // Step 6: Save last run commit marker
  const commit = getCurrentCommit(projectRoot);
  if (commit) {
    await writeFile(lastRunFile, commit);
    logger.info({ commit }, "Saved last run commit");
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  logger.info(
    {
      durationSeconds: duration,
      updated,
      skipped,
      files: {
        readme: docs.readme.length,
        api: docs.api.length,
        architecture: docs.architecture.length,
        setup: docs.setup.length,
      },
    },
    updated.length > 0 ? "Documentation updated" : "No changes detected"
  );
};

run().catch((error) => {
  logger.error({ err: error }, "Documentation generation failed");
  process.exit(1);
});

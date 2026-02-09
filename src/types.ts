export interface FileInfo {
  path: string;
  content: string;
  relativePath: string;
}

export interface ExtractedEndpoint {
  name: string;
  type: "query" | "mutation";
  router: string;
}

export interface ExtractedModel {
  name: string;
  fields: string[];
  relations: string[];
}

export interface CodebaseAnalysis {
  endpoints: ExtractedEndpoint[];
  models: ExtractedModel[];
  structure: {
    routers: string[];
    services: string[];
  };
}

export interface GeneratedDocs {
  readme: string;
  api: string;
  architecture: string;
  setup: string;
}

export interface DocAgentConfig {
  /** Project name used in generated documentation */
  projectName: string;
  /** One-line project description */
  projectDescription: string;
  /** Glob patterns for files to include in analysis */
  includePatterns: string[];
  /** Glob patterns for files to exclude from analysis */
  excludePatterns: string[];
  /** Internal domain patterns to sanitize from content sent to the API */
  internalDomainPatterns: string[];
  /** Output directory for generated docs (relative to project root) */
  outputDir: string;
  /** Source paths that trigger regeneration when changed (for incremental mode) */
  sourceWatchPaths: string[];
  /** Path to a markdown file with project context (e.g., CLAUDE.md or README.md) */
  contextFilePath?: string;
}

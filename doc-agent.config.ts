import type { DocAgentConfig } from "./src/types.js";

const config: DocAgentConfig = {
  projectName: "My Project",
  projectDescription: "A full-stack application with tRPC API and Prisma database",

  includePatterns: [
    "app/server/src/routers/**/*.ts",
    "app/server/src/manage/**/*.ts",
    "prisma/schema.prisma",
    "app/server/src/trpc.ts",
    "README.md",
  ],

  excludePatterns: [
    "**/*.test.ts",
    "**/*.spec.ts",
    "**/node_modules/**",
    "**/dist/**",
    "**/*.env*",
    "**/secrets/**",
    "**/*credentials*",
  ],

  internalDomainPatterns: [
    // Add your internal domains here, e.g.:
    // ".mycompany.com",
    // ".internal.dev",
  ],

  outputDir: "docs/generated",

  sourceWatchPaths: [
    "app/server/src/routers",
    "prisma/schema.prisma",
    "README.md",
  ],

  contextFilePath: "README.md",
};

export default config;

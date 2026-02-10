# doc-agent

AI-powered documentation generator that analyzes your codebase and produces comprehensive technical docs using the Anthropic Claude API.

Point it at a tRPC + Prisma codebase (or any TypeScript project) and it generates four documents:

- **README.md** -- Overview, quick start, and documentation index
- **API.md** -- Endpoint reference and API architecture
- **ARCHITECTURE.md** -- System design and component breakdown
- **SETUP.md** -- Developer setup and installation guide

## Features

- **Incremental generation** -- Tracks the last commit that triggered a run and skips regeneration when source files haven't changed. Use `--force` to override.
- **Secret sanitization** -- Multi-layer protection redacts API keys, tokens, connection strings, and internal domains _before_ content is sent to the API, then validates the output again afterward.
- **GitHub Actions workflow** -- Ships with a ready-to-use workflow that runs daily, detects changes, and opens a PR with a security review checklist.
- **Configurable file discovery** -- Include/exclude glob patterns let you control exactly which files are analyzed.

## Quick start

```bash
# Install dependencies
npm install

# Copy the example env file and add your Anthropic API key
cp .env.example .env

# Edit the config to point at your project
# (see Configuration below)
vim doc-agent.config.ts

# Generate docs
npm start
```

## Configuration

### Environment variables

| Variable | Description |
|---|---|
| `ANTHROPIC_API_KEY` | Anthropic API key (also accepts `DOC_AGENT_ANTHROPIC_API_KEY` or `CLAUDE`) |

### Config file

Create a `doc-agent.config.ts` (or `.json`) in the project root:

```typescript
import type { DocAgentConfig } from "./src/types.js";

const config: DocAgentConfig = {
  projectName: "My Project",
  projectDescription: "A full-stack application with tRPC API and Prisma database",

  includePatterns: [
    "app/server/src/routers/**/*.ts",
    "prisma/schema.prisma",
    "README.md",
  ],

  excludePatterns: [
    "**/*.test.ts",
    "**/*.spec.ts",
    "**/node_modules/**",
    "**/*.env*",
  ],

  // Internal domains to redact before sending code to the API
  internalDomainPatterns: [],

  outputDir: "docs/generated",

  // Paths checked for changes in incremental mode
  sourceWatchPaths: ["app/server/src/routers", "prisma/schema.prisma"],

  // Optional markdown file providing extra project context
  contextFilePath: "README.md",
};

export default config;
```

| Field | Required | Description |
|---|---|---|
| `projectName` | yes | Name used in generated doc headers |
| `projectDescription` | yes | One-line description of the project |
| `includePatterns` | yes | Glob patterns for files to analyze |
| `excludePatterns` | yes | Glob patterns for files to skip |
| `internalDomainPatterns` | yes | Domain suffixes to redact (e.g. `[".mycompany.com"]`) |
| `outputDir` | yes | Where generated docs are written |
| `sourceWatchPaths` | yes | Paths that trigger regeneration when changed |
| `contextFilePath` | no | Path to a markdown file with additional project context |

## Scripts

```bash
npm start          # Generate documentation
npm run start:force # Force generation (ignore change detection)
npm run build      # Compile TypeScript
npm run typecheck  # Type-check without emitting
```

## GitHub Actions

The included workflow (`.github/workflows/doc-agent.yml`) runs on a daily schedule and can also be triggered manually. It:

1. Checks out the repo with full git history
2. Installs dependencies and generates docs
3. Opens a PR if anything changed, labeled `documentation`, `auto-generated`, `needs-review`

Add your API key as the `DOC_AGENT_ANTHROPIC_API_KEY` repository secret.

## How it works

1. **File discovery** -- Finds files matching your include/exclude patterns.
2. **Code analysis** -- Extracts tRPC endpoints, Prisma models, and project structure.
3. **Sanitization** -- Strips secrets, tokens, and internal domains from source content.
4. **Generation** -- Sends structured prompts to Claude and receives documentation.
5. **Validation** -- Scans output for forbidden patterns (leaked keys, connection strings, private IPs).
6. **Write** -- Saves docs to the output directory, skipping files whose content hasn't changed.

## Tech stack

- TypeScript (Node.js ESM)
- [Anthropic Claude SDK](https://github.com/anthropics/anthropic-sdk-node) for generation
- [glob](https://github.com/isaacs/node-glob) for file discovery
- GitHub Actions for CI

## License

Private

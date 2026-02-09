import { glob } from "glob";
import { readFile } from "fs/promises";
import { relative } from "path";
import type { FileInfo, DocAgentConfig } from "./types.js";

export const discoverFiles = async (projectRoot: string, config: DocAgentConfig): Promise<FileInfo[]> => {
  // Parallel glob for all patterns
  const matchArrays = await Promise.all(
    config.includePatterns.map((pattern) =>
      glob(pattern, {
        cwd: projectRoot,
        ignore: config.excludePatterns,
        absolute: true,
      })
    )
  );

  const allPaths = [...new Set(matchArrays.flat())];

  // Parallel file reads
  const files = await Promise.all(
    allPaths.map(async (filePath) => {
      const content = await readFile(filePath, "utf-8");
      return {
        path: filePath,
        content,
        relativePath: relative(projectRoot, filePath),
      };
    })
  );

  return files;
};

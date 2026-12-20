import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { ToolContext, ToolDefinition } from "../core/agent/tool.js";

interface SearchInput {
  query: string;
}

async function collectFiles(directory: string): Promise<string[]> {
  const results: string[] = [];
  const entries = await readdir(directory, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === ".git") {
      continue;
    }
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = await collectFiles(fullPath);
      results.push(...nested);
    } else {
      results.push(fullPath);
    }
  }
  return results;
}

export const searchCodeTool: ToolDefinition<SearchInput> = {
  name: "search_code",
  description: "Search the project source code for a text pattern.",
  permission: "safe",
  async execute(input, context): Promise<string> {
    if (!input?.query) {
      throw new Error("search_code requires a query.");
    }
    const query = input.query.toLowerCase();
    const files = await collectFiles(context.cwd);
    const matches: string[] = [];

    for (const file of files) {
      try {
        const content = await readFile(file, "utf8");
        const lines = content.split(/\r?\n/);
        lines.forEach((line, index) => {
          if (line.toLowerCase().includes(query)) {
            const relative = path.relative(context.cwd, file);
            matches.push(`${relative}:${index + 1}: ${line.trim()}`);
          }
        });
      } catch {
        // Ignore binary/unreadable files.
      }
      if (matches.length >= 100) {
        break;
      }
    }

    if (matches.length === 0) {
      return `No matches found for "${input.query}".`;
    }
    return matches.join("\n");
  },
};
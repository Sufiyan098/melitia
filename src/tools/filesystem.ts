import {
  readdir,
  readFile
} from "node:fs/promises";import path from "node:path";import type {
  ToolContext,
  ToolDefinition
} from "../core/agent/tool.js";interface ReadFileInput {  path: string;}function resolveSafePath(
  cwd: string,
  target: string
): string {  const resolved = path.resolve(cwd, target);  const relative = path.relative(
    cwd,
    resolved
  );  if (
    relative.startsWith("..") ||
    path.isAbsolute(relative)
  ) {    throw new Error(
      "Access denied: path is outside the project."
    );  }  return resolved;}export const listFilesTool: ToolDefinition =
  {    name: "list_files",    description:
      "List files and directories inside the current project.",    permission: "safe",    async execute(
      _input,
      context
    ): Promise<string> {      const entries = await readdir(
        context.cwd,
        {
          withFileTypes: true
        }
      );      return entries
        .map((entry) =>
          entry.isDirectory()
            ? `${entry.name}/`
            : entry.name
        )
        .join("\n");    }  };export const readFileTool: ToolDefinition<ReadFileInput> =
  {    name: "read_file",    description:
      "Read a text file from the current project.",    permission: "safe",    async execute(
      input,
      context
    ): Promise<string> {      if (!input?.path) {
        throw new Error(
          "read_file requires a path."
        );      }      const filePath = resolveSafePath(
        context.cwd,
        input.path
      );      return readFile(
        filePath,
        "utf8"
      );    }  };
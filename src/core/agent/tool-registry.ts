import type {
  ToolDefinition
} from "./tool.js";

import {
  listFilesTool,
  readFileTool
} from "../../tools/filesystem.js";

import {
  searchCodeTool
} from "../../tools/search-code.js";

import {
  analyzeDatasetTool
} from "../../tools/data/analyze-dataset.js";

import {
  researchWebTool
} from "../../tools/data/research-web.js";

import {
  liveSearchTool
} from "../../tools/live-search.js";

export class ToolRegistry {
  private readonly tools =
    new Map<string, ToolDefinition>();

  constructor() {
    this.register(listFilesTool);
    this.register(readFileTool);
    this.register(searchCodeTool);
    this.register(analyzeDatasetTool);
    this.register(researchWebTool);
    this.register(liveSearchTool);
  }

  register(tool: ToolDefinition): void {
    this.tools.set(tool.name, tool);
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  list(): ToolDefinition[] {
    return [...this.tools.values()];
  }
}
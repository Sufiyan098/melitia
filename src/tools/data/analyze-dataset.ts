import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { existsSync } from "node:fs";

import type {
  ToolContext,
  ToolDefinition
} from "../../core/agent/tool.js";

const execFileAsync = promisify(execFile);

interface AnalyzeDatasetInput {
  filePath?: string;
  path?: string;
  file?: string;
}

interface DatasetAnalysis {
  file: string;
  rows: number;
  columns: number;
  column_names: string[];
  data_types: Record<string, string>;
  missing_values: Record<
    string,
    {
      count: number;
      percentage: number;
    }
  >;
  duplicate_rows: number;
  numeric_statistics: Record<
    string,
    Record<string, number>
  >;
  memory_usage_bytes: number;
}

export const analyzeDatasetTool: ToolDefinition<AnalyzeDatasetInput> = {
  name: "analyze_dataset",

  description:
    "Analyze a CSV dataset. Reports rows, columns, data types, missing values, duplicate rows, numeric descriptive statistics, and memory usage. Provide filePath, path, or file as the relative path to a CSV file inside the project.",

  permission: "safe",

  async execute(
    input: AnalyzeDatasetInput,
    context: ToolContext
  ): Promise<string> {
    const suppliedPath =
      input.filePath ?? input.path ?? input.file;

    if (
      typeof suppliedPath !== "string" ||
      !suppliedPath.trim()
    ) {
      return (
        "Dataset analysis requires a CSV path. " +
        'Example: {"filePath":"data/sales.csv"}'
      );
    }

    const projectRoot = path.resolve(context.cwd);
    const datasetPath = path.resolve(
      projectRoot,
      suppliedPath.trim()
    );

    const relativePath = path.relative(
      projectRoot,
      datasetPath
    );

    if (
      relativePath === ".." ||
      relativePath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativePath)
    ) {
      return (
        "Access denied: the dataset must be inside " +
        "the current project directory."
      );
    }

    if (path.extname(datasetPath).toLowerCase() !== ".csv") {
      return "Unsupported file type. Please provide a CSV file.";
    }

    if (!existsSync(datasetPath)) {
      return `Dataset not found: ${relativePath}`;
    }

    const scriptPath = path.join(
      projectRoot,
      "src",
      "tools",
      "data",
      "analyze_dataset.py"
    );

    if (!existsSync(scriptPath)) {
      return (
        "The Python analyzer script was not found at: " +
        scriptPath
      );
    }

    try {
      const { stdout } = await execFileAsync(
        process.env.MELITIA_PYTHON || "python",
        [scriptPath, datasetPath],
        {
          cwd: projectRoot,
          windowsHide: true,
          timeout: 30000,
          maxBuffer: 5 * 1024 * 1024,
          encoding: "utf8"
        }
      );

      const result = JSON.parse(
        stdout
      ) as DatasetAnalysis;

      return formatReport(
        result,
        relativePath
      );
    } catch (error) {
      const details =
        error instanceof Error
          ? error.message
          : String(error);

      return (
        "Dataset analysis failed: " + details
      );
    }
  }
};

function formatReport(
  result: DatasetAnalysis,
  relativePath: string
): string {
  const lines: string[] = [
    "DATASET ANALYSIS REPORT",
    "=======================",
    "",
    `File: ${relativePath}`,
    `Rows: ${result.rows}`,
    `Columns: ${result.columns}`,
    `Duplicate rows: ${result.duplicate_rows}`,
    `Memory usage: ${result.memory_usage_bytes} bytes`,
    "",
    "COLUMN TYPES",
    "------------"
  ];

  for (const [column, type] of Object.entries(
    result.data_types
  )) {
    lines.push(`${column}: ${type}`);
  }

  lines.push(
    "",
    "MISSING VALUES",
    "--------------"
  );

  let missingFound = false;

  for (const [column, info] of Object.entries(
    result.missing_values
  )) {
    if (info.count > 0) {
      missingFound = true;

      lines.push(
        `${column}: ${info.count} missing (${info.percentage}%)`
      );
    }
  }

  if (!missingFound) {
    lines.push("No missing values found.");
  }

  lines.push(
    "",
    "NUMERIC STATISTICS",
    "------------------"
  );

  for (const [column, stats] of Object.entries(
    result.numeric_statistics
  )) {
    lines.push("", `${column}:`);

    for (const [statistic, value] of Object.entries(
      stats
    )) {
      lines.push(`  ${statistic}: ${value}`);
    }
  }

  return lines.join("\n");
}
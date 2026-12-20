import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import type { ToolContext, ToolDefinition } from "../core/agent/tool.js";

interface LiveSearchInput {
  query: string;
}

export const liveSearchTool: ToolDefinition<LiveSearchInput> = {
  name: "web_search",
  description: "Send a query to SerpApi and return live internet search results.",
  permission: "confirm",
  async execute(input, _context: ToolContext): Promise<string> {
    const query = input?.query?.trim();
    if (!query) {
      throw new Error("web_search requires a non-empty query.");
    }

    const serverDirectory = process.env.SERPAPI_MCP_DIR?.trim();
    if (!serverDirectory) {
      throw new Error(
        "Set SERPAPI_MCP_DIR to the directory containing your cloned serpapi-mcp repository."
      );
    }

    const apiKey = process.env.SERPAPI_API_KEY?.trim();
    if (!apiKey) {
      throw new Error(
        "Set SERPAPI_API_KEY to your SerpApi API key before using web search."
      );
    }

    const transport = new StdioClientTransport({
      command: "uv",
      args: [
        "run",
        "--directory",
        serverDirectory,
        "--frozen",
        "--no-dev",
        "src/stdio.py"
      ],
      env: {
        SERPAPI_API_KEY: apiKey
      }
    });
    const client = new Client(
      { name: "melitia", version: "0.1.0" },
      { capabilities: {} }
    );

    try {
      await client.connect(transport);
      const result = await client.callTool({
        name: "search",
        arguments: { params: { q: query } }
      }, CallToolResultSchema);

      const content =
        "content" in result && Array.isArray(result.content)
          ? result.content
              .filter(
                (item: unknown): item is { type: "text"; text: string } =>
                  typeof item === "object" &&
                  item !== null &&
                  "type" in item &&
                  item.type === "text" &&
                  "text" in item &&
                  typeof item.text === "string"
              )
              .map((item) => item.text)
              .join("\n")
          : "";

      if ("isError" in result && result.isError === true) {
        throw new Error(content || "The SerpApi search failed.");
      }
      if (!content) {
        throw new Error("The SerpApi search returned no text results.");
      }

      return content;
    } finally {
      await client.close();
    }
  }
};

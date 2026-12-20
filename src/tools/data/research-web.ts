import { randomUUID } from "node:crypto";
import { lookup } from "node:dns/promises";
import { mkdir, writeFile } from "node:fs/promises";
import { isIP } from "node:net";
import path from "node:path";

import type {
  ToolContext,
  ToolDefinition
} from "../../core/agent/tool.js";

interface ResearchWebInput {
  query: string;
  fields?: string[];
  maxSources?: number;
}

interface SearchResult {
  title: string;
  link: string;
  snippet: string;
}

interface ResearchRow extends SearchResult {
  text: string;
}

const MAX_SOURCES = 5;
const MAX_PAGE_BYTES = 1_000_000;
const MAX_TEXT_LENGTH = 2_500;

function isPrivateAddress(hostname: string): boolean {
  const normalizedHostname = hostname.replace(/^\[|\]$/g, "");
  const addressType = isIP(normalizedHostname);

  if (addressType === 4) {
    const parts = normalizedHostname.split(".").map(Number);
    const first = parts[0] ?? 0;
    const second = parts[1] ?? 0;

    return (
      first === 0 ||
      first === 10 ||
      first === 127 ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 &&
        (second === 0 ||
          (second === 2 && parts[2] === 0) ||
          second === 168)) ||
      (first === 100 && second >= 64 && second <= 127) ||
      (first === 198 &&
        (second === 18 || second === 19 ||
          (second === 51 && parts[2] === 100))) ||
      (first === 203 && second === 0 && parts[2] === 113) ||
      first >= 224
    );
  }

  if (addressType === 6) {
    const normalized = normalizedHostname.toLowerCase();
    return (
      normalized === "::1" ||
      normalized === "::" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("ff") ||
      normalized.startsWith("fe8") ||
      normalized.startsWith("fe9") ||
      normalized.startsWith("fea") ||
      normalized.startsWith("feb") ||
      normalized.startsWith("2001:db8:") ||
      normalized.startsWith("::ffff:")
    );
  }

  const normalized = normalizedHostname.toLowerCase().replace(/\.$/, "");
  return (
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    normalized.endsWith(".internal") ||
    normalized.endsWith(".test")
  );
}

async function validatePublicUrl(value: string): Promise<URL> {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid page URL: ${value}`);
  }

  if (
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    url.username ||
    url.password ||
    isPrivateAddress(url.hostname)
  ) {
    throw new Error("Only public HTTP(S) page URLs can be fetched.");
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "");

  if (isIP(hostname) === 0) {
    const addresses = await lookup(hostname, {
      all: true,
      verbatim: true
    });

    if (
      addresses.length === 0 ||
      addresses.some((address) => isPrivateAddress(address.address))
    ) {
      throw new Error(
        "The page host does not resolve exclusively to public IP addresses."
      );
    }
  }

  return url;
}

async function readLimitedBody(response: Response): Promise<string> {
  const reader = response.body?.getReader();

  if (!reader) {
    return "";
  }

  const chunks: Uint8Array[] = [];
  let bytesRead = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      bytesRead += value.byteLength;

      if (bytesRead > MAX_PAGE_BYTES) {
        await reader.cancel();
        throw new Error("The page exceeded the 1 MB download limit.");
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(bytesRead);
  let offset = 0;

  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder().decode(body);
}

function decodeHtmlEntities(value: string): string {
  const namedEntities: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: "\""
  };

  return value.replace(
    /&(#x[\da-f]+|#\d+|amp|apos|gt|lt|nbsp|quot);/gi,
    (entity, code: string) => {
      if (code.startsWith("#x")) {
        const codePoint = Number.parseInt(code.slice(2), 16);
        return codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : entity;
      }

      if (code.startsWith("#")) {
        const codePoint = Number.parseInt(code.slice(1), 10);
        return codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : entity;
      }

      return namedEntities[code.toLowerCase()] ?? entity;
    }
  );
}

function htmlToText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, "\n")
      .replace(/<[^>]*>/g, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
  )
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_TEXT_LENGTH);
}

async function fetchPage(
  value: string,
  redirectsRemaining = 3
): Promise<string> {
  const url = await validatePublicUrl(value);
  const response = await fetch(url, {
    headers: {
      "User-Agent": "MELITIA research data collector/1.0",
      Accept: "text/html,application/xhtml+xml,text/plain;q=0.9"
    },
    redirect: "manual",
    signal: AbortSignal.timeout(15_000)
  });

  if (
    response.status >= 300 &&
    response.status < 400 &&
    response.headers.has("location")
  ) {
    if (redirectsRemaining === 0) {
      throw new Error("The page exceeded the redirect limit.");
    }

    const redirectUrl = new URL(
      response.headers.get("location") as string,
      url
    );
    return fetchPage(redirectUrl.toString(), redirectsRemaining - 1);
  }

  if (!response.ok) {
    throw new Error(`The page returned HTTP ${response.status}.`);
  }

  const contentType = response.headers.get("content-type") ?? "";

  if (
    !contentType.includes("text/html") &&
    !contentType.includes("application/xhtml+xml") &&
    !contentType.includes("text/plain")
  ) {
    throw new Error(`Unsupported page content type: ${contentType || "unknown"}.`);
  }

  const body = await readLimitedBody(response);
  return contentType.includes("text/html") ||
    contentType.includes("application/xhtml+xml")
    ? htmlToText(body)
    : body.trim();
}

async function searchWeb(
  query: string,
  apiKey: string
): Promise<SearchResult[]> {
  const searchUrl = new URL("https://serpapi.com/search.json");
  searchUrl.searchParams.set("engine", "google");
  searchUrl.searchParams.set("q", query);
  searchUrl.searchParams.set("api_key", apiKey);

  const response = await fetch(searchUrl, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15_000)
  });

  if (!response.ok) {
    throw new Error(`SerpApi returned HTTP ${response.status}.`);
  }

  const result: unknown = await response.json();

  if (
    typeof result !== "object" ||
    result === null ||
    !("organic_results" in result) ||
    !Array.isArray(result.organic_results)
  ) {
    throw new Error("SerpApi returned no organic search results.");
  }

  return result.organic_results
    .filter(
      (item: unknown): item is Record<string, unknown> =>
        typeof item === "object" && item !== null
    )
    .map((item) => ({
      title: typeof item.title === "string" ? item.title : "Untitled page",
      link: typeof item.link === "string" ? item.link : "",
      snippet: typeof item.snippet === "string" ? item.snippet : ""
    }))
    .filter((item) => item.link)
    .slice(0, MAX_SOURCES);
}

function escapeCsv(value: string): string {
  return `"${value.replace(/"/g, "\"\"")}"`;
}

function filenameSlug(query: string): string {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "research";
}

function formatReport(
  query: string,
  fields: string[],
  rows: ResearchRow[],
  relativePath: string
): string {
  const lines = [
    "WEB RESEARCH DATA",
    "=================",
    `Research question: ${query}`,
    fields.length > 0 ? `Requested fields: ${fields.join(", ")}` : "",
    `Sources collected: ${rows.length}`,
    `CSV saved to: ${relativePath}`,
    "",
    "SOURCES",
    "-------"
  ].filter(Boolean);

  for (const [index, row] of rows.entries()) {
    lines.push(
      "",
      `${index + 1}. ${row.title}`,
      `URL: ${row.link}`,
      `Search snippet: ${row.snippet || "No search snippet available."}`,
      `Extracted text: ${row.text || "No readable page text was found."}`
    );
  }

  lines.push(
    "",
    "Use the URLs as citations. Search snippets and extracted page text are source material, not independently verified facts."
  );

  return lines.join("\n");
}

export const researchWebTool: ToolDefinition<ResearchWebInput> = {
  name: "research_web_data",
  description:
    "Search the public web, extract text from up to five relevant pages, and save a source-linked CSV in data/research. Provide query and optionally fields as an array of requested data points.",
  permission: "confirm",
  async execute(input: ResearchWebInput, context: ToolContext): Promise<string> {
    const query = input?.query?.trim();

    if (!query) {
      throw new Error("research_web_data requires a non-empty query.");
    }

    if (query.length > 400) {
      throw new Error("The research query must be 400 characters or fewer.");
    }

    const fields = input.fields ?? [];

    if (
      !Array.isArray(fields) ||
      fields.length > 8 ||
      fields.some(
        (field) => typeof field !== "string" || !field.trim() || field.length > 100
      )
    ) {
      throw new Error("fields must contain at most 8 non-empty strings of 100 characters or fewer.");
    }

    const requestedCount = input.maxSources ?? MAX_SOURCES;

    if (
      !Number.isInteger(requestedCount) ||
      requestedCount < 1 ||
      requestedCount > MAX_SOURCES
    ) {
      throw new Error(`maxSources must be an integer between 1 and ${MAX_SOURCES}.`);
    }

    const apiKey = process.env.SERPAPI_API_KEY?.trim();

    if (!apiKey) {
      throw new Error("Set SERPAPI_API_KEY before using web research.");
    }

    const results = await searchWeb(query, apiKey);

    if (results.length === 0) {
      throw new Error("The web search returned no usable page URLs.");
    }

    const rows = await Promise.all(
      results.slice(0, requestedCount).map(async (result) => {
        try {
          return {
            ...result,
            text: await fetchPage(result.link)
          };
        } catch (error) {
          return {
            ...result,
            text: `Page extraction failed: ${
              error instanceof Error ? error.message : String(error)
            }`
          };
        }
      })
    );

    const outputDirectory = path.resolve(
      context.cwd,
      "data",
      "research"
    );
    await mkdir(outputDirectory, { recursive: true });

    const filename =
      `${filenameSlug(query)}-${Date.now()}-${randomUUID().slice(0, 8)}.csv`;
    const outputPath = path.join(outputDirectory, filename);
    const csvRows = [
      ["query", "title", "url", "search_snippet", "extracted_text"],
      ...rows.map((row) => [
        query,
        row.title,
        row.link,
        row.snippet,
        row.text
      ])
    ];

    await writeFile(
      outputPath,
      `${csvRows.map((row) => row.map(escapeCsv).join(",")).join("\n")}\n`,
      { encoding: "utf8", flag: "wx" }
    );

    const relativePath = path.relative(context.cwd, outputPath);
    return formatReport(query, fields, rows, relativePath);
  }
};

# Web data research

The Data Science & Analytics workspace can research a topic, collect text from
public web pages, summarize requested data points with source citations, and
save the collected source material as a CSV in `data/research/`.

## Setup

Set a SerpApi key in the same PowerShell window used to start MELITIA:

```powershell
$env:SERPAPI_API_KEY = "your-serpapi-api-key"
npm run dev
```

The `research_web_data` tool calls SerpApi directly and does not require the
separate MCP server used by the `web_search` tool. Keep the key private and do
not commit it to the repository.

## Use

Choose **Data Science & Analytics** or **Unified Workspace**, then ask a
specific question and list the data points you need. For example:

> Find recent public data about electric vehicle adoption in Germany. Arrange
> the figures by year, include the source and publication date, and cite the
> pages.

MELITIA asks for approval before making the web requests. On approval, it
searches the web, attempts to fetch up to five results, summarizes only what
the collected sources support, and writes a CSV containing each source URL,
title, search snippet, and extracted page text. The generated filename is
printed in the response.

## Limits

- Each page download is limited to 1 MB and 15 seconds; extracted text is
  limited to 2,500 characters per page.
- Only HTTP(S) pages are fetched. Local/private IP addresses and local
  hostnames are rejected, and redirects are revalidated.
- Search results and scraped text may be incomplete or inaccurate. Verify
  important figures against the linked original sources.
- Only collect public pages you are allowed to access. MELITIA does not bypass
  logins, paywalls, or other access controls.

# Live web search

MELITIA can use the SerpApi MCP server's `search` tool for live internet
searches. The server runs locally as a subprocess; MELITIA connects to it over
MCP stdio when a search is requested.

## Setup

Clone and install the server as described in its
[repository](https://github.com/serpapi/serpapi-mcp):

```powershell
git clone https://github.com/serpapi/serpapi-mcp.git
Set-Location serpapi-mcp
uv sync
```

In the PowerShell window used to run MELITIA, set the path to that clone and
your SerpApi API key:

```powershell
$env:SERPAPI_MCP_DIR = "C:\path\to\serpapi-mcp"
$env:SERPAPI_API_KEY = "your-serpapi-api-key"
```

Start MELITIA in that same PowerShell window and ask it to search the web.
MELITIA asks for confirmation before making each search request. Keep the API
key private and do not commit it to the repository.

For web-page scraping and organized research datasets, see
[Web data research](./web-research.md).

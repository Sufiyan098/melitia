<div align="center">

# MELITIA

**Local-first AI Software Engineering Environment**

*Think. Specify. Build.*

[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A520-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![LLM](https://img.shields.io/badge/LLM-Ollama-000000)](https://ollama.com)
[![Local-first](https://img.shields.io/badge/privacy-local--first-22c55e)](#privacy--security)
[![Version](https://img.shields.io/badge/version-0.1.0-blue)](package.json)

[Overview](#overview) · [Features](#features) · [Quick start](#quick-start) · [Usage](#usage) · [Tools](#tools) · [Architecture](#architecture) · [Documentation](#documentation)

</div>

---

```text
███╗   ███╗███████╗██╗     ██╗████████╗██╗ █████╗
████╗ ████║██╔════╝██║     ██║╚══██╔══╝██║██╔══██╗
██╔████╔██║█████╗  ██║     ██║   ██║   ██║███████║
██║╚██╔╝██║██╔══╝  ██║     ██║   ██║   ██║██╔══██║
██║ ╚═╝ ██║███████╗███████╗██║   ██║   ██║██║  ██║
╚═╝     ╚═╝╚══════╝╚══════╝╚═╝   ╚═╝   ╚═╝╚═╝  ╚═╝
```

## Overview

**MELITIA** is a command-line AI engineering assistant that runs entirely
against a local [Ollama](https://ollama.com) model. You interact with it in an
interactive REPL, choose a workspace that matches your task, and let it inspect
your project through a small, permission-controlled set of tools.

It is built for developers who want an AI assistant that can read code, search
a repository, profile a dataset, and collect source-linked web research - while
keeping the language model itself on their own machine.

> **Status:** early development (`v0.1.0`). Interfaces and tools may change.

## Features

- **Local-first LLM** - inference happens through Ollama on `localhost:11434`;
  no cloud model provider is required.
- **Workspace profiles** - Software Engineering, Data Science & Analytics, or a
  Unified workspace, each with its own system instructions.
- **Tool-calling agent** - the model answers in a structured JSON action
  format (`final` or `tool`), and MELITIA validates and executes the request.
- **Permission engine** - every tool is classified as `safe`, `confirm`, or
  `blocked`. Network tools always ask before running.
- **Project sandbox** - file tools refuse paths outside the current project
  directory.
- **Data analysis** - profiles CSV files (rows, columns, types, missing values,
  duplicates, numeric statistics, memory usage) through a Python/pandas script.
- **Web research with citations** - collects up to five public pages, extracts
  their text, and saves a source-linked CSV in `data/research/`.
- **Hardened page fetching** - blocks private/local addresses, revalidates
  redirects, and enforces size and time limits.
- **MCP integration** - can drive the SerpApi MCP server over stdio for live
  web search.

## Quick start

### Prerequisites

| Requirement | Needed for | Notes |
| --- | --- | --- |
| [Node.js](https://nodejs.org) >= 20 | Running MELITIA | Required |
| [Ollama](https://ollama.com) | The language model | Must be running locally |
| An Ollama model | Chat | Default: `granite4.1:3b` |
| Python 3 + `pandas` | `analyze_dataset` | Optional; `MELITIA_PYTHON` selects the interpreter |
| [SerpApi](https://serpapi.com) key | `web_search`, `research_web_data` | Optional |
| [`uv`](https://docs.astral.sh/uv/) + cloned [serpapi-mcp](https://github.com/serpapi/serpapi-mcp) | `web_search` | Optional |

### Install

```powershell
git clone https://github.com/Sufiyan098/melitia.git
Set-Location melitia
npm install
npm run build
```

### Run

```powershell
npm run dev        # development (tsx)
npm start          # run the compiled CLI
```

With no arguments, MELITIA prints its banner and opens the interactive session.
It will first ask you to choose a workspace.

## Usage

### CLI commands

| Command | Description |
| --- | --- |
| `melitia` | Print the banner and start the interactive assistant |
| `melitia chat [-m <model>]` | Start the assistant with a specific Ollama model |
| `melitia models` | List installed Ollama models |
| `melitia status` | Check the Ollama connection and available models |
| `melitia logo` | Display the MELITIA banner |

### REPL commands

| Command | Description |
| --- | --- |
| `/help` | Show available commands |
| `/workspace` | Show or switch the active workspace |
| `/workspace list` | List workspaces without switching |
| `/tools` | List registered tools, descriptions, and permissions |
| `/model` | Show the active model |
| `/exit` | Exit MELITIA |

Anything that is not a slash command is sent to the agent as a request.

### Workspaces

| Workspace | Focus |
| --- | --- |
| **Software Engineering** | Repository understanding, code search, debugging, architecture, testing, code quality |
| **Data Science & Analytics** | Data profiling, cleaning, exploratory analysis, statistics, visualization, machine learning |
| **Unified Workspace** | Combines software engineering and data science when a task spans both |

## Tools

| Tool | Permission | What it does | Requires |
| --- | --- | --- | --- |
| `list_files` | `safe` | Lists files and directories in the project | - |
| `read_file` | `safe` | Reads a text file inside the project | - |
| `search_code` | `safe` | Searches project source for a text pattern (up to 100 matches) | - |
| `analyze_dataset` | `safe` | Profiles a CSV: shape, types, missing values, duplicates, numeric stats, memory | Python 3 + `pandas` |
| `web_search` | `confirm` | Live internet search through the SerpApi MCP server | `SERPAPI_API_KEY`, `SERPAPI_MCP_DIR`, `uv` |
| `research_web_data` | `confirm` | Searches, fetches up to five pages, summarizes, and saves a source-linked CSV | `SERPAPI_API_KEY` |

Permissions work as follows:

- `safe` - runs without prompting.
- `confirm` - MELITIA asks for explicit approval before executing.
- `blocked` - always denied.

### Configuration

MELITIA is configured through environment variables:

| Variable | Used by | Description |
| --- | --- | --- |
| `SERPAPI_API_KEY` | `web_search`, `research_web_data` | Your SerpApi key |
| `SERPAPI_MCP_DIR` | `web_search` | Path to a cloned `serpapi-mcp` repository |
| `MELITIA_PYTHON` | `analyze_dataset` | Python interpreter to use (default: `python`) |

Example:

```powershell
$env:SERPAPI_API_KEY = "your-serpapi-api-key"
$env:SERPAPI_MCP_DIR = "C:\path\to\serpapi-mcp"
$env:MELITIA_PYTHON = "python"
```

Keep API keys private and never commit them to the repository.

## Architecture

```mermaid
flowchart LR
    U([User]) --> CLI["CLI<br/>Commander"]
    CLI --> REPL["Interactive REPL<br/>Inquirer prompts"]
    REPL --> WS["Workspace profile<br/>software · data · unified"]
    REPL --> AG["MELITIA Agent"]
    AG --> LLM["OllamaProvider"]
    LLM --> O[("Ollama<br/>localhost:11434")]
    AG --> TR["Tool Registry"]
    TR --> PE{"Permission Engine"}
    PE -->|safe| FS["list_files<br/>read_file<br/>search_code<br/>analyze_dataset"]
    PE -->|confirm| NET["web_search<br/>research_web_data"]
```

The agent builds a system prompt from the active workspace instructions and the
registered tools, asks the local model for a JSON action, and then either
returns the final message or executes exactly one validated tool call. See
[docs/architecture.md](docs/architecture.md) for the details.

## Privacy & security

- **Local inference.** Model prompts and responses stay between MELITIA and
  your local Ollama server.
- **Filesystem sandbox.** `list_files`, `read_file`, and `search_code` operate
  inside the project root; paths that escape it are rejected.
- **Network tools are opt-in.** Both web tools require confirmation, and only
  public HTTP(S) pages are fetched. Private, loopback, link-local, and reserved
  addresses are rejected, including after redirects.
- **Bounded fetching.** Pages are limited to 1 MB and 15 seconds, and extracted
  text to 2,500 characters per page.
- **No access-control bypass.** MELITIA does not bypass logins, paywalls, or
  other access restrictions.
- **Secrets stay in the environment.** API keys are read from environment
  variables and are not written to project files.

Web search and research send your query (and page requests) to SerpApi and the
visited sites - that traffic is not local.

## Project structure

```text
melitia/
├── src/
│   ├── cli/                 # Entry point, banner, interactive REPL
│   ├── commands/            # `models` command
│   ├── core/
│   │   ├── agent/           # Agent loop, tool registry, permissions
│   │   ├── models/          # Ollama provider
│   │   └── workspaces/      # Workspace definitions and instructions
│   └── tools/
│       ├── filesystem.ts    # list_files, read_file
│       ├── search-code.ts   # search_code
│       ├── live-search.ts   # web_search (SerpApi MCP)
│       └── data/
│           ├── analyze-dataset.ts
│           ├── analyze_dataset.py
│           └── research-web.ts
├── data/                    # Sample and generated datasets
├── docs/                    # Architecture and tool documentation
├── package.json
└── tsconfig.json
```

## Development

```powershell
npm run dev        # run from source with tsx
npm run typecheck  # strict TypeScript check
npm run build      # compile to dist/
npm start          # run the compiled CLI
```

The codebase is strict TypeScript (ES modules, NodeNext resolution) targeting
Node.js 20+.

## Documentation

- [Architecture](docs/architecture.md) - how the agent, tools, and permissions fit together
- [Live web search](docs/live-search.md) - setting up the SerpApi MCP server
- [Web data research](docs/web-research.md) - collecting and citing web research datasets

## Author

**Sufiyan Rajput**

- GitHub: [@Sufiyan098](https://github.com/Sufiyan098)
- Repository: [Sufiyan098/melitia](https://github.com/Sufiyan098/melitia)

<div align="center">

---

*MELITIA - Think. Specify. Build.*

© Sufiyan Rajput. All rights reserved.

</div>

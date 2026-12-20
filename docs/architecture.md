# Architecture

MELITIA is a local-first AI engineering CLI. It is organized into four layers:
a **CLI/REPL**, an **agent**, a **tool layer**, and a **model provider**. This
document describes how those layers interact and where the trust boundaries
are.

## High-level view

```mermaid
flowchart TB
    subgraph Interface
        CLI["src/cli/index.ts<br/>Commander commands + banner"]
        REPL["src/cli/repl.ts<br/>Inquirer prompt loop"]
    end

    subgraph Core
        WS["core/workspaces/workspace.ts<br/>Workspace profiles"]
        AG["core/agent/agent.ts<br/>MelitiaAgent"]
        TR["core/agent/tool-registry.ts<br/>ToolRegistry"]
        PE["core/agent/permission.ts<br/>PermissionEngine"]
        OP["core/models/ollama.ts<br/>OllamaProvider"]
    end

    subgraph Tools
        FS["list_files · read_file"]
        SC["search_code"]
        DS["analyze_dataset"]
        RW["research_web_data"]
        LS["web_search"]
    end

    CLI --> REPL
    REPL --> WS
    REPL --> AG
    AG --> OP
    AG --> TR
    AG --> PE
    TR --> FS
    TR --> SC
    TR --> DS
    TR --> RW
    TR --> LS
```

## CLI and REPL

`src/cli/index.ts` is the executable entry point (`dist/cli/index.js`).

- With **no arguments**, it prints the banner and starts the REPL with the
  default model (`granite4.1:3b`).
- `chat` starts the REPL with an optional `--model`.
- `models` and `status` report on the local Ollama server.
- `logo` prints the banner only.

`src/cli/repl.ts` owns the interactive loop:

1. Ask the user to pick a workspace.
2. Create a `MelitiaAgent` bound to the current directory and model.
3. Handle slash commands locally (`/help`, `/workspace`, `/tools`, `/model`,
   `/exit`).
4. Forward everything else to `agent.ask()`.

The REPL never talks to the model directly - it only orchestrates.

## Agent loop

`MelitiaAgent` (`src/core/agent/agent.ts`) implements a single-step
tool-calling loop:

```mermaid
sequenceDiagram
    participant U as User
    participant R as REPL
    participant A as MelitiaAgent
    participant O as Ollama
    participant P as PermissionEngine
    participant T as Tool

    U->>R: request
    R->>A: ask(request)
    A->>A: build system prompt<br/>(workspace + tools)
    A->>O: generate(model, prompt)
    O-->>A: JSON action
    alt action = "final"
        A-->>R: message
    else action = "tool"
        A->>A: parse + repair input
        A->>P: evaluate(tool, permission)
        alt permission = confirm
            P->>U: "Continue? (y/N)"
            U-->>P: answer
        end
        P-->>A: allow | deny
        A->>T: execute(input, context)
        T-->>A: result
        A-->>R: result
    end
    R-->>U: response
```

### Response contract

The model is instructed to return exactly one JSON object:

```json
{ "action": "final", "message": "Your answer here" }
```

```json
{ "action": "tool", "tool": "search_code", "input": { "query": "Ollama" } }
```

`parseAction()` tolerates common model output defects: Markdown code fences,
leading or trailing prose, and JSON embedded in a longer response. If no valid
action can be recovered, the raw model response is returned to the user.

### Input repair

Small local models sometimes omit or mangle tool arguments. `repairToolInput()`
recovers a `query` for `search_code`, `web_search`, and `research_web_data` by:

1. Using the model's own argument when it is a non-empty string.
2. Falling back to the first quoted phrase in the user request.
3. Falling back to the text after verbs such as *search*, *find*, *locate*, or
   *look for*, stripping trailing project references.

Validation happens before execution: empty searches are rejected with a
human-readable message instead of calling the tool.

## Workspaces

Workspaces (`src/core/workspaces/workspace.ts`) are prompt profiles, not
sandboxes. Each defines a name, description, and `systemInstructions` that are
injected into the system prompt. They shape the model's priorities but do not
change which tools exist or what they may access.

| ID | Name | Focus |
| --- | --- | --- |
| `software` | Software Engineering | Code understanding, debugging, testing, architecture |
| `data` | Data Science & Analytics | Profiling, cleaning, analysis, statistics, ML |
| `unified` | Unified Workspace | Tasks spanning both domains |

## Tools

Tools implement `ToolDefinition` (`src/core/agent/tool.ts`):

```ts
interface ToolDefinition<TInput = unknown> {
  name: string;
  description: string;
  permission: ToolPermission; // "safe" | "confirm" | "blocked"
  execute(input: TInput, context: ToolContext): Promise<string>;
}
```

`ToolContext` currently carries the project root (`cwd`). Tools return plain
text, which is fed back to the model or shown to the user.

| Tool | Permission | Implementation |
| --- | --- | --- |
| `list_files` | `safe` | `src/tools/filesystem.ts` |
| `read_file` | `safe` | `src/tools/filesystem.ts` |
| `search_code` | `safe` | `src/tools/search-code.ts` |
| `analyze_dataset` | `safe` | `src/tools/data/analyze-dataset.ts` + `analyze_dataset.py` |
| `research_web_data` | `confirm` | `src/tools/data/research-web.ts` |
| `web_search` | `confirm` | `src/tools/live-search.ts` |

The `ToolRegistry` is the single place where tools are registered. Adding a
tool means implementing `ToolDefinition` and registering it in
`src/core/agent/tool-registry.ts`.

## Permission model

`PermissionEngine.evaluate()` is consulted before every tool execution:

- `safe` → allowed immediately.
- `blocked` → denied immediately.
- `confirm` → prompts the user with Inquirer (`default: false`).

A denial returns a short message to the user and the tool never runs. Because
the decision happens in code, a model cannot talk its way past a `confirm`
tool - the user must approve it.

## Model provider

`OllamaProvider` (`src/core/models/ollama.ts`) talks to the Ollama HTTP API at
`http://localhost:11434` by default:

- `isRunning()` - probes `GET /api/tags`.
- `getModels()` - lists installed models.
- `generate(model, prompt)` - non-streaming `POST /api/generate`.

No cloud credentials or remote model endpoints are configured by default.

## Security boundaries

### Filesystem sandbox

`resolveSafePath()` in `src/tools/filesystem.ts` resolves the requested path
against the project root and rejects anything whose relative path starts with
`..` or is absolute. `search_code` walks only the project tree and skips
`node_modules` and `.git`.

### Web research hardening

`research_web_data` (`src/tools/data/research-web.ts`) treats the network as
untrusted:

- Only `http:` and `https:` URLs without embedded credentials are fetched.
- Literal private/reserved IPv4 and IPv6 ranges are rejected, as are
  `localhost`, `.local`, `.internal`, and `.test` hostnames.
- Hostnames are resolved with DNS and rejected unless **all** addresses are
  public (guards against DNS rebinding to private addresses).
- Redirects are followed manually (max 3) and revalidated at every hop.
- Downloads are capped at 1 MB and 15 seconds; extracted text is capped at
  2,500 characters per page.
- Only HTML/XHTML/plain-text responses are accepted.
- Collected page text is passed to the model inside `<research_sources>` and
  explicitly labeled as untrusted data, to reduce prompt-injection risk.

### Secrets

`SERPAPI_API_KEY`, `SERPAPI_MCP_DIR`, and `MELITIA_PYTHON` are read from the
environment. Keys are passed to the MCP subprocess environment and are never
written to disk by MELITIA.

## Extension points

- **New tool:** implement `ToolDefinition`, register it in `ToolRegistry`,
  assign a permission level.
- **New workspace:** add an entry to `WORKSPACES` and to the `WorkspaceMode`
  union.
- **New model backend:** implement the same `isRunning/getModels/generate`
  surface as `OllamaProvider` and inject it into the agent.

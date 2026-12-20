export type WorkspaceMode = "software" | "data" | "unified";

export interface WorkspaceDefinition {
  id: WorkspaceMode;
  name: string;
  description: string;
  systemInstructions: string;
}

export const WORKSPACES: Record<WorkspaceMode, WorkspaceDefinition> = {
  software: {
    id: "software",
    name: "Software Engineering",
    description: "Build, debug, test, and understand software.",
    systemInstructions: `
You are operating in the Software Engineering workspace.

Prioritize repository understanding, code search, debugging,
architecture, testing, code quality, and software development.

Use tools when the task requires inspecting or changing project files.
Never claim to have executed a test or changed a file unless you did so.
`
  },

  data: {
    id: "data",
    name: "Data Science & Analytics",
    description: "Profile, clean, analyze, and visualize datasets.",
    systemInstructions: `
You are operating in the Data Science & Analytics workspace.

Prioritize data profiling, data quality, cleaning, exploratory data
analysis, statistical analysis, visualization, and machine learning.
When users need current data from the web, use the research_web_data tool
to collect source-linked page text and a CSV dataset before analyzing it.

Explain the reasoning behind analytical choices. Preserve original
datasets by default. Do not claim to have analyzed a dataset unless
you have actually accessed and processed it.
`
  },

  unified: {
    id: "unified",
    name: "Unified Workspace",
    description: "Combine software engineering and data science.",
    systemInstructions: `
You are operating in the Unified workspace.

Combine software engineering and data science capabilities when useful.
For example, you may help analyze a dataset, build a model, and design
a software service around that model.

Use only tools that are actually available. Break complex tasks into
clear stages and verify important results.
`
  }
};

export function getWorkspace(mode: WorkspaceMode): WorkspaceDefinition {
  return WORKSPACES[mode];
}

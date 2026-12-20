export type ToolPermission =  | "safe"  | "confirm"  | "blocked";export interface ToolContext {  cwd: string;}export interface ToolDefinition<TInput = unknown> {  name: string;  description: string;  permission: ToolPermission;  execute(
    input: TInput,
    context: ToolContext
  ): Promise<string>;}
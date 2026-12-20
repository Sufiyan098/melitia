import { confirm } from "@inquirer/prompts";import type {
  ToolPermission
} from "./tool.js";export interface PermissionRequest {  tool: string;  permission: ToolPermission;  description: string;}export type PermissionResult =
  | "allow"
  | "deny";export class PermissionEngine {  async evaluate(
    request: PermissionRequest
  ): Promise<PermissionResult> {    if (request.permission === "safe") {
      return "allow";    }    if (request.permission === "blocked") {
      return "deny";    }    const approved = await confirm({
      message:
        `MELITIA wants to execute "${request.tool}". ${request.description} Continue?`,
      default: false
    });    return approved
      ? "allow"
      : "deny";  }}
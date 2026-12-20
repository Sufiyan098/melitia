import chalk from "chalk";
import { input, select } from "@inquirer/prompts";

import { MelitiaAgent } from "../core/agent/agent.js";
import { ToolRegistry } from "../core/agent/tool-registry.js";

import {
  WORKSPACES,
  type WorkspaceMode
} from "../core/workspaces/workspace.js";

async function selectWorkspace(): Promise<WorkspaceMode> {
  return await select<WorkspaceMode>({
    message: "Choose your MELITIA workspace:",
    choices: [
      {
        name: "Software Engineering",
        value: "software",
        description:
          "Build, debug, test, and understand software."
      },
      {
        name: "Data Science & Analytics",
        value: "data",
        description:
          "Profile, clean, analyze, and visualize datasets."
      },
      {
        name: "Unified Workspace",
        value: "unified",
        description:
          "Combine software engineering and data science."
      }
    ]
  });
}

export async function startRepl(
  model: string
): Promise<void> {
  process.on("SIGINT", () => {
    console.log();
    console.log(chalk.gray("Goodbye."));
    process.exit(0);
  });

  console.log();
  console.log(chalk.cyan.bold("MELITIA WORKSPACE SETUP"));
  console.log(
    chalk.gray(
      "Choose a workspace to customize your AI engineering experience."
    )
  );
  console.log();

  let currentWorkspace = await selectWorkspace();

  const agent = new MelitiaAgent({
    model,
    cwd: process.cwd()
  });

  agent.setWorkspace(currentWorkspace);

  const tools = new ToolRegistry();

  console.log();
  console.log(
    chalk.green("Active workspace: ") +
      chalk.bold(WORKSPACES[currentWorkspace].name)
  );
  console.log(
    chalk.gray("Model: ") + chalk.cyan(model)
  );
  console.log();

  console.log(
    chalk.gray(
      "Type /help for commands. Type /exit to quit."
    )
  );
  console.log();

  while (true) {
    try {
      const prompt = await input({
        message: chalk.cyan("melitia>")
      });

      const command = prompt.trim();

      if (!command) {
        continue;
      }

      // Exit MELITIA.
      if (command === "/exit") {
        console.log();
        console.log(chalk.gray("Goodbye."));
        break;
      }

      // Show available commands.
      if (command === "/help") {
        console.log();
        console.log(chalk.bold("MELITIA commands"));
        console.log();

        console.log(
          "  /help       Show available commands"
        );
        console.log(
          "  /workspace  View or change the workspace"
        );
        console.log(
          "  /tools      Show available tools"
        );
        console.log(
          "  /model      Show the current model"
        );
        console.log(
          "  /exit       Exit MELITIA"
        );

        console.log();
        continue;
      }

      // Display or change the active workspace.
      if (
        command === "/workspace" ||
        command === "/workspace list"
      ) {
        console.log();

        console.log(
          chalk.bold("Available workspaces")
        );
        console.log();

        for (const workspace of Object.values(
          WORKSPACES
        )) {
          const active =
            workspace.id === currentWorkspace;

          console.log(
            `${active ? chalk.green("●") : chalk.gray("○")} ${
              active
                ? chalk.green.bold(workspace.name)
                : workspace.name
            }`
          );

          console.log(
            `  ${chalk.gray(workspace.description)}`
          );
          console.log();
        }

        if (command === "/workspace list") {
          continue;
        }

        const changeWorkspace = await select({
          message: "Switch to a workspace?",
          choices: [
            {
              name: "Keep current workspace",
              value: "keep"
            },
            {
              name: "Software Engineering",
              value: "software"
            },
            {
              name: "Data Science & Analytics",
              value: "data"
            },
            {
              name: "Unified Workspace",
              value: "unified"
            }
          ]
        });

        if (changeWorkspace === "keep") {
          console.log(
            chalk.gray("Workspace unchanged.")
          );
          console.log();
          continue;
        }

        currentWorkspace =
          changeWorkspace as WorkspaceMode;

        agent.setWorkspace(currentWorkspace);

        console.log();
        console.log(
          chalk.green("Workspace switched to: ") +
            chalk.bold(
              WORKSPACES[currentWorkspace].name
            )
        );
        console.log();

        continue;
      }

      // List available tools.
      if (command === "/tools") {
        console.log();
        console.log(chalk.bold("Available tools"));
        console.log();

        for (const tool of tools.list()) {
          console.log(
            `  ${chalk.cyan(tool.name)}`
          );

          console.log(
            `    ${chalk.gray(tool.description)}`
          );

          console.log(
            `    permission: ${tool.permission}`
          );

          console.log();
        }

        continue;
      }

      // Show the active model.
      if (command === "/model") {
        console.log();
        console.log(
          `Model: ${chalk.cyan(model)}`
        );
        console.log();
        continue;
      }

      // Send the request to the agent.
      const response = await agent.ask(command);

      console.log();
      console.log(chalk.white(response));
      console.log();

    } catch (error) {
      if (
        error instanceof Error &&
        error.name === "ExitPromptError"
      ) {
        console.log();
        console.log(chalk.gray("Goodbye."));
        break;
      }

      console.error(
        chalk.red(
          error instanceof Error
            ? error.message
            : String(error)
        )
      );
    }
  }
}
#!/usr/bin/env node

import { Command } from "commander";
import chalk from "chalk";

import { modelsCommand } from "../commands/models.js";
import { OllamaProvider } from "../core/models/ollama.js";
import { startRepl } from "./repl.js";

const program = new Command();
function printBanner(): void {
  console.log();

  console.log(chalk.cyan.bold(`
███╗   ███╗███████╗██╗     ██╗████████╗██╗ █████╗
████╗ ████║██╔════╝██║     ██║╚══██╔══╝██║██╔══██╗
██╔████╔██║█████╗  ██║     ██║   ██║   ██║███████║
██║╚██╔╝██║██╔══╝  ██║     ██║   ██║   ██║██╔══██║
██║ ╚═╝ ██║███████╗███████╗██║   ██║   ██║██║  ██║
╚═╝     ╚═╝╚══════╝╚══════╝╚═╝   ╚═╝   ╚═╝╚═╝  ╚═╝
`));

  console.log(chalk.cyan.bold("       M E L I T I A"));
  console.log(chalk.gray("  Local-first AI Software Engineering Environment"));
  console.log(chalk.white("          Think. Specify. Build."));
  console.log();
  console.log(chalk.gray("  Created by ") + chalk.white.bold("Sufiyan Rajput"));
  console.log(chalk.gray("  Version 0.1.0"));
  console.log();
}

program
  .name("melitia")
  .description("MELITIA — Local-first AI software engineering environment")
  .version("0.1.0");

program
  .command("models")
  .description("List available Ollama models")
  .action(async () => {
    await modelsCommand();
  });

program
  .command("chat")
  .description("Start the interactive MELITIA assistant")
  .option("-m, --model <model>", "Ollama model to use", "granite4.1:3b")
  .action(async (options: { model: string }) => {
    await startRepl(options.model);
  });

program
  .command("status")
  .description("Check the Ollama connection and available models")
  .action(async () => {
    const ollama = new OllamaProvider();
    const connected = await ollama.isRunning();

    console.log();
    console.log(chalk.bold("MELITIA System Status"));
    console.log();

    console.log(
      `Ollama: ${
        connected
          ? chalk.green("Connected")
          : chalk.red("Disconnected")
      }`
    );

    if (!connected) {
      console.log(
        chalk.gray("Make sure Ollama is installed and running.")
      );
      console.log();
      return;
    }

    try {
      const models = await ollama.getModels();

      console.log(chalk.bold("Available models:"));

      if (models.length === 0) {
        console.log(chalk.yellow("No models found."));
      } else {
        for (const model of models) {
          console.log(`  ${chalk.cyan(model.name)}`);
        }
      }
    } catch (error) {
      console.error(
        chalk.red(
          error instanceof Error ? error.message : String(error)
        )
      );
    }

    console.log();
  });

program
  .command("logo")
  .description("Display the MELITIA banner")
  .action(() => {
    console.log();
    console.log(chalk.cyan.bold("M E L I T I A"));
    console.log(chalk.gray("Local-first AI engineering environment"));
    console.log(chalk.gray("Created by Sufiyan Rajput"));
    console.log();
  });
  const args = process.argv.slice(2);

if (args.length === 0) {
  printBanner();
  await startRepl("granite4.1:3b");
} else if (args[0] === "logo") {
  printBanner();
} else {
  await program.parseAsync();
}



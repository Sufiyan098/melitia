import chalk from "chalk";

import { OllamaProvider } from "../core/models/ollama.js";

export async function modelsCommand(): Promise<void> {
  const ollama = new OllamaProvider();

  const running = await ollama.isRunning();

  console.log();

  if (!running) {
    console.log(
      chalk.red("✗ Ollama is not running.")
    );

    console.log(
      chalk.gray(
        "Start Ollama and run this command again."
      )
    );

    console.log();

    return;
  }

  console.log(
    chalk.green("✓ Ollama connected")
  );

  const models = await ollama.getModels();

  console.log();

  if (models.length === 0) {
    console.log(
      chalk.yellow("No Ollama models found.")
    );

    return;
  }

  console.log(
    chalk.bold("Installed models:")
  );

  console.log();

  for (const model of models) {
    const size =
      model.size > 0
        ? `${(model.size / 1024 ** 3).toFixed(2)} GB`
        : "cloud";

    console.log(
      `  ${chalk.cyan(model.name)}  ${chalk.gray(size)}`
    );
  }

  console.log();
}
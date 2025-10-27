#!/usr/bin/env bun
import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';

const program = new Command();

program
  .name('unified-ai')
  .description('Unified multi-model AI CLI')
  .version('0.1.0');

program
  .command('chat')
  .argument('<prompt>', 'Your prompt')
  .option('-p, --provider <name>', 'Provider to use (gemini|claude)')
  .option('-s, --stream', 'Stream response')
  .option('-v, --verbose', 'Verbose output')
  .action(async (prompt, options) => {
    const spinner = ora('Processing...').start();

    try {
      // PoC implementation
      spinner.text = `Sending to ${options.provider || 'default provider'}...`;

      // Placeholder - will implement in next task
      const response = await sendToProvider(prompt, options);

      spinner.succeed('Complete');
      console.log(chalk.cyan(response));
    } catch (error: any) {
      spinner.fail('Error occurred');
      console.error(chalk.red(`Error: ${error.message}`));

      if (options.verbose) {
        console.error(error);
      }

      process.exit(1);
    }
  });

// Placeholder function
async function sendToProvider(prompt: string, options: any): Promise<string> {
  // Will implement with real providers
  return new Promise((resolve) => {
    setTimeout(() => resolve(`Response to: ${prompt}`), 1000);
  });
}

// Error handling for uncaught errors
process.on('uncaughtException', (error) => {
  console.error(chalk.red('Fatal error:'), error);
  process.exit(1);
});

process.on('unhandledRejection', (error) => {
  console.error(chalk.red('Unhandled promise rejection:'), error);
  process.exit(1);
});

program.parse();

import chalk from 'chalk';
import ora from 'ora';
import { GeminiProvider } from '../src/providers/gemini';
import { ClaudeProvider } from '../src/providers/claude';

async function demo() {
  console.log(chalk.bold.blue('\n🚀 Unified AI CLI - Proof of Concept\n'));

  // Test Gemini
  console.log(chalk.yellow('Testing Gemini Provider...'));
  const geminiSpinner = ora('Sending request to Gemini').start();

  const gemini = new GeminiProvider({
    apiKey: process.env.GEMINI_API_KEY!,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 100,
  });

  const geminiResponse = await gemini.send('Explain AI in one sentence');
  geminiSpinner.succeed('Gemini responded');
  console.log(chalk.cyan('Response:'), geminiResponse.content);
  console.log(
    chalk.gray(
      `Tokens: ${geminiResponse.tokens}, Cost: $${geminiResponse.cost.toFixed(6)}, Latency: ${geminiResponse.latency}ms\n`
    )
  );

  // Test Claude
  console.log(chalk.yellow('Testing Claude Provider...'));
  const claudeSpinner = ora('Sending request to Claude').start();

  const claude = new ClaudeProvider({
    apiKey: process.env.ANTHROPIC_API_KEY!,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 100,
  });

  const claudeResponse = await claude.send('Explain AI in one sentence');
  claudeSpinner.succeed('Claude responded');
  console.log(chalk.cyan('Response:'), claudeResponse.content);
  console.log(
    chalk.gray(
      `Tokens: ${claudeResponse.tokens}, Cost: $${claudeResponse.cost.toFixed(6)}, Latency: ${claudeResponse.latency}ms\n`
    )
  );

  // Test streaming
  console.log(chalk.yellow('Testing Streaming...'));
  console.log(chalk.cyan('Streaming from Gemini: '));

  for await (const chunk of gemini.stream('Count to 5 slowly')) {
    process.stdout.write(chalk.green(chunk));
  }

  console.log(chalk.bold.green('\n\n✅ PoC Complete! All features working.\n'));
}

demo().catch((error) => {
  console.error(chalk.red('Demo failed:'), error);
  process.exit(1);
});

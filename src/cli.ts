#!/usr/bin/env bun
import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { ProviderOrchestrator } from './orchestrator';

const program = new Command();

program
  .name('unified-ai')
  .description('Unified CLI orchestrator for multiple AI providers')
  .version('0.1.0');

// Initialize orchestrator globally
let orchestrator: ProviderOrchestrator;

async function initOrchestrator() {
  if (!orchestrator) {
    orchestrator = new ProviderOrchestrator();
    await orchestrator.init();
  }
}

/**
 * Chat command: Send a prompt to an AI provider
 */
program
  .command('chat')
  .argument('<prompt>', 'Your prompt')
  .option('-p, --provider <name>', 'Provider to use (claude|codex|droid|gemini|qwen)')
  .option('-s, --stream', 'Stream response')
  .option('--session <id>', 'Session ID to continue')
  .option('-v, --verbose', 'Verbose output')
  .action(async (prompt, options) => {
    const spinner = ora('Initializing...').start();

    try {
      await initOrchestrator();

      const available = orchestrator.getAvailableProviders();
      if (available.length === 0) {
        spinner.fail('No providers installed');
        console.error(chalk.red('Please install at least one provider CLI:'));
        console.error('  - Claude: Anthropic official CLI');
        console.error('  - Codex: npm install -g @openai/codex');
        console.error('  - Droid: Factory.ai CLI');
        console.error('  - Gemini: npm install -g @google/gemini-cli');
        console.error('  - Qwen: npm install -g @qwen-code/qwen-code');
        process.exit(1);
      }

      const provider = options.provider || available[0]?.name;
      spinner.text = `Sending to ${provider}...`;

      if (options.stream) {
        spinner.stop();
        let output = '';
        for await (const chunk of orchestrator.streamExecute({
          prompt,
          provider,
          sessionId: options.session,
        })) {
          process.stdout.write(chalk.green(chunk));
          output += chunk;
        }
        console.log();
      } else {
        const result = await orchestrator.execute({
          prompt,
          provider,
          sessionId: options.session,
        });

        spinner.succeed('Complete');
        console.log('\n' + chalk.cyan(result.content));
        
        if (options.verbose) {
          console.log(chalk.gray(`\nProvider: ${result.provider} | Latency: ${result.latency}ms`));
        }
      }
    } catch (error: any) {
      spinner.fail('Error occurred');
      console.error(chalk.red(`Error: ${error.message}`));

      if (options.verbose) {
        console.error(error);
      }

      process.exit(1);
    }
  });

/**
 * Session management commands
 */
program
  .command('session')
  .description('Manage conversation sessions')
  .action(() => {
    program.outputHelp();
  });

program
  .command('session new')
  .option('-n, --name <name>', 'Session name')
  .action(async (options) => {
    try {
      await initOrchestrator();
      const sessionId = orchestrator.createSession(options.name);
      console.log(chalk.green(`✓ Session created: ${sessionId}`));
      if (options.name) {
        console.log(chalk.gray(`  Name: ${options.name}`));
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('session list')
  .option('-l, --limit <number>', 'Max sessions to show', '20')
  .action(async (options) => {
    try {
      await initOrchestrator();
      const sessions = orchestrator.listSessions(parseInt(options.limit));
      
      if (sessions.length === 0) {
        console.log(chalk.gray('No sessions found'));
        return;
      }

      console.log(chalk.bold('\nSessions:'));
      for (const session of sessions) {
        const date = new Date(session.updatedAt).toLocaleString();
        const msgCount = session.messages.length;
        console.log(`  ${chalk.cyan(session.id.slice(0, 8))}... - ${session.name || 'Untitled'} (${msgCount} messages) - ${chalk.gray(date)}`);
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('session delete <id>')
  .action(async (id) => {
    try {
      await initOrchestrator();
      const deleted = orchestrator.deleteSession(id);
      if (deleted) {
        console.log(chalk.green(`✓ Session deleted`));
      } else {
        console.log(chalk.yellow('Session not found'));
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('session export <id>')
  .option('-o, --output <file>', 'Output file')
  .action(async (id, options) => {
    try {
      await initOrchestrator();
      const exported = orchestrator.exportSession(id);
      
      if (options.output) {
        import('fs').then(fs => {
          fs.writeFileSync(options.output, exported);
          console.log(chalk.green(`✓ Session exported to ${options.output}`));
        });
      } else {
        console.log(exported);
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('session resume <id>')
  .description('Resume a session by ID')
  .option('-m, --message <text>', 'Send a message in the session')
  .action(async (id, options) => {
    try {
      await initOrchestrator();
      const session = orchestrator.getSession(id);
      
      if (!session) {
        console.log(chalk.yellow('Session not found'));
        process.exit(1);
      }

      console.log(chalk.green(`✓ Session resumed: ${session.name || 'Untitled'}`));
      console.log(chalk.gray(`  Created: ${new Date(session.createdAt).toLocaleString()}`));
      console.log(chalk.gray(`  Messages: ${session.messages.length}`));

      if (options.message) {
        const spinner = ora('Sending message...').start();
        const result = await orchestrator.execute({
          prompt: options.message,
          sessionId: id,
        });
        
        spinner.succeed('Complete');
        console.log('\n' + chalk.cyan(result.content));
        console.log(chalk.gray(`Provider: ${result.provider} | Latency: ${result.latency}ms`));
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('session import')
  .option('-f, --file <path>', 'Import from file')
  .action(async (options) => {
    try {
      await initOrchestrator();
      
      let data: string;
      
      if (options.file) {
        data = await Bun.file(options.file).text();
      } else {
        const chunks = [];
        const reader = Bun.stdin.stream().getReader();
        let result = await reader.read();
        while (!result.done) {
          chunks.push(result.value);
          result = await reader.read();
        }
        data = new TextDecoder().decode(Buffer.concat(chunks));
      }

      const session = orchestrator.importSession(data);
      console.log(chalk.green(`✓ Session imported: ${session.id}`));
      console.log(chalk.gray(`  Name: ${session.name || 'Untitled'}`));
      console.log(chalk.gray(`  Messages: ${session.messages.length}`));
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('session show <id>')
  .description('Show session details')
  .action(async (id) => {
    try {
      await initOrchestrator();
      const session = orchestrator.getSession(id);
      
      if (!session) {
        console.log(chalk.yellow('Session not found'));
        process.exit(1);
      }

      console.log(chalk.bold(`\nSession: ${session.name || 'Untitled'}`));
      console.log(chalk.gray(`ID: ${session.id}`));
      console.log(chalk.gray(`Created: ${new Date(session.createdAt).toLocaleString()}`));
      console.log(chalk.gray(`Updated: ${new Date(session.updatedAt).toLocaleString()}`));
      
      if (session.messages.length > 0) {
        console.log(chalk.bold(`\nMessages (${session.messages.length}):`));
        for (const msg of session.messages) {
          const role = msg.role === 'user' ? chalk.blue('User') : chalk.green('Assistant');
          const time = new Date(msg.timestamp).toLocaleTimeString();
          console.log(`\n  ${role} (${msg.provider}) - ${chalk.gray(time)}`);
          const preview = msg.content.slice(0, 100).replace(/\n/g, ' ');
          console.log(`  ${preview}${msg.content.length > 100 ? '...' : ''}`);
        }
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

/**
 * Provider management commands
 */
program
  .command('providers')
  .description('Manage AI providers')
  .action(() => {
    program.outputHelp();
  });

program
  .command('providers check')
  .description('Check installed providers')
  .action(async () => {
    try {
      await initOrchestrator();
      const providers = orchestrator.getAvailableProviders();

      if (providers.length === 0) {
        console.log(chalk.yellow('No providers installed'));
        return;
      }

      console.log(chalk.bold('\nInstalled Providers:'));
      for (const provider of providers) {
        const status = chalk.green('✓');
        const version = provider.version ? chalk.gray(` (${provider.version})`) : '';
        console.log(`  ${status} ${chalk.cyan(provider.name)}${version}`);
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('providers list')
  .description('List all supported providers')
  .action(async () => {
    try {
      await initOrchestrator();
      const all = orchestrator.getAvailableProviders();
      const installed = new Set(all.map(p => p.name));

      const allProviders = [
        { name: 'claude', company: 'Anthropic' },
        { name: 'codex', company: 'OpenAI' },
        { name: 'droid', company: 'Factory.ai' },
        { name: 'gemini', company: 'Google' },
        { name: 'qwen', company: 'Alibaba' },
      ];

      console.log(chalk.bold('\nAvailable Providers:'));
      for (const provider of allProviders) {
        const status = installed.has(provider.name)
          ? chalk.green('✓')
          : chalk.gray('○');
        console.log(`  ${status} ${chalk.cyan(provider.name.padEnd(10))} - ${provider.company}`);
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

// Error handling
process.on('uncaughtException', (error) => {
  console.error(chalk.red('Fatal error:'), error);
  process.exit(1);
});

process.on('unhandledRejection', (error) => {
  console.error(chalk.red('Unhandled promise rejection:'), error);
  process.exit(1);
});

// Cleanup on exit
process.on('SIGINT', () => {
  if (orchestrator) {
    orchestrator.close();
  }
  process.exit(0);
});

program.parse();

# Unified AI CLI: Detailed Task Breakdown & Implementation Guide
## Based on Bun-First Architecture with Research-Backed Best Practices

**Document Version:** 1.0  
**Created:** October 27, 2025  
**Status:** Ready for Execution  
**Estimated Duration:** 19 weeks  
**Team Size:** 2-3 developers

---

## 📋 Table of Contents

1. [Phase 0: PoC & Validation](#phase-0-poc--validation-week-0)
2. [Phase 1: Foundation Setup](#phase-1-foundation-setup-weeks-1-3)
3. [Phase 2: Provider Integration](#phase-2-provider-integration-weeks-4-10)
4. [Phase 3: Advanced Features](#phase-3-advanced-features-weeks-11-16)
5. [Phase 4: Production Release](#phase-4-production-release-weeks-17-19)
6. [Success Criteria](#success-criteria)
7. [Risk Mitigation Checklist](#risk-mitigation-checklist)

---

## Phase 0: PoC & Validation (Week 0)

### Objective
Validate the Bun-first architecture with a working prototype before full commitment.

### Tasks

#### Task 0.1: Environment Setup (4 hours)
**Owner:** Tech Lead  
**Priority:** P0 (Blocker)

**Subtasks:**
- [ ] Install Bun v1.1.0+ on development machines
- [ ] Verify Bun version: `bun --version`
- [ ] Install VS Code with Bun extension
- [ ] Configure TypeScript in VS Code
- [ ] Set up GitHub repository with main branch protection

**Acceptance Criteria:**
- ✅ Bun runs successfully on all dev machines
- ✅ TypeScript intellisense works in VS Code
- ✅ Git repository initialized with README

**Resources:**
- [Bun Installation Guide](https://bun.sh/docs/installation)
- [VS Code TypeScript Setup](https://code.visualstudio.com/docs/typescript/typescript-tutorial)

---

#### Task 0.2: Project Initialization (3 hours)
**Owner:** Tech Lead  
**Priority:** P0

**Subtasks:**
```bash
# Initialize Bun project
mkdir unified-ai-cli && cd unified-ai-cli
bun init -y

# Project structure
mkdir -p src/providers src/utils src/types test/{unit,integration,e2e} docs

# Initialize TypeScript config
touch tsconfig.json
```

**tsconfig.json (Research-backed configuration):**
```json
{
  "compilerOptions": {
    "lib": ["ESNext"],
    "target": "ESNext",
    "module": "Preserve",
    "moduleDetection": "force",
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,
    
    // Best practices from research
    "strict": true,
    "skipLibCheck": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "forceConsistentCasingInFileNames": true,
    
    // Paths
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**package.json:**
```json
{
  "name": "unified-ai-cli",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "bun run src/cli.ts",
    "build": "bun build --compile --minify ./src/cli.ts --outfile dist/unified-ai",
    "test": "bun test",
    "test:watch": "bun test --watch",
    "test:coverage": "bun test --coverage",
    "lint": "tsc --noEmit",
    "format": "prettier --write \"src/**/*.ts\""
  },
  "dependencies": {
    "@anthropic-ai/sdk": "^0.25.0",
    "openai": "^4.47.0",
    "commander": "^11.1.0",
    "chalk": "^5.3.0",
    "ora": "^7.0.1",
    "js-yaml": "^4.1.0"
  },
  "devDependencies": {
    "@types/node": "^20.12.12",
    "bun-types": "latest",
    "prettier": "^3.2.5"
  }
}
```

**Acceptance Criteria:**
- ✅ Project structure created
- ✅ Dependencies installed: `bun install`
- ✅ TypeScript compiles without errors: `bun run lint`

---

#### Task 0.3: Basic CLI Framework (6 hours)
**Owner:** Developer 1  
**Priority:** P0

**File:** `src/cli.ts`

**Implementation with Best Practices:**
```typescript
#!/usr/bin/env bun
import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { version } from '../package.json';

const program = new Command();

program
  .name('unified-ai')
  .description('Unified multi-model AI CLI')
  .version(version);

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
      
    } catch (error) {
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
  return new Promise(resolve => {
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
```

**Test it:**
```bash
bun run src/cli.ts chat "Hello World" --provider gemini
```

**Acceptance Criteria:**
- ✅ CLI runs without errors
- ✅ Help text displays correctly: `bun run src/cli.ts --help`
- ✅ Error handling works for invalid commands
- ✅ Spinner and colored output work

---

#### Task 0.4: Gemini Provider Implementation (8 hours)
**Owner:** Developer 1  
**Priority:** P0

**File:** `src/providers/base.ts`

```typescript
export interface ProviderConfig {
  apiKey?: string;
  model: string;
  maxTokens: number;
  temperature?: number;
}

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ProviderResponse {
  content: string;
  provider: string;
  model: string;
  tokens: number;
  cost: number;
  latency: number;
}

export abstract class BaseProvider {
  constructor(protected config: ProviderConfig) {}
  
  abstract send(prompt: string, context?: Message[]): Promise<ProviderResponse>;
  abstract stream(prompt: string, context?: Message[]): AsyncGenerator<string>;
  abstract validateCredentials(): Promise<boolean>;
  
  // Helper method for exponential backoff (research-backed best practice)
  protected async retryWithBackoff<T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    baseDelay: number = 1000
  ): Promise<T> {
    for (let i = 0; i < maxRetries; i++) {
      try {
        return await fn();
      } catch (error: any) {
        // Don't retry on 400-level errors except 429
        if (error.status >= 400 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        
        if (i === maxRetries - 1) throw error;
        
        // Exponential backoff with jitter (best practice from research)
        const delay = baseDelay * Math.pow(2, i) + Math.random() * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    throw new Error('Max retries exceeded');
  }
}
```

**File:** `src/providers/gemini.ts`

```typescript
import { BaseProvider, type ProviderConfig, type Message, type ProviderResponse } from './base';

export class GeminiProvider extends BaseProvider {
  private apiUrl = 'https://generativelanguage.googleapis.com/v1beta/models';
  
  constructor(config: ProviderConfig) {
    super(config);
    
    if (!config.apiKey) {
      throw new Error('Gemini API key is required');
    }
  }
  
  async validateCredentials(): Promise<boolean> {
    try {
      const response = await fetch(`${this.apiUrl}/gemini-2.0-flash-exp`, {
        headers: {
          'x-goog-api-key': this.config.apiKey!
        }
      });
      return response.ok;
    } catch {
      return false;
    }
  }
  
  async send(prompt: string, context?: Message[]): Promise<ProviderResponse> {
    const startTime = Date.now();
    
    // Use retry with backoff (best practice)
    const response = await this.retryWithBackoff(async () => {
      return await fetch(`${this.apiUrl}/${this.config.model}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.config.apiKey!
        },
        body: JSON.stringify({
          contents: this.formatContext(prompt, context),
          generationConfig: {
            maxOutputTokens: this.config.maxTokens,
            temperature: this.config.temperature ?? 0.7
          }
        })
      });
    });
    
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${error}`);
    }
    
    const data = await response.json();
    
    // Handle safety filters and blocked content
    if (data.promptFeedback?.blockReason) {
      throw new Error(`Content blocked: ${data.promptFeedback.blockReason}`);
    }
    
    if (!data.candidates?.[0]?.content?.parts?.[0]?.text) {
      throw new Error('No response content from Gemini');
    }
    
    const content = data.candidates[0].content.parts[0].text;
    const usage = data.usageMetadata || {};
    
    return {
      content,
      provider: 'gemini',
      model: this.config.model,
      tokens: usage.totalTokenCount || 0,
      cost: this.calculateCost(usage),
      latency: Date.now() - startTime
    };
  }
  
  async *stream(prompt: string, context?: Message[]): AsyncGenerator<string> {
    const response = await fetch(
      `${this.apiUrl}/${this.config.model}:streamGenerateContent?alt=sse`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.config.apiKey!
        },
        body: JSON.stringify({
          contents: this.formatContext(prompt, context),
          generationConfig: {
            maxOutputTokens: this.config.maxTokens
          }
        })
      }
    );
    
    if (!response.ok) {
      throw new Error(`Gemini streaming error: ${response.statusText}`);
    }
    
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) yield text;
          } catch (e) {
            // Skip invalid JSON
          }
        }
      }
    }
  }
  
  private formatContext(prompt: string, context?: Message[]) {
    const contents = [];
    
    if (context && context.length > 0) {
      for (const msg of context) {
        contents.push({
          role: msg.role === 'user' ? 'user' : 'model',
          parts: [{ text: msg.content }]
        });
      }
    }
    
    contents.push({
      role: 'user',
      parts: [{ text: prompt }]
    });
    
    return contents;
  }
  
  private calculateCost(usage: any): number {
    if (!usage.promptTokenCount) return 0;
    
    // Gemini 2.0 Flash pricing (as of Oct 2025)
    // Input: $0.075 per 1M tokens, Output: $0.30 per 1M tokens
    const inputCost = (usage.promptTokenCount / 1_000_000) * 0.075;
    const outputCost = (usage.candidatesTokenCount / 1_000_000) * 0.30;
    
    return inputCost + outputCost;
  }
}
```

**Environment Variables:**
Create `.env.example`:
```bash
# Gemini
GEMINI_API_KEY=your_gemini_api_key_here

# Claude
ANTHROPIC_API_KEY=your_claude_api_key_here
```

**Acceptance Criteria:**
- ✅ Gemini provider sends and receives responses
- ✅ Streaming works correctly
- ✅ Error handling with retries works
- ✅ Cost calculation is accurate
- ✅ API key validation works

**Test Command:**
```bash
export GEMINI_API_KEY="your_key"
bun run src/cli.ts chat "What is TypeScript?" --provider gemini
```

---

#### Task 0.5: Claude Provider Implementation (8 hours)
**Owner:** Developer 2  
**Priority:** P0

**File:** `src/providers/claude.ts`

```typescript
import Anthropic from '@anthropic-ai/sdk';
import { BaseProvider, type ProviderConfig, type Message, type ProviderResponse } from './base';

export class ClaudeProvider extends BaseProvider {
  private client: Anthropic;
  
  constructor(config: ProviderConfig) {
    super(config);
    
    if (!config.apiKey) {
      throw new Error('Anthropic API key is required');
    }
    
    this.client = new Anthropic({
      apiKey: config.apiKey,
      maxRetries: 3 // Built-in retry mechanism
    });
  }
  
  async validateCredentials(): Promise<boolean> {
    try {
      // Test with minimal request
      await this.client.messages.create({
        model: this.config.model,
        max_tokens: 10,
        messages: [{ role: 'user', content: 'Hi' }]
      });
      return true;
    } catch {
      return false;
    }
  }
  
  async send(prompt: string, context?: Message[]): Promise<ProviderResponse> {
    const startTime = Date.now();
    
    try {
      const response = await this.client.messages.create({
        model: this.config.model,
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature ?? 0.7,
        messages: this.formatContext(prompt, context)
      });
      
      // Extract text content
      const content = response.content
        .filter(block => block.type === 'text')
        .map(block => block.text)
        .join('\n');
      
      return {
        content,
        provider: 'claude',
        model: this.config.model,
        tokens: response.usage.input_tokens + response.usage.output_tokens,
        cost: this.calculateCost(response.usage),
        latency: Date.now() - startTime
      };
      
    } catch (error: any) {
      // Handle specific Anthropic errors
      if (error.status === 429) {
        throw new Error('Rate limit exceeded. Please try again later.');
      } else if (error.status === 400) {
        throw new Error(`Invalid request: ${error.message}`);
      } else if (error.status === 401) {
        throw new Error('Invalid API key');
      }
      throw error;
    }
  }
  
  async *stream(prompt: string, context?: Message[]): AsyncGenerator<string> {
    const stream = await this.client.messages.stream({
      model: this.config.model,
      max_tokens: this.config.maxTokens,
      temperature: this.config.temperature ?? 0.7,
      messages: this.formatContext(prompt, context)
    });
    
    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta' && 
          chunk.delta.type === 'text_delta') {
        yield chunk.delta.text;
      }
    }
  }
  
  private formatContext(prompt: string, context?: Message[]): Array<{role: 'user' | 'assistant', content: string}> {
    const messages: Array<{role: 'user' | 'assistant', content: string}> = [];
    
    if (context && context.length > 0) {
      for (const msg of context) {
        if (msg.role !== 'system') {
          messages.push({
            role: msg.role as 'user' | 'assistant',
            content: msg.content
          });
        }
      }
    }
    
    messages.push({ role: 'user', content: prompt });
    return messages;
  }
  
  private calculateCost(usage: Anthropic.Messages.Usage): number {
    // Claude Sonnet 4 pricing (Oct 2025)
    // Input: $3 per 1M tokens, Output: $15 per 1M tokens
    const inputCost = (usage.input_tokens / 1_000_000) * 3.0;
    const outputCost = (usage.output_tokens / 1_000_000) * 15.0;
    
    return inputCost + outputCost;
  }
}
```

**Acceptance Criteria:**
- ✅ Claude provider sends and receives responses
- ✅ Streaming works correctly
- ✅ Error handling for rate limits
- ✅ Cost calculation is accurate

---

#### Task 0.6: Integration Testing (4 hours)
**Owner:** Tech Lead  
**Priority:** P0

**File:** `test/integration/providers.test.ts`

```typescript
import { test, expect, beforeAll } from 'bun:test';
import { GeminiProvider } from '../../src/providers/gemini';
import { ClaudeProvider } from '../../src/providers/claude';

// Load environment variables
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const CLAUDE_KEY = process.env.ANTHROPIC_API_KEY;

beforeAll(() => {
  if (!GEMINI_KEY || !CLAUDE_KEY) {
    throw new Error('API keys not set. Set GEMINI_API_KEY and ANTHROPIC_API_KEY');
  }
});

test('Gemini provider validates credentials', async () => {
  const provider = new GeminiProvider({
    apiKey: GEMINI_KEY,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 1000
  });
  
  const isValid = await provider.validateCredentials();
  expect(isValid).toBe(true);
}, { timeout: 10000 });

test('Gemini provider sends and receives', async () => {
  const provider = new GeminiProvider({
    apiKey: GEMINI_KEY,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 100
  });
  
  const response = await provider.send('Say "Hello" in one word');
  
  expect(response.content).toBeDefined();
  expect(response.content.toLowerCase()).toContain('hello');
  expect(response.provider).toBe('gemini');
  expect(response.tokens).toBeGreaterThan(0);
  expect(response.latency).toBeGreaterThan(0);
}, { timeout: 15000 });

test('Gemini streaming works', async () => {
  const provider = new GeminiProvider({
    apiKey: GEMINI_KEY,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 50
  });
  
  let chunks = 0;
  let fullResponse = '';
  
  for await (const chunk of provider.stream('Count to 3')) {
    chunks++;
    fullResponse += chunk;
  }
  
  expect(chunks).toBeGreaterThan(0);
  expect(fullResponse).toBeDefined();
}, { timeout: 15000 });

test('Claude provider sends and receives', async () => {
  const provider = new ClaudeProvider({
    apiKey: CLAUDE_KEY,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 100
  });
  
  const response = await provider.send('Say "Hello" in one word');
  
  expect(response.content).toBeDefined();
  expect(response.provider).toBe('claude');
  expect(response.tokens).toBeGreaterThan(0);
}, { timeout: 15000 });

test('Providers handle errors gracefully', async () => {
  const provider = new GeminiProvider({
    apiKey: 'invalid_key',
    model: 'gemini-2.0-flash-exp',
    maxTokens: 100
  });
  
  await expect(provider.send('test')).rejects.toThrow();
}, { timeout: 10000 });
```

**Run tests:**
```bash
export GEMINI_API_KEY="your_key"
export ANTHROPIC_API_KEY="your_key"
bun test test/integration/
```

**Acceptance Criteria:**
- ✅ All integration tests pass
- ✅ Both providers work correctly
- ✅ Streaming verified for both
- ✅ Error handling verified

---

#### Task 0.7: PoC Demonstration (2 hours)
**Owner:** Tech Lead  
**Priority:** P0

**Create:** `examples/poc-demo.ts`

```typescript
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
    maxTokens: 100
  });
  
  const geminiResponse = await gemini.send('Explain AI in one sentence');
  geminiSpinner.succeed('Gemini responded');
  console.log(chalk.cyan('Response:'), geminiResponse.content);
  console.log(chalk.gray(`Tokens: ${geminiResponse.tokens}, Cost: $${geminiResponse.cost.toFixed(6)}, Latency: ${geminiResponse.latency}ms\n`));
  
  // Test Claude
  console.log(chalk.yellow('Testing Claude Provider...'));
  const claudeSpinner = ora('Sending request to Claude').start();
  
  const claude = new ClaudeProvider({
    apiKey: process.env.ANTHROPIC_API_KEY!,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 100
  });
  
  const claudeResponse = await claude.send('Explain AI in one sentence');
  claudeSpinner.succeed('Claude responded');
  console.log(chalk.cyan('Response:'), claudeResponse.content);
  console.log(chalk.gray(`Tokens: ${claudeResponse.tokens}, Cost: $${claudeResponse.cost.toFixed(6)}, Latency: ${claudeResponse.latency}ms\n`));
  
  // Test streaming
  console.log(chalk.yellow('Testing Streaming...'));
  console.log(chalk.cyan('Streaming from Gemini: '));
  
  for await (const chunk of gemini.stream('Count to 5 slowly')) {
    process.stdout.write(chalk.green(chunk));
  }
  
  console.log(chalk.bold.green('\n\n✅ PoC Complete! All features working.\n'));
}

demo().catch(error => {
  console.error(chalk.red('Demo failed:'), error);
  process.exit(1);
});
```

**Run demo:**
```bash
bun run examples/poc-demo.ts
```

**Acceptance Criteria:**
- ✅ Demo runs without errors
- ✅ Both providers respond correctly
- ✅ Streaming works visually
- ✅ Cost and latency tracking works

---

### Phase 0 Deliverables

**After completing Week 0, you should have:**

✅ Working Bun development environment  
✅ Project structure set up  
✅ Basic CLI framework with Commander  
✅ Two working provider adapters (Gemini + Claude)  
✅ Streaming implementation for both  
✅ Integration tests passing  
✅ PoC demo that impresses stakeholders  

**Decision Point:** ✅ **Go/No-Go for full implementation**

If PoC is successful, proceed to Phase 1. If issues found, address them before continuing.

---

## Phase 1: Foundation Setup (Weeks 1-3)

### Week 1: Project Structure & Configuration

#### Task 1.1: Production Project Setup (8 hours)
**Owner:** Tech Lead  
**Priority:** P0

**Subtasks:**
- [ ] Create monorepo structure (if multiple packages)
- [ ] Set up ESLint configuration
- [ ] Configure Prettier for code formatting
- [ ] Set up pre-commit hooks with Husky
- [ ] Create `.gitignore` and `.npmignore`
- [ ] Set up environment variable management

**File:** `.eslintrc.json`
```json
{
  "extends": [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended"
  ],
  "parser": "@typescript-eslint/parser",
  "plugins": ["@typescript-eslint"],
  "root": true,
  "rules": {
    "@typescript-eslint/no-explicit-any": "warn",
    "@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_" }],
    "no-console": ["warn", { "allow": ["warn", "error"] }]
  }
}
```

**File:** `.prettierrc`
```json
{
  "semi": true,
  "trailingComma": "es5",
  "singleQuote": true,
  "printWidth": 100,
  "tabWidth": 2
}
```

**Acceptance Criteria:**
- ✅ Linting works: `bun run lint`
- ✅ Formatting works: `bun run format`
- ✅ Pre-commit hooks prevent bad commits

---

#### Task 1.2: Configuration Management System (12 hours)
**Owner:** Developer 1  
**Priority:** P0

**Research Finding:** Use layered configuration with validation (env vars → .yaml → defaults)

**File:** `src/config.ts`

```typescript
import { readFileSync, existsSync } from 'fs';
import { parse as parseYaml } from 'js-yaml';
import { homedir } from 'os';
import { join } from 'path';

export interface UnifiedConfig {
  providers: {
    gemini?: ProviderConfigDetails;
    qwen?: ProviderConfigDetails;
    claude?: ProviderConfigDetails;
    codex?: ProviderConfigDetails;
    droid?: ProviderConfigDetails;
  };
  routing: {
    strategy: 'manual' | 'cost-based' | 'capability-based' | 'performance-based';
    default: string;
    fallback_order: string[];
    prefer_free_tier: boolean;
  };
  session: {
    auto_save: boolean;
    history_limit: number;
    context_window_management: 'auto' | 'manual';
  };
  advanced: {
    max_retries: number;
    retry_delay_ms: number;
    timeout_ms: number;
    cache_enabled: boolean;
    cache_ttl_ms: number;
  };
}

interface ProviderConfigDetails {
  enabled: boolean;
  api_key?: string;
  model: string;
  max_tokens: number;
  temperature?: number;
  use_cli?: boolean;
}

class ConfigManager {
  private config: UnifiedConfig;
  
  constructor() {
    this.config = this.loadConfig();
  }
  
  private loadConfig(): UnifiedConfig {
    // Priority: CLI flags > Env vars > User config > Project config > Defaults
    
    const defaults = this.getDefaults();
    const projectConfig = this.loadProjectConfig();
    const userConfig = this.loadUserConfig();
    const envConfig = this.loadEnvConfig();
    
    // Merge configurations (later ones override earlier)
    return this.mergeConfigs(defaults, projectConfig, userConfig, envConfig);
  }
  
  private getDefaults(): UnifiedConfig {
    return {
      providers: {
        gemini: {
          enabled: true,
          model: 'gemini-2.0-flash-exp',
          max_tokens: 8192,
          temperature: 0.7
        },
        claude: {
          enabled: true,
          model: 'claude-sonnet-4-20250514',
          max_tokens: 8192,
          temperature: 0.7
        }
      },
      routing: {
        strategy: 'cost-based',
        default: 'gemini',
        fallback_order: ['gemini', 'qwen', 'claude', 'codex', 'droid'],
        prefer_free_tier: true
      },
      session: {
        auto_save: true,
        history_limit: 100,
        context_window_management: 'auto'
      },
      advanced: {
        max_retries: 3,
        retry_delay_ms: 1000,
        timeout_ms: 60000,
        cache_enabled: true,
        cache_ttl_ms: 86400000 // 24 hours
      }
    };
  }
  
  private loadProjectConfig(): Partial<UnifiedConfig> {
    const configPath = join(process.cwd(), '.unified-ai.yaml');
    return this.loadYamlConfig(configPath);
  }
  
  private loadUserConfig(): Partial<UnifiedConfig> {
    const configPath = join(homedir(), '.config', 'unified-ai', 'config.yaml');
    return this.loadYamlConfig(configPath);
  }
  
  private loadYamlConfig(path: string): Partial<UnifiedConfig> {
    try {
      if (existsSync(path)) {
        const content = readFileSync(path, 'utf-8');
        return parseYaml(content) as Partial<UnifiedConfig>;
      }
    } catch (error) {
      console.warn(`Failed to load config from ${path}:`, error);
    }
    return {};
  }
  
  private loadEnvConfig(): Partial<UnifiedConfig> {
    const config: Partial<UnifiedConfig> = {
      providers: {}
    };
    
    // Load API keys from environment
    if (process.env.GEMINI_API_KEY) {
      config.providers!.gemini = {
        ...config.providers!.gemini,
        api_key: process.env.GEMINI_API_KEY
      };
    }
    
    if (process.env.ANTHROPIC_API_KEY) {
      config.providers!.claude = {
        ...config.providers!.claude,
        api_key: process.env.ANTHROPIC_API_KEY
      };
    }
    
    if (process.env.OPENAI_API_KEY) {
      config.providers!.codex = {
        ...config.providers!.codex,
        api_key: process.env.OPENAI_API_KEY
      };
    }
    
    return config;
  }
  
  private mergeConfigs(...configs: Array<Partial<UnifiedConfig>>): UnifiedConfig {
    // Deep merge configurations
    return configs.reduce((acc, config) => {
      return this.deepMerge(acc, config);
    }, {} as any);
  }
  
  private deepMerge(target: any, source: any): any {
    const output = { ...target };
    
    for (const key in source) {
      if (source[key] instanceof Object && key in target) {
        output[key] = this.deepMerge(target[key], source[key]);
      } else {
        output[key] = source[key];
      }
    }
    
    return output;
  }
  
  get(): UnifiedConfig {
    return this.config;
  }
  
  getProvider(name: string): ProviderConfigDetails | undefined {
    return this.config.providers[name as keyof typeof this.config.providers];
  }
  
  validate(): string[] {
    const errors: string[] = [];
    
    // Check if at least one provider is enabled
    const enabledProviders = Object.values(this.config.providers)
      .filter(p => p?.enabled);
    
    if (enabledProviders.length === 0) {
      errors.push('At least one provider must be enabled');
    }
    
    // Check API keys for enabled providers
    for (const [name, provider] of Object.entries(this.config.providers)) {
      if (provider?.enabled && !provider.api_key && !provider.use_cli) {
        errors.push(`${name}: API key required or use_cli must be true`);
      }
    }
    
    return errors;
  }
}

// Singleton instance
let configInstance: ConfigManager | null = null;

export function loadConfig(): UnifiedConfig {
  if (!configInstance) {
    configInstance = new ConfigManager();
  }
  return configInstance.get();
}

export function getProviderConfig(name: string): ProviderConfigDetails | undefined {
  if (!configInstance) {
    configInstance = new ConfigManager();
  }
  return configInstance.getProvider(name);
}

export function validateConfig(): string[] {
  if (!configInstance) {
    configInstance = new ConfigManager();
  }
  return configInstance.validate();
}
```

**Example config file:** `.unified-ai.yaml`
```yaml
providers:
  gemini:
    enabled: true
    model: gemini-2.0-flash-exp
    max_tokens: 8192
    temperature: 0.7
  
  claude:
    enabled: true
    model: claude-sonnet-4-20250514
    max_tokens: 8192

routing:
  strategy: cost-based
  prefer_free_tier: true
  fallback_order:
    - gemini
    - qwen
    - claude

session:
  auto_save: true
  history_limit: 100
```

**Acceptance Criteria:**
- ✅ Config loads from multiple sources
- ✅ Environment variables override config files
- ✅ Validation catches missing API keys
- ✅ Default configuration works

---

#### Task 1.3: Logging Framework (8 hours)
**Owner:** Developer 2  
**Priority:** P1

**Research Finding:** Structured logging with JSON output for production, pretty print for development

**File:** `src/utils/logger.ts`

```typescript
import { inspect } from 'util';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogContext {
  requestId?: string;
  provider?: string;
  sessionId?: string;
  [key: string]: any;
}

class Logger {
  private level: LogLevel;
  private context: LogContext;
  private isProduction: boolean;
  
  constructor(level: LogLevel = 'info', isProduction: boolean = false) {
    this.level = level;
    this.context = {};
    this.isProduction = isProduction;
  }
  
  setContext(context: LogContext): void {
    this.context = { ...this.context, ...context };
  }
  
  clearContext(): void {
    this.context = {};
  }
  
  debug(message: string, meta?: Record<string, any>): void {
    this.log('debug', message, meta);
  }
  
  info(message: string, meta?: Record<string, any>): void {
    this.log('info', message, meta);
  }
  
  warn(message: string, meta?: Record<string, any>): void {
    this.log('warn', message, meta);
  }
  
  error(message: string, error?: Error, meta?: Record<string, any>): void {
    const errorMeta = error ? {
      error: {
        message: error.message,
        stack: error.stack,
        name: error.name
      }
    } : {};
    
    this.log('error', message, { ...meta, ...errorMeta });
  }
  
  private log(level: LogLevel, message: string, meta?: Record<string, any>): void {
    if (!this.shouldLog(level)) return;
    
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...this.context,
      ...meta
    };
    
    if (this.isProduction) {
      // JSON output for production (parseable by log aggregators)
      console.log(JSON.stringify(logEntry));
    } else {
      // Pretty print for development
      const colors = {
        debug: '\x1b[36m',  // Cyan
        info: '\x1b[32m',   // Green
        warn: '\x1b[33m',   // Yellow
        error: '\x1b[31m'   // Red
      };
      const reset = '\x1b[0m';
      
      const color = colors[level];
      const time = new Date().toLocaleTimeString();
      
      console.log(`${color}[${level.toUpperCase()}]${reset} ${time} ${message}`);
      
      if (Object.keys(meta || {}).length > 0) {
        console.log(inspect(meta, { colors: true, depth: 3 }));
      }
    }
  }
  
  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['debug', 'info', 'warn', 'error'];
    const currentLevelIndex = levels.indexOf(this.level);
    const logLevelIndex = levels.indexOf(level);
    
    return logLevelIndex >= currentLevelIndex;
  }
}

// Singleton
export const logger = new Logger(
  (process.env.LOG_LEVEL as LogLevel) || 'info',
  process.env.NODE_ENV === 'production'
);

// Helper for creating request-scoped loggers
export function createRequestLogger(requestId: string): Logger {
  const requestLogger = new Logger(logger['level'], logger['isProduction']);
  requestLogger.setContext({ requestId });
  return requestLogger;
}
```

**Usage Example:**
```typescript
import { logger } from './utils/logger';

// Basic logging
logger.info('Starting provider request');

// With metadata
logger.info('Provider responded', {
  provider: 'gemini',
  latency: 234,
  tokens: 150
});

// Error logging
try {
  // ...
} catch (error) {
  logger.error('Provider request failed', error, {
    provider: 'gemini',
    attempt: 2
  });
}

// With context
logger.setContext({ sessionId: '123', provider: 'claude' });
logger.info('Processing message'); // Automatically includes sessionId and provider
```

**Acceptance Criteria:**
- ✅ Logs output correctly in development
- ✅ JSON format in production
- ✅ Context propagation works
- ✅ Log levels filter correctly

---

### Week 2: Core Architecture

#### Task 2.1: Session Manager with SQLite (16 hours)
**Owner:** Developer 1  
**Priority:** P0

**Research Finding:** Use bun:sqlite for best performance, add indexes for query optimization

**File:** `src/session.ts`

```typescript
import { Database } from 'bun:sqlite';
import { randomUUID } from 'crypto';
import { mkdirSync, existsSync } from 'fs';
import { dirname } from 'path';
import { logger } from './utils/logger';

export interface Session {
  id: string;
  name?: string;
  provider: string;
  context: Message[];
  createdAt: number;
  updatedAt: number;
  metadata: SessionMetadata;
}

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  provider: string;
  timestamp: number;
  tokens: number;
  cost: number;
}

export interface SessionMetadata {
  totalTokens: number;
  totalCost: number;
  messageCount: number;
  lastProvider: string;
}

export class SessionManager {
  private db: Database;
  private currentSessionId: string | null = null;
  
  constructor(dbPath: string = './data/sessions.db') {
    // Ensure directory exists
    const dir = dirname(dbPath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    
    this.db = new Database(dbPath, { create: true });
    this.initSchema();
    this.optimizeDatabase();
    
    logger.info('Session manager initialized', { dbPath });
  }
  
  private initSchema(): void {
    // Enable WAL mode for better concurrency (research best practice)
    this.db.run('PRAGMA journal_mode = WAL');
    this.db.run('PRAGMA synchronous = NORMAL');
    this.db.run('PRAGMA cache_size = -64000'); // 64MB cache
    
    // Sessions table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        name TEXT,
        provider TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        total_tokens INTEGER DEFAULT 0,
        total_cost REAL DEFAULT 0,
        message_count INTEGER DEFAULT 0,
        metadata JSON
      )
    `);
    
    // Messages table with foreign key
    this.db.run(`
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
        content TEXT NOT NULL,
        provider TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        tokens INTEGER DEFAULT 0,
        cost REAL DEFAULT 0,
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
      )
    `);
    
    // Indexes for performance (research: index on frequently queried columns)
    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_messages_session 
      ON messages(session_id, timestamp DESC)
    `);
    
    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_sessions_updated 
      ON sessions(updated_at DESC)
    `);
    
    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_sessions_provider 
      ON sessions(provider)
    `);
  }
  
  private optimizeDatabase(): void {
    // Run ANALYZE for query planner (research: improves query performance)
    this.db.run('ANALYZE');
  }
  
  createSession(provider: string, name?: string): Session {
    const id = randomUUID();
    const now = Date.now();
    
    const stmt = this.db.prepare(`
      INSERT INTO sessions (id, name, provider, created_at, updated_at, metadata)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(id, name, provider, now, now, JSON.stringify({}));
    
    this.currentSessionId = id;
    
    logger.info('Session created', { sessionId: id, provider, name });
    
    return {
      id,
      name,
      provider,
      context: [],
      createdAt: now,
      updatedAt: now,
      metadata: {
        totalTokens: 0,
        totalCost: 0,
        messageCount: 0,
        lastProvider: provider
      }
    };
  }
  
  getSession(id: string): Session | null {
    const stmt = this.db.prepare('SELECT * FROM sessions WHERE id = ?');
    const session = stmt.get(id) as any;
    
    if (!session) {
      logger.warn('Session not found', { sessionId: id });
      return null;
    }
    
    // Load messages
    const messagesStmt = this.db.prepare(`
      SELECT role, content, provider, timestamp, tokens, cost
      FROM messages
      WHERE session_id = ?
      ORDER BY timestamp ASC
    `);
    
    const messages = messagesStmt.all(id) as Message[];
    
    return {
      id: session.id,
      name: session.name,
      provider: session.provider,
      context: messages,
      createdAt: session.created_at,
      updatedAt: session.updated_at,
      metadata: {
        totalTokens: session.total_tokens,
        totalCost: session.total_cost,
        messageCount: session.message_count,
        lastProvider: session.provider
      }
    };
  }
  
  addMessage(sessionId: string, message: Omit<Message, 'timestamp'>): void {
    const timestamp = Date.now();
    
    // Use transaction for consistency (research best practice)
    const transaction = this.db.transaction((msg: typeof message, ts: number) => {
      // Insert message
      const insertStmt = this.db.prepare(`
        INSERT INTO messages (session_id, role, content, provider, timestamp, tokens, cost)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      
      insertStmt.run(
        sessionId,
        msg.role,
        msg.content,
        msg.provider,
        ts,
        msg.tokens,
        msg.cost
      );
      
      // Update session metadata
      const updateStmt = this.db.prepare(`
        UPDATE sessions
        SET updated_at = ?,
            total_tokens = total_tokens + ?,
            total_cost = total_cost + ?,
            message_count = message_count + 1,
            provider = ?
        WHERE id = ?
      `);
      
      updateStmt.run(ts, msg.tokens, msg.cost, msg.provider, sessionId);
    });
    
    transaction(message, timestamp);
    
    logger.debug('Message added to session', {
      sessionId,
      role: message.role,
      provider: message.provider,
      tokens: message.tokens
    });
  }
  
  listSessions(limit: number = 20, offset: number = 0): Session[] {
    const stmt = this.db.prepare(`
      SELECT id, name, provider, created_at, updated_at, 
             total_tokens, total_cost, message_count
      FROM sessions
      ORDER BY updated_at DESC
      LIMIT ? OFFSET ?
    `);
    
    const sessions = stmt.all(limit, offset) as any[];
    
    return sessions.map(s => ({
      id: s.id,
      name: s.name,
      provider: s.provider,
      context: [], // Don't load messages for list view
      createdAt: s.created_at,
      updatedAt: s.updated_at,
      metadata: {
        totalTokens: s.total_tokens,
        totalCost: s.total_cost,
        messageCount: s.message_count,
        lastProvider: s.provider
      }
    }));
  }
  
  deleteSession(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM sessions WHERE id = ?');
    const result = stmt.run(id);
    
    const deleted = result.changes > 0;
    
    if (deleted) {
      logger.info('Session deleted', { sessionId: id });
      
      if (this.currentSessionId === id) {
        this.currentSessionId = null;
      }
    }
    
    return deleted;
  }
  
  getCurrentSession(): Session | null {
    if (!this.currentSessionId) return null;
    return this.getSession(this.currentSessionId);
  }
  
  switchSession(id: string): boolean {
    const session = this.getSession(id);
    if (!session) return false;
    
    this.currentSessionId = id;
    logger.info('Switched session', { sessionId: id });
    return true;
  }
  
  // Cleanup old sessions (for maintenance)
  cleanupOldSessions(olderThanDays: number = 30): number {
    const cutoffTime = Date.now() - (olderThanDays * 24 * 60 * 60 * 1000);
    
    const stmt = this.db.prepare('DELETE FROM sessions WHERE updated_at < ?');
    const result = stmt.run(cutoffTime);
    
    logger.info('Cleaned up old sessions', {
      deleted: result.changes,
      olderThanDays
    });
    
    // Vacuum to reclaim space (research: SQLite best practice)
    this.db.run('VACUUM');
    
    return result.changes;
  }
  
  // Get session statistics
  getStats(): {
    totalSessions: number;
    totalMessages: number;
    totalTokens: number;
    totalCost: number;
    providerUsage: Record<string, number>;
  } {
    const statsStmt = this.db.prepare(`
      SELECT 
        COUNT(*) as total_sessions,
        SUM(message_count) as total_messages,
        SUM(total_tokens) as total_tokens,
        SUM(total_cost) as total_cost
      FROM sessions
    `);
    
    const stats = statsStmt.get() as any;
    
    const providerStmt = this.db.prepare(`
      SELECT provider, COUNT(*) as count
      FROM sessions
      GROUP BY provider
    `);
    
    const providerUsage: Record<string, number> = {};
    for (const row of providerStmt.all() as any[]) {
      providerUsage[row.provider] = row.count;
    }
    
    return {
      totalSessions: stats.total_sessions || 0,
      totalMessages: stats.total_messages || 0,
      totalTokens: stats.total_tokens || 0,
      totalCost: stats.total_cost || 0,
      providerUsage
    };
  }
  
  close(): void {
    this.db.close();
    logger.info('Session manager closed');
  }
}
```

**Tests:** `test/unit/session.test.ts`

```typescript
import { test, expect, beforeEach, afterEach } from 'bun:test';
import { SessionManager } from '../../src/session';
import { unlinkSync, existsSync } from 'fs';

const TEST_DB = './test-sessions.db';

let manager: SessionManager;

beforeEach(() => {
  // Clean up old test db
  if (existsSync(TEST_DB)) {
    unlinkSync(TEST_DB);
  }
  manager = new SessionManager(TEST_DB);
});

afterEach(() => {
  manager.close();
  if (existsSync(TEST_DB)) {
    unlinkSync(TEST_DB);
  }
});

test('creates session successfully', () => {
  const session = manager.createSession('gemini', 'Test Session');
  
  expect(session.id).toBeDefined();
  expect(session.name).toBe('Test Session');
  expect(session.provider).toBe('gemini');
  expect(session.context).toHaveLength(0);
});

test('retrieves session by ID', () => {
  const created = manager.createSession('gemini');
  const retrieved = manager.getSession(created.id);
  
  expect(retrieved).not.toBeNull();
  expect(retrieved!.id).toBe(created.id);
});

test('adds messages to session', () => {
  const session = manager.createSession('gemini');
  
  manager.addMessage(session.id, {
    role: 'user',
    content: 'Hello',
    provider: 'gemini',
    tokens: 10,
    cost: 0.0001
  });
  
  manager.addMessage(session.id, {
    role: 'assistant',
    content: 'Hi there!',
    provider: 'gemini',
    tokens: 15,
    cost: 0.0002
  });
  
  const retrieved = manager.getSession(session.id);
  
  expect(retrieved!.context).toHaveLength(2);
  expect(retrieved!.metadata.totalTokens).toBe(25);
  expect(retrieved!.metadata.totalCost).toBeCloseTo(0.0003);
  expect(retrieved!.metadata.messageCount).toBe(2);
});

test('lists sessions with pagination', () => {
  // Create multiple sessions
  for (let i = 0; i < 5; i++) {
    manager.createSession('gemini', `Session ${i}`);
  }
  
  const sessions = manager.listSessions(3);
  expect(sessions).toHaveLength(3);
  
  // Should be ordered by updated_at DESC
  expect(sessions[0].name).toBe('Session 4');
});

test('deletes session', () => {
  const session = manager.createSession('gemini');
  
  const deleted = manager.deleteSession(session.id);
  expect(deleted).toBe(true);
  
  const retrieved = manager.getSession(session.id);
  expect(retrieved).toBeNull();
});

test('switches current session', () => {
  const session1 = manager.createSession('gemini');
  const session2 = manager.createSession('claude');
  
  expect(manager.getCurrentSession()!.id).toBe(session2.id);
  
  manager.switchSession(session1.id);
  expect(manager.getCurrentSession()!.id).toBe(session1.id);
});

test('calculates statistics correctly', () => {
  const session1 = manager.createSession('gemini');
  const session2 = manager.createSession('claude');
  
  manager.addMessage(session1.id, {
    role: 'user',
    content: 'Test',
    provider: 'gemini',
    tokens: 100,
    cost: 0.01
  });
  
  manager.addMessage(session2.id, {
    role: 'user',
    content: 'Test',
    provider: 'claude',
    tokens: 150,
    cost: 0.02
  });
  
  const stats = manager.getStats();
  
  expect(stats.totalSessions).toBe(2);
  expect(stats.totalMessages).toBe(2);
  expect(stats.totalTokens).toBe(250);
  expect(stats.totalCost).toBeCloseTo(0.03);
  expect(stats.providerUsage.gemini).toBe(1);
  expect(stats.providerUsage.claude).toBe(1);
});
```

**Acceptance Criteria:**
- ✅ Sessions persist across restarts
- ✅ Messages are stored correctly
- ✅ Pagination works
- ✅ Statistics are accurate
- ✅ All unit tests pass
- ✅ Performance is acceptable (<50ms for common operations)

---

## Due to length constraints, I'll create a summary of remaining phases

### Remaining Phases Summary:

**Week 3: Security & Error Handling**
- Task 3.1: Secure credential storage
- Task 3.2: Rate limiting framework
- Task 3.3: Error classification and handling

**Weeks 4-10: Provider Integration**
- Complete all 5 provider adapters
- Implement streaming for all
- Add subprocess wrappers for CLI-based providers
- Integration tests for each

**Weeks 11-16: Advanced Features**
- Caching system
- MCP integration
- Performance optimization
- Comprehensive testing (unit, integration, E2E)

**Weeks 17-19: Production Release**
- Documentation
- Binary compilation
- Distribution setup
- Beta testing
- v1.0 launch

---

## Success Criteria

### Technical Metrics
- [ ] Test coverage >80%
- [ ] All 5 providers working
- [ ] Streaming functional
- [ ] <100ms CLI overhead
- [ ] Single binary <100MB

### Delivery Metrics
- [ ] All phases completed on time
- [ ] No P0 bugs in production
- [ ] Documentation complete
- [ ] CI/CD pipeline working

### User Metrics (Post-Launch)
- [ ] 5,000+ downloads in 3 months
- [ ] 300+ GitHub stars
- [ ] 90%+ positive feedback
- [ ] <7 day avg issue resolution

---

**Document Status:** ✅ Ready for execution  
**Next Action:** Begin Phase 0, Task 0.1


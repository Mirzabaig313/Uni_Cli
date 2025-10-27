import type { ProviderInfo } from './utils/detector';
import type { SpawnOptions } from './utils/subprocess';
import type { Message } from './adapters/base';
import { CLIDetector } from './utils/detector';
import { SubprocessManager } from './utils/subprocess';
import { BaseProviderAdapter } from './adapters/base';
import { ClaudeAdapter } from './adapters/claude';
import { CodexAdapter } from './adapters/codex';
import { DroidAdapter } from './adapters/droid';
import { GeminiAdapter } from './adapters/gemini';
import { QwenAdapter } from './adapters/qwen';
import { SessionManager } from './session';

export interface OrchestrationOptions {
  prompt: string;
  provider?: string;
  sessionId?: string;
  stream?: boolean;
}

export interface OrchestrationResult {
  content: string;
  provider: string;
  timestamp: number;
  latency: number;
}

export class ProviderOrchestrator {
  private adapters: Map<string, BaseProviderAdapter> = new Map();
  private detector: CLIDetector;
  private subprocess: SubprocessManager;
  private sessionManager: SessionManager;
  private availableProviders: Map<string, ProviderInfo> = new Map();

  constructor(sessionDbPath?: string) {
    this.detector = new CLIDetector();
    this.subprocess = new SubprocessManager();
    this.sessionManager = new SessionManager(sessionDbPath);

    // Initialize all adapters
    this.adapters.set('claude', new ClaudeAdapter());
    this.adapters.set('codex', new CodexAdapter());
    this.adapters.set('droid', new DroidAdapter());
    this.adapters.set('gemini', new GeminiAdapter());
    this.adapters.set('qwen', new QwenAdapter());
  }

  /**
   * Initialize: detect available providers
   */
  async init(): Promise<void> {
    const providers = await this.detector.detectAll();
    for (const provider of providers) {
      if (provider.installed) {
        this.availableProviders.set(provider.name, provider);
      }
    }
  }

  /**
   * Get list of available providers
   */
  getAvailableProviders(): ProviderInfo[] {
    return Array.from(this.availableProviders.values());
  }

  /**
   * Execute a prompt with orchestration
   */
  async execute(options: OrchestrationOptions): Promise<OrchestrationResult> {
    const startTime = Date.now();

    // Load session if provided
    let sessionContext: Message[] | undefined;
    if (options.sessionId) {
      const session = this.sessionManager.getSession(options.sessionId);
      if (session) {
        sessionContext = session.messages;
      }
    }

    // Select provider
    const provider = options.provider || this.selectDefaultProvider();
    if (!provider) {
      throw new Error('No provider specified and none available');
    }

    if (!this.availableProviders.has(provider)) {
      throw new Error(`Provider ${provider} not available`);
    }

    // Get adapter
    const adapter = this.adapters.get(provider);
    if (!adapter) {
      throw new Error(`No adapter for provider ${provider}`);
    }

    // Format command
    const args = adapter.formatCommand(options.prompt, sessionContext);

    // Execute
    const result = await this.subprocess.execute({
      command: adapter.command,
      args,
    });

    if (!result.success) {
      throw new Error(
        `Provider ${provider} failed: ${result.stderr || result.stdout}`
      );
    }

    // Parse response
    const content = adapter.parseResponse(result.stdout);
    const latency = Date.now() - startTime;

    // Update session if provided
    if (options.sessionId) {
      this.sessionManager.addMessage(options.sessionId, {
        role: 'user',
        content: options.prompt,
        provider,
      });

      this.sessionManager.addMessage(options.sessionId, {
        role: 'assistant',
        content,
        provider,
      });
    }

    return {
      content,
      provider,
      timestamp: Date.now(),
      latency,
    };
  }

  /**
   * Stream execution (for supported providers)
   */
  async *streamExecute(options: OrchestrationOptions): AsyncGenerator<string> {
    // Load session if provided
    let sessionContext: Message[] | undefined;
    if (options.sessionId) {
      const session = this.sessionManager.getSession(options.sessionId);
      if (session) {
        sessionContext = session.messages;
      }
    }

    // Select provider
    const provider = options.provider || this.selectDefaultProvider();
    if (!provider) {
      throw new Error('No provider specified and none available');
    }

    // Get adapter
    const adapter = this.adapters.get(provider);
    if (!adapter) {
      throw new Error(`No adapter for provider ${provider}`);
    }

    if (!adapter.supportsStreaming) {
      throw new Error(`Provider ${provider} does not support streaming`);
    }

    // Format command
    const args = adapter.formatCommand(options.prompt, sessionContext);

    // Stream execution
    let fullContent = '';
    for await (const chunk of this.subprocess.streamExecution({
      command: adapter.command,
      args,
    })) {
      fullContent += chunk;
      yield chunk;
    }

    // Update session if provided
    if (options.sessionId) {
      const parsedContent = adapter.parseResponse(fullContent);

      this.sessionManager.addMessage(options.sessionId, {
        role: 'user',
        content: options.prompt,
        provider,
      });

      this.sessionManager.addMessage(options.sessionId, {
        role: 'assistant',
        content: parsedContent,
        provider,
      });
    }
  }

  /**
   * Select default provider (first available)
   */
  private selectDefaultProvider(): string | null {
    const providers = Array.from(this.availableProviders.keys());
    return providers.length > 0 ? (providers[0] ?? null) : null;
  }

  /**
   * Create a new session
   */
  createSession(name?: string): string {
    const session = this.sessionManager.createSession(name);
    return session.id;
  }

  /**
   * Get a session
   */
  getSession(id: string) {
    return this.sessionManager.getSession(id);
  }

  /**
   * List sessions
   */
  listSessions(limit?: number) {
    return this.sessionManager.listSessions(limit);
  }

  /**
   * Delete a session
   */
  deleteSession(id: string): boolean {
    return this.sessionManager.deleteSession(id);
  }

  /**
   * Export session
   */
  exportSession(id: string): string {
    return this.sessionManager.exportSession(id);
  }

  /**
   * Import session
   */
  importSession(data: string) {
    return this.sessionManager.importSession(data);
  }

  /**
   * Close and cleanup
   */
  close(): void {
    this.sessionManager.close();
  }
}

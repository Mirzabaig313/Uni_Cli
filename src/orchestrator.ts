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
import { ConfigManager } from './config';
import { getLogger, Logger } from './logger';
import { UnifiedError, ErrorType, handleProviderError, retryWithBackoff, withTimeout } from './errors';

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
  private config: ConfigManager;
  private logger: Logger;
  private availableProviders: Map<string, ProviderInfo> = new Map();

  constructor(sessionDbPath?: string, config?: ConfigManager) {
    this.detector = new CLIDetector();
    this.subprocess = new SubprocessManager();
    this.sessionManager = new SessionManager(sessionDbPath);
    this.config = config || new ConfigManager();
    
    const loggingConfig = this.config.getLogging();
    this.logger = getLogger({
      level: loggingConfig.level,
      format: loggingConfig.format,
      colorize: loggingConfig.colorize,
    });

    this.logger.debug('Initializing ProviderOrchestrator');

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
    this.logger.debug('Detecting available providers');
    try {
      const providers = await this.detector.detectAll();
      for (const provider of providers) {
        if (provider.installed) {
          this.availableProviders.set(provider.name, provider);
          this.logger.info(`Provider available: ${provider.name}`, { version: provider.version });
        }
      }
      this.logger.info(`Initialization complete. Found ${this.availableProviders.size} provider(s)`);
    } catch (error) {
      this.logger.error('Failed to initialize orchestrator', error as Error);
      throw error;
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
    this.logger.debug('Starting execution', { prompt: options.prompt.slice(0, 50), provider: options.provider });

    try {
      // Load session if provided
      let sessionContext: Message[] | undefined;
      if (options.sessionId) {
        const session = this.sessionManager.getSession(options.sessionId);
        if (!session) {
          throw new UnifiedError(
            ErrorType.SESSION_NOT_FOUND,
            `Session ${options.sessionId} not found`,
            false,
            { sessionId: options.sessionId }
          );
        }
        sessionContext = session.messages;
      }

      // Select provider
      const provider = options.provider || this.selectDefaultProvider();
      if (!provider) {
        const error = new UnifiedError(
          ErrorType.PROVIDER_NOT_FOUND,
          'No provider specified and none available',
          false
        );
        this.logger.error('No provider available', error);
        throw error;
      }

      if (!this.availableProviders.has(provider)) {
        const error = new UnifiedError(
          ErrorType.PROVIDER_UNAVAILABLE,
          `Provider ${provider} is not available`,
          false,
          { provider }
        );
        this.logger.error('Provider unavailable', error);
        throw error;
      }

      // Get adapter
      const adapter = this.adapters.get(provider);
      if (!adapter) {
        throw new UnifiedError(
          ErrorType.PROVIDER_NOT_FOUND,
          `No adapter for provider ${provider}`,
          false,
          { provider }
        );
      }

      // Format command
      const args = adapter.formatCommand(options.prompt, sessionContext);

      // Execute with retry and timeout
      const result = await retryWithBackoff(
        () => withTimeout(
          this.subprocess.execute({
            command: adapter.command,
            args,
          }),
          30000 // 30 second timeout
        ),
        {
          maxAttempts: 2,
          initialDelayMs: 100,
          onRetry: (attempt, error) => {
            this.logger.warn(`Retrying execution (attempt ${attempt})`, { provider, error: error.message });
          },
        }
      );

      if (!result.success) {
        const error = new Error(`${result.stderr || result.stdout}`);
        const unifiedError = handleProviderError(error, provider);
        this.logger.error('Provider execution failed', { provider, error: unifiedError });
        throw unifiedError;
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

      this.logger.info('Execution complete', { provider, latency });

      return {
        content,
        provider,
        timestamp: Date.now(),
        latency,
      };
    } catch (error) {
      this.logger.error('Execution failed', error as Error);
      throw error;
    }
  }

  /**
   * Stream execution (for supported providers) with error handling
   */
  async *streamExecute(options: OrchestrationOptions): AsyncGenerator<string> {
    let fullContent = '';

    try {
      // Load session if provided
      let sessionContext: Message[] | undefined;
      if (options.sessionId) {
        const session = this.sessionManager.getSession(options.sessionId);
        if (!session) {
          throw new UnifiedError(
            ErrorType.SESSION_NOT_FOUND,
            `Session ${options.sessionId} not found`,
            false,
            { sessionId: options.sessionId }
          );
        }
        sessionContext = session.messages;
      }

      // Select provider
      const provider = options.provider || this.selectDefaultProvider();
      if (!provider) {
        throw new UnifiedError(
          ErrorType.PROVIDER_NOT_FOUND,
          'No provider specified and none available',
          false
        );
      }

      if (!this.availableProviders.has(provider)) {
        throw new UnifiedError(
          ErrorType.PROVIDER_UNAVAILABLE,
          `Provider ${provider} is not available`,
          false,
          { provider }
        );
      }

      // Get adapter
      const adapter = this.adapters.get(provider);
      if (!adapter) {
        throw new UnifiedError(
          ErrorType.PROVIDER_NOT_FOUND,
          `No adapter for provider ${provider}`,
          false,
          { provider }
        );
      }

      if (!adapter.supportsStreaming) {
        throw new UnifiedError(
          ErrorType.COMMAND_FAILED,
          `Provider ${provider} does not support streaming`,
          false,
          { provider }
        );
      }

      // Format command
      const args = adapter.formatCommand(options.prompt, sessionContext);

      // Stream execution with timeout
      for await (const chunk of this.subprocess.streamExecution({
        command: adapter.command,
        args,
        timeout: 30000, // 30 second timeout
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
    } catch (error) {
      this.logger.error('Streaming execution failed', error as Error);
      throw error;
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
    this.logger.debug('Closing orchestrator');
    this.sessionManager.close();
    this.logger.close();
  }

  /**
   * Get config manager
   */
  getConfig(): ConfigManager {
    return this.config;
  }

  /**
   * Get logger
   */
  getLogger(): Logger {
    return this.logger;
  }
}

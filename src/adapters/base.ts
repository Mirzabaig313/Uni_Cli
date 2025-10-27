export interface Message {
  role: 'user' | 'assistant';
  content: string;
  provider?: string;
  timestamp?: number;
}

export interface ExecutionResult {
  success: boolean;
  content: string;
  provider: string;
  tokens?: number;
  latency: number;
}

export interface ProviderAdapterConfig {
  command: string;
  supportsStreaming: boolean;
  canReplayContext: boolean;
}

/**
 * Base interface for all provider CLI adapters
 * Each adapter wraps a specific CLI tool
 */
export abstract class BaseProviderAdapter {
  abstract readonly name: string;
  abstract readonly command: string;
  abstract readonly supportsStreaming: boolean;
  abstract readonly canReplayContext: boolean;

  /**
   * Format a prompt and context into arguments for the CLI
   */
  abstract formatCommand(prompt: string, context?: Message[]): string[];

  /**
   * Parse the raw output from the CLI into clean text
   */
  abstract parseResponse(raw: string): string;

  /**
   * Format context for display (for provider switching)
   */
  abstract formatContextForDisplay(context: Message[]): string;

  /**
   * Check if this adapter is properly installed
   */
  abstract isAvailable(): Promise<boolean>;
}

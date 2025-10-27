import type { Message } from './base';
import { BaseProviderAdapter } from './base';
import { SubprocessManager } from '../utils/subprocess';

export class CodexAdapter extends BaseProviderAdapter {
  readonly name = 'codex';
  readonly command = 'codex';
  readonly supportsStreaming = true;
  readonly canReplayContext = true;

  private subprocess = new SubprocessManager();

  /**
   * Format command: codex [options] <prompt>
   * OpenAI Codex CLI accepts prompt as argument
   */
  formatCommand(prompt: string, context?: Message[]): string[] {
    const args = [];
    
    // Add context if provided
    if (context && context.length > 0) {
      const contextStr = this.formatContextForDisplay(context);
      args.push('--context', contextStr);
    }
    
    args.push(prompt);
    return args;
  }

  /**
   * Parse Codex output - strips CLI formatting
   */
  parseResponse(raw: string): string {
    // Remove Codex-specific formatting
    return raw
      .replace(/^\s*>\s/gm, '') // Remove prompt indicators
      .trim();
  }

  /**
   * Format context as conversation history for Codex
   */
  formatContextForDisplay(context: Message[]): string {
    if (!context || context.length === 0) {
      return '';
    }

    return context
      .slice(-10)
      .map(msg => `${msg.role === 'user' ? 'Q' : 'A'}: ${msg.content}`)
      .join('\n');
  }

  /**
   * Check if codex CLI is installed
   */
  async isAvailable(): Promise<boolean> {
    return this.subprocess.checkAvailable(this.command);
  }
}

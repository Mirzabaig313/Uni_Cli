import type { Message } from './base';
import { BaseProviderAdapter } from './base';
import { SubprocessManager } from '../utils/subprocess';

export class QwenAdapter extends BaseProviderAdapter {
  readonly name = 'qwen';
  readonly command = 'qwen';
  readonly supportsStreaming = true;
  readonly canReplayContext = true;

  private subprocess = new SubprocessManager();

  /**
   * Format command: qwen <prompt>
   * Alibaba's Qwen CLI accepts prompt directly
   */
  formatCommand(prompt: string, context?: Message[]): string[] {
    if (context && context.length > 0) {
      const contextStr = this.formatContextForDisplay(context);
      return [`${contextStr}\n\n${prompt}`];
    }
    
    return [prompt];
  }

  /**
   * Parse Qwen output
   */
  parseResponse(raw: string): string {
    // Remove Qwen CLI formatting
    return raw
      .replace(/^\s*qwen>\s/gm, '')
      .trim();
  }

  /**
   * Format context for Qwen
   */
  formatContextForDisplay(context: Message[]): string {
    if (!context || context.length === 0) {
      return '';
    }

    return context
      .slice(-10)
      .map(msg => `${msg.role === 'user' ? 'You' : 'Qwen'}: ${msg.content}`)
      .join('\n');
  }

  /**
   * Check if qwen CLI is installed
   */
  async isAvailable(): Promise<boolean> {
    return this.subprocess.checkAvailable(this.command);
  }
}

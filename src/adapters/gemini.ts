import type { Message } from './base';
import { BaseProviderAdapter } from './base';
import { SubprocessManager } from '../utils/subprocess';

export class GeminiAdapter extends BaseProviderAdapter {
  readonly name = 'gemini';
  readonly command = 'gemini';
  readonly supportsStreaming = true;
  readonly canReplayContext = true;

  private subprocess = new SubprocessManager();

  /**
   * Format command: gemini <prompt>
   * Google's Gemini CLI accepts prompt directly
   */
  formatCommand(prompt: string, context?: Message[]): string[] {
    if (context && context.length > 0) {
      const contextStr = this.formatContextForDisplay(context);
      return [`${contextStr}\n\n${prompt}`];
    }
    
    return [prompt];
  }

  /**
   * Parse Gemini output - removes CLI artifacts
   */
  parseResponse(raw: string): string {
    // Remove Gemini CLI formatting
    return raw
      .replace(/^\s*gemini>\s/gm, '')
      .replace(/^---\s*$/gm, '')
      .trim();
  }

  /**
   * Format context for Gemini
   */
  formatContextForDisplay(context: Message[]): string {
    if (!context || context.length === 0) {
      return '';
    }

    const lines = context
      .slice(-10)
      .map(msg => `${msg.role === 'user' ? 'User' : 'Gemini'}: ${msg.content}`)
      .join('\n\n');

    return `## Previous Context:\n${lines}`;
  }

  /**
   * Check if gemini CLI is installed
   */
  async isAvailable(): Promise<boolean> {
    return this.subprocess.checkAvailable(this.command);
  }
}

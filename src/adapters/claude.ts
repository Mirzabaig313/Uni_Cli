import type { Message } from './base';
import { BaseProviderAdapter } from './base';
import { SubprocessManager } from '../utils/subprocess';

export class ClaudeAdapter extends BaseProviderAdapter {
  readonly name = 'claude';
  readonly command = 'claude';
  readonly supportsStreaming = true;
  readonly canReplayContext = true;

  private subprocess = new SubprocessManager();

  /**
   * Format command: claude [options] <prompt>
   * Claude CLI typically accepts the prompt as an argument
   */
  formatCommand(prompt: string, context?: Message[]): string[] {
    const args = ['chat'];
    
    // Add context as a preamble in the prompt if provided
    if (context && context.length > 0) {
      const contextStr = this.formatContextForDisplay(context);
      const fullPrompt = `${contextStr}\n\n${prompt}`;
      args.push(fullPrompt);
    } else {
      args.push(prompt);
    }
    
    return args;
  }

  /**
   * Parse Claude's output
   * Claude outputs clean text, minimal formatting needed
   */
  parseResponse(raw: string): string {
    return raw.trim();
  }

  /**
   * Format context as a conversation summary for Claude
   */
  formatContextForDisplay(context: Message[]): string {
    if (!context || context.length === 0) {
      return '';
    }

    const lines = context
      .slice(-10) // Last 10 messages for context
      .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
      .join('\n');

    return `# Previous conversation:\n${lines}`;
  }

  /**
   * Check if claude CLI is installed
   */
  async isAvailable(): Promise<boolean> {
    return this.subprocess.checkAvailable(this.command);
  }
}

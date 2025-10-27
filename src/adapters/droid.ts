import type { Message } from './base';
import { BaseProviderAdapter } from './base';
import { SubprocessManager } from '../utils/subprocess';

export class DroidAdapter extends BaseProviderAdapter {
  readonly name = 'droid';
  readonly command = 'droid';
  readonly supportsStreaming = true;
  readonly canReplayContext = true;

  private subprocess = new SubprocessManager();

  /**
   * Format command: droid exec <prompt>
   * Factory's Droid uses 'exec' for non-interactive execution
   */
  formatCommand(prompt: string, context?: Message[]): string[] {
    const args = ['exec'];
    
    if (context && context.length > 0) {
      const contextStr = this.formatContextForDisplay(context);
      args.push(`${contextStr}\n\n${prompt}`);
    } else {
      args.push(prompt);
    }
    
    return args;
  }

  /**
   * Parse Droid output
   */
  parseResponse(raw: string): string {
    // Remove Droid-specific formatting
    return raw
      .replace(/^droid>\s/gm, '')
      .trim();
  }

  /**
   * Format context for Droid
   */
  formatContextForDisplay(context: Message[]): string {
    if (!context || context.length === 0) {
      return '';
    }

    return context
      .slice(-10)
      .map(msg => `[${msg.role}]: ${msg.content}`)
      .join('\n');
  }

  /**
   * Check if droid CLI is installed
   */
  async isAvailable(): Promise<boolean> {
    return this.subprocess.checkAvailable(this.command);
  }
}

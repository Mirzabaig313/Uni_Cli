import { execSync, spawn } from 'child_process';

export interface DetectorResult {
  available: Map<string, boolean>;
  versions: Map<string, string>;
  paths: Map<string, string>;
}

export interface ProviderInfo {
  name: string;
  command: string;
  installed: boolean;
  version?: string;
  path?: string;
}

export class CLIDetector {
  private providers = [
    { name: 'claude', command: 'claude' },
    { name: 'codex', command: 'codex' },
    { name: 'droid', command: 'droid' },
    { name: 'gemini', command: 'gemini' },
    { name: 'qwen', command: 'qwen' },
  ];

  async detectAll(): Promise<ProviderInfo[]> {
    const results: ProviderInfo[] = [];

    for (const provider of this.providers) {
      const info = await this.checkProvider(provider.name, provider.command);
      results.push(info);
    }

    return results;
  }

  async checkProvider(name: string, command: string): Promise<ProviderInfo> {
    try {
      const installed = await this.isCommandAvailable(command);
      
      if (!installed) {
        return {
          name,
          command,
          installed: false,
        };
      }

      const version = await this.getVersion(command);
      const path = await this.getPath(command);

      return {
        name,
        command,
        installed: true,
        version,
        path,
      };
    } catch (error) {
      return {
        name,
        command,
        installed: false,
      };
    }
  }

  private async isCommandAvailable(command: string): Promise<boolean> {
    try {
      // Use 'which' on Unix, 'where' on Windows
      const checkCmd = process.platform === 'win32' ? 'where' : 'which';
      execSync(`${checkCmd} ${command}`, { stdio: 'pipe' });
      return true;
    } catch (error) {
      return false;
    }
  }

  private async getVersion(command: string): Promise<string | undefined> {
    try {
      const output = execSync(`${command} --version 2>&1 || ${command} -v 2>&1`, {
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      }).trim();
      
      // Extract version (usually first line)
      const lines = output.split('\n');
      return lines[0] || undefined;
    } catch (error) {
      return undefined;
    }
  }

  private async getPath(command: string): Promise<string | undefined> {
    try {
      const checkCmd = process.platform === 'win32' ? 'where' : 'which';
      const path = execSync(`${checkCmd} ${command}`, {
        encoding: 'utf-8',
        stdio: 'pipe',
      }).trim();
      
      return path || undefined;
    } catch (error) {
      return undefined;
    }
  }

  async validateProvider(name: string, command: string): Promise<boolean> {
    const info = await this.checkProvider(name, command);
    return info.installed;
  }
}

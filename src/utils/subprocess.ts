import { spawn, execSync } from 'child_process';
import { Writable } from 'stream';

export interface SpawnOptions {
  command: string;
  args: string[];
  cwd?: string;
  env?: Record<string, string>;
  timeout?: number;
}

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  success: boolean;
}

export class SubprocessManager {
  /**
   * Execute a command and capture full output
   */
  async execute(options: SpawnOptions): Promise<ExecutionResult> {
    return new Promise((resolve) => {
      const proc = spawn(options.command, options.args, {
        cwd: options.cwd,
        env: { ...process.env, ...options.env },
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';

      proc.stdout?.on('data', (data) => {
        stdout += data.toString();
      });

      proc.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      const timeout = options.timeout ? setTimeout(() => {
        proc.kill();
      }, options.timeout) : undefined;

      proc.on('close', (exitCode) => {
        if (timeout) clearTimeout(timeout);
        resolve({
          stdout,
          stderr,
          exitCode: exitCode || 0,
          success: exitCode === 0,
        });
      });

      proc.on('error', (error) => {
        if (timeout) clearTimeout(timeout);
        resolve({
          stdout,
          stderr: error.message,
          exitCode: 1,
          success: false,
        });
      });
    });
  }

  /**
   * Stream command output in real-time
   */
  async *streamExecution(options: SpawnOptions): AsyncGenerator<string> {
    const proc = spawn(options.command, options.args, {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const timeout = options.timeout ? setTimeout(() => {
      proc.kill();
    }, options.timeout) : undefined;

    for await (const chunk of proc.stdout || []) {
      yield chunk.toString();
    }

    if (timeout) clearTimeout(timeout);
  }

  /**
   * Check if a command is available on the system
   */
  async checkAvailable(command: string): Promise<boolean> {
    try {
      const checkCmd = process.platform === 'win32' ? 'where' : 'which';
      execSync(`${checkCmd} ${command}`, { stdio: 'pipe' });
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get full path to a command
   */
  async getCommandPath(command: string): Promise<string | null> {
    try {
      const checkCmd = process.platform === 'win32' ? 'where' : 'which';
      const path = execSync(`${checkCmd} ${command}`, {
        encoding: 'utf-8',
        stdio: 'pipe',
      }).trim();
      
      return path || null;
    } catch (error) {
      return null;
    }
  }
}

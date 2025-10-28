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
   * Stream command output in real-time with error handling
   */
  async *streamExecution(options: SpawnOptions): AsyncGenerator<string> {
    const proc = spawn(options.command, options.args, {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let timedOut = false;
    let hasError = false;
    let errorMessage = '';

    // Handle stderr
    if (proc.stderr) {
      proc.stderr.on('data', (data) => {
        errorMessage += data.toString();
      });
    }

    // Set timeout if specified
    const timeout = options.timeout
      ? setTimeout(() => {
          timedOut = true;
          proc.kill('SIGTERM');
        }, options.timeout)
      : undefined;

    try {
      // Stream stdout chunks
      if (proc.stdout) {
        for await (const chunk of proc.stdout) {
          yield chunk.toString();
        }
      }

      // Wait for process to close and check exit code
      const exitCode = await new Promise<number>((resolve) => {
        proc.on('close', (code) => {
          resolve(code || 0);
        });
        proc.on('error', () => {
          hasError = true;
          resolve(1);
        });
      });

      // Check for timeout
      if (timedOut) {
        throw new Error(`Stream timed out after ${options.timeout}ms`);
      }

      // Check for command errors
      if (exitCode !== 0 && errorMessage) {
        throw new Error(`Command failed (exit ${exitCode}): ${errorMessage}`);
      }
    } catch (error) {
      proc.kill();
      throw error;
    } finally {
      if (timeout) clearTimeout(timeout);
    }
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

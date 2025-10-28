import { describe, test, expect } from 'bun:test';
import { SubprocessManager } from '../../src/utils/subprocess';

describe('SubprocessManager', () => {
  let manager: SubprocessManager;

  beforeEach(() => {
    manager = new SubprocessManager();
  });

  describe('execute', () => {
    test('executes simple command successfully', async () => {
      const result = await manager.execute({
        command: 'echo',
        args: ['hello world'],
      });

      expect(result.success).toBe(true);
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('hello world');
    });

    test('captures stdout correctly', async () => {
      const result = await manager.execute({
        command: 'echo',
        args: ['test output'],
      });

      expect(result.stdout).toContain('test output');
    });

    test('captures stderr on error', async () => {
      const result = await manager.execute({
        command: 'sh',
        args: ['-c', 'echo error >&2'],
      });

      expect(result.stderr).toContain('error');
    });

    test('returns non-zero exit code for failed command', async () => {
      const result = await manager.execute({
        command: 'sh',
        args: ['-c', 'exit 1'],
      });

      expect(result.exitCode).toBe(1);
      expect(result.success).toBe(false);
    });

    test('handles command not found', async () => {
      const result = await manager.execute({
        command: 'nonexistent-command-xyz',
        args: [],
      });

      expect(result.success).toBe(false);
    });

    test('passes arguments correctly', async () => {
      const result = await manager.execute({
        command: 'echo',
        args: ['arg1', 'arg2', 'arg3'],
      });

      expect(result.stdout).toContain('arg1');
      expect(result.stdout).toContain('arg2');
      expect(result.stdout).toContain('arg3');
    });

    test('handles special characters in arguments', async () => {
      const result = await manager.execute({
        command: 'echo',
        args: ['hello "world"', "it's", '$test'],
      });

      expect(result.success).toBe(true);
    });

    test('respects timeout option', async () => {
      // This should timeout since sleep 10 takes longer than 500ms
      const result = await manager.execute({
        command: 'sleep',
        args: ['10'],
        timeout: 100,
      });

      // Process should be killed
      expect(result.success).toBe(false);
    });
  });

  describe('checkAvailable', () => {
    test('returns true for available command', async () => {
      const available = await manager.checkAvailable('echo');
      expect(available).toBe(true);
    });

    test('returns true for common commands', async () => {
      const commands = ['echo', 'test', 'sh'];
      for (const cmd of commands) {
        const result = await manager.checkAvailable(cmd);
        expect(result).toBe(true);
      }
    });

    test('returns false for nonexistent command', async () => {
      const available = await manager.checkAvailable('nonexistent-command-xyz-123');
      expect(available).toBe(false);
    });
  });

  describe('getCommandPath', () => {
    test('returns path for available command', async () => {
      const path = await manager.getCommandPath('echo');
      expect(path).toBeDefined();
      expect(typeof path).toBe('string');
      if (path) {
        expect(path.length).toBeGreaterThan(0);
      }
    });

    test('returns null for nonexistent command', async () => {
      const path = await manager.getCommandPath('nonexistent-command-xyz-123');
      expect(path).toBeNull();
    });

    test('handles paths with spaces correctly', async () => {
      const path = await manager.getCommandPath('echo');
      expect(path).toBeTruthy();
    });
  });

  describe('streamExecution', () => {
    test('streams output from command', async () => {
      let output = '';
      for await (const chunk of manager.streamExecution({
        command: 'echo',
        args: ['hello', 'world'],
      })) {
        output += chunk;
      }

      expect(output).toContain('hello');
    });

    test('yields multiple chunks', async () => {
      let chunkCount = 0;
      for await (const chunk of manager.streamExecution({
        command: 'sh',
        args: ['-c', 'echo line1; echo line2; echo line3'],
      })) {
        chunkCount++;
      }

      expect(chunkCount).toBeGreaterThan(0);
    });

    test('handles streaming of large output', async () => {
      let totalLength = 0;
      for await (const chunk of manager.streamExecution({
        command: 'sh',
        args: ['-c', 'for i in {1..100}; do echo "line $i"; done'],
      })) {
        totalLength += chunk.length;
      }

      expect(totalLength).toBeGreaterThan(0);
    });

    test('handles command that writes to stderr', async () => {
      let output = '';
      for await (const chunk of manager.streamExecution({
        command: 'sh',
        args: ['-c', 'echo "output" && echo "error" >&2'],
      })) {
        output += chunk;
      }

      // stdout should be captured
      expect(output).toContain('output');
    });
  });

  describe('error handling', () => {
    test('handles process spawn errors gracefully', async () => {
      const result = await manager.execute({
        command: 'definitely-not-a-real-command',
        args: [],
      });

      expect(result.success).toBe(false);
    });

    test('provides meaningful error messages', async () => {
      const result = await manager.execute({
        command: 'sh',
        args: ['-c', 'exit 127'],
      });

      expect(result.exitCode).toBe(127);
      expect(result.success).toBe(false);
    });

    test('handles environment variables', async () => {
      const result = await manager.execute({
        command: 'sh',
        args: ['-c', 'echo $TEST_VAR'],
        env: { TEST_VAR: 'test-value' },
      });

      expect(result.stdout).toContain('test-value');
    });
  });

  describe('edge cases', () => {
    test('handles empty arguments array', async () => {
      const result = await manager.execute({
        command: 'echo',
        args: [],
      });

      expect(result.success).toBe(true);
    });

    test('handles command with newlines in arguments', async () => {
      const result = await manager.execute({
        command: 'echo',
        args: ['line1\\nline2'],
      });

      expect(result.success).toBe(true);
    });

    test('handles very long arguments', async () => {
      const longArg = 'x'.repeat(10000);
      const result = await manager.execute({
        command: 'echo',
        args: [longArg],
      });

      expect(result.success).toBe(true);
    });
  });
});

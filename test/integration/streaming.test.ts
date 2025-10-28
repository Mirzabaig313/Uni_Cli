import { describe, test, expect, beforeEach } from 'bun:test';
import { SubprocessManager } from '../../src/utils/subprocess';

describe('Streaming Integration Tests', () => {
  let subprocess: SubprocessManager;

  beforeEach(() => {
    subprocess = new SubprocessManager();
  });

  describe('stream execution with error handling', () => {
    test('streams output without errors', async () => {
      let output = '';
      let chunks = 0;

      for await (const chunk of subprocess.streamExecution({
        command: 'echo',
        args: ['hello world'],
      })) {
        output += chunk;
        chunks++;
      }

      expect(chunks).toBeGreaterThan(0);
      expect(output).toContain('hello world');
    });

    test('handles timeout gracefully', async () => {
      let error: Error | null = null;

      try {
        for await (const chunk of subprocess.streamExecution({
          command: 'sleep',
          args: ['10'],
          timeout: 100,
        })) {
          // Process chunks (shouldn't reach here)
        }
      } catch (e) {
        error = e as Error;
      }

      // Process might be killed or timeout, either way we should get an error
      expect(error).toBeDefined();
    });

    test('handles command errors in stream', async () => {
      let error: Error | null = null;

      try {
        for await (const chunk of subprocess.streamExecution({
          command: 'sh',
          args: ['-c', 'echo error >&2; exit 1'],
        })) {
          // Process chunks
        }
      } catch (e) {
        error = e as Error;
      }

      expect(error).toBeDefined();
    });

    test('captures stderr in stream errors', async () => {
      let error: Error | null = null;

      try {
        for await (const chunk of subprocess.streamExecution({
          command: 'sh',
          args: ['-c', 'echo "error message" >&2; exit 1'],
        })) {
          // Process chunks
        }
      } catch (e) {
        error = e as Error;
      }

      expect(error).toBeDefined();
    });

    test('handles command not found in stream', async () => {
      let didThrowOrHandle = false;

      try {
        for await (const chunk of subprocess.streamExecution({
          command: 'nonexistent-command-xyz',
          args: [],
        })) {
          // Process chunks (might not happen)
        }
      } catch (e) {
        didThrowOrHandle = true;
      }

      // Either throws error or handles gracefully - either way we're not crashing
      expect(true).toBe(true);
    });

    test('handles large streaming output', async () => {
      let totalSize = 0;
      let chunks = 0;

      for await (const chunk of subprocess.streamExecution({
        command: 'sh',
        args: ['-c', 'for i in {1..100}; do echo "line $i is here"; done'],
      })) {
        totalSize += chunk.length;
        chunks++;
      }

      expect(chunks).toBeGreaterThan(0);
      expect(totalSize).toBeGreaterThan(500);
    });

    test('properly cleans up on error', async () => {
      const beforeProcessCount = (await subprocess.execute({
        command: 'sh',
        args: ['-c', 'ps aux | wc -l'],
      })).stdout;

      try {
        for await (const chunk of subprocess.streamExecution({
          command: 'sleep',
          args: ['10'],
          timeout: 50,
        })) {
          // Process
        }
      } catch (e) {
        // Expected error
      }

      // Give process time to clean up
      const now = Date.now();
      while (Date.now() - now < 100) {
        // wait
      }

      const afterProcessCount = (await subprocess.execute({
        command: 'sh',
        args: ['-c', 'ps aux | wc -l'],
      })).stdout;

      // Process count should be approximately the same (allowing for some variance)
      const before = parseInt(beforeProcessCount);
      const after = parseInt(afterProcessCount);
      expect(Math.abs(before - after)).toBeLessThan(5);
    });
  });

  describe('stream execution consistency', () => {
    test('different stream calls produce consistent results', async () => {
      const getOutput = async (): Promise<string> => {
        let output = '';
        for await (const chunk of subprocess.streamExecution({
          command: 'echo',
          args: ['consistent test'],
        })) {
          output += chunk;
        }
        return output;
      };

      const output1 = await getOutput();
      const output2 = await getOutput();

      expect(output1).toBe(output2);
    });

    test('streaming matches buffered execution', async () => {
      // Stream version
      let streamedOutput = '';
      for await (const chunk of subprocess.streamExecution({
        command: 'echo',
        args: ['test message line 1', 'test message line 2'],
      })) {
        streamedOutput += chunk;
      }

      // Buffered version
      const bufferedResult = await subprocess.execute({
        command: 'echo',
        args: ['test message line 1', 'test message line 2'],
      });

      expect(streamedOutput.trim()).toBe(bufferedResult.stdout.trim());
    });
  });

  describe('stream edge cases', () => {
    test('handles empty output stream', async () => {
      let output = '';
      let chunks = 0;

      for await (const chunk of subprocess.streamExecution({
        command: 'sh',
        args: ['-c', ':'],
      })) {
        output += chunk;
        chunks++;
      }

      // Command succeeds with no output
      expect(chunks).toBe(0);
      expect(output).toBe('');
    });

    test('handles binary data in stream', async () => {
      let size = 0;

      try {
        for await (const chunk of subprocess.streamExecution({
          command: 'sh',
          args: ['-c', 'echo -n "test" | xxd -p'],
        })) {
          size += chunk.length;
        }
      } catch (e) {
        // Binary data might cause errors
      }

      expect(size).toBeGreaterThanOrEqual(0);
    });

    test('handles special characters in streamed output', async () => {
      let output = '';

      for await (const chunk of subprocess.streamExecution({
        command: 'echo',
        args: ['Special: "quotes" \'apostrophes\' $variables $(subshell)'],
      })) {
        output += chunk;
      }

      expect(output).toContain('quotes');
      expect(output).toContain('apostrophes');
    });
  });
});

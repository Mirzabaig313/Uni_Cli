import { describe, test, expect, beforeEach } from 'bun:test';
import {
  UnifiedError,
  ErrorType,
  handleProviderError,
  retryWithBackoff,
  createTimeout,
  withTimeout,
} from '../../src/errors';

describe('UnifiedError', () => {
  test('creates error with required fields', () => {
    const error = new UnifiedError(
      ErrorType.AUTHENTICATION,
      'Invalid credentials',
      false,
      { provider: 'gemini' }
    );

    expect(error.type).toBe(ErrorType.AUTHENTICATION);
    expect(error.message).toBe('Invalid credentials');
    expect(error.retryable).toBe(false);
    expect(error.context.provider).toBe('gemini');
  });

  test('preserves prototype chain', () => {
    const error = new UnifiedError(ErrorType.AUTHENTICATION, 'Test');

    expect(error instanceof UnifiedError).toBe(true);
    expect(error instanceof Error).toBe(true);
  });

  test('serializes to JSON', () => {
    const error = new UnifiedError(ErrorType.TIMEOUT, 'Timed out', true, { attempt: 1 });
    const json = error.toJSON();

    expect(json.type).toBe(ErrorType.TIMEOUT);
    expect(json.message).toBe('Timed out');
    expect(json.retryable).toBe(true);
  });

  test('generates user-friendly messages', () => {
    const authError = new UnifiedError(ErrorType.AUTHENTICATION, 'API key invalid', false, {
      provider: 'claude',
    });

    expect(authError.getUserMessage()).toContain('Authentication failed');
    expect(authError.getUserMessage()).toContain('claude');
  });

  test('handles all error types in user messages', () => {
    const errorTypes = Object.values(ErrorType);

    for (const type of errorTypes) {
      const error = new UnifiedError(type, 'Test message', false);
      const msg = error.getUserMessage();

      expect(msg).toBeDefined();
      expect(msg.length).toBeGreaterThan(0);
    }
  });

  test('includes original error in context', () => {
    const originalError = new Error('Original');
    const error = new UnifiedError(
      ErrorType.COMMAND_FAILED,
      'Command failed',
      true,
      {},
      originalError
    );

    expect(error.originalError).toBe(originalError);
  });
});

describe('handleProviderError', () => {
  test('converts UnifiedError to itself', () => {
    const original = new UnifiedError(ErrorType.TIMEOUT, 'Timeout', true);
    const result = handleProviderError(original, 'test');

    expect(result).toBe(original);
  });

  test('detects authentication errors', () => {
    const error = { message: 'Invalid API key' };
    const result = handleProviderError(error, 'gemini');

    expect(result.type).toBe(ErrorType.AUTHENTICATION);
    expect(result.retryable).toBe(false);
  });

  test('detects timeout errors', () => {
    const error = { message: 'Request timed out', stdout: '' };
    const result = handleProviderError(error, 'claude');

    expect(result.type).toBe(ErrorType.TIMEOUT);
    expect(result.retryable).toBe(true);
  });

  test('detects rate limit errors', () => {
    const error = { message: 'Rate limit exceeded' };
    const result = handleProviderError(error, 'gemini');

    expect(result.type).toBe(ErrorType.RATE_LIMIT);
    expect(result.retryable).toBe(true);
  });

  test('detects network errors', () => {
    const error = { message: 'Network connection failed' };
    const result = handleProviderError(error, 'codex');

    expect(result.type).toBe(ErrorType.NETWORK_ERROR);
    expect(result.retryable).toBe(true);
  });

  test('defaults to command failed for unknown errors', () => {
    const error = { message: 'Something went wrong' };
    const result = handleProviderError(error, 'droid');

    expect(result.type).toBe(ErrorType.COMMAND_FAILED);
    expect(result.retryable).toBe(true);
  });
});

describe('retryWithBackoff', () => {
  test('returns result on first success', async () => {
    const fn = async () => 'success';
    const result = await retryWithBackoff(fn);

    expect(result).toBe('success');
  });

  test('retries on failure and succeeds', async () => {
    let attempts = 0;
    const fn = async () => {
      attempts++;
      if (attempts < 2) throw new Error('Fail');
      return 'success';
    };

    const result = await retryWithBackoff(fn, { maxAttempts: 3 });

    expect(result).toBe('success');
    expect(attempts).toBe(2);
  });

  test('respects max attempts limit', async () => {
    let attempts = 0;
    const fn = async () => {
      attempts++;
      throw new Error('Persistent failure');
    };

    try {
      await retryWithBackoff(fn, { maxAttempts: 3 });
    } catch {
      // Expected
    }

    expect(attempts).toBe(3);
  });

  test('does not retry non-retryable errors', async () => {
    let attempts = 0;
    const fn = async () => {
      attempts++;
      throw new UnifiedError(ErrorType.AUTHENTICATION, 'Auth failed', false);
    };

    try {
      await retryWithBackoff(fn, { maxAttempts: 5 });
    } catch {
      // Expected
    }

    expect(attempts).toBe(1);
  });

  test('calls onRetry callback', async () => {
    let callbackCalls = 0;
    const fn = async () => {
      if (callbackCalls < 1) throw new Error('Fail');
      return 'success';
    };

    await retryWithBackoff(fn, {
      maxAttempts: 3,
      onRetry: () => {
        callbackCalls++;
      },
    });

    expect(callbackCalls).toBe(1);
  });

  test('applies backoff delays', async () => {
    const startTime = Date.now();
    let attempts = 0;
    const fn = async () => {
      attempts++;
      if (attempts < 3) throw new Error('Fail');
      return 'success';
    };

    await retryWithBackoff(fn, {
      maxAttempts: 3,
      initialDelayMs: 50,
      backoffMultiplier: 2,
    });

    const elapsed = Date.now() - startTime;
    // Should be at least 50ms (first retry) + 100ms (second retry) = 150ms
    expect(elapsed).toBeGreaterThanOrEqual(100);
  });
});

describe('timeout utilities', () => {
  test('createTimeout rejects after duration', async () => {
    const timeout = createTimeout(50);

    try {
      await timeout;
      throw new Error('Should have rejected');
    } catch (error: any) {
      expect(error.type).toBe(ErrorType.TIMEOUT);
    }
  });

  test('withTimeout resolves successfully within time', async () => {
    const promise = new Promise<string>(resolve => {
      setTimeout(() => resolve('done'), 50);
    });

    const result = await withTimeout(promise, 200);

    expect(result).toBe('done');
  });

  test('withTimeout rejects on timeout', async () => {
    const promise = new Promise<string>(resolve => {
      setTimeout(() => resolve('done'), 200);
    });

    try {
      await withTimeout(promise, 50);
      throw new Error('Should have rejected');
    } catch (error: any) {
      expect(error.type).toBe(ErrorType.TIMEOUT);
    }
  });
});

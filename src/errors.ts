export enum ErrorType {
  AUTHENTICATION = 'AUTHENTICATION',
  PROVIDER_NOT_FOUND = 'PROVIDER_NOT_FOUND',
  PROVIDER_UNAVAILABLE = 'PROVIDER_UNAVAILABLE',
  COMMAND_FAILED = 'COMMAND_FAILED',
  SESSION_NOT_FOUND = 'SESSION_NOT_FOUND',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  TIMEOUT = 'TIMEOUT',
  RATE_LIMIT = 'RATE_LIMIT',
  NETWORK_ERROR = 'NETWORK_ERROR',
  UNKNOWN = 'UNKNOWN',
}

export interface ErrorContext {
  provider?: string;
  command?: string;
  sessionId?: string;
  attempt?: number;
  [key: string]: any;
}

export class UnifiedError extends Error {
  readonly type: ErrorType;
  readonly retryable: boolean;
  readonly context: ErrorContext;
  readonly originalError?: Error;
  readonly timestamp: Date;

  constructor(
    type: ErrorType,
    message: string,
    retryable: boolean = false,
    context: ErrorContext = {},
    originalError?: Error
  ) {
    super(message);
    this.name = 'UnifiedError';
    this.type = type;
    this.retryable = retryable;
    this.context = context;
    this.originalError = originalError;
    this.timestamp = new Date();

    // Maintain proper prototype chain
    Object.setPrototypeOf(this, UnifiedError.prototype);
  }

  /**
   * Convert to JSON for logging
   */
  toJSON() {
    return {
      name: this.name,
      type: this.type,
      message: this.message,
      retryable: this.retryable,
      context: this.context,
      timestamp: this.timestamp.toISOString(),
      stack: this.stack,
    };
  }

  /**
   * Get user-friendly error message
   */
  getUserMessage(): string {
    switch (this.type) {
      case ErrorType.AUTHENTICATION:
        return `Authentication failed${this.context.provider ? ` for ${this.context.provider}` : ''}. Please check your API credentials.`;

      case ErrorType.PROVIDER_NOT_FOUND:
        return `Provider "${this.context.provider}" is not installed. Please install it first.`;

      case ErrorType.PROVIDER_UNAVAILABLE:
        return `Provider "${this.context.provider}" is currently unavailable. Try another provider or try again later.`;

      case ErrorType.COMMAND_FAILED:
        return `Command failed${this.context.provider ? ` on ${this.context.provider}` : ''}: ${this.message}`;

      case ErrorType.SESSION_NOT_FOUND:
        return `Session "${this.context.sessionId}" not found.`;

      case ErrorType.CONFIGURATION_ERROR:
        return `Configuration error: ${this.message}`;

      case ErrorType.TIMEOUT:
        return `Request timed out. Please try again.`;

      case ErrorType.RATE_LIMIT:
        return `Rate limit exceeded. Please wait and try again later.`;

      case ErrorType.NETWORK_ERROR:
        return `Network error: ${this.message}`;

      default:
        return this.message;
    }
  }
}

export interface RetryOptions {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  backoffMultiplier?: number;
  onRetry?: (attempt: number, error: Error) => void;
}

/**
 * Retry a function with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxAttempts = 3,
    initialDelayMs = 100,
    maxDelayMs = 5000,
    backoffMultiplier = 2,
    onRetry,
  } = options;

  let lastError: Error | undefined;
  let delayMs = initialDelayMs;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      // Check if error is retryable
      const isRetryable =
        error instanceof UnifiedError ? error.retryable : true;

      if (!isRetryable || attempt === maxAttempts) {
        throw error;
      }

      // Call retry callback
      if (onRetry) {
        onRetry(attempt, lastError);
      }

      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, delayMs));

      // Calculate next delay with backoff
      delayMs = Math.min(delayMs * backoffMultiplier, maxDelayMs);
    }
  }

  throw lastError || new Error('Unknown error in retry');
}

/**
 * Create a timeout promise that rejects after specified duration
 */
export function createTimeout(ms: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => {
      reject(
        new UnifiedError(
          ErrorType.TIMEOUT,
          `Operation timed out after ${ms}ms`,
          true
        )
      );
    }, ms);
  });
}

/**
 * Race a promise against a timeout
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number
): Promise<T> {
  return Promise.race([promise, createTimeout(ms)]);
}

/**
 * Error handler for provider operations
 */
export function handleProviderError(error: any, provider: string): UnifiedError {
  // Already a UnifiedError
  if (error instanceof UnifiedError) {
    return error;
  }

  // Check error message for common patterns
  const message = error?.message?.toLowerCase() || '';
  const stderr = error?.stderr?.toLowerCase() || '';
  const stdout = error?.stdout?.toLowerCase() || '';
  const fullText = message + stderr + stdout;

  if (fullText.includes('authentication') || fullText.includes('api key') || fullText.includes('unauthorized')) {
    return new UnifiedError(
      ErrorType.AUTHENTICATION,
      `Authentication failed: ${error?.message || 'Invalid credentials'}`,
      false,
      { provider },
      error
    );
  }

  if (fullText.includes('timeout') || fullText.includes('timed out')) {
    return new UnifiedError(
      ErrorType.TIMEOUT,
      `Provider timed out: ${error?.message || 'Request exceeded timeout'}`,
      true,
      { provider },
      error
    );
  }

  if (
    fullText.includes('rate') ||
    fullText.includes('quota') ||
    fullText.includes('limit')
  ) {
    return new UnifiedError(
      ErrorType.RATE_LIMIT,
      `Rate limit exceeded: ${error?.message || 'Too many requests'}`,
      true,
      { provider },
      error
    );
  }

  if (fullText.includes('network') || fullText.includes('connection')) {
    return new UnifiedError(
      ErrorType.NETWORK_ERROR,
      `Network error: ${error?.message || 'Connection failed'}`,
      true,
      { provider },
      error
    );
  }

  // Default to command failed
  return new UnifiedError(
    ErrorType.COMMAND_FAILED,
    error?.message || 'Provider command failed',
    true,
    { provider },
    error
  );
}

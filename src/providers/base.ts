export interface ProviderConfig {
  apiKey?: string;
  model: string;
  maxTokens: number;
  temperature?: number;
}

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ProviderResponse {
  content: string;
  provider: string;
  model: string;
  tokens: number;
  cost: number;
  latency: number;
}

export abstract class BaseProvider {
  constructor(protected config: ProviderConfig) {}

  abstract send(prompt: string, context?: Message[]): Promise<ProviderResponse>;
  abstract stream(prompt: string, context?: Message[]): AsyncGenerator<string>;
  abstract validateCredentials(): Promise<boolean>;

  // Helper method for exponential backoff (research-backed best practice)
  protected async retryWithBackoff<T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    baseDelay: number = 1000
  ): Promise<T> {
    for (let i = 0; i < maxRetries; i++) {
      try {
        return await fn();
      } catch (error: any) {
        // Don't retry on 400-level errors except 429
        if (error.status >= 400 && error.status < 500 && error.status !== 429) {
          throw error;
        }

        if (i === maxRetries - 1) throw error;

        // Exponential backoff with jitter (best practice from research)
        const delay = baseDelay * Math.pow(2, i) + Math.random() * 1000;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw new Error('Max retries exceeded');
  }
}

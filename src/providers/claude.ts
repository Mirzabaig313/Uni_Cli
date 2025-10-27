import Anthropic from '@anthropic-ai/sdk';
import {
  BaseProvider,
  type ProviderConfig,
  type Message,
  type ProviderResponse,
} from './base';

export class ClaudeProvider extends BaseProvider {
  private client: Anthropic;

  constructor(config: ProviderConfig) {
    super(config);

    if (!config.apiKey) {
      throw new Error('Anthropic API key is required');
    }

    this.client = new Anthropic({
      apiKey: config.apiKey,
      maxRetries: 3, // Built-in retry mechanism
    });
  }

  async validateCredentials(): Promise<boolean> {
    try {
      // Test with minimal request
      await this.client.messages.create({
        model: this.config.model,
        max_tokens: 10,
        messages: [{ role: 'user', content: 'Hi' }],
      });
      return true;
    } catch {
      return false;
    }
  }

  async send(prompt: string, context?: Message[]): Promise<ProviderResponse> {
    const startTime = Date.now();

    try {
      const response = await this.client.messages.create({
        model: this.config.model,
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature ?? 0.7,
        messages: this.formatContext(prompt, context),
      });

      // Extract text content
      const content = response.content
        .filter((block) => block.type === 'text')
        .map((block) => (block as any).text)
        .join('\n');

      return {
        content,
        provider: 'claude',
        model: this.config.model,
        tokens: response.usage.input_tokens + response.usage.output_tokens,
        cost: this.calculateCost(response.usage),
        latency: Date.now() - startTime,
      };
    } catch (error: any) {
      // Handle specific Anthropic errors
      if (error.status === 429) {
        throw new Error('Rate limit exceeded. Please try again later.');
      } else if (error.status === 400) {
        throw new Error(`Invalid request: ${error.message}`);
      } else if (error.status === 401) {
        throw new Error('Invalid API key');
      }
      throw error;
    }
  }

  async *stream(prompt: string, context?: Message[]): AsyncGenerator<string> {
    const stream = await this.client.messages.stream({
      model: this.config.model,
      max_tokens: this.config.maxTokens,
      temperature: this.config.temperature ?? 0.7,
      messages: this.formatContext(prompt, context),
    });

    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
        yield chunk.delta.text;
      }
    }
  }

  private formatContext(
    prompt: string,
    context?: Message[]
  ): Array<{ role: 'user' | 'assistant'; content: string }> {
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [];

    if (context && context.length > 0) {
      for (const msg of context) {
        if (msg.role !== 'system') {
          messages.push({
            role: msg.role as 'user' | 'assistant',
            content: msg.content,
          });
        }
      }
    }

    messages.push({ role: 'user', content: prompt });
    return messages;
  }

  private calculateCost(usage: Anthropic.Messages.Usage): number {
    // Claude Sonnet 4 pricing (Oct 2025)
    // Input: $3 per 1M tokens, Output: $15 per 1M tokens
    const inputCost = (usage.input_tokens / 1_000_000) * 3.0;
    const outputCost = (usage.output_tokens / 1_000_000) * 15.0;

    return inputCost + outputCost;
  }
}

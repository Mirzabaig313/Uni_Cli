import {
  BaseProvider,
  type ProviderConfig,
  type Message,
  type ProviderResponse,
} from './base';

export class GeminiProvider extends BaseProvider {
  private apiUrl = 'https://generativelanguage.googleapis.com/v1beta/models';

  constructor(config: ProviderConfig) {
    super(config);

    if (!config.apiKey) {
      throw new Error('Gemini API key is required');
    }
  }

  async validateCredentials(): Promise<boolean> {
    try {
      const response = await fetch(`${this.apiUrl}/gemini-2.0-flash-exp`, {
        headers: {
          'x-goog-api-key': this.config.apiKey!,
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async send(prompt: string, context?: Message[]): Promise<ProviderResponse> {
    const startTime = Date.now();

    // Use retry with backoff (best practice)
    const response = await this.retryWithBackoff(async () => {
      return await fetch(`${this.apiUrl}/${this.config.model}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.config.apiKey!,
        },
        body: JSON.stringify({
          contents: this.formatContext(prompt, context),
          generationConfig: {
            maxOutputTokens: this.config.maxTokens,
            temperature: this.config.temperature ?? 0.7,
          },
        }),
      });
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${error}`);
    }

    const data = (await response.json()) as any;

    // Handle safety filters and blocked content
    if (data.promptFeedback?.blockReason) {
      throw new Error(`Content blocked: ${data.promptFeedback.blockReason}`);
    }

    if (!data.candidates?.[0]?.content?.parts?.[0]?.text) {
      throw new Error('No response content from Gemini');
    }

    const content = data.candidates[0].content.parts[0].text;
    const usage = data.usageMetadata || {};

    return {
      content,
      provider: 'gemini',
      model: this.config.model,
      tokens: usage.totalTokenCount || 0,
      cost: this.calculateCost(usage),
      latency: Date.now() - startTime,
    };
  }

  async *stream(prompt: string, context?: Message[]): AsyncGenerator<string> {
    const response = await fetch(
      `${this.apiUrl}/${this.config.model}:streamGenerateContent?alt=sse`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.config.apiKey!,
        },
        body: JSON.stringify({
          contents: this.formatContext(prompt, context),
          generationConfig: {
            maxOutputTokens: this.config.maxTokens,
          },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini streaming error: ${response.statusText}`);
    }

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) yield text;
          } catch (e) {
            // Skip invalid JSON
          }
        }
      }
    }
  }

  private formatContext(prompt: string, context?: Message[]) {
    const contents = [];

    if (context && context.length > 0) {
      for (const msg of context) {
        contents.push({
          role: msg.role === 'user' ? 'user' : 'model',
          parts: [{ text: msg.content }],
        });
      }
    }

    contents.push({
      role: 'user',
      parts: [{ text: prompt }],
    });

    return contents;
  }

  private calculateCost(usage: any): number {
    if (!usage.promptTokenCount) return 0;

    // Gemini 2.0 Flash pricing (as of Oct 2025)
    // Input: $0.075 per 1M tokens, Output: $0.30 per 1M tokens
    const inputCost = (usage.promptTokenCount / 1_000_000) * 0.075;
    const outputCost = (usage.candidatesTokenCount / 1_000_000) * 0.3;

    return inputCost + outputCost;
  }
}

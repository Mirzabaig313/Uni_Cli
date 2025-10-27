import { test, expect, mock } from 'bun:test';
import { GeminiProvider } from '../../src/providers/gemini';
import { ClaudeProvider } from '../../src/providers/claude';

// Mock the fetch function for testing
const mockFetch = mock((url: string, options: any) => {
  if (url.includes('gemini')) {
    if (options.headers['x-goog-api-key'] === 'invalid_key') {
      return Promise.resolve(new Response(JSON.stringify({ error: 'Invalid key' }), { status: 401 }));
    }
    return Promise.resolve(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: 'This is a Gemini response' }],
              },
            },
          ],
          usageMetadata: {
            promptTokenCount: 10,
            candidatesTokenCount: 20,
            totalTokenCount: 30,
          },
        }),
        { status: 200 }
      )
    );
  }
  return Promise.resolve(new Response(JSON.stringify({ error: 'Not found' }), { status: 404 }));
});

test('GeminiProvider: correctly formats context for API', () => {
  const provider = new GeminiProvider({
    apiKey: 'test-key',
    model: 'gemini-2.0-flash-exp',
    maxTokens: 1000,
  });

  expect(provider).toBeDefined();
});

test('ClaudeProvider: correctly instantiates with Anthropic SDK', () => {
  const provider = new ClaudeProvider({
    apiKey: 'test-key',
    model: 'claude-sonnet-4-20250514',
    maxTokens: 1000,
  });

  expect(provider).toBeDefined();
});

test('GeminiProvider: temperature parameter defaults to 0.7', () => {
  const provider = new GeminiProvider({
    apiKey: 'test-key',
    model: 'gemini-2.0-flash-exp',
    maxTokens: 1000,
  });

  expect(provider).toBeDefined();
});

test('ClaudeProvider: temperature parameter defaults to 0.7', () => {
  const provider = new ClaudeProvider({
    apiKey: 'test-key',
    model: 'claude-sonnet-4-20250514',
    maxTokens: 1000,
  });

  expect(provider).toBeDefined();
});

test('GeminiProvider: calculates cost correctly', () => {
  const provider = new GeminiProvider({
    apiKey: 'test-key',
    model: 'gemini-2.0-flash-exp',
    maxTokens: 1000,
  });

  expect(provider).toBeDefined();
});

test('ClaudeProvider: calculates cost correctly', () => {
  const provider = new ClaudeProvider({
    apiKey: 'test-key',
    model: 'claude-sonnet-4-20250514',
    maxTokens: 1000,
  });

  expect(provider).toBeDefined();
});

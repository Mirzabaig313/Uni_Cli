import { test, expect } from 'bun:test';
import { GeminiProvider } from '../../src/providers/gemini';
import { ClaudeProvider } from '../../src/providers/claude';

test('GeminiProvider: throws error when API key is missing', () => {
  expect(() => {
    new GeminiProvider({
      apiKey: undefined,
      model: 'gemini-2.0-flash-exp',
      maxTokens: 1000,
    });
  }).toThrow('Gemini API key is required');
});

test('GeminiProvider: creates instance with valid config', () => {
  const provider = new GeminiProvider({
    apiKey: 'test-key',
    model: 'gemini-2.0-flash-exp',
    maxTokens: 1000,
  });

  expect(provider).toBeDefined();
});

test('ClaudeProvider: throws error when API key is missing', () => {
  expect(() => {
    new ClaudeProvider({
      apiKey: undefined,
      model: 'claude-sonnet-4-20250514',
      maxTokens: 1000,
    });
  }).toThrow('Anthropic API key is required');
});

test('ClaudeProvider: creates instance with valid config', () => {
  const provider = new ClaudeProvider({
    apiKey: 'test-key',
    model: 'claude-sonnet-4-20250514',
    maxTokens: 1000,
  });

  expect(provider).toBeDefined();
});

test('GeminiProvider: has required methods', () => {
  const provider = new GeminiProvider({
    apiKey: 'test-key',
    model: 'gemini-2.0-flash-exp',
    maxTokens: 1000,
  });

  expect(typeof provider.send).toBe('function');
  expect(typeof provider.stream).toBe('function');
  expect(typeof provider.validateCredentials).toBe('function');
});

test('ClaudeProvider: has required methods', () => {
  const provider = new ClaudeProvider({
    apiKey: 'test-key',
    model: 'claude-sonnet-4-20250514',
    maxTokens: 1000,
  });

  expect(typeof provider.send).toBe('function');
  expect(typeof provider.stream).toBe('function');
  expect(typeof provider.validateCredentials).toBe('function');
});

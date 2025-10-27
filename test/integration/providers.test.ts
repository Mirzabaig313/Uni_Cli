import { test, expect, beforeAll } from 'bun:test';
import { GeminiProvider } from '../../src/providers/gemini';
import { ClaudeProvider } from '../../src/providers/claude';

const GEMINI_KEY = process.env.GEMINI_API_KEY;
const CLAUDE_KEY = process.env.ANTHROPIC_API_KEY;
const SKIP_INTEGRATION = !GEMINI_KEY || !CLAUDE_KEY;

// Skip tests if API keys not available
const testIfKeys = SKIP_INTEGRATION ? test.skip : test;

// Gemini Provider Tests
testIfKeys('Gemini: validates credentials with valid key', async () => {
  const provider = new GeminiProvider({
    apiKey: GEMINI_KEY!,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 1000,
  });

  const isValid = await provider.validateCredentials();
  expect(isValid).toBe(true);
}, { timeout: 10000 });

testIfKeys('Gemini: validates credentials with invalid key', async () => {
  const provider = new GeminiProvider({
    apiKey: 'invalid_key_12345',
    model: 'gemini-2.0-flash-exp',
    maxTokens: 1000,
  });

  const isValid = await provider.validateCredentials();
  expect(isValid).toBe(false);
}, { timeout: 10000 });

testIfKeys('Gemini: sends and receives response', async () => {
  const provider = new GeminiProvider({
    apiKey: GEMINI_KEY!,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 100,
  });

  const response = await provider.send('Say "Hello" in one word');

  expect(response.content).toBeDefined();
  expect(response.content.length).toBeGreaterThan(0);
  expect(response.content.toLowerCase()).toContain('hello');
  expect(response.provider).toBe('gemini');
  expect(response.tokens).toBeGreaterThan(0);
  expect(response.latency).toBeGreaterThan(0);
}, { timeout: 15000 });

testIfKeys('Gemini: streaming works and returns chunks', async () => {
  const provider = new GeminiProvider({
    apiKey: GEMINI_KEY!,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 50,
  });

  let chunks = 0;
  let fullResponse = '';

  for await (const chunk of provider.stream('Count to 3')) {
    chunks++;
    fullResponse += chunk;
  }

  expect(chunks).toBeGreaterThan(0);
  expect(fullResponse).toBeDefined();
  expect(fullResponse.length).toBeGreaterThan(0);
}, { timeout: 15000 });

testIfKeys('Gemini: handles context in send', async () => {
  const provider = new GeminiProvider({
    apiKey: GEMINI_KEY!,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 50,
  });

  const context = [
    { role: 'user' as const, content: 'What is 2+2?' },
    { role: 'assistant' as const, content: '2+2=4' },
  ];

  const response = await provider.send('What about 3+3?', context);

  expect(response.content).toBeDefined();
  expect(response.content.length).toBeGreaterThan(0);
}, { timeout: 15000 });

testIfKeys('Gemini: throws error on invalid API key for send', async () => {
  const provider = new GeminiProvider({
    apiKey: 'invalid_key',
    model: 'gemini-2.0-flash-exp',
    maxTokens: 100,
  });

  await expect(provider.send('test')).rejects.toThrow();
}, { timeout: 10000 });

// Claude Provider Tests
testIfKeys('Claude: validates credentials with valid key', async () => {
  const provider = new ClaudeProvider({
    apiKey: CLAUDE_KEY!,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 1000,
  });

  const isValid = await provider.validateCredentials();
  expect(isValid).toBe(true);
}, { timeout: 10000 });

testIfKeys('Claude: validates credentials with invalid key', async () => {
  const provider = new ClaudeProvider({
    apiKey: 'invalid_key_12345',
    model: 'claude-sonnet-4-20250514',
    maxTokens: 1000,
  });

  const isValid = await provider.validateCredentials();
  expect(isValid).toBe(false);
}, { timeout: 10000 });

testIfKeys('Claude: sends and receives response', async () => {
  const provider = new ClaudeProvider({
    apiKey: CLAUDE_KEY!,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 100,
  });

  const response = await provider.send('Say "Hello" in one word');

  expect(response.content).toBeDefined();
  expect(response.content.length).toBeGreaterThan(0);
  expect(response.provider).toBe('claude');
  expect(response.tokens).toBeGreaterThan(0);
}, { timeout: 15000 });

testIfKeys('Claude: streaming works and returns chunks', async () => {
  const provider = new ClaudeProvider({
    apiKey: CLAUDE_KEY!,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 50,
  });

  let chunks = 0;
  let fullResponse = '';

  for await (const chunk of provider.stream('Count to 3')) {
    chunks++;
    fullResponse += chunk;
  }

  expect(chunks).toBeGreaterThan(0);
  expect(fullResponse).toBeDefined();
  expect(fullResponse.length).toBeGreaterThan(0);
}, { timeout: 15000 });

testIfKeys('Claude: handles context in send', async () => {
  const provider = new ClaudeProvider({
    apiKey: CLAUDE_KEY!,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 50,
  });

  const context = [
    { role: 'user' as const, content: 'What is 2+2?' },
    { role: 'assistant' as const, content: '2+2=4' },
  ];

  const response = await provider.send('What about 3+3?', context);

  expect(response.content).toBeDefined();
  expect(response.content.length).toBeGreaterThan(0);
}, { timeout: 15000 });

testIfKeys('Claude: throws error on invalid API key for send', async () => {
  const provider = new ClaudeProvider({
    apiKey: 'invalid_key',
    model: 'claude-sonnet-4-20250514',
    maxTokens: 100,
  });

  await expect(provider.send('test')).rejects.toThrow();
}, { timeout: 10000 });

// Provider Comparison Tests
testIfKeys('both providers return response objects with required fields', async () => {
  const gemini = new GeminiProvider({
    apiKey: GEMINI_KEY!,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 50,
  });

  const claude = new ClaudeProvider({
    apiKey: CLAUDE_KEY!,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 50,
  });

  const geminiResponse = await gemini.send('Hi');
  const claudeResponse = await claude.send('Hi');

  // Verify Gemini response structure
  expect(geminiResponse).toHaveProperty('content');
  expect(geminiResponse).toHaveProperty('provider');
  expect(geminiResponse).toHaveProperty('model');
  expect(geminiResponse).toHaveProperty('tokens');
  expect(geminiResponse).toHaveProperty('cost');
  expect(geminiResponse).toHaveProperty('latency');

  // Verify Claude response structure
  expect(claudeResponse).toHaveProperty('content');
  expect(claudeResponse).toHaveProperty('provider');
  expect(claudeResponse).toHaveProperty('model');
  expect(claudeResponse).toHaveProperty('tokens');
  expect(claudeResponse).toHaveProperty('cost');
  expect(claudeResponse).toHaveProperty('latency');
}, { timeout: 20000 });

// Gemini Provider Tests
test('Gemini: validates credentials with valid key', async () => {
  const provider = new GeminiProvider({
    apiKey: GEMINI_KEY!,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 1000,
  });

  const isValid = await provider.validateCredentials();
  expect(isValid).toBe(true);
}, { timeout: 10000 });

test('Gemini: validates credentials with invalid key', async () => {
  const provider = new GeminiProvider({
    apiKey: 'invalid_key_12345',
    model: 'gemini-2.0-flash-exp',
    maxTokens: 1000,
  });

  const isValid = await provider.validateCredentials();
  expect(isValid).toBe(false);
}, { timeout: 10000 });

test('Gemini: sends and receives response', async () => {
  const provider = new GeminiProvider({
    apiKey: GEMINI_KEY!,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 100,
  });

  const response = await provider.send('Say "Hello" in one word');

  expect(response.content).toBeDefined();
  expect(response.content.length).toBeGreaterThan(0);
  expect(response.content.toLowerCase()).toContain('hello');
  expect(response.provider).toBe('gemini');
  expect(response.tokens).toBeGreaterThan(0);
  expect(response.latency).toBeGreaterThan(0);
}, { timeout: 15000 });

test('Gemini: streaming works and returns chunks', async () => {
  const provider = new GeminiProvider({
    apiKey: GEMINI_KEY!,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 50,
  });

  let chunks = 0;
  let fullResponse = '';

  for await (const chunk of provider.stream('Count to 3')) {
    chunks++;
    fullResponse += chunk;
  }

  expect(chunks).toBeGreaterThan(0);
  expect(fullResponse).toBeDefined();
  expect(fullResponse.length).toBeGreaterThan(0);
}, { timeout: 15000 });

test('Gemini: handles context in send', async () => {
  const provider = new GeminiProvider({
    apiKey: GEMINI_KEY!,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 50,
  });

  const context = [
    { role: 'user' as const, content: 'What is 2+2?' },
    { role: 'assistant' as const, content: '2+2=4' },
  ];

  const response = await provider.send('What about 3+3?', context);

  expect(response.content).toBeDefined();
  expect(response.content.length).toBeGreaterThan(0);
}, { timeout: 15000 });

test('Gemini: throws error on invalid API key for send', async () => {
  const provider = new GeminiProvider({
    apiKey: 'invalid_key',
    model: 'gemini-2.0-flash-exp',
    maxTokens: 100,
  });

  await expect(provider.send('test')).rejects.toThrow();
}, { timeout: 10000 });

// Claude Provider Tests
test('Claude: validates credentials with valid key', async () => {
  const provider = new ClaudeProvider({
    apiKey: CLAUDE_KEY!,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 1000,
  });

  const isValid = await provider.validateCredentials();
  expect(isValid).toBe(true);
}, { timeout: 10000 });

test('Claude: validates credentials with invalid key', async () => {
  const provider = new ClaudeProvider({
    apiKey: 'invalid_key_12345',
    model: 'claude-sonnet-4-20250514',
    maxTokens: 1000,
  });

  const isValid = await provider.validateCredentials();
  expect(isValid).toBe(false);
}, { timeout: 10000 });

test('Claude: sends and receives response', async () => {
  const provider = new ClaudeProvider({
    apiKey: CLAUDE_KEY!,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 100,
  });

  const response = await provider.send('Say "Hello" in one word');

  expect(response.content).toBeDefined();
  expect(response.content.length).toBeGreaterThan(0);
  expect(response.provider).toBe('claude');
  expect(response.tokens).toBeGreaterThan(0);
}, { timeout: 15000 });

test('Claude: streaming works and returns chunks', async () => {
  const provider = new ClaudeProvider({
    apiKey: CLAUDE_KEY!,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 50,
  });

  let chunks = 0;
  let fullResponse = '';

  for await (const chunk of provider.stream('Count to 3')) {
    chunks++;
    fullResponse += chunk;
  }

  expect(chunks).toBeGreaterThan(0);
  expect(fullResponse).toBeDefined();
  expect(fullResponse.length).toBeGreaterThan(0);
}, { timeout: 15000 });

test('Claude: handles context in send', async () => {
  const provider = new ClaudeProvider({
    apiKey: CLAUDE_KEY!,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 50,
  });

  const context = [
    { role: 'user' as const, content: 'What is 2+2?' },
    { role: 'assistant' as const, content: '2+2=4' },
  ];

  const response = await provider.send('What about 3+3?', context);

  expect(response.content).toBeDefined();
  expect(response.content.length).toBeGreaterThan(0);
}, { timeout: 15000 });

test('Claude: throws error on invalid API key for send', async () => {
  const provider = new ClaudeProvider({
    apiKey: 'invalid_key',
    model: 'claude-sonnet-4-20250514',
    maxTokens: 100,
  });

  await expect(provider.send('test')).rejects.toThrow();
}, { timeout: 10000 });

// Provider Comparison Tests
test('both providers return response objects with required fields', async () => {
  const gemini = new GeminiProvider({
    apiKey: GEMINI_KEY!,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 50,
  });

  const claude = new ClaudeProvider({
    apiKey: CLAUDE_KEY!,
    model: 'claude-sonnet-4-20250514',
    maxTokens: 50,
  });

  const geminiResponse = await gemini.send('Hi');
  const claudeResponse = await claude.send('Hi');

  // Verify Gemini response structure
  expect(geminiResponse).toHaveProperty('content');
  expect(geminiResponse).toHaveProperty('provider');
  expect(geminiResponse).toHaveProperty('model');
  expect(geminiResponse).toHaveProperty('tokens');
  expect(geminiResponse).toHaveProperty('cost');
  expect(geminiResponse).toHaveProperty('latency');

  // Verify Claude response structure
  expect(claudeResponse).toHaveProperty('content');
  expect(claudeResponse).toHaveProperty('provider');
  expect(claudeResponse).toHaveProperty('model');
  expect(claudeResponse).toHaveProperty('tokens');
  expect(claudeResponse).toHaveProperty('cost');
  expect(claudeResponse).toHaveProperty('latency');
}, { timeout: 20000 });

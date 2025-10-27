import { test, expect } from 'bun:test';
import { ClaudeAdapter } from '../../src/adapters/claude';
import { GeminiAdapter } from '../../src/adapters/gemini';
import { CodexAdapter } from '../../src/adapters/codex';

test('ClaudeAdapter: formats commands correctly', () => {
  const adapter = new ClaudeAdapter();
  
  const args = adapter.formatCommand('Hello, world!');
  expect(Array.isArray(args)).toBe(true);
  expect(args.length).toBeGreaterThan(0);
});

test('ClaudeAdapter: parses responses', () => {
  const adapter = new ClaudeAdapter();
  
  const raw = 'This is a test response';
  const parsed = adapter.parseResponse(raw);
  expect(typeof parsed).toBe('string');
});

test('GeminiAdapter: formats commands correctly', () => {
  const adapter = new GeminiAdapter();
  
  const args = adapter.formatCommand('Test prompt');
  expect(Array.isArray(args)).toBe(true);
  expect(args.length).toBeGreaterThan(0);
});

test('GeminiAdapter: parses responses', () => {
  const adapter = new GeminiAdapter();
  
  const raw = 'Gemini response text';
  const parsed = adapter.parseResponse(raw);
  expect(typeof parsed).toBe('string');
});

test('CodexAdapter: formats commands correctly', () => {
  const adapter = new CodexAdapter();
  
  const args = adapter.formatCommand('Write a function');
  expect(Array.isArray(args)).toBe(true);
});

test('CodexAdapter: parses responses', () => {
  const adapter = new CodexAdapter();
  
  const raw = 'function test() {}';
  const parsed = adapter.parseResponse(raw);
  expect(typeof parsed).toBe('string');
});

test('Adapters have required properties', () => {
  const adapters = [
    new ClaudeAdapter(),
    new GeminiAdapter(),
    new CodexAdapter(),
  ];

  for (const adapter of adapters) {
    expect(adapter.name).toBeTruthy();
    expect(adapter.command).toBeTruthy();
    expect(typeof adapter.supportsStreaming).toBe('boolean');
    expect(typeof adapter.canReplayContext).toBe('boolean');
  }
});

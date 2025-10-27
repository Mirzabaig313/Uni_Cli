import { test, expect, beforeEach, mock } from 'bun:test';
import { ProviderOrchestrator } from '../../src/orchestrator';

test('ProviderOrchestrator: initializes with no errors', async () => {
  const orchestrator = new ProviderOrchestrator(':memory:');
  await orchestrator.init();
  expect(orchestrator).toBeDefined();
  orchestrator.close();
});

test('ProviderOrchestrator: creates a session', async () => {
  const orchestrator = new ProviderOrchestrator(':memory:');
  await orchestrator.init();
  
  const sessionId = orchestrator.createSession('Test Session');
  expect(sessionId).toBeTruthy();
  expect(typeof sessionId).toBe('string');
  
  orchestrator.close();
});

test('ProviderOrchestrator: retrieves a created session', async () => {
  const orchestrator = new ProviderOrchestrator(':memory:');
  await orchestrator.init();
  
  const sessionId = orchestrator.createSession('Test Session');
  const session = orchestrator.getSession(sessionId);
  
  expect(session).toBeDefined();
  expect(session?.id).toBe(sessionId);
  expect(session?.name).toBe('Test Session');
  expect(session?.messages).toEqual([]);
  
  orchestrator.close();
});

test('ProviderOrchestrator: lists sessions', async () => {
  const orchestrator = new ProviderOrchestrator(':memory:');
  await orchestrator.init();
  
  orchestrator.createSession('Session 1');
  orchestrator.createSession('Session 2');
  
  const sessions = orchestrator.listSessions();
  expect(sessions.length).toBe(2);
  
  orchestrator.close();
});

test('ProviderOrchestrator: deletes a session', async () => {
  const orchestrator = new ProviderOrchestrator(':memory:');
  await orchestrator.init();
  
  const sessionId = orchestrator.createSession('To Delete');
  const deleted = orchestrator.deleteSession(sessionId);
  
  expect(deleted).toBe(true);
  expect(orchestrator.getSession(sessionId)).toBeNull();
  
  orchestrator.close();
});

test('ProviderOrchestrator: exports and imports sessions', async () => {
  const orchestrator = new ProviderOrchestrator(':memory:');
  await orchestrator.init();
  
  const sessionId = orchestrator.createSession('Original Session');
  const exported = orchestrator.exportSession(sessionId);
  
  expect(exported).toBeTruthy();
  expect(typeof exported).toBe('string');
  
  const imported = orchestrator.importSession(exported);
  expect(imported).toBeDefined();
  expect(imported.name).toBe('Original Session');
  
  orchestrator.close();
});

test('ProviderOrchestrator: gets available providers', async () => {
  const orchestrator = new ProviderOrchestrator(':memory:');
  await orchestrator.init();
  
  const providers = orchestrator.getAvailableProviders();
  expect(Array.isArray(providers)).toBe(true);
  
  orchestrator.close();
});

import { test, expect, beforeEach } from 'bun:test';
import { ProviderOrchestrator } from '../../src/orchestrator';

let orchestrator: ProviderOrchestrator;

beforeEach(() => {
  orchestrator = new ProviderOrchestrator(':memory:');
});

test('CLI: Chat command integration flow', async () => {
  await orchestrator.init();
  
  const available = orchestrator.getAvailableProviders();
  expect(Array.isArray(available)).toBe(true);
});

test('CLI: Session management workflow', () => {
  const sessionId = orchestrator.createSession('Integration Test');
  expect(sessionId).toBeTruthy();
  
  const session = orchestrator.getSession(sessionId);
  expect(session?.name).toBe('Integration Test');
  
  const sessions = orchestrator.listSessions();
  expect(sessions.length).toBeGreaterThan(0);
});

test('CLI: Session export and import workflow', () => {
  const sessionId = orchestrator.createSession('Export Test');
  
  const exported = orchestrator.exportSession(sessionId);
  expect(exported).toBeTruthy();
  
  const imported = orchestrator.importSession(exported);
  expect(imported).toBeDefined();
  if (imported) {
    expect(imported.id).not.toBe(sessionId);
    expect(imported.name).toBe('Export Test');
  }
});

test('CLI: Provider listing workflow', async () => {
  await orchestrator.init();
  
  const providers = orchestrator.getAvailableProviders();
  expect(Array.isArray(providers)).toBe(true);
});

test('CLI: Session lifecycle', () => {
  const sessionId = orchestrator.createSession('Lifecycle Test');
  
  const created = orchestrator.getSession(sessionId);
  expect(created).not.toBeNull();
  
  const list1 = orchestrator.listSessions();
  const count1 = list1.length;
  
  const deleted = orchestrator.deleteSession(sessionId);
  expect(deleted).toBe(true);
  
  const list2 = orchestrator.listSessions();
  expect(list2.length).toBe(count1 - 1);
});

test('CLI: Multiple session management', () => {
  const ids: string[] = [];
  
  for (let i = 0; i < 5; i++) {
    ids.push(orchestrator.createSession(`Session ${i}`));
  }
  
  const sessions = orchestrator.listSessions(10);
  expect(sessions.length).toBe(5);
  
  const firstId = ids[0];
  if (firstId) {
    orchestrator.deleteSession(firstId);
  }
  
  const sessionsAfter = orchestrator.listSessions(10);
  expect(sessionsAfter.length).toBe(4);
});

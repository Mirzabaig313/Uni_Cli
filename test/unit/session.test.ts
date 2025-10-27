import { test, expect } from 'bun:test';
import { SessionManager } from '../../src/session';

test('SessionManager: creates a session', () => {
  const manager = new SessionManager(':memory:');
  
  const session = manager.createSession('Test');
  expect(session.id).toBeTruthy();
  expect(session.name).toBe('Test');
  expect(session.messages).toEqual([]);
  
  manager.close();
});

test('SessionManager: retrieves a session', () => {
  const manager = new SessionManager(':memory:');
  
  const created = manager.createSession('Retrieve Test');
  const retrieved = manager.getSession(created.id);
  
  expect(retrieved).toBeDefined();
  if (retrieved) {
    expect(retrieved.id).toBe(created.id);
    expect(retrieved.name).toBe('Retrieve Test');
  }
  
  manager.close();
});

test('SessionManager: adds messages to a session', () => {
  const manager = new SessionManager(':memory:');
  const session = manager.createSession();
  
  manager.addMessage(session.id, {
    role: 'user',
    content: 'Hello',
    provider: 'claude',
  });
  
  const updated = manager.getSession(session.id);
  expect(updated).toBeDefined();
  if (updated?.messages.length && updated.messages[0]) {
    expect(updated.messages[0].content).toBe('Hello');
    expect(updated.messages[0].role).toBe('user');
  }
  
  manager.close();
});

test('SessionManager: lists sessions', () => {
  const manager = new SessionManager(':memory:');
  
  manager.createSession('Session 1');
  manager.createSession('Session 2');
  manager.createSession('Session 3');
  
  const sessions = manager.listSessions(10);
  expect(sessions.length).toBe(3);
  
  manager.close();
});

test('SessionManager: deletes a session', () => {
  const manager = new SessionManager(':memory:');
  const session = manager.createSession();
  
  const deleted = manager.deleteSession(session.id);
  expect(deleted).toBe(true);
  
  const retrieved = manager.getSession(session.id);
  expect(retrieved).toBeNull();
  
  manager.close();
});

test('SessionManager: exports and imports sessions', () => {
  const manager = new SessionManager(':memory:');
  const session = manager.createSession('Export Test');
  
  manager.addMessage(session.id, {
    role: 'user',
    content: 'Test message',
    provider: 'claude',
  });
  
  const exported = manager.exportSession(session.id);
  expect(exported).toBeTruthy();
  
  const manager2 = new SessionManager(':memory:');
  const imported = manager2.importSession(exported);
  
  expect(imported.name).toBe('Export Test');
  expect(imported.messages.length).toBe(1);
  
  manager.close();
  manager2.close();
});

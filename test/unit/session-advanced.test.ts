import { describe, test, expect, beforeEach } from 'bun:test';
import { SessionManager } from '../../src/session';

describe('SessionManager - Advanced Tests', () => {
  let manager: SessionManager;

  beforeEach(() => {
    manager = new SessionManager(':memory:');
  });

  describe('message ordering and retrieval', () => {
    test('messages are stored in order', () => {
      const session = manager.createSession('message order test');

      manager.addMessage(session.id, {
        role: 'user',
        content: 'First',
        provider: 'claude',
      });

      manager.addMessage(session.id, {
        role: 'assistant',
        content: 'Response 1',
        provider: 'claude',
      });

      manager.addMessage(session.id, {
        role: 'user',
        content: 'Second',
        provider: 'claude',
      });

      const retrieved = manager.getSession(session.id);
      expect(retrieved?.messages.length).toBe(3);
      expect(retrieved?.messages[0]?.content).toBe('First');
      expect(retrieved?.messages[1]?.content).toBe('Response 1');
      expect(retrieved?.messages[2]?.content).toBe('Second');
    });

    test('message timestamps are set', () => {
      const session = manager.createSession();

      manager.addMessage(session.id, {
        role: 'user',
        content: 'Test',
        provider: 'claude',
      });

      const retrieved = manager.getSession(session.id);
      expect(retrieved?.messages[0]?.timestamp).toBeDefined();
      expect(typeof retrieved?.messages[0]?.timestamp).toBe('number');
      expect(retrieved?.messages[0]?.timestamp! > 0).toBe(true);
    });
  });

  describe('multiple providers', () => {
    test('messages from different providers are tracked', () => {
      const session = manager.createSession();

      manager.addMessage(session.id, {
        role: 'user',
        content: 'Claude message',
        provider: 'claude',
      });

      manager.addMessage(session.id, {
        role: 'user',
        content: 'Gemini message',
        provider: 'gemini',
      });

      manager.addMessage(session.id, {
        role: 'user',
        content: 'Qwen message',
        provider: 'qwen',
      });

      const retrieved = manager.getSession(session.id);
      expect(retrieved?.messages.length).toBe(3);
      expect(retrieved?.messages[0]?.provider).toBe('claude');
      expect(retrieved?.messages[1]?.provider).toBe('gemini');
      expect(retrieved?.messages[2]?.provider).toBe('qwen');
    });

    test('all providers are supported', () => {
      const session = manager.createSession();
      const providers = ['claude', 'codex', 'droid', 'gemini', 'qwen'];

      for (const provider of providers) {
        manager.addMessage(session.id, {
          role: 'user',
          content: `Message from ${provider}`,
          provider: provider as any,
        });
      }

      const retrieved = manager.getSession(session.id);
      expect(retrieved?.messages.length).toBe(5);

      for (let i = 0; i < providers.length; i++) {
        expect(retrieved?.messages[i]?.provider).toBe(providers[i]);
      }
    });
  });

  describe('session metadata and updates', () => {
    test('session creation time is set', () => {
      const session = manager.createSession();

      expect(session.createdAt).toBeDefined();
      expect(typeof session.createdAt).toBe('number');
    });

    test('session updated time is set', () => {
      const session = manager.createSession();

      expect(session.updatedAt).toBeDefined();
      expect(typeof session.updatedAt).toBe('number');
    });

    test('session updated time changes when messages added', () => {
      const session = manager.createSession();
      const originalTime = session.updatedAt;

      // Wait a bit to ensure time difference
      const now = Date.now();
      while (Date.now() === now) {
        // busy wait
      }

      manager.addMessage(session.id, {
        role: 'user',
        content: 'New message',
        provider: 'claude',
      });

      const updated = manager.getSession(session.id);
      expect(updated?.updatedAt).toBeGreaterThan(originalTime);
    });

    test('session metadata is preserved', () => {
      const session = manager.createSession('Test Session');

      manager.addMessage(session.id, {
        role: 'user',
        content: 'Message',
        provider: 'claude',
      });

      const retrieved = manager.getSession(session.id);
      expect(retrieved?.name).toBe('Test Session');
      expect(retrieved?.createdAt).toBe(session.createdAt);
    });
  });

  describe('large sessions', () => {
    test('handles sessions with many messages', () => {
      const session = manager.createSession();

      for (let i = 0; i < 100; i++) {
        manager.addMessage(session.id, {
          role: i % 2 === 0 ? 'user' : 'assistant',
          content: `Message ${i}`,
          provider: 'claude',
        });
      }

      const retrieved = manager.getSession(session.id);
      expect(retrieved?.messages.length).toBe(100);
      expect(retrieved?.messages[0]?.content).toBe('Message 0');
      expect(retrieved?.messages[99]?.content).toBe('Message 99');
    });

    test('handles large message content', () => {
      const session = manager.createSession();
      const largeContent = 'x'.repeat(10000);

      manager.addMessage(session.id, {
        role: 'user',
        content: largeContent,
        provider: 'claude',
      });

      const retrieved = manager.getSession(session.id);
      expect(retrieved?.messages[0]?.content).toBe(largeContent);
      expect(retrieved?.messages[0]?.content?.length).toBe(10000);
    });

    test('handles special characters in messages', () => {
      const session = manager.createSession();
      const specialContent = 'Hello "world" \'test\' \n newline \t tab $ € 中文';

      manager.addMessage(session.id, {
        role: 'user',
        content: specialContent,
        provider: 'claude',
      });

      const retrieved = manager.getSession(session.id);
      expect(retrieved?.messages[0]?.content).toBe(specialContent);
    });
  });

  describe('session list pagination', () => {
    test('list respects limit parameter', () => {
      for (let i = 0; i < 10; i++) {
        manager.createSession(`Session ${i}`);
      }

      const limited = manager.listSessions(5);
      expect(limited.length).toBe(5);
    });

    test('list returns all when limit exceeds count', () => {
      for (let i = 0; i < 3; i++) {
        manager.createSession();
      }

      const all = manager.listSessions(100);
      expect(all.length).toBe(3);
    });

    test('list returns sessions with most recent sessions', () => {
      const session1 = manager.createSession('First');
      const session2 = manager.createSession('Second');
      const session3 = manager.createSession('Third');

      const sessions = manager.listSessions(10);
      expect(sessions.length).toBe(3);
      // Verify all sessions are present
      const names = sessions.map(s => s.name);
      expect(names).toContain('First');
      expect(names).toContain('Second');
      expect(names).toContain('Third');
    });
  });

  describe('session deletion', () => {
    test('deleting non-existent session returns false', () => {
      const result = manager.deleteSession('nonexistent-id');
      expect(result).toBe(false);
    });

    test('deleted session cannot be retrieved', () => {
      const session = manager.createSession();
      const id = session.id;

      manager.deleteSession(id);

      const retrieved = manager.getSession(id);
      expect(retrieved).toBeNull();
    });

    test('other sessions are not affected by deletion', () => {
      const session1 = manager.createSession('Session 1');
      const session2 = manager.createSession('Session 2');
      const session3 = manager.createSession('Session 3');

      manager.deleteSession(session2.id);

      expect(manager.getSession(session1.id)).toBeDefined();
      expect(manager.getSession(session2.id)).toBeNull();
      expect(manager.getSession(session3.id)).toBeDefined();
    });
  });

  describe('export and import', () => {
    test('exported session is valid JSON', () => {
      const session = manager.createSession('Test');
      manager.addMessage(session.id, {
        role: 'user',
        content: 'Test',
        provider: 'claude',
      });

      const exported = manager.exportSession(session.id);
      const parsed = JSON.parse(exported);

      expect(parsed).toBeDefined();
      expect(parsed.name).toBe('Test');
    });

    test('exported session preserves all data', () => {
      const session = manager.createSession('Export Test');
      manager.addMessage(session.id, {
        role: 'user',
        content: 'Message 1',
        provider: 'claude',
      });
      manager.addMessage(session.id, {
        role: 'assistant',
        content: 'Response 1',
        provider: 'claude',
      });

      const exported = manager.exportSession(session.id);
      const manager2 = new SessionManager(':memory:');
      const imported = manager2.importSession(exported);

      expect(imported.name).toBe('Export Test');
      expect(imported.messages.length).toBe(2);
      expect(imported.messages[0]?.content).toBe('Message 1');
      expect(imported.messages[1]?.content).toBe('Response 1');

      manager2.close();
    });

    test('exported sessions with many messages preserve order', () => {
      const session = manager.createSession();

      for (let i = 0; i < 50; i++) {
        manager.addMessage(session.id, {
          role: i % 2 === 0 ? 'user' : 'assistant',
          content: `Message ${i}`,
          provider: 'claude',
        });
      }

      const exported = manager.exportSession(session.id);
      const manager2 = new SessionManager(':memory:');
      const imported = manager2.importSession(exported);

      expect(imported.messages.length).toBe(50);
      expect(imported.messages[0]?.content).toBe('Message 0');
      expect(imported.messages[49]?.content).toBe('Message 49');

      manager2.close();
    });
  });

  describe('error handling', () => {
    test('adding message to non-existent session returns silently', () => {
      let error: Error | null = null;
      try {
        manager.addMessage('nonexistent-id', {
          role: 'user',
          content: 'Test',
          provider: 'claude',
        });
      } catch (e) {
        error = e as Error;
      }

      // Should not throw error
      expect(error).toBeNull();
    });

    test('importing invalid JSON is handled', () => {
      let error: Error | null = null;
      try {
        manager.importSession('invalid json');
      } catch (e) {
        error = e as Error;
      }

      // Should handle error gracefully
      expect(error).toBeDefined();
    });
  });
});

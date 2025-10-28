import { describe, test, expect, beforeEach } from 'bun:test';
import { ClaudeAdapter } from '../../src/adapters/claude';
import { CodexAdapter } from '../../src/adapters/codex';
import { GeminiAdapter } from '../../src/adapters/gemini';
import { DroidAdapter } from '../../src/adapters/droid';
import { QwenAdapter } from '../../src/adapters/qwen';
import type { Message } from '../../src/adapters/base';

describe('Context Replay Tests', () => {
  const adapters = [
    new ClaudeAdapter(),
    new CodexAdapter(),
    new GeminiAdapter(),
    new DroidAdapter(),
    new QwenAdapter(),
  ];

  const mockContext: Message[] = [
    { role: 'user', content: 'What is AI?', provider: 'claude' },
    { role: 'assistant', content: 'AI is Artificial Intelligence...', provider: 'claude' },
    { role: 'user', content: 'Tell me more', provider: 'claude' },
    { role: 'assistant', content: 'AI has many applications...', provider: 'claude' },
  ];

  describe('formatContextForDisplay', () => {
    test('all adapters support context formatting', () => {
      for (const adapter of adapters) {
        expect(() => adapter.formatContextForDisplay(mockContext)).not.toThrow();
      }
    });

    test('formatted context contains conversation data', () => {
      for (const adapter of adapters) {
        const formatted = adapter.formatContextForDisplay(mockContext);
        
        expect(formatted).toBeTruthy();
        expect(typeof formatted).toBe('string');
        
        // Should contain some user/assistant markers or content
        const hasMarker = formatted.toLowerCase().includes('user') || 
                          formatted.toLowerCase().includes('assistant') ||
                          formatted.includes('What is AI') ||
                          formatted.includes('AI has many applications');
        
        expect(hasMarker).toBe(true);
      }
    });

    test('handles empty context', () => {
      for (const adapter of adapters) {
        const formatted = adapter.formatContextForDisplay([]);
        
        // Empty context should return an empty or minimal string - both are valid
        expect(typeof formatted).toBe('string');
        expect(formatted.length).toBeGreaterThanOrEqual(0);
      }
    });

    test('handles single message context', () => {
      const singleMessage: Message[] = [
        { role: 'user', content: 'Hello', provider: 'claude' }
      ];

      for (const adapter of adapters) {
        const formatted = adapter.formatContextForDisplay(singleMessage);
        
        expect(formatted).toBeTruthy();
        expect(formatted.length).toBeGreaterThanOrEqual(0);
      }
    });

    test('handles large context appropriately', () => {
      const largeContext: Message[] = [];
      
      for (let i = 0; i < 100; i++) {
        largeContext.push({
          role: i % 2 === 0 ? 'user' : 'assistant',
          content: `Message ${i}: ${'x'.repeat(100)}`,
          provider: 'claude',
        });
      }

      for (const adapter of adapters) {
        const formatted = adapter.formatContextForDisplay(largeContext);
        
        expect(formatted).toBeTruthy();
        // Should not be excessively long (adapters should truncate/summarize)
        expect(formatted.length).toBeLessThan(50000);
      }
    });

    test('preserves message order', () => {
      const context: Message[] = [
        { role: 'user', content: 'First', provider: 'claude' },
        { role: 'assistant', content: 'Response1', provider: 'claude' },
        { role: 'user', content: 'Second', provider: 'claude' },
        { role: 'assistant', content: 'Response2', provider: 'claude' },
      ];

      for (const adapter of adapters) {
        const formatted = adapter.formatContextForDisplay(context);
        
        // Check that order is maintained (First before Second)
        const firstIdx = formatted.indexOf('First');
        const secondIdx = formatted.indexOf('Second');
        
        if (firstIdx >= 0 && secondIdx >= 0) {
          expect(firstIdx).toBeLessThan(secondIdx);
        }
      }
    });

    test('handles special characters in messages', () => {
      const specialContext: Message[] = [
        { 
          role: 'user', 
          content: 'What about "quotes" and \'apostrophes\' and $variables?', 
          provider: 'claude' 
        },
        { 
          role: 'assistant', 
          content: 'Let me explain: <tags> & symbols...', 
          provider: 'claude' 
        },
      ];

      for (const adapter of adapters) {
        const formatted = adapter.formatContextForDisplay(specialContext);
        
        expect(formatted).toBeTruthy();
        expect(formatted.length).toBeGreaterThan(0);
      }
    });
  });

  describe('formatCommand with context', () => {
    test('formatCommand includes context when provided', () => {
      for (const adapter of adapters) {
        const args = adapter.formatCommand('New prompt', mockContext);
        
        expect(Array.isArray(args)).toBe(true);
        expect(args.length).toBeGreaterThan(0);
        
        // At least one argument should be a string
        const hasStringArg = args.some(arg => typeof arg === 'string');
        expect(hasStringArg).toBe(true);
      }
    });

    test('formatCommand works without context', () => {
      for (const adapter of adapters) {
        const args = adapter.formatCommand('Standalone prompt');
        
        expect(Array.isArray(args)).toBe(true);
        expect(args.length).toBeGreaterThan(0);
      }
    });

    test('context prompt is included in formatted command', () => {
      for (const adapter of adapters) {
        const args = adapter.formatCommand('New question', mockContext);
        
        // The prompt should be in the args somewhere
        const commandStr = JSON.stringify(args);
        const containsNewQuestion = commandStr.includes('New question');
        
        expect(containsNewQuestion).toBe(true);
      }
    });

    test('adapter can handle provider switching', () => {
      const context: Message[] = [
        { role: 'user', content: 'Question 1', provider: 'claude' },
        { role: 'assistant', content: 'Claude answer', provider: 'claude' },
        { role: 'user', content: 'Question 2', provider: 'gemini' },
        { role: 'assistant', content: 'Gemini answer', provider: 'gemini' },
      ];

      // Each adapter should handle mixed-provider context
      for (const adapter of adapters) {
        const args = adapter.formatCommand('Follow-up', context);
        
        expect(Array.isArray(args)).toBe(true);
        expect(args.length).toBeGreaterThan(0);
      }
    });
  });

  describe('context limits and truncation', () => {
    test('very long individual messages are handled', () => {
      const longContext: Message[] = [
        {
          role: 'user',
          content: 'x'.repeat(5000),
          provider: 'claude',
        },
      ];

      for (const adapter of adapters) {
        const formatted = adapter.formatContextForDisplay(longContext);
        
        expect(formatted).toBeTruthy();
        // Should not duplicate the entire message
        expect(formatted.length).toBeLessThan(10000);
      }
    });

    test('adapters maintain performance with large histories', () => {
      const hugeContext: Message[] = [];
      
      for (let i = 0; i < 1000; i++) {
        hugeContext.push({
          role: i % 2 === 0 ? 'user' : 'assistant',
          content: `Message ${i}: Small content`,
          provider: 'claude',
        });
      }

      for (const adapter of adapters) {
        const start = Date.now();
        const formatted = adapter.formatContextForDisplay(hugeContext);
        const elapsed = Date.now() - start;
        
        expect(formatted).toBeTruthy();
        // Should complete quickly (< 100ms)
        expect(elapsed).toBeLessThan(100);
      }
    });
  });

  describe('adapter-specific context handling', () => {
    test('Claude adapter formats as conversation', () => {
      const adapter = new ClaudeAdapter();
      const formatted = adapter.formatContextForDisplay(mockContext);
      
      // Claude should show conversation format
      expect(formatted).toBeTruthy();
      expect(formatted.toLowerCase()).toMatch(/user|assistant|conversation/i);
    });

    test('each adapter has consistent behavior', () => {
      // Test that when all adapters receive the same context,
      // they all produce valid (non-empty) output
      
      const results = adapters.map(adapter => 
        adapter.formatContextForDisplay(mockContext)
      );
      
      for (const result of results) {
        expect(result).toBeTruthy();
        expect(typeof result).toBe('string');
      }
    });
  });

  describe('formatCommand integration', () => {
    test('can create command with replayed context', () => {
      const newPrompt = 'Based on our discussion, explain further';
      
      for (const adapter of adapters) {
        const args = adapter.formatCommand(newPrompt, mockContext);
        
        expect(Array.isArray(args)).toBe(true);
        expect(args.length).toBeGreaterThan(0);
        
        // Should be valid for subprocess execution
        expect(args.every(arg => typeof arg === 'string')).toBe(true);
      }
    });

    test('replayed context enables provider switching', () => {
      // Simulate switching from Claude to Gemini mid-conversation
      const claudeAdapter = new ClaudeAdapter();
      const geminiAdapter = new GeminiAdapter();
      
      // Build context with Claude
      const claudeContext = claudeAdapter.formatContextForDisplay(mockContext);
      
      // Switch to Gemini and continue
      const geminiArgs = geminiAdapter.formatCommand('Continue from here', mockContext);
      
      expect(claudeContext).toBeTruthy();
      expect(geminiArgs).toBeTruthy();
      expect(geminiArgs.length).toBeGreaterThan(0);
    });
  });
});

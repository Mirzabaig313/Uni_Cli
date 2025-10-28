import { describe, test, expect } from 'bun:test';
import { CLIDetector } from '../../src/utils/detector';

describe('CLIDetector', () => {
  let detector: CLIDetector;

  beforeEach(() => {
    detector = new CLIDetector();
  });

  describe('detectAll', () => {
    test('returns array of provider info', async () => {
      const providers = await detector.detectAll();

      expect(Array.isArray(providers)).toBe(true);
      expect(providers.length).toBe(5);
    });

    test('includes all expected providers', async () => {
      const providers = await detector.detectAll();
      const names = providers.map(p => p.name);

      expect(names).toContain('claude');
      expect(names).toContain('codex');
      expect(names).toContain('droid');
      expect(names).toContain('gemini');
      expect(names).toContain('qwen');
    });

    test('each provider has required fields', async () => {
      const providers = await detector.detectAll();

      for (const provider of providers) {
        expect(provider.name).toBeDefined();
        expect(provider.command).toBeDefined();
        expect(typeof provider.installed).toBe('boolean');
      }
    });

    test('installed providers have version and path', async () => {
      const providers = await detector.detectAll();

      for (const provider of providers) {
        if (provider.installed) {
          expect(provider.version).toBeDefined();
          expect(provider.path).toBeDefined();
        }
      }
    });

    test('not installed providers are marked correctly', async () => {
      const providers = await detector.detectAll();

      for (const provider of providers) {
        if (!provider.installed) {
          expect(provider.version).toBeUndefined();
          expect(provider.path).toBeUndefined();
        }
      }
    });
  });

  describe('checkProvider', () => {
    test('returns provider info for installed provider', async () => {
      const info = await detector.checkProvider('claude', 'claude');

      expect(info.name).toBe('claude');
      expect(info.command).toBe('claude');
      expect(typeof info.installed).toBe('boolean');
    });

    test('detects installed CLI tools', async () => {
      const info = await detector.checkProvider('claude', 'claude');

      if (info.installed) {
        expect(info.version).toBeDefined();
        expect(info.path).toBeDefined();
      }
    });

    test('handles nonexistent providers gracefully', async () => {
      const info = await detector.checkProvider('fake', 'fake-cli-xyz-123');

      expect(info.name).toBe('fake');
      expect(info.installed).toBe(false);
    });

    test('returns structured provider info', async () => {
      const info = await detector.checkProvider('test', 'echo');

      expect(info).toHaveProperty('name');
      expect(info).toHaveProperty('command');
      expect(info).toHaveProperty('installed');
    });
  });

  describe('validateProvider', () => {
    test('returns true for installed provider', async () => {
      const isValid = await detector.validateProvider('echo', 'echo');
      expect(isValid).toBe(true);
    });

    test('returns false for nonexistent provider', async () => {
      const isValid = await detector.validateProvider('fake', 'fake-cli-xyz');
      expect(isValid).toBe(false);
    });
  });

  describe('provider detection accuracy', () => {
    test('correctly identifies echo as installed', async () => {
      const info = await detector.checkProvider('echo', 'echo');
      expect(info.installed).toBe(true);
    });

    test('correctly identifies nonexistent command as not installed', async () => {
      const info = await detector.checkProvider('fake', 'absolutely-nonexistent-command-xyz-abc');
      expect(info.installed).toBe(false);
    });

    test('version extraction for installed commands', async () => {
      const providers = await detector.detectAll();
      const installed = providers.filter(p => p.installed);

      for (const provider of installed) {
        expect(provider.version).toBeTruthy();
        expect(typeof provider.version).toBe('string');
      }
    });

    test('path extraction for installed commands', async () => {
      const providers = await detector.detectAll();
      const installed = providers.filter(p => p.installed);

      for (const provider of installed) {
        expect(provider.path).toBeTruthy();
        expect(typeof provider.path).toBe('string');
        // Path should look like /usr/bin/command or similar
        expect(provider.path!.length).toBeGreaterThan(0);
      }
    });
  });

  describe('error handling', () => {
    test('handles detection errors gracefully', async () => {
      const detector = new CLIDetector();
      const providers = await detector.detectAll();

      expect(providers).toBeDefined();
      expect(Array.isArray(providers)).toBe(true);
    });

    test('checkProvider handles command errors', async () => {
      const info = await detector.checkProvider('invalid', 'invalid-xyz');

      expect(info).toBeDefined();
      expect(info.installed).toBe(false);
    });

    test('no errors thrown on version check failure', async () => {
      let error: Error | null = null;
      try {
        await detector.checkProvider('test', 'nonexistent-xyz');
      } catch (e) {
        error = e as Error;
      }

      expect(error).toBeNull();
    });
  });

  describe('consistency', () => {
    test('multiple calls return consistent results', async () => {
      const first = await detector.detectAll();
      const second = await detector.detectAll();

      expect(first.length).toBe(second.length);

      for (let i = 0; i < first.length; i++) {
        expect(first[i]!.name).toBe(second[i]!.name);
        expect(first[i]!.installed).toBe(second[i]!.installed);
      }
    });

    test('checkProvider is consistent with detectAll', async () => {
      const allProviders = await detector.detectAll();
      const claudeFromDetectAll = allProviders.find(p => p.name === 'claude');

      const claudeFromCheck = await detector.checkProvider('claude', 'claude');

      expect(claudeFromDetectAll!.installed).toBe(claudeFromCheck.installed);
    });
  });
});

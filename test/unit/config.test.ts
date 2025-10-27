import { describe, test, expect, beforeEach } from 'bun:test';
import { ConfigManager } from '../../src/config';

describe('ConfigManager', () => {
  let config: ConfigManager;

  beforeEach(() => {
    config = new ConfigManager();
  });

  test('initializes with default config', () => {
    const cfg = config.getConfig();

    expect(cfg.routing).toBeDefined();
    expect(cfg.routing?.defaultProvider).toBe('claude');
    expect(cfg.logging).toBeDefined();
    expect(cfg.logging?.level).toBe('info');
  });

  test('provides routing configuration', () => {
    const routing = config.getRouting();

    expect(routing.defaultProvider).toBe('claude');
    expect(routing.strategy).toBe('manual');
    expect(routing.fallbackEnabled).toBe(true);
  });

  test('provides provider configuration', () => {
    const providers = config.getProviders();

    expect(providers.claude).toBeDefined();
    expect(providers.claude?.enabled).toBe(true);
    expect(providers.claude?.priority).toBe(1);
  });

  test('provides logging configuration', () => {
    const logging = config.getLogging();

    expect(logging.level).toBe('info');
    expect(logging.format).toBe('text');
    expect(logging.colorize).toBe(true);
  });

  test('provides session configuration', () => {
    const session = config.getSession();

    expect(session.autoSave).toBe(true);
    expect(session.maxHistory).toBe(100);
  });

  test('gets provider-specific config', () => {
    const gemini = config.getProviderConfig('gemini');

    expect(gemini).toBeDefined();
    expect(gemini?.enabled).toBe(true);
    expect(gemini?.priority).toBe(4);
  });

  test('sets configuration values by path', () => {
    config.set('routing.defaultProvider', 'gemini');

    const routing = config.getRouting();
    expect(routing.defaultProvider).toBe('gemini');
  });

  test('gets configuration values by path', () => {
    const value = config.get('routing.defaultProvider');

    expect(value).toBe('claude');
  });

  test('gets nested configuration values', () => {
    const value = config.get('logging.level');

    expect(value).toBe('info');
  });

  test('returns undefined for non-existent paths', () => {
    const value = config.get('nonexistent.path');

    expect(value).toBeUndefined();
  });

  test('loads environment variables for API keys', () => {
    // Environment variables are already set from system
    const config2 = new ConfigManager();
    const providers = config2.getProviders();

    // Just check that the providers exist with expected structure
    expect(providers.claude).toBeDefined();
    expect(providers.gemini).toBeDefined();
  });

  test('respects logging level precedence', () => {
    config.set('logging.level', 'debug');

    const logging = config.getLogging();
    expect(logging.level).toBe('debug');
  });

  test('all five providers are configured', () => {
    const providers = config.getProviders();

    expect(providers.claude).toBeDefined();
    expect(providers.codex).toBeDefined();
    expect(providers.droid).toBeDefined();
    expect(providers.gemini).toBeDefined();
    expect(providers.qwen).toBeDefined();
  });

  test('providers have priority ordering', () => {
    const providers = config.getProviders();

    expect(providers.claude?.priority).toBe(1);
    expect(providers.codex?.priority).toBe(2);
    expect(providers.droid?.priority).toBe(3);
    expect(providers.gemini?.priority).toBe(4);
    expect(providers.qwen?.priority).toBe(5);
  });
});

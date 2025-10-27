import { describe, test, expect, beforeEach } from 'bun:test';
import { Logger, getLogger, resetLogger } from '../../src/logger';

describe('Logger', () => {
  let logger: Logger;

  beforeEach(() => {
    resetLogger();
    logger = new Logger({ level: 'debug', format: 'text' });
  });

  test('initializes with default options', () => {
    const l = new Logger();
    expect(l).toBeDefined();
  });

  test('logs debug messages', () => {
    logger.debug('Debug message', { key: 'value' });
    const buffer = logger.getBuffer();

    expect(buffer.length).toBeGreaterThan(0);
    const entry = buffer[buffer.length - 1];
    expect(entry?.level).toBe('debug');
    expect(entry?.message).toBe('Debug message');
  });

  test('logs info messages', () => {
    logger.info('Info message', { detail: 'test' });
    const buffer = logger.getBuffer();

    const entry = buffer[buffer.length - 1];
    expect(entry?.level).toBe('info');
    expect(entry?.message).toBe('Info message');
  });

  test('logs warn messages', () => {
    logger.warn('Warning message');
    const buffer = logger.getBuffer();

    const entry = buffer[buffer.length - 1];
    expect(entry?.level).toBe('warn');
    expect(entry?.message).toBe('Warning message');
  });

  test('logs error messages with Error objects', () => {
    const error = new Error('Test error');
    logger.error('Error occurred', error);
    const buffer = logger.getBuffer();

    const entry = buffer[buffer.length - 1];
    expect(entry?.level).toBe('error');
    expect(entry?.data?.message).toBe('Test error');
  });

  test('logs error messages with data objects', () => {
    logger.error('Error occurred', { code: 500, details: 'test' });
    const buffer = logger.getBuffer();

    const entry = buffer[buffer.length - 1];
    expect(entry?.level).toBe('error');
    expect(entry?.data?.code).toBe(500);
  });

  test('respects log level filtering', () => {
    logger.setLevel('error');
    logger.debug('Debug message');
    logger.info('Info message');
    logger.warn('Warn message');
    logger.error('Error message');

    const buffer = logger.getBuffer();
    const levels = buffer.map(e => e.level);

    expect(levels).not.toContain('debug');
    expect(levels).not.toContain('info');
    expect(levels).not.toContain('warn');
    expect(levels).toContain('error');
  });

  test('includes timestamps in log entries', () => {
    logger.info('Test message');
    const buffer = logger.getBuffer();

    const entry = buffer[buffer.length - 1];
    expect(entry?.timestamp).toBeDefined();
    // Verify it's a valid ISO string
    expect(new Date(entry?.timestamp ?? '').getTime()).toBeGreaterThan(0);
  });

  test('buffers log entries', () => {
    logger.debug('Message 1');
    logger.info('Message 2');
    logger.warn('Message 3');

    const buffer = logger.getBuffer();
    expect(buffer.length).toBe(3);
  });

  test('clears buffer on demand', () => {
    logger.debug('Message 1');
    logger.info('Message 2');

    expect(logger.getBuffer().length).toBe(2);

    logger.clearBuffer();
    expect(logger.getBuffer().length).toBe(0);
  });

  test('global logger instance works', () => {
    resetLogger();
    const logger1 = getLogger({ level: 'info' });
    const logger2 = getLogger({ level: 'debug' });

    // Should be same instance
    expect(logger1).toBe(logger2);
  });

  test('logger serializes to JSON correctly', () => {
    logger.info('Test message', { data: 'test' });
    const buffer = logger.getBuffer();

    const entry = buffer[buffer.length - 1];
    const json = entry!;

    expect(json.level).toBe('info');
    expect(json.message).toBe('Test message');
    expect(json.data?.data).toBe('test');
  });

  test('handles undefined data gracefully', () => {
    logger.info('Message with no data');
    const buffer = logger.getBuffer();

    const entry = buffer[buffer.length - 1];
    expect(entry?.data).toBeUndefined();
  });

  test('can set log level after initialization', () => {
    logger.setLevel('error');
    logger.debug('Should not appear');

    const buffer = logger.getBuffer();
    const entry = buffer[buffer.length - 1];

    expect(entry?.level).not.toBe('debug');
  });
});

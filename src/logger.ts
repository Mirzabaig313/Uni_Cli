import { writeFileSync, appendFileSync, existsSync, mkdirSync } from 'fs';
import path from 'path';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  data?: Record<string, any>;
}

const COLORS = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  gray: '\x1b[90m',
  green: '\x1b[32m',
};

const LEVEL_COLORS: Record<LogLevel, string> = {
  debug: COLORS.gray,
  info: COLORS.blue,
  warn: COLORS.yellow,
  error: COLORS.red,
};

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

export class Logger {
  private level: LogLevel = 'info';
  private format: 'json' | 'text' = 'text';
  private colorize: boolean = true;
  private filePath?: string;
  private logBuffer: LogEntry[] = [];
  private bufferSize: number = 100;

  constructor(options?: { level?: LogLevel; format?: 'json' | 'text'; filePath?: string; colorize?: boolean }) {
    if (options?.level) this.level = options.level;
    if (options?.format) this.format = options.format;
    if (options?.colorize !== undefined) this.colorize = options.colorize;

    if (options?.filePath) {
      this.filePath = options.filePath;
      this.ensureLogFile();
    }
  }

  /**
   * Ensure log file and directory exist
   */
  private ensureLogFile(): void {
    if (!this.filePath) return;

    const dir = path.dirname(this.filePath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }

    if (!existsSync(this.filePath)) {
      writeFileSync(this.filePath, '');
    }
  }

  /**
   * Format log entry
   */
  private formatLog(entry: LogEntry): string {
    if (this.format === 'json') {
      return JSON.stringify(entry);
    }

    const timestamp = entry.timestamp;
    const levelStr = entry.level.toUpperCase();
    const color = this.colorize ? LEVEL_COLORS[entry.level] : '';
    const reset = this.colorize ? COLORS.reset : '';

    let output = `${color}[${timestamp}] ${levelStr}${reset}: ${entry.message}`;

    if (entry.data && Object.keys(entry.data).length > 0) {
      const dataStr = this.colorize ? COLORS.gray + JSON.stringify(entry.data) + reset : JSON.stringify(entry.data);
      output += ` ${dataStr}`;
    }

    return output;
  }

  /**
   * Write log entry
   */
  private writeLog(entry: LogEntry): void {
    // Only log if level is high enough
    if (LEVEL_PRIORITY[entry.level] < LEVEL_PRIORITY[this.level]) {
      return;
    }

    // Add to buffer
    this.logBuffer.push(entry);

    // Flush buffer if it gets too large
    if (this.logBuffer.length >= this.bufferSize) {
      this.flush();
    }

    // Console output
    const formatted = this.formatLog(entry);
    if (entry.level === 'error') {
      console.error(formatted);
    } else if (entry.level === 'warn') {
      console.warn(formatted);
    } else {
      console.log(formatted);
    }
  }

  /**
   * Flush log buffer to file
   */
  flush(): void {
    if (!this.filePath || this.logBuffer.length === 0) {
      return;
    }

    try {
      const logs = this.logBuffer.map(entry => this.formatLog(entry)).join('\n');
      appendFileSync(this.filePath, logs + '\n');
      this.logBuffer = [];
    } catch (error) {
      console.error('Failed to write logs to file:', error);
    }
  }

  /**
   * Debug level logging
   */
  debug(message: string, data?: Record<string, any>): void {
    this.writeLog({
      timestamp: new Date().toISOString(),
      level: 'debug',
      message,
      data,
    });
  }

  /**
   * Info level logging
   */
  info(message: string, data?: Record<string, any>): void {
    this.writeLog({
      timestamp: new Date().toISOString(),
      level: 'info',
      message,
      data,
    });
  }

  /**
   * Warn level logging
   */
  warn(message: string, data?: Record<string, any>): void {
    this.writeLog({
      timestamp: new Date().toISOString(),
      level: 'warn',
      message,
      data,
    });
  }

  /**
   * Error level logging
   */
  error(message: string, data?: Record<string, any> | Error): void {
    let dataObj: Record<string, any> | undefined;

    if (data instanceof Error) {
      dataObj = {
        name: data.name,
        message: data.message,
        stack: data.stack,
      };
    } else {
      dataObj = data;
    }

    this.writeLog({
      timestamp: new Date().toISOString(),
      level: 'error',
      message,
      data: dataObj,
    });
  }

  /**
   * Set log level
   */
  setLevel(level: LogLevel): void {
    this.level = level;
  }

  /**
   * Get log buffer (for testing)
   */
  getBuffer(): LogEntry[] {
    return [...this.logBuffer];
  }

  /**
   * Clear log buffer
   */
  clearBuffer(): void {
    this.logBuffer = [];
  }

  /**
   * Close logger and flush
   */
  close(): void {
    this.flush();
  }
}

// Global logger instance
let globalLogger: Logger | null = null;

/**
 * Get or create global logger
 */
export function getLogger(options?: { level?: LogLevel; format?: 'json' | 'text'; filePath?: string; colorize?: boolean }): Logger {
  if (!globalLogger) {
    globalLogger = new Logger(options);
  }
  return globalLogger;
}

/**
 * Reset global logger (for testing)
 */
export function resetLogger(): void {
  if (globalLogger) {
    globalLogger.close();
  }
  globalLogger = null;
}

import { readFileSync, existsSync } from 'fs';
import path from 'path';

export interface ProviderConfig {
  enabled?: boolean;
  priority?: number;
  apiKey?: string;
  timeout?: number;
}

export interface RoutingConfig {
  defaultProvider?: string;
  strategy?: 'manual' | 'cost-based' | 'capability-based';
  fallbackEnabled?: boolean;
}

export interface LoggingConfig {
  level?: 'debug' | 'info' | 'warn' | 'error';
  format?: 'json' | 'text';
  file?: string;
  colorize?: boolean;
}

export interface SessionConfig {
  autoSave?: boolean;
  maxHistory?: number;
  storePath?: string;
}

export interface UnifiedConfig {
  routing?: RoutingConfig;
  providers?: {
    claude?: ProviderConfig;
    codex?: ProviderConfig;
    droid?: ProviderConfig;
    gemini?: ProviderConfig;
    qwen?: ProviderConfig;
  };
  logging?: LoggingConfig;
  session?: SessionConfig;
}

export class ConfigManager {
  private config: UnifiedConfig = {};
  private configPaths: string[] = [];

  constructor() {
    this.initializeDefaultConfig();
    this.loadConfigFiles();
    this.loadEnvironmentVariables();
  }

  /**
   * Initialize with default values
   */
  private initializeDefaultConfig(): void {
    this.config = {
      routing: {
        defaultProvider: 'claude',
        strategy: 'manual',
        fallbackEnabled: true,
      },
      providers: {
        claude: { enabled: true, priority: 1 },
        codex: { enabled: true, priority: 2 },
        droid: { enabled: true, priority: 3 },
        gemini: { enabled: true, priority: 4 },
        qwen: { enabled: true, priority: 5 },
      },
      logging: {
        level: 'info',
        format: 'text',
        colorize: true,
      },
      session: {
        autoSave: true,
        maxHistory: 100,
        storePath: path.join(Bun.env.HOME || '/tmp', '.config/atum'),
      },
    };
  }

  /**
   * Load from config files (project-level and user-level)
   */
  private loadConfigFiles(): void {
    const configFiles = [
      path.join(process.cwd(), '.atum.yaml'),
      path.join(process.cwd(), '.atum.json'),
      path.join(Bun.env.HOME || '/tmp', '.config/atum/config.yaml'),
      path.join(Bun.env.HOME || '/tmp', '.config/atum/config.json'),
    ];

    for (const file of configFiles) {
      if (existsSync(file)) {
        try {
          this.configPaths.push(file);
          const content = readFileSync(file, 'utf-8');

          if (file.endsWith('.json')) {
            const parsed = JSON.parse(content);
            this.mergeConfig(parsed);
          } else if (file.endsWith('.yaml') || file.endsWith('.yml')) {
            // For YAML, we'll use a simple parser or skip if js-yaml not available
            try {
              const YAML = require('js-yaml');
              const parsed = YAML.load(content);
              this.mergeConfig(parsed);
            } catch {
              // Skip YAML if parser not available
            }
          }
        } catch (error) {
          console.warn(`Failed to load config from ${file}`);
        }
      }
    }
  }

  /**
   * Load configuration from environment variables
   */
  private loadEnvironmentVariables(): void {
    // Routing config
    if (Bun.env.UNIFIED_DEFAULT_PROVIDER) {
      if (!this.config.routing) this.config.routing = {};
      this.config.routing.defaultProvider = Bun.env.UNIFIED_DEFAULT_PROVIDER;
    }

    if (Bun.env.UNIFIED_ROUTING_STRATEGY) {
      if (!this.config.routing) this.config.routing = {};
      this.config.routing.strategy = Bun.env.UNIFIED_ROUTING_STRATEGY as any;
    }

    // Provider API keys
    const providerEnvKeys: Record<string, string> = {
      claude: 'ANTHROPIC_API_KEY',
      gemini: 'GEMINI_API_KEY',
      codex: 'OPENAI_API_KEY',
      qwen: 'QWEN_API_KEY',
      droid: 'DROID_API_KEY',
    };

    for (const [provider, envKey] of Object.entries(providerEnvKeys)) {
      if (Bun.env[envKey]) {
        if (!this.config.providers) this.config.providers = {};
        if (!this.config.providers[provider as keyof typeof this.config.providers]) {
          this.config.providers[provider as keyof typeof this.config.providers] = {};
        }
        const providerConfig = this.config.providers[provider as keyof typeof this.config.providers];
        if (providerConfig) {
          providerConfig.apiKey = Bun.env[envKey];
        }
      }
    }

    // Logging config
    if (Bun.env.UNIFIED_LOG_LEVEL) {
      if (!this.config.logging) this.config.logging = {};
      this.config.logging.level = Bun.env.UNIFIED_LOG_LEVEL as any;
    }

    if (Bun.env.UNIFIED_LOG_FORMAT) {
      if (!this.config.logging) this.config.logging = {};
      this.config.logging.format = Bun.env.UNIFIED_LOG_FORMAT as any;
    }

    // Session config
    if (Bun.env.UNIFIED_SESSION_STORE) {
      if (!this.config.session) this.config.session = {};
      this.config.session.storePath = Bun.env.UNIFIED_SESSION_STORE;
    }
  }

  /**
   * Merge configuration (shallow merge for now)
   */
  private mergeConfig(newConfig: Partial<UnifiedConfig>): void {
    this.config = {
      ...this.config,
      ...newConfig,
      routing: { ...this.config.routing, ...newConfig.routing },
      providers: { ...this.config.providers, ...newConfig.providers },
      logging: { ...this.config.logging, ...newConfig.logging },
      session: { ...this.config.session, ...newConfig.session },
    };
  }

  /**
   * Get the complete configuration
   */
  getConfig(): UnifiedConfig {
    return this.config;
  }

  /**
   * Get specific configuration section
   */
  getRouting(): RoutingConfig {
    return this.config.routing || {};
  }

  getProviders(): Record<string, ProviderConfig> {
    return this.config.providers || {};
  }

  getLogging(): LoggingConfig {
    return this.config.logging || {};
  }

  getSession(): SessionConfig {
    return this.config.session || {};
  }

  /**
   * Get provider-specific config
   */
  getProviderConfig(name: string): ProviderConfig | undefined {
    return this.config.providers?.[name as keyof typeof this.config.providers];
  }

  /**
   * Set a configuration value
   */
  set(path: string, value: any): void {
    const keys = path.split('.');
    let current: any = this.config;

    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i]!;
      if (!current[key]) {
        current[key] = {};
      }
      current = current[key];
    }

    const lastKey = keys[keys.length - 1];
    if (lastKey !== undefined) {
      current[lastKey] = value;
    }
  }

  /**
   * Get a configuration value by path
   */
  get(path: string): any {
    const keys = path.split('.');
    let current: any = this.config;

    for (const key of keys) {
      if (current === undefined || current === null) {
        return undefined;
      }
      current = current[key];
    }

    return current;
  }

  /**
   * Get list of loaded config files
   */
  getLoadedPaths(): string[] {
    return this.configPaths;
  }
}

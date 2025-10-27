# Unified AI CLI: Bun-First Implementation Plan
## With Optional Go/Rust Components for Performance-Critical Paths

**Architecture Decision:** Primary stack is **Bun (TypeScript)** with **optional Go/Rust** for specific performance-critical components where they provide clear value.

**Timeline:** 19 weeks  
**Budget:** $95,000  
**Risk Level:** Medium  
**Success Probability:** 80%

---

## 🎯 Architecture Philosophy

### Core Principle: "Bun First, Native When Needed"

- **90% Bun/TypeScript:** CLI, business logic, provider integrations, session management
- **10% Go/Rust (Optional):** Only for proven bottlenecks or specific use cases

### Why This Hybrid Works (vs Rust+Bun FFI disaster)

**This approach AVOIDS the FFI problems:**
- Native components are **standalone executables** (not FFI-bound libraries)
- Communication via **stdio/pipes** or **local HTTP** (clean boundaries)
- Each component can be developed/tested independently
- No ABI compatibility issues
- Easy debugging (separate processes)

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     CLI Entry Point (Bun)                    │
│                  Command parsing, orchestration              │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│                  Provider Router (Bun/TS)                    │
│           Cost-based routing, failover, multiplexing         │
└─┬────────────┬────────────┬────────────┬───────────────────┘
  │            │            │            │
  ▼            ▼            ▼            ▼
┌─────────┐ ┌─────────┐ ┌─────────┐ ┌──────────────────────┐
│ Gemini  │ │  Qwen   │ │ Claude  │ │  Droid               │
│ Adapter │ │ Adapter │ │ Adapter │ │  Adapter             │
│  (Bun)  │ │  (Bun)  │ │  (Bun)  │ │  (Bun)               │
└─────────┘ └─────────┘ └─────────┘ └──────────────────────┘
     │            │            │              │
     └────────────┴────────────┴──────────────┘
                       │
       ┌───────────────▼────────────────┐
       │   Session Manager (Bun)        │
       │   SQLite via bun:sqlite        │
       └───────────────┬────────────────┘
                       │
       ┌───────────────▼────────────────────────────┐
       │   Optional Performance Layer               │
       │   (Go/Rust - only if needed)               │
       ├────────────────────────────────────────────┤
       │  • Context compressor (Go)                 │
       │  • Semantic cache matcher (Rust + ONNX)    │
       │  • Token counter (Rust)                    │
       │  • Log aggregator (Go)                     │
       └────────────────────────────────────────────┘
              ▲                    ▲
              │ stdio/exec         │ HTTP
              └────────────────────┘
```

---

## 📦 Component Breakdown

### **Core Components (100% Bun/TypeScript)**

#### 1. CLI Entry Point
**Language:** Bun/TypeScript  
**Why:** CLI parsing is not CPU-intensive, Bun is perfect

```typescript
// src/cli.ts
import { Command } from 'commander';
import { ProviderRouter } from './router';
import chalk from 'chalk';

const program = new Command();

program
  .name('unified-ai')
  .description('Unified multi-model AI CLI')
  .version('1.0.0');

program
  .command('chat')
  .argument('<prompt>', 'Your prompt')
  .option('-p, --provider <name>', 'Specific provider (gemini|qwen|claude|codex|droid)')
  .option('-s, --stream', 'Stream response')
  .option('--session <id>', 'Session ID to continue')
  .action(async (prompt, options) => {
    const router = new ProviderRouter();
    
    if (options.stream) {
      for await (const chunk of router.streamResponse(prompt, options)) {
        process.stdout.write(chunk);
      }
    } else {
      const response = await router.route(prompt, options);
      console.log(chalk.cyan(response.content));
    }
  });

program
  .command('session')
  .option('-l, --list', 'List all sessions')
  .option('-s, --switch <id>', 'Switch to session')
  .option('-d, --delete <id>', 'Delete session')
  .action(async (options) => {
    const session = new SessionManager();
    // Handle session operations
  });

program.parse();
```

#### 2. Provider Adapters
**Language:** Bun/TypeScript  
**Why:** HTTP/API calls, subprocess management - Bun excels here

```typescript
// src/providers/base.ts
export interface ProviderConfig {
  apiKey?: string;
  model: string;
  maxTokens: number;
  temperature?: number;
}

export interface ProviderResponse {
  content: string;
  provider: string;
  model: string;
  tokens: number;
  cost: number;
  latency: number;
}

export abstract class BaseProvider {
  constructor(protected config: ProviderConfig) {}
  
  abstract send(prompt: string, context?: Message[]): Promise<ProviderResponse>;
  abstract stream(prompt: string, context?: Message[]): AsyncGenerator<string>;
  abstract validateCredentials(): Promise<boolean>;
}

// src/providers/gemini.ts
import { BaseProvider } from './base';

export class GeminiProvider extends BaseProvider {
  private apiUrl = 'https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash-exp:generateContent';
  
  async send(prompt: string, context?: Message[]): Promise<ProviderResponse> {
    const startTime = Date.now();
    
    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': this.config.apiKey!
      },
      body: JSON.stringify({
        contents: this.formatContext(prompt, context),
        generationConfig: {
          maxOutputTokens: this.config.maxTokens,
          temperature: this.config.temperature
        }
      })
    });
    
    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.statusText}`);
    }
    
    const data = await response.json();
    const content = data.candidates[0].content.parts[0].text;
    
    return {
      content,
      provider: 'gemini',
      model: this.config.model,
      tokens: data.usageMetadata.totalTokenCount,
      cost: this.calculateCost(data.usageMetadata),
      latency: Date.now() - startTime
    };
  }
  
  async *stream(prompt: string, context?: Message[]): AsyncGenerator<string> {
    const response = await fetch(this.apiUrl + '?alt=sse', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': this.config.apiKey!
      },
      body: JSON.stringify({
        contents: this.formatContext(prompt, context),
        generationConfig: {
          maxOutputTokens: this.config.maxTokens
        }
      })
    });
    
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      
      const chunk = decoder.decode(value);
      // Parse SSE format
      const lines = chunk.split('\n');
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = JSON.parse(line.slice(6));
          if (data.candidates?.[0]?.content?.parts?.[0]?.text) {
            yield data.candidates[0].content.parts[0].text;
          }
        }
      }
    }
  }
  
  private formatContext(prompt: string, context?: Message[]) {
    if (!context?.length) {
      return [{ role: 'user', parts: [{ text: prompt }] }];
    }
    
    return [
      ...context.map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
      })),
      { role: 'user', parts: [{ text: prompt }] }
    ];
  }
  
  private calculateCost(usage: any): number {
    // Gemini pricing calculation
    const inputCost = (usage.promptTokenCount / 1000000) * 0.075;
    const outputCost = (usage.candidatesTokenCount / 1000000) * 0.30;
    return inputCost + outputCost;
  }
}

// src/providers/claude.ts
import Anthropic from '@anthropic-ai/sdk';
import { BaseProvider } from './base';

export class ClaudeProvider extends BaseProvider {
  private client: Anthropic;
  
  constructor(config: ProviderConfig) {
    super(config);
    this.client = new Anthropic({
      apiKey: config.apiKey
    });
  }
  
  async send(prompt: string, context?: Message[]): Promise<ProviderResponse> {
    const startTime = Date.now();
    
    const response = await this.client.messages.create({
      model: this.config.model,
      max_tokens: this.config.maxTokens,
      messages: this.formatContext(prompt, context)
    });
    
    return {
      content: response.content[0].text,
      provider: 'claude',
      model: this.config.model,
      tokens: response.usage.input_tokens + response.usage.output_tokens,
      cost: this.calculateCost(response.usage),
      latency: Date.now() - startTime
    };
  }
  
  async *stream(prompt: string, context?: Message[]): AsyncGenerator<string> {
    const stream = await this.client.messages.stream({
      model: this.config.model,
      max_tokens: this.config.maxTokens,
      messages: this.formatContext(prompt, context)
    });
    
    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta' && 
          chunk.delta.type === 'text_delta') {
        yield chunk.delta.text;
      }
    }
  }
  
  private formatContext(prompt: string, context?: Message[]) {
    const messages = context?.map(msg => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content
    })) || [];
    
    messages.push({ role: 'user', content: prompt });
    return messages;
  }
}
```

#### 3. Session Manager
**Language:** Bun/TypeScript with bun:sqlite  
**Why:** SQLite operations are I/O bound, Bun's native SQLite is excellent

```typescript
// src/session.ts
import { Database } from 'bun:sqlite';
import { randomUUID } from 'crypto';

export interface Session {
  id: string;
  name?: string;
  provider: string;
  context: Message[];
  createdAt: number;
  updatedAt: number;
  metadata: Record<string, any>;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  provider: string;
  timestamp: number;
  tokens: number;
  cost: number;
}

export class SessionManager {
  private db: Database;
  private currentSessionId: string | null = null;
  
  constructor(dbPath: string = './data/sessions.db') {
    this.db = new Database(dbPath, { create: true });
    this.initSchema();
  }
  
  private initSchema() {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        name TEXT,
        provider TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        metadata JSON
      )
    `);
    
    this.db.run(`
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        provider TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        tokens INTEGER DEFAULT 0,
        cost REAL DEFAULT 0,
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
      )
    `);
    
    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_messages_session 
      ON messages(session_id, timestamp)
    `);
  }
  
  createSession(provider: string, name?: string): Session {
    const id = randomUUID();
    const now = Date.now();
    
    this.db.run(
      `INSERT INTO sessions (id, name, provider, created_at, updated_at, metadata)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, name, provider, now, now, JSON.stringify({})]
    );
    
    this.currentSessionId = id;
    
    return {
      id,
      name,
      provider,
      context: [],
      createdAt: now,
      updatedAt: now,
      metadata: {}
    };
  }
  
  getSession(id: string): Session | null {
    const session = this.db.query(
      `SELECT * FROM sessions WHERE id = ?`
    ).get(id);
    
    if (!session) return null;
    
    const messages = this.db.query(
      `SELECT role, content, provider, timestamp, tokens, cost 
       FROM messages 
       WHERE session_id = ? 
       ORDER BY timestamp ASC`
    ).all(id) as Message[];
    
    return {
      id: session.id,
      name: session.name,
      provider: session.provider,
      context: messages,
      createdAt: session.created_at,
      updatedAt: session.updated_at,
      metadata: JSON.parse(session.metadata)
    };
  }
  
  addMessage(sessionId: string, message: Omit<Message, 'timestamp'>): void {
    const timestamp = Date.now();
    
    this.db.run(
      `INSERT INTO messages (session_id, role, content, provider, timestamp, tokens, cost)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [sessionId, message.role, message.content, message.provider, 
       timestamp, message.tokens, message.cost]
    );
    
    this.db.run(
      `UPDATE sessions SET updated_at = ? WHERE id = ?`,
      [timestamp, sessionId]
    );
  }
  
  listSessions(limit: number = 20): Session[] {
    const sessions = this.db.query(
      `SELECT id, name, provider, created_at, updated_at, metadata 
       FROM sessions 
       ORDER BY updated_at DESC 
       LIMIT ?`
    ).all(limit);
    
    return sessions.map(s => ({
      id: s.id,
      name: s.name,
      provider: s.provider,
      context: [], // Don't load full context for list
      createdAt: s.created_at,
      updatedAt: s.updated_at,
      metadata: JSON.parse(s.metadata)
    }));
  }
  
  deleteSession(id: string): boolean {
    const result = this.db.run(`DELETE FROM sessions WHERE id = ?`, [id]);
    return result.changes > 0;
  }
  
  getCurrentSession(): Session | null {
    if (!this.currentSessionId) return null;
    return this.getSession(this.currentSessionId);
  }
  
  switchSession(id: string): boolean {
    const session = this.getSession(id);
    if (!session) return false;
    this.currentSessionId = id;
    return true;
  }
}
```

#### 4. Provider Router
**Language:** Bun/TypeScript  
**Why:** Business logic, routing decisions - TypeScript is perfect

```typescript
// src/router.ts
import { BaseProvider } from './providers/base';
import { GeminiProvider } from './providers/gemini';
import { ClaudeProvider } from './providers/claude';
import { SessionManager } from './session';
import { loadConfig } from './config';

export type RoutingStrategy = 'manual' | 'cost-based' | 'capability-based' | 'performance-based';

export interface RouteOptions {
  provider?: string;
  strategy?: RoutingStrategy;
  sessionId?: string;
  maxRetries?: number;
}

export class ProviderRouter {
  private providers: Map<string, BaseProvider>;
  private config: any;
  private sessionManager: SessionManager;
  private stats: Map<string, ProviderStats> = new Map();
  
  constructor() {
    this.config = loadConfig();
    this.sessionManager = new SessionManager();
    this.providers = this.initializeProviders();
  }
  
  private initializeProviders(): Map<string, BaseProvider> {
    const providers = new Map();
    
    if (this.config.providers.gemini?.enabled) {
      providers.set('gemini', new GeminiProvider(this.config.providers.gemini));
    }
    
    if (this.config.providers.claude?.enabled) {
      providers.set('claude', new ClaudeProvider(this.config.providers.claude));
    }
    
    // ... other providers
    
    return providers;
  }
  
  async route(prompt: string, options: RouteOptions = {}): Promise<ProviderResponse> {
    const strategy = options.strategy || this.config.routing.strategy;
    const provider = options.provider || this.selectProvider(strategy, prompt);
    
    if (!this.providers.has(provider)) {
      throw new Error(`Provider ${provider} not available`);
    }
    
    const session = options.sessionId 
      ? this.sessionManager.getSession(options.sessionId)
      : this.sessionManager.getCurrentSession();
    
    const providerInstance = this.providers.get(provider)!;
    
    try {
      const response = await providerInstance.send(prompt, session?.context);
      
      // Update session
      if (session) {
        this.sessionManager.addMessage(session.id, {
          role: 'user',
          content: prompt,
          provider,
          tokens: 0,
          cost: 0
        });
        
        this.sessionManager.addMessage(session.id, {
          role: 'assistant',
          content: response.content,
          provider: response.provider,
          tokens: response.tokens,
          cost: response.cost
        });
      }
      
      // Update stats
      this.updateStats(provider, response);
      
      return response;
      
    } catch (error) {
      console.error(`Provider ${provider} failed:`, error);
      
      // Try failover
      if (options.maxRetries !== 0) {
        const fallbackProvider = this.selectFallbackProvider(provider);
        if (fallbackProvider) {
          return this.route(prompt, {
            ...options,
            provider: fallbackProvider,
            maxRetries: (options.maxRetries || 2) - 1
          });
        }
      }
      
      throw error;
    }
  }
  
  async *streamResponse(prompt: string, options: RouteOptions = {}): AsyncGenerator<string> {
    const provider = options.provider || this.selectProvider('cost-based', prompt);
    const providerInstance = this.providers.get(provider)!;
    
    const session = options.sessionId 
      ? this.sessionManager.getSession(options.sessionId)
      : this.sessionManager.getCurrentSession();
    
    yield* providerInstance.stream(prompt, session?.context);
  }
  
  private selectProvider(strategy: RoutingStrategy, prompt: string): string {
    switch (strategy) {
      case 'cost-based':
        return this.selectByCost();
      case 'capability-based':
        return this.selectByCapability(prompt);
      case 'performance-based':
        return this.selectByPerformance();
      default:
        return this.config.routing.default || 'gemini';
    }
  }
  
  private selectByCost(): string {
    // Prefer free-tier providers
    const freeTierOrder = ['gemini', 'qwen', 'claude', 'codex', 'droid'];
    
    for (const provider of freeTierOrder) {
      if (this.providers.has(provider) && this.isWithinRateLimit(provider)) {
        return provider;
      }
    }
    
    return freeTierOrder[0]; // Default to first
  }
  
  private selectByCapability(prompt: string): string {
    // Simple heuristic - can be enhanced
    if (prompt.toLowerCase().includes('code')) {
      return 'qwen'; // Best for coding
    }
    if (prompt.length > 5000) {
      return 'gemini'; // Large context
    }
    return 'claude'; // Good reasoning
  }
  
  private selectByPerformance(): string {
    // Select provider with best avg latency
    let bestProvider = 'gemini';
    let bestLatency = Infinity;
    
    for (const [name, stats] of this.stats) {
      if (stats.avgLatency < bestLatency && this.providers.has(name)) {
        bestProvider = name;
        bestLatency = stats.avgLatency;
      }
    }
    
    return bestProvider;
  }
  
  private selectFallbackProvider(failed: string): string | null {
    const fallbackOrder = this.config.routing.fallback_order || 
      ['gemini', 'qwen', 'claude', 'codex', 'droid'];
    
    const index = fallbackOrder.indexOf(failed);
    if (index === -1 || index === fallbackOrder.length - 1) {
      return null;
    }
    
    return fallbackOrder[index + 1];
  }
  
  private isWithinRateLimit(provider: string): boolean {
    // TODO: Implement rate limit tracking
    return true;
  }
  
  private updateStats(provider: string, response: ProviderResponse): void {
    const stats = this.stats.get(provider) || {
      requests: 0,
      avgLatency: 0,
      errors: 0,
      totalCost: 0
    };
    
    stats.requests++;
    stats.avgLatency = (stats.avgLatency * (stats.requests - 1) + response.latency) / stats.requests;
    stats.totalCost += response.cost;
    
    this.stats.set(provider, stats);
  }
}

interface ProviderStats {
  requests: number;
  avgLatency: number;
  errors: number;
  totalCost: number;
}
```

---

### **Optional Performance Components (Go/Rust)**

These are **standalone executables** that Bun calls via subprocess or HTTP when needed.

#### 1. Context Compressor (Go) - OPTIONAL
**When to add:** If context windows frequently exceed limits  
**Why Go:** Excellent text processing, fast compilation

```go
// tools/context-compressor/main.go
package main

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"
)

type Message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type CompressRequest struct {
	Messages   []Message `json:"messages"`
	MaxTokens  int       `json:"maxTokens"`
	Strategy   string    `json:"strategy"` // "summarize", "truncate", "sliding-window"
}

func main() {
	var req CompressRequest
	if err := json.NewDecoder(os.Stdin).Decode(&req); err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
		os.Exit(1)
	}
	
	compressed := compressMessages(req.Messages, req.MaxTokens, req.Strategy)
	
	json.NewEncoder(os.Stdout).Encode(compressed)
}

func compressMessages(messages []Message, maxTokens int, strategy string) []Message {
	switch strategy {
	case "truncate":
		return truncateOldest(messages, maxTokens)
	case "sliding-window":
		return slidingWindow(messages, maxTokens)
	default:
		return messages
	}
}

func truncateOldest(messages []Message, maxTokens int) []Message {
	// Simple token estimation: ~4 chars per token
	currentTokens := 0
	result := []Message{}
	
	// Keep most recent messages
	for i := len(messages) - 1; i >= 0; i-- {
		msgTokens := len(messages[i].Content) / 4
		if currentTokens + msgTokens > maxTokens {
			break
		}
		result = append([]Message{messages[i]}, result...)
		currentTokens += msgTokens
	}
	
	return result
}

func slidingWindow(messages []Message, maxTokens int) []Message {
	// Keep first system message + recent conversation
	if len(messages) == 0 {
		return messages
	}
	
	result := []Message{messages[0]} // System message
	currentTokens := len(messages[0].Content) / 4
	
	for i := len(messages) - 1; i > 0; i-- {
		msgTokens := len(messages[i].Content) / 4
		if currentTokens + msgTokens > maxTokens {
			break
		}
		result = append([]Message{messages[i]}, result...)
		currentTokens += msgTokens
	}
	
	return result
}
```

**Usage from Bun:**
```typescript
// src/utils/compress.ts
import { spawn } from 'bun';

export async function compressContext(
  messages: Message[], 
  maxTokens: number,
  strategy: string = 'sliding-window'
): Promise<Message[]> {
  const proc = spawn(['./bin/context-compressor'], {
    stdin: 'pipe',
    stdout: 'pipe',
    stderr: 'pipe'
  });
  
  const input = JSON.stringify({ messages, maxTokens, strategy });
  proc.stdin.write(input);
  proc.stdin.end();
  
  const output = await new Response(proc.stdout).text();
  return JSON.parse(output);
}
```

#### 2. Semantic Cache Matcher (Rust + ONNX) - OPTIONAL
**When to add:** For production deployments with high query volume  
**Why Rust:** Best performance for embedding similarity calculations

```rust
// tools/semantic-cache/src/main.rs
use std::io::{self, Read};
use serde::{Deserialize, Serialize};
use ndarray::Array1;

#[derive(Deserialize)]
struct CacheRequest {
    query: String,
    cached_queries: Vec<CachedQuery>,
    threshold: f32,
}

#[derive(Deserialize)]
struct CachedQuery {
    text: String,
    embedding: Vec<f32>,
    response: String,
}

#[derive(Serialize)]
struct CacheResponse {
    hit: bool,
    response: Option<String>,
    similarity: f32,
}

fn main() -> io::Result<()> {
    let mut buffer = String::new();
    io::stdin().read_to_string(&mut buffer)?;
    
    let req: CacheRequest = serde_json::from_str(&buffer)?;
    
    // Generate embedding for query (would use ONNX model in practice)
    let query_embedding = generate_embedding(&req.query);
    
    // Find best match
    let mut best_match: Option<&CachedQuery> = None;
    let mut best_similarity = 0.0f32;
    
    for cached in &req.cached_queries {
        let similarity = cosine_similarity(
            &query_embedding,
            &cached.embedding
        );
        
        if similarity > best_similarity {
            best_similarity = similarity;
            best_match = Some(cached);
        }
    }
    
    let response = if best_similarity >= req.threshold {
        CacheResponse {
            hit: true,
            response: best_match.map(|m| m.response.clone()),
            similarity: best_similarity,
        }
    } else {
        CacheResponse {
            hit: false,
            response: None,
            similarity: best_similarity,
        }
    };
    
    println!("{}", serde_json::to_string(&response)?);
    Ok(())
}

fn cosine_similarity(a: &[f32], b: &[f32]) -> f32 {
    let dot: f32 = a.iter().zip(b.iter()).map(|(x, y)| x * y).sum();
    let mag_a: f32 = a.iter().map(|x| x * x).sum::<f32>().sqrt();
    let mag_b: f32 = b.iter().map(|x| x * x).sum::<f32>().sqrt();
    dot / (mag_a * mag_b)
}

fn generate_embedding(text: &str) -> Vec<f32> {
    // Placeholder - would use ONNX Runtime with sentence-transformers model
    vec![0.0; 384]
}
```

#### 3. Fast Token Counter (Rust) - OPTIONAL
**When to add:** For accurate token counting across multiple providers  
**Why Rust:** tiktoken Rust bindings are very fast

```rust
// tools/token-counter/src/main.rs
use tiktoken_rs::cl100k_base;
use serde::{Deserialize, Serialize};
use std::io::{self, Read};

#[derive(Deserialize)]
struct CountRequest {
    text: String,
    model: String,
}

#[derive(Serialize)]
struct CountResponse {
    tokens: usize,
    characters: usize,
}

fn main() -> io::Result<()> {
    let mut buffer = String::new();
    io::stdin().read_to_string(&mut buffer)?;
    
    let req: CountRequest = serde_json::from_str(&buffer)?;
    
    let bpe = cl100k_base().unwrap();
    let tokens = bpe.encode_with_special_tokens(&req.text);
    
    let response = CountResponse {
        tokens: tokens.len(),
        characters: req.text.len(),
    };
    
    println!("{}", serde_json::to_string(&response)?);
    Ok(())
}
```

---

## 📊 Decision Matrix: When to Add Go/Rust Components

| Component | Add If | Language | Priority |
|-----------|--------|----------|----------|
| **Context Compressor** | Context windows frequently exceed 100K tokens | Go | Low (MVP: use simple truncation in TS) |
| **Semantic Cache** | >1000 requests/day, need faster cache lookups | Rust | Low (MVP: exact match cache in TS) |
| **Token Counter** | Need precise multi-model token counting | Rust | Medium (MVP: estimate in TS) |
| **Log Aggregator** | Distributed deployment, high throughput logging | Go | Low (MVP: structured logging in TS) |
| **Rate Limiter** | Complex multi-tenant rate limiting | Go/Rust | Low (MVP: simple in-memory in TS) |

**Default for MVP: Don't add any Go/Rust components. Add only if benchmarks prove they're needed.**

---

## 🚀 Development Roadmap: 19 Weeks

### Phase 0: PoC & Setup (Week 0-1)

**Week 0: Proof of Concept**
- Set up Bun project structure
- Implement basic CLI with Commander
- Create 2 provider adapters (Gemini + Claude)
- Test streaming responses
- Benchmark performance

**Deliverable:** Working PoC with 2 providers

---

### Phase 1: Foundation (Weeks 1-3)

**Week 1: Project Setup**
- Initialize monorepo structure
- Set up TypeScript configuration
- Configure bun:test
- Set up CI/CD (GitHub Actions)
- Create contribution guidelines

**Week 2: Core Architecture**
- Implement BaseProvider interface
- Create ProviderRegistry
- Build SessionManager with SQLite
- Configuration system (YAML + env vars)
- Error handling framework

**Week 3: Security & Config**
- Secure credential storage
- Environment variable management
- Rate limit tracking structure
- Logging framework (structured logs)
- Input validation

**Deliverable:** Solid foundation ready for provider integration

---

### Phase 2: Provider Integration (Weeks 4-10)

**Week 4-5: Primary Providers**
- Gemini adapter (API + CLI subprocess)
- Qwen adapter (API + CLI subprocess)
- Provider health checks
- Unit tests for each adapter

**Week 6-7: Additional Providers**
- Claude adapter (Anthropic SDK)
- Codex adapter (OpenAI SDK + CLI)
- Droid adapter (CLI subprocess)
- Integration tests

**Week 8: Streaming & Async**
- Streaming response implementation for all providers
- Async request handling
- Concurrent provider calls
- Performance optimization

**Week 9: Router & Strategy**
- Implement ProviderRouter
- Cost-based routing
- Capability-based routing
- Performance-based routing
- Failover logic

**Week 10: Context Management**
- Cross-provider context switching
- Context compression (TypeScript version)
- Session persistence
- Context window management

**Deliverable:** All 5 providers integrated with intelligent routing

---

### Phase 3: Advanced Features (Weeks 11-16)

**Week 11-12: Caching System**
- Response cache (exact match)
- TTL management
- Cache invalidation
- Stats tracking

**Week 13: Rate Limiting**
- Per-provider rate tracking
- Queue system for requests
- User notifications
- Graceful degradation

**Week 14: MCP Integration**
- Model Context Protocol client
- Tool discovery
- Tool execution
- Provider integration with MCP tools

**Week 15-16: Testing & QA**
- Unit test coverage >80%
- Integration tests
- E2E workflow tests
- Performance benchmarks
- Chaos testing (failover scenarios)
- Load testing

**Deliverable:** Production-ready system with comprehensive tests

---

### Phase 4: Polish & Deploy (Weeks 17-19)

**Week 17: Documentation**
- User guide
- API reference
- Configuration guide
- Provider-specific docs
- Troubleshooting guide

**Week 18: Build & Distribution**
- Compile to single binary (`bun build --compile`)
- Create platform-specific builds (macOS, Linux, Windows)
- Package for Homebrew
- Publish to npm (optional)
- Docker image

**Week 19: Launch Preparation**
- Beta testing with 10-20 users
- Bug fixes from beta
- Performance tuning
- Release v1.0
- Community announcement

**Deliverable:** v1.0 released and publicly available

---

## 🛠️ Project Structure

```
unified-ai-cli/
├── src/
│   ├── cli.ts                    # CLI entry point
│   ├── router.ts                 # Provider routing logic
│   ├── session.ts                # Session management
│   ├── config.ts                 # Configuration loader
│   ├── providers/
│   │   ├── base.ts               # BaseProvider interface
│   │   ├── gemini.ts             # Gemini adapter
│   │   ├── qwen.ts               # Qwen adapter
│   │   ├── claude.ts             # Claude adapter
│   │   ├── codex.ts              # Codex adapter
│   │   └── droid.ts              # Droid adapter
│   ├── utils/
│   │   ├── logger.ts             # Structured logging
│   │   ├── cache.ts              # Caching utilities
│   │   ├── rate-limit.ts         # Rate limiting
│   │   └── compress.ts           # Context compression (calls Go if available)
│   └── types/
│       ├── provider.ts           # Provider types
│       ├── session.ts            # Session types
│       └── config.ts             # Config types
├── tools/                        # Optional Go/Rust components
│   ├── context-compressor/       # Go: Fast context compression
│   ├── semantic-cache/           # Rust: Semantic similarity
│   └── token-counter/            # Rust: Accurate token counting
├── test/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── docs/
│   ├── getting-started.md
│   ├── configuration.md
│   ├── providers.md
│   └── development.md
├── .github/
│   └── workflows/
│       ├── test.yml
│       ├── build.yml
│       └── release.yml
├── package.json
├── tsconfig.json
├── bun.lockb
└── README.md
```

---

## 🧪 Testing Strategy

### Unit Tests (Bun Test)
```typescript
// test/unit/router.test.ts
import { test, expect, mock } from 'bun:test';
import { ProviderRouter } from '../src/router';

test('routes to cost-optimal provider', async () => {
  const router = new ProviderRouter();
  const provider = router.selectProvider('cost-based', 'test prompt');
  expect(['gemini', 'qwen']).toContain(provider);
});

test('handles provider failure with failover', async () => {
  const router = new ProviderRouter();
  
  // Mock gemini to fail
  mock.module('../src/providers/gemini', () => ({
    GeminiProvider: class {
      async send() {
        throw new Error('Provider unavailable');
      }
    }
  }));
  
  const response = await router.route('test', { provider: 'gemini' });
  expect(response.provider).not.toBe('gemini'); // Should failover
});
```

### Integration Tests
```typescript
// test/integration/providers.test.ts
import { test, expect } from 'bun:test';
import { GeminiProvider } from '../src/providers/gemini';

test('gemini provider sends and receives', async () => {
  const provider = new GeminiProvider({
    apiKey: process.env.GEMINI_API_KEY!,
    model: 'gemini-2.0-flash-exp',
    maxTokens: 1000
  });
  
  const response = await provider.send('Say hello');
  
  expect(response.content).toBeDefined();
  expect(response.provider).toBe('gemini');
  expect(response.tokens).toBeGreaterThan(0);
}, { timeout: 10000 });
```

### E2E Tests
```typescript
// test/e2e/full-workflow.test.ts
import { test, expect } from 'bun:test';
import { $ } from 'bun';

test('complete chat workflow', async () => {
  // Create session
  const createResult = await $`./unified-ai session --create --provider gemini`.text();
  const sessionId = extractSessionId(createResult);
  
  // Send message
  const chatResult = await $`./unified-ai chat "Hello" --session ${sessionId}`.text();
  expect(chatResult).toContain('Hello'); // Response should echo or respond
  
  // List sessions
  const listResult = await $`./unified-ai session --list`.text();
  expect(listResult).toContain(sessionId);
  
  // Delete session
  await $`./unified-ai session --delete ${sessionId}`;
  
  const listAfter = await $`./unified-ai session --list`.text();
  expect(listAfter).not.toContain(sessionId);
});
```

---

## 📦 Build & Distribution

### Single Binary Compilation
```bash
# Build for current platform
bun build --compile --minify ./src/cli.ts --outfile unified-ai

# Build for all platforms
bun run build:all  # Defined in package.json
```

**package.json:**
```json
{
  "name": "unified-ai-cli",
  "version": "1.0.0",
  "type": "module",
  "bin": {
    "unified-ai": "./dist/unified-ai"
  },
  "scripts": {
    "dev": "bun run src/cli.ts",
    "build": "bun build --compile --minify ./src/cli.ts --outfile dist/unified-ai",
    "build:all": "bun run build:macos && bun run build:linux && bun run build:windows",
    "build:macos": "bun build --compile --target=bun-darwin-arm64 --minify ./src/cli.ts --outfile dist/unified-ai-darwin-arm64",
    "build:linux": "bun build --compile --target=bun-linux-x64 --minify ./src/cli.ts --outfile dist/unified-ai-linux-x64",
    "build:windows": "bun build --compile --target=bun-windows-x64 --minify ./src/cli.ts --outfile dist/unified-ai-windows-x64.exe",
    "test": "bun test",
    "test:watch": "bun test --watch",
    "test:coverage": "bun test --coverage"
  },
  "dependencies": {
    "@anthropic-ai/sdk": "^0.25.0",
    "openai": "^4.47.0",
    "commander": "^11.1.0",
    "chalk": "^5.3.0",
    "js-yaml": "^4.1.0",
    "ora": "^7.0.1"
  },
  "devDependencies": {
    "@types/node": "^20.12.12",
    "bun-types": "latest"
  }
}
```

### Distribution Channels

**1. GitHub Releases**
```yaml
# .github/workflows/release.yml
name: Release

on:
  push:
    tags:
      - 'v*'

jobs:
  build:
    runs-on: ${{ matrix.os }}
    strategy:
      matrix:
        os: [ubuntu-latest, macos-latest, windows-latest]
    
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v1
      
      - run: bun install
      - run: bun run build
      
      - name: Upload artifacts
        uses: actions/upload-artifact@v4
        with:
          name: unified-ai-${{ matrix.os }}
          path: dist/
      
      - name: Create Release
        uses: softprops/action-gh-release@v1
        with:
          files: dist/*
```

**2. Homebrew Tap**
```ruby
# Formula/unified-ai.rb
class UnifiedAi < Formula
  desc "Unified multi-model AI CLI"
  homepage "https://github.com/yourusername/unified-ai-cli"
  url "https://github.com/yourusername/unified-ai-cli/releases/download/v1.0.0/unified-ai-darwin-arm64"
  sha256 "..."
  version "1.0.0"

  def install
    bin.install "unified-ai-darwin-arm64" => "unified-ai"
  end

  test do
    system "#{bin}/unified-ai", "--version"
  end
end
```

**3. npm (Optional)**
```bash
npm publish  # Publishes as @yourusername/unified-ai-cli
```

---

## 💰 Budget Breakdown

| Item | Cost | Notes |
|------|------|-------|
| **Development (2.5 FTE × 19 weeks)** | $95,000 | Primary cost |
| **Infrastructure** | $500 | CI/CD, hosting docs |
| **API Testing Credits** | $500 | Provider API testing |
| **Tools/Services** | $200 | Domain, misc tools |
| **Risk Buffer (15%)** | $14,400 | Contingency |
| **TOTAL** | **$110,600** | |

---

## 🎯 Success Metrics

### Technical Metrics
- [ ] <100ms overhead vs direct provider
- [ ] >80% test coverage
- [ ] <5% error rate
- [ ] All 5 providers integrated
- [ ] Streaming working for all providers
- [ ] Single binary <100MB

### User Metrics (3 months post-launch)
- [ ] 5,000+ downloads
- [ ] 300+ GitHub stars
- [ ] 20+ contributors
- [ ] <7 day avg issue resolution
- [ ] 90%+ positive feedback

### Business Metrics
- [ ] Featured in AI dev blogs
- [ ] Active community (Discord/Discussions)
- [ ] 5+ enterprise inquiries
- [ ] Sustainable maintenance model

---

## ⚠️ Risks & Mitigation

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| **Provider API changes** | Medium | High | Version pinning, adapter pattern, comprehensive tests |
| **Bun ecosystem changes** | Low | Medium | Pin Bun version, monitor releases |
| **Performance issues** | Low | Medium | Benchmarking, profiling, add Go/Rust if needed |
| **Security vulnerabilities** | Low | High | Security audit, encrypted storage, input validation |
| **Community adoption** | Medium | High | Excellent docs, responsive support, low barrier to entry |

**Overall Risk Level:** Medium (acceptable for v1.0)

---

## 🚀 Quick Start (For Development)

```bash
# Clone and setup
git clone https://github.com/yourusername/unified-ai-cli
cd unified-ai-cli
bun install

# Configure
cp .env.example .env
# Edit .env with your API keys

# Run in dev mode
bun run dev chat "Hello!"

# Run tests
bun test

# Build
bun run build

# Run compiled binary
./dist/unified-ai chat "Hello!"
```

---

## 📚 Example Usage

```bash
# Basic usage
unified-ai chat "Explain quantum computing"

# Specify provider
unified-ai chat "Write a function to parse JSON" --provider qwen

# Stream response
unified-ai chat "Tell me a story" --stream

# Session management
unified-ai session --create --provider gemini --name "my-project"
unified-ai chat "Let's work on authentication" --session my-project
unified-ai chat "Now add JWT tokens" --session my-project  # Continues context

# List sessions
unified-ai session --list

# Switch provider mid-conversation
unified-ai chat "Can you explain the last answer in simpler terms?" --provider claude

# View stats
unified-ai stats --provider gemini

# Configuration
unified-ai config --set providers.gemini.model gemini-2.5-pro
unified-ai config --show
```

---

## 🎓 Decision: When to Add Go/Rust Components

### Start with Pure Bun

**Do NOT add Go/Rust components initially.** Build the entire MVP in Bun/TypeScript.

### Add Go/Rust Only If:

1. **Benchmarks prove performance bottleneck** (measure first!)
2. **User complaints about specific slow operations**
3. **Cost analysis shows significant savings** (e.g., cloud function costs)
4. **Battle-tested and stable** Bun implementation exists first

### How to Add (When Needed):

1. **Build as standalone executable** (not FFI library)
2. **Communicate via stdio/pipes** (clean interface)
3. **Add graceful fallback** to TypeScript version
4. **Document performance improvement** with benchmarks

**Example integration:**
```typescript
// src/utils/compress.ts
export async function compressContext(messages: Message[]): Promise<Message[]> {
  // Try Go version first (if available)
  if (await fileExists('./bin/context-compressor')) {
    try {
      return await compressWithGo(messages);
    } catch (e) {
      console.warn('Go compressor failed, falling back to TS', e);
    }
  }
  
  // Fallback to TypeScript version
  return compressWithTypeScript(messages);
}
```

---

## ✅ Recommendation

**Proceed with pure Bun (TypeScript) for MVP.**

Add Go/Rust components only after:
1. MVP is working and deployed
2. Performance benchmarks identify specific bottlenecks
3. The team has bandwidth for polyglot maintenance

**Success factors:**
- ✅ Single language reduces complexity (vs Rust+Bun FFI disaster)
- ✅ Fast development (19 weeks)
- ✅ Lower cost ($110K)
- ✅ Modern tooling
- ✅ Flexibility to add native components later if proven necessary

**This is the best balance of speed, cost, performance, and maintainability.**

---

*Document Version: 1.0*  
*Date: October 27, 2025*  
*Status: Ready for Implementation*

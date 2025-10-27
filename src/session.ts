import { Database } from 'bun:sqlite';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

export interface Message {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  provider: string;
  timestamp: number;
}

export interface Session {
  id: string;
  name?: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  metadata: Record<string, any>;
}

export class SessionManager {
  private db: Database;
  private currentSessionId: string | null = null;
  private dbPath: string;

  constructor(dbPath?: string) {
    this.dbPath = dbPath || path.join(process.cwd(), 'data', 'sessions.db');
    
    // Ensure data directory exists
    const dataDir = path.dirname(this.dbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    this.db = new Database(this.dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        name TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        metadata TEXT
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
        content TEXT NOT NULL,
        provider TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_messages_session 
        ON messages(session_id, timestamp);
    `);
  }

  createSession(name?: string): Session {
    const id = randomUUID();
    const now = Date.now();

    this.db.run(
      `INSERT INTO sessions (id, name, created_at, updated_at, metadata)
       VALUES (?, ?, ?, ?, ?)`,
      [id, name ?? null, now, now, JSON.stringify({})]
    );

    this.currentSessionId = id;

    return {
      id,
      name,
      createdAt: now,
      updatedAt: now,
      messages: [],
      metadata: {},
    };
  }

  getSession(id: string): Session | null {
    const row = this.db.query(
      `SELECT id, name, created_at, updated_at, metadata FROM sessions WHERE id = ?`
    ).get(id) as any;

    if (!row) return null;

    const messages = this.db.query(
      `SELECT id, role, content, provider, timestamp FROM messages 
       WHERE session_id = ? ORDER BY timestamp ASC`
    ).all(id) as Message[];

    return {
      id: row.id,
      name: row.name,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      messages,
      metadata: JSON.parse(row.metadata || '{}'),
    };
  }

  addMessage(sessionId: string, message: Omit<Message, 'id' | 'timestamp'>): void {
    const id = randomUUID();
    const timestamp = Date.now();

    this.db.run(
      `INSERT INTO messages (id, session_id, role, content, provider, timestamp)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, sessionId, message.role, message.content, message.provider, timestamp]
    );

    this.db.run(
      `UPDATE sessions SET updated_at = ? WHERE id = ?`,
      [timestamp, sessionId]
    );
  }

  listSessions(limit: number = 20): Session[] {
    const rows = this.db.query(
      `SELECT id, name, created_at, updated_at, metadata FROM sessions 
       ORDER BY updated_at DESC LIMIT ?`
    ).all(limit) as any[];

    return rows.map(row => ({
      id: row.id,
      name: row.name,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      messages: [], // Don't load messages for list view
      metadata: JSON.parse(row.metadata || '{}'),
    }));
  }

  deleteSession(id: string): boolean {
    const result = this.db.run(`DELETE FROM sessions WHERE id = ?`, [id]);
    return (result.changes ?? 0) > 0;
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

  exportSession(id: string): string {
    const session = this.getSession(id);
    if (!session) throw new Error(`Session ${id} not found`);
    return JSON.stringify(session, null, 2);
  }

  importSession(data: string): Session {
    const imported = JSON.parse(data) as Session;
    const newId = randomUUID();
    const now = Date.now();

    // Create new session with imported name
    this.db.run(
      `INSERT INTO sessions (id, name, created_at, updated_at, metadata)
       VALUES (?, ?, ?, ?, ?)`,
      [newId, imported.name ?? null, now, now, JSON.stringify(imported.metadata || {})]
    );

    // Import messages
    for (const msg of imported.messages) {
      const msgId = randomUUID();
      this.db.run(
        `INSERT INTO messages (id, session_id, role, content, provider, timestamp)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [msgId, newId, msg.role, msg.content, msg.provider, msg.timestamp]
      );
    }

    return this.getSession(newId)!;
  }

  close(): void {
    this.db.close();
  }
}

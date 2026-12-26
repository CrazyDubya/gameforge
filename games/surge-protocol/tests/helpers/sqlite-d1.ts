/**
 * D1 on real SQLite, built from the real migrations.
 *
 * The mock in mock-env.ts accepts any table or column name. Use this one when a
 * test should fail if the SQL does not match the schema.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';

// require() because Vite cannot resolve node:sqlite as an import
const sqlite = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

const MIGRATIONS = join(__dirname, '../../migrations');

class Statement {
  constructor(
    private db: DatabaseSync,
    private sql: string,
    private params: SQLInputValue[] = []
  ) {}

  bind(...params: SQLInputValue[]): Statement {
    // D1 rejects undefined too
    if (params.includes(undefined as never)) {
      throw new Error(`D1_TYPE_ERROR: undefined bound in: ${this.sql}`);
    }
    return new Statement(this.db, this.sql, params);
  }

  async first<T>(): Promise<T | null> {
    return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null;
  }

  async all<T>(): Promise<{ results: T[]; success: true }> {
    return { results: this.db.prepare(this.sql).all(...this.params) as T[], success: true };
  }

  async run(): Promise<{ success: true; meta: { changes: number } }> {
    const { changes } = this.db.prepare(this.sql).run(...this.params);
    return { success: true, meta: { changes: Number(changes) } };
  }
}

export class SqliteD1 {
  readonly raw: DatabaseSync;

  constructor() {
    this.raw = new sqlite.DatabaseSync(':memory:');
    this.raw.exec('PRAGMA foreign_keys = ON');
    for (const file of readdirSync(MIGRATIONS).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) {
      this.raw.exec(readFileSync(join(MIGRATIONS, file), 'utf8'));
    }
  }

  prepare(sql: string): Statement {
    return new Statement(this.raw, sql);
  }

  /** Like D1, a batch is one transaction. */
  async batch(statements: Statement[]): Promise<unknown[]> {
    this.raw.exec('BEGIN');
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      this.raw.exec('COMMIT');
      return results;
    } catch (err) {
      this.raw.exec('ROLLBACK');
      throw err;
    }
  }
}

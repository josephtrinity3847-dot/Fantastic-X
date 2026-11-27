import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import type { D1DatabaseLike, D1PreparedStatementLike, SqlValue } from '../worker/types.ts';

// Local development D1Database adapter backed by SQLite so the AI Studio preview and local dev
// execute the exact same Cloudflare Worker D1 queries without Wrangler runtime overhead.
export function createLocalD1(dbFilePath?: string): D1DatabaseLike {
  const dataDir = path.resolve(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const target = dbFilePath || path.join(dataDir, 'fantasticx.db');
  const sqlite = new Database(target);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');

  const wrapStatement = (query: string, boundValues: SqlValue[] = []): D1PreparedStatementLike => {
    const clean = (vals: SqlValue[]) => vals.map((v) => (v === undefined ? null : v));

    return {
      bind(...values: SqlValue[]): D1PreparedStatementLike {
        return wrapStatement(query, clean(values));
      },
      async first<T = Record<string, unknown>>(): Promise<T | null> {
        const row = sqlite.prepare(query).get(...boundValues) as T | undefined;
        return row === undefined ? null : row;
      },
      async all<T = Record<string, unknown>>(): Promise<{ results: T[] }> {
        const rows = sqlite.prepare(query).all(...boundValues) as T[];
        return { results: rows };
      },
      async run(): Promise<{ success: boolean; meta?: { changes?: number } }> {
        const res = sqlite.prepare(query).run(...boundValues);
        return { success: true, meta: { changes: res.changes } };
      },
    };
  };

  return {
    prepare(query: string): D1PreparedStatementLike {
      return wrapStatement(query);
    },
    async batch(statements: D1PreparedStatementLike[]): Promise<unknown[]> {
      const results: unknown[] = [];
      const tx = sqlite.transaction(() => {
        // Execute sequentially inside SQLite transaction
      });
      // Since local better-sqlite3 statements inside wrapStatement are synchronous under async wrappers,
      // running them sequentially within BEGIN/COMMIT preserves exact D1 batch atomicity.
      sqlite.exec('BEGIN');
      try {
        for (const stmt of statements) {
          results.push(await stmt.run());
        }
        sqlite.exec('COMMIT');
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
      void tx;
      return results;
    },
    async exec(query: string): Promise<unknown> {
      sqlite.exec(query);
      return { success: true };
    },
  };
}

export type SqlValue = string | number | null;

export interface D1PreparedStatementLike {
  bind(...values: SqlValue[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
  batch(statements: D1PreparedStatementLike[]): Promise<unknown[]>;
  exec?(query: string): Promise<unknown>;
}

export interface R2ObjectBodyLike {
  arrayBuffer(): Promise<ArrayBuffer>;
  httpMetadata?: { contentType?: string };
}

export interface R2BucketLike {
  get(key: string): Promise<R2ObjectBodyLike | null>;
  put(key: string, value: ArrayBuffer | Uint8Array | string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
}

export interface WorkerEnv {
  DB: D1DatabaseLike;
  MEDIA_BUCKET?: R2BucketLike;
  APP_URL?: string;
  SESSION_SECRET?: string;
  ADMIN_PASSCODE?: string;
  TEBEX_PUBLIC_TOKEN?: string;
  TEBEX_SECRET_KEY?: string;
  TEBEX_WEBHOOK_SECRET?: string;
}

export interface AuthedUser {
  id: string;
  email: string;
  name: string;
  role: 'customer' | 'admin';
}

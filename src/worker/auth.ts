import type { AuthedUser, D1DatabaseLike, WorkerEnv } from './types.ts';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const len = Math.floor(hex.length / 2);
  const out = new Uint8Array(new ArrayBuffer(len));
  for (let i = 0; i < len; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array<ArrayBuffer> {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function verifyPlainSecret(input: string, target: string): boolean {
  return timingSafeEqualBytes(encoder.encode(input), encoder.encode(target));
}

export function randomHex(byteCount = 16): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return bytesToHex(new Uint8Array(digest));
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return bytesToHex(new Uint8Array(sig));
}

async function hmacSha256Base64Url(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return toBase64Url(new Uint8Array(sig));
}

// Web Crypto PBKDF2-SHA256 (Workers & Node compatible)
export async function hashPassword(password: string): Promise<string> {
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const iterations = 100000;
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
    baseKey,
    256
  );
  return `pbkdf2:${iterations}:${bytesToHex(saltBytes)}:${bytesToHex(new Uint8Array(derivedBits))}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') {
    return false;
  }
  const iterations = Number(parts[1]);
  const saltHex = parts[2];
  const hashHex = parts[3];
  if (!Number.isFinite(iterations) || !saltHex || !hashHex) return false;

  const saltBytes = hexToBytes(saltHex);
  const expectedBytes = hexToBytes(hashHex);
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
    baseKey,
    expectedBytes.length * 8
  );
  return timingSafeEqualBytes(new Uint8Array(derivedBits), expectedBytes);
}

let cachedFallbackSecret: string | null = null;

export async function getSessionSecret(env: WorkerEnv): Promise<string> {
  if (env.SESSION_SECRET && env.SESSION_SECRET.trim().length >= 16) {
    return env.SESSION_SECRET.trim();
  }
  if (cachedFallbackSecret) return cachedFallbackSecret;

  try {
    const existing = await env.DB.prepare('SELECT value FROM internal_secrets WHERE key = ?')
      .bind('session_secret')
      .first<{ value: string }>();
    if (existing?.value && existing.value.length >= 32) {
      cachedFallbackSecret = existing.value;
      return existing.value;
    }
    const generated = randomHex(32);
    await env.DB.prepare('INSERT OR IGNORE INTO internal_secrets (key, value) VALUES (?, ?)')
      .bind('session_secret', generated)
      .run();
    const confirmed = await env.DB.prepare('SELECT value FROM internal_secrets WHERE key = ?')
      .bind('session_secret')
      .first<{ value: string }>();
    cachedFallbackSecret = confirmed?.value || generated;
    return cachedFallbackSecret;
  } catch {
    cachedFallbackSecret = cachedFallbackSecret || randomHex(32);
    return cachedFallbackSecret;
  }
}

export interface SessionPayload {
  sub: string;
  email: string;
  role: 'customer' | 'admin';
  exp: number;
}

export async function signSessionToken(
  env: WorkerEnv,
  payload: Omit<SessionPayload, 'exp'>,
  ttlSeconds = 60 * 60 * 24 * 7
): Promise<string> {
  const secret = await getSessionSecret(env);
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = toBase64Url(encoder.encode(JSON.stringify(fullPayload)));
  const sig = await hmacSha256Base64Url(secret, encoded);
  return `${encoded}.${sig}`;
}

export async function verifySessionToken(env: WorkerEnv, token: string): Promise<SessionPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const secret = await getSessionSecret(env);
  const expectedSig = await hmacSha256Base64Url(secret, encoded);
  if (!timingSafeEqualBytes(encoder.encode(sig), encoder.encode(expectedSig))) return null;

  try {
    const parsed = JSON.parse(decoder.decode(fromBase64Url(encoded))) as SessionPayload;
    if (!parsed.sub || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) out[key] = val;
  }
  return out;
}

export function extractTokenFromRequest(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookieHeader(request.headers.get('cookie'));
  return cookies.fx_session || null;
}

export async function extractAdminTokenFromRequest(request: Request, env: WorkerEnv): Promise<string | null> {
  const adminHeader = request.headers.get('x-admin-token');
  if (adminHeader && adminHeader.trim().length > 0) {
    return adminHeader.trim();
  }
  const cookies = parseCookieHeader(request.headers.get('cookie'));
  if (cookies.fx_admin_session) {
    return cookies.fx_admin_session;
  }
  const bearer = extractTokenFromRequest(request);
  if (bearer) {
    const payload = await verifySessionToken(env, bearer);
    if (payload && payload.role === 'admin') return bearer;
  }
  return null;
}

export function buildSessionCookie(
  request: Request,
  env: WorkerEnv,
  name: string,
  token: string,
  maxAgeSeconds = 60 * 60 * 24 * 7
): string {
  const reqUrl = new URL(request.url);
  const isHttps = Boolean(
    reqUrl.protocol === 'https:' ||
      (env.APP_URL && env.APP_URL.startsWith('https://')) ||
      request.headers.get('x-forwarded-proto') === 'https'
  );
  const attrs = [
    `${name}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
    isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  return attrs.join('; ');
}

export function buildClearCookie(request: Request, env: WorkerEnv, name: string): string {
  return buildSessionCookie(request, env, name, '', 0);
}

export async function authenticateCustomer(request: Request, env: WorkerEnv, db: D1DatabaseLike): Promise<AuthedUser | null> {
  const token = extractTokenFromRequest(request);
  if (!token) return null;
  const payload = await verifySessionToken(env, token);
  if (!payload) return null;
  const user = await db
    .prepare('SELECT id, email, name, role FROM users WHERE id = ?')
    .bind(payload.sub)
    .first<AuthedUser>();
  return user || null;
}

export async function authenticateAdmin(request: Request, env: WorkerEnv): Promise<AuthedUser | null> {
  const token = await extractAdminTokenFromRequest(request, env);
  if (!token) return null;
  const payload = await verifySessionToken(env, token);
  if (!payload || payload.role !== 'admin') return null;
  return {
    id: payload.sub,
    email: payload.email,
    name: 'Administrator',
    role: 'admin',
  };
}

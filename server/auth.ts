import crypto from 'node:crypto';

const COOKIE_NAME = 'bjb_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function readEnv(name: string, devFallback: string): string {
  const value = process.env[name]?.trim();
  if (value) return value;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`${name} is required. Set it before you start the server in production.`);
  }
  return devFallback;
}

function adminUsername(): string {
  return readEnv('ADMIN_USERNAME', 'admin');
}

function adminPassword(): string {
  return readEnv('ADMIN_PASSWORD', 'bluejeansbaby');
}

function sessionSecret(): string {
  return readEnv('SESSION_SECRET', 'local-dev-secret-change-me');
}

/** Required admin variables that are not set in production. Never throws. */
export function missingAuthEnv(): string[] {
  const missing: string[] = [];
  if (process.env.NODE_ENV !== 'production') return missing;
  if (!process.env.ADMIN_USERNAME?.trim()) missing.push('ADMIN_USERNAME');
  if (!process.env.ADMIN_PASSWORD?.trim()) missing.push('ADMIN_PASSWORD');
  if (!process.env.SESSION_SECRET?.trim()) missing.push('SESSION_SECRET');
  return missing;
}

export function getCookieName(): string {
  return COOKIE_NAME;
}

export function getSessionTtlMs(): number {
  return SESSION_TTL_SECONDS * 1000;
}

function sign(value: string): string {
  return crypto.createHmac('sha256', sessionSecret()).update(value).digest('base64url');
}

export function createSessionToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: username, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS }),
  ).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;

  const expected = sign(payload);
  const given = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (given.length !== expectedBuffer.length || !crypto.timingSafeEqual(given, expectedBuffer)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') return null;
    if (parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return parsed.sub;
  } catch {
    return null;
  }
}

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const userOk = safeEqual(username.trim(), adminUsername());
  const passwordOk = safeEqual(password, adminPassword());
  return userOk && passwordOk;
}

type Attempt = { count: number; resetAt: number };
const attempts = new Map<string, Attempt>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000;

export function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (current.count >= MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  current.count += 1;
  attempts.set(key, current);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearLoginAttempts(key: string): void {
  attempts.delete(key);
}

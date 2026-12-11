import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { UserRole } from '../../src/domain/types.js';

export const SESSION_COOKIE_NAME = 'prasanna_session';
export const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes

export interface SessionPayload {
  userId: string;
  role: UserRole;
  exp: number;
}

const g = globalThis as { __prasannaDevSecret?: string };

export class MissingSecretError extends Error {
  constructor() {
    super('Missing required environment variable: SESSION_SECRET');
    this.name = 'MissingSecretError';
  }
}

export function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length > 0) {
    return envSecret;
  }
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
  if (isProd) {
    throw new MissingSecretError();
  }
  if (!g.__prasannaDevSecret) {
    g.__prasannaDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return g.__prasannaDevSecret;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signSessionToken(payload: SessionPayload, secret = getSessionSecret()): string {
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string, secret = getSessionSecret()): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encoded)) as Partial<SessionPayload>;
    if (
      typeof parsed.userId !== 'string' ||
      (parsed.role !== 'customer' && parsed.role !== 'staff') ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return {
      userId: parsed.userId,
      role: parsed.role,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

function isSecureRequest(req: IncomingMessage): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (proto === 'https') return true;
  return process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
}

export function setSessionCookie(
  req: IncomingMessage,
  res: ServerResponse,
  payload: Omit<SessionPayload, 'exp'>
): SessionPayload {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const token = signSessionToken(fullPayload);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
  return fullPayload;
}

export function clearSessionCookie(req: IncomingMessage, res: ServerResponse): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function readAndRefreshSession(
  req: IncomingMessage,
  res: ServerResponse
): SessionPayload | null {
  const cookies = parseCookies(req);
  const raw = cookies[SESSION_COOKIE_NAME];
  if (!raw) return null;
  const verified = verifySessionToken(raw);
  if (!verified) return null;
  // Sliding 30-minute expiry
  return setSessionCookie(req, res, { userId: verified.userId, role: verified.role });
}

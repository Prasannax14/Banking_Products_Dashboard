import type { IncomingMessage, ServerResponse } from 'node:http';
import { MissingSecretError, readAndRefreshSession, type SessionPayload } from './session.js';
import { checkRateLimit } from './rateLimit.js';

export function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export async function readJsonBody<T>(req: IncomingMessage, maxBytes = 64 * 1024): Promise<T> {
  const existingBody = (req as IncomingMessage & { body?: unknown }).body;
  if (existingBody && typeof existingBody === 'object') {
    return existingBody as T;
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    total += buf.length;
    if (total > maxBytes) {
      throw new Error('Request body too large');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {} as T;
  return JSON.parse(raw) as T;
}

export function requireSession(
  req: IncomingMessage,
  res: ServerResponse,
  requiredRole?: 'customer' | 'staff'
): SessionPayload | null {
  try {
    const session = readAndRefreshSession(req, res);
    if (!session) {
      sendJson(res, 401, { error: 'Authentication required' });
      return null;
    }
    if (requiredRole && session.role !== requiredRole) {
      sendJson(res, 403, { error: `Forbidden: ${requiredRole} access required` });
      return null;
    }
    return session;
  } catch (err) {
    if (err instanceof MissingSecretError) {
      sendJson(res, 500, { error: err.message });
      return null;
    }
    sendJson(res, 500, { error: 'Session verification failed' });
    return null;
  }
}

export function enforceWriteRateLimit(res: ServerResponse, sessionKey: string): boolean {
  const result = checkRateLimit(`write:${sessionKey}`, 30, 60 * 1000);
  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSeconds));
    sendJson(res, 429, { error: 'Too many write requests. Please slow down.' });
    return false;
  }
  return true;
}

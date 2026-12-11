import type { IncomingMessage, ServerResponse } from 'node:http';

export interface HealthResponse {
  ok: true;
  mode: 'database' | 'memory';
  missingEnv: string[];
  version: string;
  timestamp: string;
}

export function getHealthPayload(): HealthResponse {
  const hasDb = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
  const missingEnv: string[] = [];
  if (!hasDb) missingEnv.push('DATABASE_URL');
  if (!process.env.SESSION_SECRET) missingEnv.push('SESSION_SECRET');
  if (!process.env.ANTHROPIC_API_KEY) missingEnv.push('ANTHROPIC_API_KEY');

  return {
    ok: true,
    mode: hasDb ? 'database' : 'memory',
    missingEnv,
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  };
}

export default function handler(_req: IncomingMessage, res: ServerResponse): void {
  const payload = getHealthPayload();
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

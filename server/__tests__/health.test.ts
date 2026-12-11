import { describe, expect, it } from 'vitest';
import { getHealthPayload } from '../handlers/health.js';

describe('GET /api/health', () => {
  it('returns ok: true and reports memory mode when DATABASE_URL is unset', () => {
    const prev = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      const payload = getHealthPayload();
      expect(payload.ok).toBe(true);
      expect(payload.mode).toBe('memory');
      expect(payload.missingEnv).toContain('DATABASE_URL');
      expect(payload.version).toBe('1.0.0');
    } finally {
      if (prev !== undefined) process.env.DATABASE_URL = prev;
    }
  });
});

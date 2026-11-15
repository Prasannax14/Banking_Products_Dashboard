interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const writeLimits = new Map<string, RateLimitEntry>();
const WINDOW_MS = 60 * 1000; // 1 minute
const MAX_WRITES_PER_MIN = 30;

/**
 * Check and record a write request for rate limiting.
 * Returns { allowed: true } or { allowed: false, retryAfter: number }.
 */
export function checkRateLimit(
  key: string,
  limit: number = MAX_WRITES_PER_MIN,
  windowMs: number = WINDOW_MS
): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const existing = writeLimits.get(key);

  if (!existing || now >= existing.resetAt) {
    writeLimits.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  if (existing.count >= limit) {
    const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfter };
  }

  existing.count += 1;
  return { allowed: true };
}

/**
 * Reset all rate limits (useful in tests).
 */
export function resetRateLimits(): void {
  writeLimits.clear();
}

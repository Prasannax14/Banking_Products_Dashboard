interface Bucket {
  timestamps: number[];
}

const g = globalThis as { __prasannaRateBuckets?: Map<string, Bucket> };

function getBuckets(): Map<string, Bucket> {
  if (!g.__prasannaRateBuckets) {
    g.__prasannaRateBuckets = new Map();
  }
  return g.__prasannaRateBuckets;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const buckets = getBuckets();
  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    buckets.set(key, bucket);
    return { allowed: false, retryAfterSeconds, remaining: 0 };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
  };
}

export function clearRateLimits(): void {
  getBuckets().clear();
}

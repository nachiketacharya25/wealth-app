import "server-only";

/** In-process token bucket. Swap for Redis in multi-instance deployments. */
interface Bucket {
  tokens: number;
  updated: number;
}

const g = globalThis as unknown as { __meridianBuckets?: Map<string, Bucket> };
const buckets = (g.__meridianBuckets ??= new Map());

export class RateLimitError extends Error {
  constructor(public retryAfterSec: number) {
    super("Too many requests");
  }
}

/** capacity tokens, refilled continuously over `perSeconds`. */
export function rateLimit(key: string, capacity: number, perSeconds: number): void {
  const now = Date.now();
  const b = buckets.get(key) ?? { tokens: capacity, updated: now };
  const refill = ((now - b.updated) / 1000) * (capacity / perSeconds);
  b.tokens = Math.min(capacity, b.tokens + refill);
  b.updated = now;
  if (b.tokens < 1) {
    buckets.set(key, b);
    throw new RateLimitError(Math.ceil((1 - b.tokens) * (perSeconds / capacity)));
  }
  b.tokens -= 1;
  buckets.set(key, b);
}

/** Throws if the bucket is empty, without consuming a token. */
export function assertNotLimited(key: string, capacity: number, perSeconds: number): void {
  const b = buckets.get(key);
  if (!b) return;
  const tokens = Math.min(capacity, b.tokens + ((Date.now() - b.updated) / 1000) * (capacity / perSeconds));
  if (tokens < 1) throw new RateLimitError(Math.ceil((1 - tokens) * (perSeconds / capacity)));
}

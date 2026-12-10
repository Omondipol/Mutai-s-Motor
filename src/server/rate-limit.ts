export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  now?: () => number;
}

/**
 * Lightweight in-memory sliding-window rate limiter keyed by client IP and bucket.
 * Works identically in Node/Express and Cloudflare Worker isolates.
 */
export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly now: () => number;

  constructor(options: RateLimiterOptions) {
    this.windowMs = options.windowMs;
    this.maxRequests = options.maxRequests;
    this.now = options.now ?? (() => Date.now());
  }

  check(key: string): RateLimitResult {
    const currentTime = this.now();
    const cutoff = currentTime - this.windowMs;
    const existing = this.buckets.get(key) ?? [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? currentTime;
      const retryAfterMs = Math.max(1000, oldest + this.windowMs - currentTime);
      this.buckets.set(key, recent);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    recent.push(currentTime);
    this.buckets.set(key, recent);

    // Opportunistic cleanup so memory never grows unbounded
    if (this.buckets.size > 1000) {
      for (const [k, timestamps] of this.buckets.entries()) {
        const active = timestamps.filter((ts) => ts > cutoff);
        if (active.length === 0) {
          this.buckets.delete(k);
        } else {
          this.buckets.set(k, active);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterSeconds: 0,
    };
  }

  reset(): void {
    this.buckets.clear();
  }
}

export function extractClientIpFromHeaders(
  headers: Record<string, string | string[] | undefined>,
  fallbackIp?: string,
): string {
  const cfIp = headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) {
    return cfIp.trim().slice(0, 64);
  }

  const realIp = headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim().slice(0, 64);
  }

  if (fallbackIp && fallbackIp.trim()) {
    return fallbackIp.trim().slice(0, 64);
  }

  return 'unknown';
}

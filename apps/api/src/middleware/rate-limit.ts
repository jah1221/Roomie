import type { Request, RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  keyGenerator?: (req: Request) => string;
  enabled?: boolean;
}

interface BucketEntry {
  timestamps: number[];
}

export function createRateLimiter(options: RateLimitOptions): RequestHandler {
  const { windowMs, maxRequests, keyPrefix, keyGenerator, enabled = true } = options;
  const buckets = new Map<string, BucketEntry>();

  return (req, res, next) => {
    if (!enabled) {
      next();
      return;
    }

    const now = Date.now();
    const rawKey = keyGenerator
      ? keyGenerator(req)
      : req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${rawKey}`;

    const entry = buckets.get(key) ?? { timestamps: [] };
    const cutoff = now - windowMs;
    entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

    if (entry.timestamps.length >= maxRequests) {
      const oldest = entry.timestamps[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      next(
        new AppError(
          429,
          'RATE_LIMITED',
          `Too many requests. Please try again in ${retryAfterSeconds} seconds.`,
        ),
      );
      return;
    }

    entry.timestamps.push(now);
    buckets.set(key, entry);

    // Opportunistic cleanup so memory never grows unbounded
    if (buckets.size > 2000) {
      for (const [k, v] of buckets.entries()) {
        if (v.timestamps.length === 0 || v.timestamps[v.timestamps.length - 1] <= cutoff) {
          buckets.delete(k);
        }
      }
    }

    next();
  };
}

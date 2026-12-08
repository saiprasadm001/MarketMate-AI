import { sendJson, type ApiRequest, type ApiResponse } from './http.js';

interface BucketEntry {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, BucketEntry>();
const MAX_BUCKETS = 5_000;

export function getClientIp(req: ApiRequest): string {
  // Only trust Vercel's platform-set header or the actual Node socket address;
  // never trust client-spoofable x-forwarded-for or x-real-ip headers.
  const vercelFwd = req.headers['x-vercel-forwarded-for'];
  if (typeof vercelFwd === 'string' && vercelFwd.trim()) {
    return vercelFwd.split(',')[0].trim().slice(0, 64);
  }
  if (Array.isArray(vercelFwd) && vercelFwd[0]?.trim()) {
    return vercelFwd[0].split(',')[0].trim().slice(0, 64);
  }
  const sockAddr = req.socket?.remoteAddress?.trim();
  if (sockAddr) {
    return sockAddr.slice(0, 64);
  }
  return 'local';
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS) {
    for (const [k, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(k);
      }
    }
    if (buckets.size > MAX_BUCKETS) {
      buckets.clear();
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      retryAfterSec: Math.ceil(windowMs / 1000),
      remaining: Math.max(0, maxRequests - 1),
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      remaining: 0,
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    remaining: Math.max(0, maxRequests - existing.count),
  };
}

export function enforceRateLimit(
  req: ApiRequest,
  res: ApiResponse,
  scope: string,
  maxRequests: number,
  windowMs: number,
  actorKey?: string | string[],
): boolean {
  const keys = Array.isArray(actorKey)
    ? actorKey.filter(Boolean)
    : [actorKey ?? `ip:${getClientIp(req)}`];

  let minRemaining = maxRequests;
  for (const identity of keys) {
    const result = checkRateLimit(`${scope}:${identity}`, maxRequests, windowMs);
    minRemaining = Math.min(minRemaining, result.remaining);
    if (!result.allowed) {
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('Retry-After', String(result.retryAfterSec));
      sendJson(res, 429, {
        error: 'Too many requests. Please wait a moment and try again.',
      });
      return false;
    }
  }

  res.setHeader('X-RateLimit-Remaining', String(minRemaining));
  return true;
}

export function resetRateLimitsForTest(): void {
  buckets.clear();
}

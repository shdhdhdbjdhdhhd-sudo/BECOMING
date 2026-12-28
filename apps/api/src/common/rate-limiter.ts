import { Injectable, NestMiddleware } from '@nestjs/common';

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitRecord>();

if (typeof setInterval !== 'undefined') {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, record] of rateLimitStore.entries()) {
      if (now > record.resetAt) {
        rateLimitStore.delete(key);
      }
    }
  }, 5 * 60 * 1000);
  timer.unref?.();
}

export function checkRateLimit(
  identifier: string,
  options = { limit: 60, windowSeconds: 60 },
): { success: boolean; limit: number; remaining: number; reset: number } {
  const now = Date.now();
  const windowMs = options.windowSeconds * 1000;
  const existing = rateLimitStore.get(identifier);

  if (!existing || now > existing.resetAt) {
    rateLimitStore.set(identifier, { count: 1, resetAt: now + windowMs });
    return {
      success: true,
      limit: options.limit,
      remaining: options.limit - 1,
      reset: Math.ceil((now + windowMs) / 1000),
    };
  }

  if (existing.count >= options.limit) {
    return {
      success: false,
      limit: options.limit,
      remaining: 0,
      reset: Math.ceil(existing.resetAt / 1000),
    };
  }

  existing.count++;
  return {
    success: true,
    limit: options.limit,
    remaining: options.limit - existing.count,
    reset: Math.ceil(existing.resetAt / 1000),
  };
}

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  use(req: { ip?: string; headers: Record<string, string | string[] | undefined>; originalUrl?: string }, res: { setHeader: (k: string, v: string) => void; status: (code: number) => { json: (b: unknown) => void } }, next: () => void) {
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]?.trim()) ||
      req.ip ||
      'local';

    const path = req.originalUrl || '';
    const isAuthMutation = /\/v1\/auth\/(login|register|change-password|forgot-password|reset-password|demo)/.test(path);
    const limit = isAuthMutation ? 15 : 150;
    const bucket = isAuthMutation ? `auth:${ip}` : `api:${ip}`;

    const result = checkRateLimit(bucket, { limit, windowSeconds: 60 });
    res.setHeader('X-RateLimit-Limit', String(result.limit));
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));
    res.setHeader('X-RateLimit-Reset', String(result.reset));

    if (!result.success) {
      res.setHeader('Retry-After', String(Math.max(1, result.reset - Math.floor(Date.now() / 1000))));
      res.status(429).json({
        success: false,
        statusCode: 429,
        code: 'RATE_LIMITED',
        error: 'Too many requests. Please wait a moment and try again.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    next();
  }
}


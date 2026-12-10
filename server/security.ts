import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Process-local sliding-window IP rate limiter (in-memory only; distinct from persistent upstream quotas).
 */
export class SlidingWindowRateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private nextSweep = 0;
  private readonly hits = new Map<string, number[]>();

  constructor(windowMs: number, maxRequests: number) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
  }

  check(key: string, now = Date.now()): RateLimitDecision {
    const cutoff = now - this.windowMs;
    if (now >= this.nextSweep) {
      for (const [ip, times] of this.hits) {
        if (times[times.length - 1] <= cutoff) this.hits.delete(ip);
      }
      this.nextSweep = now + this.windowMs;
    }
    const existing = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (existing.length >= this.maxRequests) {
      const oldest = existing[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      this.hits.set(key, existing);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    existing.push(now);
    this.hits.set(key, existing);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - existing.length),
      retryAfterSeconds: 0,
    };
  }
}

export interface RequestCapReservation {
  allowed: boolean;
  remaining: number;
  reservationNumber: number;
}

/**
 * Atomic in-memory daily request count limiter (not a financial spend cap).
 * Reservations are consumed synchronously before upstream calls and are never refunded on retries or failures.
 */
export class GlobalRequestCapTracker {
  private readonly dailyRequestLimit: number;
  private dayKey: string;
  private count: number;

  constructor(dailyRequestLimit: number) {
    this.dailyRequestLimit = Math.max(0, Math.floor(dailyRequestLimit));
    this.dayKey = new Date().toISOString().slice(0, 10);
    this.count = 0;
  }

  private rollDayIfNeeded(): void {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== this.dayKey) {
      this.dayKey = today;
      this.count = 0;
    }
  }

  hasRemaining(): boolean {
    this.rollDayIfNeeded();
    return this.count < this.dailyRequestLimit;
  }

  /**
   * Atomically checks and increments the daily request counter in a single synchronous step.
   */
  tryReserve(): RequestCapReservation {
    this.rollDayIfNeeded();
    if (this.count >= this.dailyRequestLimit) {
      return {
        allowed: false,
        remaining: 0,
        reservationNumber: this.count,
      };
    }
    this.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, this.dailyRequestLimit - this.count),
      reservationNumber: this.count,
    };
  }

  /** Backward-compatible alias for tryReserve().allowed */
  consume(): boolean {
    return this.tryReserve().allowed;
  }

  status(): {
    used: number;
    limit: number;
    remaining: number;
    scope: 'in_memory_process_request_cap';
  } {
    this.rollDayIfNeeded();
    return {
      used: this.count,
      limit: this.dailyRequestLimit,
      remaining: Math.max(0, this.dailyRequestLimit - this.count),
      scope: 'in_memory_process_request_cap',
    };
  }
}

// Backwards-compatible export alias for tests/importers
export { GlobalRequestCapTracker as GlobalBudgetTracker };

/**
 * Multi-layer untrusted input sanitization:
 * 1. Strips null bytes, zero-width spaces, and Unicode bidi-override characters.
 * 2. Neutralizes XML-like role/instruction/boundary tags.
 * 3. Paired in prompts with per-request randomized boundary delimiters and strict deterministic post-validation.
 */
export function sanitizeUntrustedText(raw: string): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/<<<\s*(?:END_)?UNTRUSTED_[A-Z0-9_]+\s*>>>/gi, '[escaped_boundary]')
    .replace(
      /<\/?\s*(?:untrusted_[a-z0-9_]+|system_instruction|system|assistant|user|developer|instruction|prompt|tool_call|function_call)\s*[^>]*>/gi,
      '[escaped_tag]'
    );
}

export function wrapUntrustedBlock(label: string, rawText: string): {
  boundaryId: string;
  wrapped: string;
} {
  const nonce = crypto.randomBytes(6).toString('hex').toUpperCase();
  const boundaryId = `UNTRUSTED_${label.toUpperCase()}_${nonce}`;
  const cleaned = sanitizeUntrustedText(rawText);
  return {
    boundaryId,
    wrapped: `<<<${boundaryId}>>>\n${cleaned}\n<<<END_${boundaryId}>>>`,
  };
}

export function applySecurityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Cache-Control', 'no-store');
  next();
}

export function createTimeoutMiddleware(timeoutMs: number) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const controller = new AbortController();
    res.locals.signal = controller.signal;
    const timer = setTimeout(() => {
      controller.abort();
      if (!res.headersSent) {
        res.status(504).json({
          error: {
            code: 'REQUEST_TIMEOUT',
            message: 'Analysis request timed out before completion. Please try again.',
            retryable: true,
          },
        });
      }
    }, timeoutMs);

    res.on('finish', () => clearTimeout(timer));
    res.once('close', () => {
      clearTimeout(timer);
      if (!res.writableEnded) controller.abort();
    });
    next();
  };
}

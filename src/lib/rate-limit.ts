/**
 * Simple in-memory rate limiter.
 * No external dependencies — suitable for single-instance deployments.
 * For multi-instance (e.g. multiple Vercel functions), consider Redis-based limiting.
 */

const store = new Map<string, { count: number; resetAt: number }>();

// Cleanup stale entries every 5 minutes to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (now > entry.resetAt) store.delete(key);
  }
}, 5 * 60 * 1000);

/**
 * Check if a request is within rate limits.
 * @param key - Unique identifier (e.g. IP, email, action name)
 * @param maxAttempts - Maximum number of attempts allowed in the window
 * @param windowMs - Time window in milliseconds
 * @returns true if allowed, false if rate-limited
 */
export function rateLimit(key: string, maxAttempts: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= maxAttempts) {
    return false;
  }

  entry.count++;
  return true;
}

/**
 * Rate limit presets for common operations
 */
export const RATE_LIMITS = {
  LOGIN: { maxAttempts: 5, windowMs: 60 * 1000 },         // 5 per minute
  EXPORT: { maxAttempts: 10, windowMs: 60 * 1000 },       // 10 per minute
  SEARCH: { maxAttempts: 30, windowMs: 60 * 1000 },       // 30 per minute
  MUTATION: { maxAttempts: 20, windowMs: 60 * 1000 },     // 20 per minute
} as const;

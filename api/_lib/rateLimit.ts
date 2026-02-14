/**
 * Simple in-memory token-bucket rate limiter keyed by IP.
 * Best-effort: resets on cold start (acceptable for serverless).
 */

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 5;

interface Bucket {
    count: number;
    resetAt: number;
}

const buckets = new Map<string, Bucket>();

// Periodic cleanup to avoid unbounded growth
setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(key);
    }
}, WINDOW_MS);

export function checkRateLimit(ip: string): { allowed: boolean; retryAfter?: number } {
    const now = Date.now();
    const bucket = buckets.get(ip);

    if (!bucket || bucket.resetAt <= now) {
        buckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
        return { allowed: true };
    }

    if (bucket.count < MAX_REQUESTS) {
        bucket.count++;
        return { allowed: true };
    }

    return { allowed: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
}

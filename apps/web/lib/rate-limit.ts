import "server-only";
import { headers } from "next/headers";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimitGlobal {
  __midadRateLimitStore?: Map<string, RateLimitEntry>;
}

const globalStore = globalThis as typeof globalThis & RateLimitGlobal;
const store = (globalStore.__midadRateLimitStore ??= new Map());

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Fixed-window in-memory limiter. Good baseline for a single Node instance;
 * swap/adjust to a shared store (Redis, Upstash, edge WAF) when horizontally scaled.
 */
export function consumeRateLimit(
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();

  if (store.size > 10_000) {
    for (const [key, entry] of store) {
      if (entry.resetAt <= now) store.delete(key);
    }
    if (store.size > 20_000) store.clear();
  }

  const key = `${scope}:${identifier}`;
  const existing = store.get(key);

  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function getClientIdentifier(): Promise<string> {
  try {
    const headerList = await headers();
    const forwarded = headerList.get("x-forwarded-for");
    const ip =
      forwarded?.split(",")[0]?.trim() ||
      headerList.get("x-real-ip")?.trim() ||
      headerList.get("cf-connecting-ip")?.trim();
    return ip ? ip.slice(0, 64) : "unknown";
  } catch {
    return "unknown";
  }
}

export async function enforceIpRateLimit(
  scope: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  const identifier = await getClientIdentifier();
  return consumeRateLimit(scope, identifier, limit, windowMs).allowed;
}

export function enforceUserRateLimit(
  scope: string,
  userId: string,
  limit: number,
  windowMs: number,
): boolean {
  return consumeRateLimit(scope, userId, limit, windowMs).allowed;
}

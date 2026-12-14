/*
 * A small limit on how often something may happen in a time window, counted per key (for example
 * one visitor's address, or "everyone"). It lives in this server process's memory: with several
 * servers, each would count on its own, so a shared store would be needed then.
 */

type Window = { count: number; resetAt: number };

const windows = new Map<string, Window>();

/** Most keys kept at once, so a flood of new keys can't fill the memory. */
const MAX_KEYS = 10_000;

/** True if one more attempt for `key` fits in `limit` per `windowMs`, and counts it; false if not. */
export function allow(key: string, limit: number, windowMs: number, now = Date.now()) {
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    if (windows.size >= MAX_KEYS) dropExpired(now);
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count++;
  return true;
}

function dropExpired(now: number) {
  for (const [key, window] of windows) if (window.resetAt <= now) windows.delete(key);
  // Still full of live windows: start again rather than grow without end.
  if (windows.size >= MAX_KEYS) windows.clear();
}

/** For tests: forget every count. */
export function resetRateLimits() {
  windows.clear();
}

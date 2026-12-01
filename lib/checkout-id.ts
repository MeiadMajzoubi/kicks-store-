/*
 * The code that tells the store "this is the same checkout" (its checkoutId). It lives in this
 * browser's storage, not in the page, so a reload keeps it: pressing Pay again after a reload is
 * recognised as the same checkout and can't make a second order. It is cleared once an order is
 * confirmed, and replaced after 24 hours. Storage can be blocked (private mode), so every access
 * is guarded; the code then lasts until the page is closed.
 */

const STORAGE_KEY = "red-kicks:checkout";
const MAX_AGE = 24 * 60 * 60 * 1000;
// The server only accepts a real UUID, so anything else in storage is replaced.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type Saved = { id: string; createdAt: number };

let fallback: Saved | null = null;

function read(): Saved | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    return typeof saved?.id === "string" && UUID.test(saved.id) && typeof saved.createdAt === "number" ? saved : null;
  } catch {
    return fallback;
  }
}

function write(saved: Saved | null) {
  fallback = saved;
  try {
    if (saved) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable: the in-memory copy is used instead.
  }
}

/** This checkout's code: the saved one while it is under 24 hours old, otherwise a new one. */
export function currentCheckoutId(now = Date.now()) {
  const saved = read();
  if (saved && saved.createdAt <= now && now - saved.createdAt < MAX_AGE) return saved.id;
  const fresh = { id: crypto.randomUUID(), createdAt: now };
  write(fresh);
  return fresh.id;
}

/** Forgets the code once its order is confirmed, so the next checkout gets a new one. */
export function finishCheckout() {
  write(null);
}

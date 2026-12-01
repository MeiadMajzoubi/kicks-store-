import { afterEach, describe, expect, test, vi } from "vitest";
import { currentCheckoutId, finishCheckout } from "@/lib/checkout-id";

const HOUR = 60 * 60 * 1000;
const NOW = new Date(2026, 9, 26, 12).getTime();

afterEach(() => {
  vi.restoreAllMocks();
  finishCheckout();
});

describe("currentCheckoutId", () => {
  test("keeps the same code, as after a reload", () => {
    const first = currentCheckoutId(NOW);
    expect(currentCheckoutId(NOW + HOUR)).toBe(first);
  });

  test("gives a new code once the order is confirmed", () => {
    const first = currentCheckoutId(NOW);
    finishCheckout();
    expect(currentCheckoutId(NOW)).not.toBe(first);
  });

  test("replaces a code older than 24 hours", () => {
    const first = currentCheckoutId(NOW);
    expect(currentCheckoutId(NOW + 23 * HOUR)).toBe(first);
    expect(currentCheckoutId(NOW + 24 * HOUR)).not.toBe(first);
  });

  test("replaces a broken or non-UUID code in storage", () => {
    window.localStorage.setItem("red-kicks:checkout", JSON.stringify({ id: "not-a-uuid", createdAt: NOW }));
    expect(currentCheckoutId(NOW)).toMatch(/^[0-9a-f-]{36}$/);
    window.localStorage.setItem("red-kicks:checkout", "{broken");
    expect(currentCheckoutId(NOW)).toMatch(/^[0-9a-f-]{36}$/);
  });

  test("still keeps the code while the page is open when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const first = currentCheckoutId(NOW);
    expect(currentCheckoutId(NOW)).toBe(first);
  });
});

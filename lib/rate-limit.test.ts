import { beforeEach, describe, expect, test } from "vitest";
import { allow, resetRateLimits } from "@/lib/rate-limit";

const MINUTE = 60_000;
const NOW = new Date(2026, 9, 26, 12).getTime();

beforeEach(() => resetRateLimits());

describe("allow", () => {
  test("lets attempts through up to the limit, then stops them", () => {
    const results = [1, 2, 3, 4].map(() => allow("visitor", 3, MINUTE, NOW));
    expect(results).toEqual([true, true, true, false]);
  });

  test("counts each key on its own", () => {
    allow("a", 1, MINUTE, NOW);
    expect(allow("a", 1, MINUTE, NOW)).toBe(false);
    expect(allow("b", 1, MINUTE, NOW)).toBe(true);
  });

  test("starts counting again once the window has passed", () => {
    allow("visitor", 1, MINUTE, NOW);
    expect(allow("visitor", 1, MINUTE, NOW + MINUTE - 1)).toBe(false);
    expect(allow("visitor", 1, MINUTE, NOW + MINUTE)).toBe(true);
  });
});

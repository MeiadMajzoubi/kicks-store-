// @vitest-environment node
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Each test is a different visitor, so the per-visitor limit starts fresh.
let visitor = "";
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": visitor }) }));
// Never reached: every request below stops at the limit or the contact check, before saving.
vi.mock("@/lib/orders", () => ({ placeOrder: vi.fn() }));

const { placeOrder } = await import("./actions");

// The right shape, but no contact details, so the server answers "invalid" without saving anything.
const order = () => ({
  checkoutId: randomUUID(),
  expectedTotal: 100,
  contact: { email: "", firstName: "", lastName: "", address: "", city: "", postcode: "" },
  items: [{ productId: "m5", variant: 0, size: 9, quantity: 1 }],
});

describe("placeOrder limit", () => {
  beforeEach(() => {
    visitor = randomUUID();
  });

  it("allows 10 tries a minute from one visitor, then answers too-many", async () => {
    for (let i = 0; i < 10; i++) expect(await placeOrder(order())).toMatchObject({ reason: "invalid" });
    expect(await placeOrder(order())).toEqual({ ok: false, reason: "too-many" });
  });

  it("does not count requests that are not orders at all", async () => {
    for (let i = 0; i < 20; i++) await placeOrder({ nonsense: true });
    expect(await placeOrder(order())).toMatchObject({ reason: "invalid" });
  });
});

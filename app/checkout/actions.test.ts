// @vitest-environment node
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Each test is a different visitor, so the per-visitor limit starts fresh.
let visitor = "";
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": visitor }) }));
// The database side is replaced: these tests check what the server accepts, not how it saves.
vi.mock("@/lib/orders", () => ({
  placeOrder: vi.fn(async () => ({ number: "RK-TEST" })),
  findOrderNumber: vi.fn(),
  AlreadyPlacedError: class extends Error {},
  PriceChangedError: class extends Error {},
  SoldOutError: class extends Error {},
}));

const orders = await import("@/lib/orders");
const { checkOrder, placeOrder } = await import("./actions");

const contact = { email: "ali@example.com", firstName: "Ali", lastName: "Rezaei", address: "1 High St", city: "London", postcode: "N1 1AA" };
const line = { productId: "m5", variant: 0, size: 9, quantity: 1 };
const order = (changes: object = {}) => ({ checkoutId: randomUUID(), expectedTotal: 100, contact, items: [line], ...changes });

beforeEach(() => {
  visitor = randomUUID();
  vi.clearAllMocks();
});

describe("placeOrder input", () => {
  it("saves a correct order", async () => {
    expect(await placeOrder(order())).toEqual({ ok: true, number: "RK-TEST" });
    expect(orders.placeOrder).toHaveBeenCalledOnce();
  });

  it.each([
    ["a checkout id that isn't a UUID", { checkoutId: "abc" }],
    ["a total that isn't whole cents", { expectedTotal: 99.5 }],
    ["an empty bag", { items: [] }],
    ["a quantity of 0", { items: [{ ...line, quantity: 0 }] }],
    ["a quantity above the bag's limit", { items: [{ ...line, quantity: 11 }] }],
    ["more than 20 lines", { items: Array.from({ length: 21 }, (_, size) => ({ ...line, size })) }],
    ["the same shoe and size twice", { items: [line, line] }],
    ["a field longer than 200 characters", { contact: { ...contact, city: "x".repeat(201) } }],
  ])("rejects %s without saving", async (_, changes) => {
    expect(await placeOrder(order(changes))).toEqual({ ok: false, reason: "invalid", fieldErrors: {} });
    expect(orders.placeOrder).not.toHaveBeenCalled();
  });

  it("names the contact fields that need fixing", async () => {
    const result = await placeOrder(order({ contact: { ...contact, email: "not-an-email", city: " " } }));
    expect(result).toMatchObject({ reason: "invalid", fieldErrors: { email: expect.any(String), city: expect.any(String) } });
    expect(orders.placeOrder).not.toHaveBeenCalled();
  });
});

describe("placeOrder limit", () => {
  const noContact = { contact: { email: "", firstName: "", lastName: "", address: "", city: "", postcode: "" } };

  it("allows 10 tries a minute from one visitor, then answers too-many", async () => {
    for (let i = 0; i < 10; i++) expect(await placeOrder(order(noContact))).toMatchObject({ reason: "invalid" });
    expect(await placeOrder(order(noContact))).toEqual({ ok: false, reason: "too-many" });
  });

  it("does not count requests that are not orders at all", async () => {
    for (let i = 0; i < 20; i++) await placeOrder({ nonsense: true });
    expect(await placeOrder(order(noContact))).toMatchObject({ reason: "invalid" });
  });
});

describe("checkOrder", () => {
  it("answers not-found for a bad id without asking the database", async () => {
    expect(await checkOrder({ checkoutId: "abc" })).toEqual({ status: "not-found" });
    expect(orders.findOrderNumber).not.toHaveBeenCalled();
  });

  it("gives the order number once the order is saved", async () => {
    vi.mocked(orders.findOrderNumber).mockResolvedValueOnce("RK-1");
    expect(await checkOrder({ checkoutId: randomUUID() })).toEqual({ status: "placed", number: "RK-1" });
  });

  it("answers unknown when the database can't be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(orders.findOrderNumber).mockRejectedValueOnce(new Error("down"));
    expect(await checkOrder({ checkoutId: randomUUID() })).toEqual({ status: "unknown" });
  });
});

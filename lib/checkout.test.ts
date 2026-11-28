import { describe, expect, test } from "vitest";
import { testProducts } from "@/lib/test-products";
import {
  arrivalDate,
  bagLines,
  bagTotals,
  type Line,
} from "@/lib/checkout";

// A fixed "today" (Monday 26 October 2026), so date tests give the same answer every day.
const MONDAY = new Date(2026, 9, 26);

// The Badbo 1.1 ($132, full price), used to build bags.
const badbo = testProducts.find((product) => product.id === "m37")!;

/** A bag line for a shoe at a chosen price. */
const line = (price: number, quantity = 1): Line => ({
  key: `test-${price}-${quantity}`,
  productId: badbo.id,
  variant: 0,
  size: 9,
  quantity,
  product: { ...badbo, price },
});

describe("bagTotals: delivery rule", () => {
  test("charges $10 delivery under $150", () => {
    const totals = bagTotals([line(149)]);
    expect(totals.delivery).toBe(10);
    expect(totals.total).toBe(159);
    expect(totals.toFreeDelivery).toBe(1);
  });

  test("makes delivery free at exactly $150", () => {
    const totals = bagTotals([line(150)]);
    expect(totals.delivery).toBe(0);
    expect(totals.total).toBe(150);
    expect(totals.toFreeDelivery).toBe(0);
  });

  test("counts quantity in the price and the item count", () => {
    const totals = bagTotals([line(100, 2)]);
    expect(totals.subtotal).toBe(200);
    expect(totals.itemCount).toBe(2);
    expect(totals.delivery).toBe(0);
  });
});

describe("bagLines", () => {
  test("skips shoes that are no longer in the catalogue", () => {
    const lines = bagLines(testProducts, [
      { key: "m37-0-9", productId: "m37", variant: 0, size: 9, quantity: 1 },
      { key: "gone-0-9", productId: "gone", variant: 0, size: 9, quantity: 1 },
    ]);
    expect(lines).toHaveLength(1);
    expect(lines[0].product.name).toBe("Adidas Bad Bunny Badbo 1.1");
  });
});

describe("arrivalDate", () => {
  test("is 3 days after the order", () => {
    expect(arrivalDate(MONDAY)).toBe("Thursday 29 October");
  });
});

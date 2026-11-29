import { beforeEach, describe, expect, test } from "vitest";
import {
  addToCart,
  changeSize,
  clearCart,
  removeFromCart,
  removeOrdered,
  restoreToCart,
  setQuantity,
  type CartItem,
} from "@/lib/cart";
import { MAX_QUANTITY, maxPairs } from "@/lib/checkout";

/** Plenty in stock: the bag's own limit of 10 applies. */
const LIMIT = maxPairs(50);

/** What the bag saved in the browser: the same place a refresh reads it back from. */
const saved = (): CartItem[] => JSON.parse(window.localStorage.getItem("red-kicks:bag") ?? "[]");

// Every test starts with an empty bag.
beforeEach(() => clearCart());

describe("addToCart", () => {
  test("adds a shoe and saves it in the browser", () => {
    addToCart("m37", 0, 9, LIMIT);
    expect(saved()).toEqual([{ key: "m37-0-9", productId: "m37", variant: 0, size: 9, quantity: 1 }]);
  });

  test("the same shoe and size twice becomes quantity 2", () => {
    addToCart("m37", 0, 9, LIMIT);
    addToCart("m37", 0, 9, LIMIT);
    expect(saved()).toHaveLength(1);
    expect(saved()[0].quantity).toBe(2);
  });

  test("the same shoe in another size is a new line", () => {
    addToCart("m37", 0, 9, LIMIT);
    addToCart("m37", 0, 10, LIMIT);
    expect(saved()).toHaveLength(2);
  });

  test(`stops at ${MAX_QUANTITY} pairs when there's plenty in stock`, () => {
    for (let i = 0; i < MAX_QUANTITY + 3; i++) addToCart("m37", 0, 9, LIMIT);
    expect(saved()[0].quantity).toBe(MAX_QUANTITY);
  });

  test("stops at the stock when fewer than 10 are left, and says so", () => {
    const results = [1, 2, 3, 4].map(() => addToCart("m37", 0, 9, maxPairs(3)));
    expect(results).toEqual([true, true, true, false]);
    expect(saved()[0].quantity).toBe(3);
  });

  test("a sold-out size can't be added", () => {
    expect(addToCart("m37", 0, 9, maxPairs(0))).toBe(false);
    expect(saved()).toEqual([]);
  });
});

describe("maxPairs", () => {
  test("is the stock, but never more than 10", () => {
    expect([0, 3, 10, 20].map(maxPairs)).toEqual([0, 3, 10, 10]);
  });
});

describe("setQuantity", () => {
  test("changes the quantity", () => {
    addToCart("m37", 0, 9, LIMIT);
    setQuantity("m37-0-9", 3, LIMIT);
    expect(saved()[0].quantity).toBe(3);
  });

  test("never goes above the limit", () => {
    addToCart("m37", 0, 9, LIMIT);
    setQuantity("m37-0-9", 5, maxPairs(2));
    expect(saved()[0].quantity).toBe(2);
  });

  test("going below 1 removes the line", () => {
    addToCart("m37", 0, 9, LIMIT);
    setQuantity("m37-0-9", 0, LIMIT);
    expect(saved()).toEqual([]);
  });
});

describe("removeFromCart and clearCart", () => {
  test("removes one line and keeps the rest", () => {
    addToCart("m37", 0, 9, LIMIT);
    addToCart("m38", 0, 6, LIMIT);
    removeFromCart("m37-0-9");
    expect(saved().map((item) => item.key)).toEqual(["m38-0-6"]);
  });

  test("clearCart empties the bag", () => {
    addToCart("m37", 0, 9, LIMIT);
    clearCart();
    expect(saved()).toEqual([]);
  });
});

describe("removeOrdered", () => {
  test("takes out the pairs already ordered and keeps the new ones", () => {
    addToCart("m37", 0, 9, LIMIT);
    setQuantity("m37-0-9", 3, LIMIT);
    addToCart("m38", 0, 6, LIMIT);
    removeOrdered([{ productId: "m37", variant: 0, size: 9, quantity: 1 }]);
    expect(saved().map((item) => [item.key, item.quantity])).toEqual([["m37-0-9", 2], ["m38-0-6", 1]]);
  });

  test("a line fully ordered disappears, and a shoe no longer in the bag is ignored", () => {
    addToCart("m37", 0, 9, LIMIT);
    removeOrdered([
      { productId: "m37", variant: 0, size: 9, quantity: 4 },
      { productId: "m99", variant: 0, size: 9, quantity: 1 },
    ]);
    expect(saved()).toEqual([]);
  });
});

describe("changeSize", () => {
  test("moves a line to the new size", () => {
    addToCart("m37", 0, 9, LIMIT);
    changeSize("m37-0-9", 10, LIMIT);
    expect(saved()).toEqual([{ key: "m37-0-10", productId: "m37", variant: 0, size: 10, quantity: 1 }]);
  });

  test("merges into a line that already has that size", () => {
    addToCart("m37", 0, 9, LIMIT);
    addToCart("m37", 0, 10, LIMIT);
    changeSize("m37-0-9", 10, LIMIT);
    expect(saved()).toHaveLength(1);
    expect(saved()[0].quantity).toBe(2);
  });
});

describe("changeSize and stock", () => {
  test("moving to a size with fewer pairs left lowers the quantity to fit", () => {
    addToCart("m37", 0, 9, LIMIT);
    setQuantity("m37-0-9", 4, LIMIT);
    changeSize("m37-0-9", 10, maxPairs(2));
    expect(saved()[0]).toMatchObject({ size: 10, quantity: 2 });
  });
});

describe("restoreToCart (the Undo button)", () => {
  test("puts a removed line back in the place it was", () => {
    addToCart("m1", 0, 8, LIMIT);
    addToCart("m2", 0, 9, LIMIT);
    addToCart("m3", 0, 10, LIMIT);
    const middle = saved()[1];
    removeFromCart(middle.key);
    restoreToCart(middle, 1, LIMIT);
    expect(saved().map((line) => line.productId)).toEqual(["m1", "m2", "m3"]);
  });

  test("keeps the quantity the line had", () => {
    addToCart("m1", 0, 8, LIMIT);
    setQuantity("m1-0-8", 3, LIMIT);
    const line = saved()[0];
    removeFromCart(line.key);
    restoreToCart(line, 0, LIMIT);
    expect(saved()[0].quantity).toBe(3);
  });

  test("merges if the same shoe was added again in the meantime", () => {
    addToCart("m1", 0, 8, LIMIT);
    const line = saved()[0];
    removeFromCart(line.key);
    addToCart("m1", 0, 8, LIMIT);
    restoreToCart(line, 0, LIMIT);
    expect(saved()).toHaveLength(1);
    expect(saved()[0].quantity).toBe(2);
  });

  test("an index past the end just goes last", () => {
    addToCart("m1", 0, 8, LIMIT);
    restoreToCart({ key: "m2-0-9", productId: "m2", variant: 0, size: 9, quantity: 1 }, 99, LIMIT);
    expect(saved().map((line) => line.productId)).toEqual(["m1", "m2"]);
  });
});

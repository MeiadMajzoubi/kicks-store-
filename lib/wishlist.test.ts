import { beforeEach, describe, expect, test, vi } from "vitest";
import type { WishlistItem } from "@/lib/wishlist";

const KEY = "red-kicks:wishlist";

/** What the wishlist saved in the browser: the same place a refresh reads it back from. */
const saved = (): WishlistItem[] => JSON.parse(window.localStorage.getItem(KEY) ?? "[]");

/** A fresh copy of the store, as if the page had just been opened. */
const openPage = async () => {
  vi.resetModules();
  return import("@/lib/wishlist");
};

beforeEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("toggleWishlist", () => {
  test("saves a shoe with its colourway, newest first", async () => {
    const { toggleWishlist } = await openPage();
    toggleWishlist("m37", 2);
    toggleWishlist("w5");
    expect(saved()).toEqual([
      { productId: "w5", variant: 0 },
      { productId: "m37", variant: 2 },
    ]);
  });

  test("tapping the heart again removes the shoe, whatever the colourway", async () => {
    const { toggleWishlist } = await openPage();
    toggleWishlist("m37", 2);
    toggleWishlist("m37", 0);
    expect(saved()).toEqual([]);
  });

  test("keeps what was saved before the page was opened", async () => {
    window.localStorage.setItem(KEY, JSON.stringify([{ productId: "m37", variant: 1 }]));
    const { toggleWishlist } = await openPage();
    toggleWishlist("w5");
    expect(saved()).toEqual([
      { productId: "w5", variant: 0 },
      { productId: "m37", variant: 1 },
    ]);
  });

  test("drops broken saved data instead of crashing", async () => {
    window.localStorage.setItem(KEY, JSON.stringify([{ productId: "m37", variant: 1 }, { productId: 5 }, null, { variant: 0 }]));
    const { toggleWishlist } = await openPage();
    toggleWishlist("w5");
    expect(saved()).toEqual([
      { productId: "w5", variant: 0 },
      { productId: "m37", variant: 1 },
    ]);

    window.localStorage.setItem(KEY, "not json");
    const fresh = await openPage();
    fresh.toggleWishlist("w5");
    expect(saved()).toEqual([{ productId: "w5", variant: 0 }]);
  });

  test("still works when the browser blocks storage (private mode)", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const { toggleWishlist } = await openPage();
    expect(() => toggleWishlist("m37")).not.toThrow();
  });
});

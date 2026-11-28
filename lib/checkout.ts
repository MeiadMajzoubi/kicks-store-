import type { Product } from "@/lib/products";
import type { CartItem } from "@/lib/cart";
import { effectivePrice } from "@/lib/catalog";

/*
 * Money rules shared by the bag and checkout, so both always show the same numbers.
 * Express delivery is the only option: free from $150, otherwise $10.
 */
export const FREE_DELIVERY_FROM = 150;
export const DELIVERY_FEE = 10;
export const DELIVERY_DAYS = 3;
/** Most pairs of one shoe, colourway and size in one order. */
export const MAX_QUANTITY = 10;

/** How many pairs of one size a shopper can have in the bag: what's in stock, but never more than 10. */
export const maxPairs = (stock: number) => Math.max(0, Math.min(stock, MAX_QUANTITY));

export type Line = CartItem & { product: Product };

/** Bag items joined to their shoes. Shoes no longer in the catalogue are skipped. */
export function bagLines(products: readonly Product[], items: readonly CartItem[]): Line[] {
  return items.flatMap((item) => {
    const product = products.find((candidate) => candidate.id === item.productId);
    return product?.variants[item.variant] ? [{ ...item, product }] : [];
  });
}

/** The few facts the money rules need, so the server can use them on prices it loaded itself. */
type PricedLine = { quantity: number; product: { price: number; salePrice?: number | null } };

/** Dollars to whole cents, the unit orders are saved in, so totals add up exactly. */
export const toCents = (dollars: number) => Math.round(dollars * 100);

export function bagTotals(lines: readonly PricedLine[]) {
  const itemCount = lines.reduce((total, line) => total + line.quantity, 0);
  const fullPrice = lines.reduce((total, line) => total + line.product.price * line.quantity, 0);
  const subtotal = lines.reduce((total, line) => total + effectivePrice(line.product) * line.quantity, 0);
  const delivery = subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
  return {
    itemCount,
    fullPrice,
    subtotal,
    saving: fullPrice - subtotal,
    delivery,
    /** How much more to spend for free delivery; 0 once it's free. */
    toFreeDelivery: Math.max(FREE_DELIVERY_FROM - subtotal, 0),
    total: subtotal + delivery,
  };
}

/** "Thursday 29 October": the latest day an order placed now arrives. */
export function arrivalDate(from = new Date()) {
  const date = new Date(from);
  date.setDate(date.getDate() + DELIVERY_DAYS);
  return date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

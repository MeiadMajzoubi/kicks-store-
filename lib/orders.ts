import "server-only";
import { randomInt } from "node:crypto";
import { effectivePrice } from "@/lib/catalog";
import { bagTotals, toCents } from "@/lib/checkout";
import type { ContactFields } from "@/lib/checkout-form";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/*
 * Placing an order. Everything happens in one database transaction: if any step fails
 * (a size sold out, a price changed), nothing is saved and no stock moves.
 */

/** One bag line, as the browser sends it. */
export type OrderItem = { productId: string; variant: number; size: number; quantity: number };

export type OrderRequest = {
  /** Made once per checkout visit, so pressing Pay twice can never make two orders. */
  checkoutId: string;
  contact: ContactFields;
  items: OrderItem[];
  /** The total the shopper saw, in cents. The order only goes through at that price. */
  expectedTotal: number;
};

/** Some shoes in the bag no longer have enough pairs in that size. */
export class SoldOutError extends Error {
  constructor(readonly items: OrderItem[]) {
    super("Some sizes in the bag are sold out");
    this.name = "SoldOutError";
  }
}

/** A price changed since the checkout page loaded; `total` is the new total in cents. */
export class PriceChangedError extends Error {
  constructor(readonly total: number) {
    super("The bag total changed");
    this.name = "PriceChangedError";
  }
}

const newOrderNumber = () => `RK-${randomInt(100000, 1000000)}`;

/** Order numbers are random, so two can clash; trying again a few times is enough. */
const MAX_ATTEMPTS = 3;

/**
 * Saves the order and lowers the stock, or throws SoldOutError / PriceChangedError.
 * Sending the same checkoutId again returns the order already placed.
 */
export async function placeOrder(request: OrderRequest): Promise<{ number: string }> {
  const placed = await findByCheckout(request.checkoutId);
  if (placed) return placed;

  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction((tx) => createOrder(tx, request), { timeout: 10_000 });
    } catch (error) {
      // A failed insert ends the whole transaction in Postgres, so a clash is retried from the start.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      // The same checkout sent twice at once: the first one won, so return it.
      const winner = await findByCheckout(request.checkoutId);
      if (winner) return winner;
      if (attempt >= MAX_ATTEMPTS) throw error;
    }
  }
}

const findByCheckout = (checkoutId: string) =>
  prisma.order.findUnique({ where: { checkoutId }, select: { number: true } });

async function createOrder(tx: Prisma.TransactionClient, request: OrderRequest) {
  // Always lower stock in the same order (product, colourway, size), so two orders for the
  // same sizes queue up instead of blocking each other.
  const items = [...request.items].sort(
    (a, b) => a.productId.localeCompare(b.productId) || a.variant - b.variant || a.size - b.size,
  );

  // Fresh prices and sizes from the database: nothing the browser sends about them is trusted.
  const products = await tx.product.findMany({
    where: { id: { in: [...new Set(items.map((item) => item.productId))] } },
    select: {
      id: true,
      name: true,
      price: true,
      salePrice: true,
      variants: { select: { position: true, image: true, sizes: { select: { id: true, value: true } } } },
    },
  });

  const soldOut: OrderItem[] = [];
  const lines = [];
  for (const item of items) {
    const product = products.find((candidate) => candidate.id === item.productId);
    const variant = product?.variants.find((candidate) => candidate.position === item.variant);
    const size = variant?.sizes.find((candidate) => candidate.value === item.size);
    if (!product || !variant || !size) {
      soldOut.push(item);
      continue;
    }
    // Lowers the stock only if enough pairs are left, in one step, so two shoppers can't
    // both buy the last pair.
    const { count } = await tx.size.updateMany({
      where: { id: size.id, stock: { gte: item.quantity } },
      data: { stock: { decrement: item.quantity } },
    });
    if (count === 0) soldOut.push(item);
    else lines.push({ item, product, image: variant.image });
  }
  if (soldOut.length) throw new SoldOutError(soldOut);

  // The same money rules as the bag, worked out on the server's own prices.
  const totals = bagTotals(lines.map(({ item, product }) => ({ quantity: item.quantity, product })));
  const total = toCents(totals.total);
  if (total !== request.expectedTotal) throw new PriceChangedError(total);

  return tx.order.create({
    data: {
      number: newOrderNumber(),
      checkoutId: request.checkoutId,
      ...request.contact,
      subtotal: toCents(totals.subtotal),
      delivery: toCents(totals.delivery),
      total,
      lines: {
        create: lines.map(({ item, product, image }) => ({
          productId: product.id,
          productName: product.name,
          variant: item.variant,
          image,
          size: item.size,
          quantity: item.quantity,
          unitPrice: toCents(effectivePrice(product)),
        })),
      },
    },
    select: { number: true },
  });
}

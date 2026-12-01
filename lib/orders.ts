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

/**
 * This checkout already has an order, and the new request asks for something else (the reply got
 * lost, then the bag or the details changed). `items` is what the saved order holds.
 */
export class AlreadyPlacedError extends Error {
  constructor(
    readonly number: string,
    readonly items: OrderItem[],
  ) {
    super("This checkout already has a different order");
    this.name = "AlreadyPlacedError";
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
 * Sending the same request again returns the order already placed; the same checkoutId with
 * anything changed throws AlreadyPlacedError.
 */
export async function placeOrder(request: OrderRequest): Promise<{ number: string }> {
  const placed = await findByCheckout(request.checkoutId);
  if (placed) return replay(placed, request);

  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction((tx) => createOrder(tx, request), { timeout: 10_000 });
    } catch (error) {
      // The same checkout sent twice at once: if the other request saved the order, that is the answer,
      // whatever went wrong here (usually "sold out", because the other one took the last pair).
      // If this lookup fails too, the first error is the one worth reporting.
      const winner = await findByCheckout(request.checkoutId).catch(() => null);
      if (winner) return replay(winner, request);
      // A failed insert ends the whole transaction in Postgres, so a clashing order number is retried from the start.
      const clash = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      if (!clash || attempt >= MAX_ATTEMPTS) throw error;
    }
  }
}

/** The order number for a checkout, or null if no order was saved. Nothing personal is read. */
export async function findOrderNumber(checkoutId: string) {
  const order = await prisma.order.findUnique({ where: { checkoutId }, select: { number: true } });
  return order?.number ?? null;
}

const findByCheckout = (checkoutId: string) =>
  prisma.order.findUnique({
    where: { checkoutId },
    select: {
      number: true,
      total: true,
      email: true,
      firstName: true,
      lastName: true,
      address: true,
      city: true,
      postcode: true,
      lines: { select: { productId: true, variant: true, size: true, quantity: true } },
    },
  });

type SavedOrder = NonNullable<Awaited<ReturnType<typeof findByCheckout>>>;

/** A bag as one comparable text, whatever order its lines are in. */
const bagText = (items: readonly OrderItem[]) =>
  items.map((item) => `${item.productId}|${item.variant}|${item.size}|${item.quantity}`).sort().join();

/** The answer for a checkout that already has an order: its number, only if it is the same order. */
function replay(saved: SavedOrder, request: OrderRequest) {
  const same =
    saved.total === request.expectedTotal &&
    bagText(saved.lines) === bagText(request.items) &&
    Object.entries(request.contact).every(([field, value]) => saved[field as keyof ContactFields] === value);
  if (!same) throw new AlreadyPlacedError(saved.number, saved.lines);
  return { number: saved.number };
}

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

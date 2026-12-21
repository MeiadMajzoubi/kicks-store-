// @vitest-environment node
import "dotenv/config";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { bagTotals, toCents } from "@/lib/checkout";
import { AlreadyPlacedError, PriceChangedError, SoldOutError, findOrderNumber, placeOrder, type OrderRequest } from "@/lib/orders";
import { prisma } from "@/lib/prisma";
import { isLocalDatabase, requireDatabase } from "@/lib/test-database";

/*
 * Runs against the local Docker database (start it with `docker compose up -d`).
 * Each test sets one size's stock, places orders, then puts the stock back and deletes its orders.
 */

describe.skipIf(!isLocalDatabase)("placeOrder (database)", () => {
  beforeAll(requireDatabase);
  let shoe: { id: string; price: number; salePrice: number | null; sizeId: string; size: number; stock: number };
  const checkoutIds: string[] = [];

  beforeAll(async () => {
    const size = await prisma.size.findFirstOrThrow({
      where: { variant: { position: 0 } },
      include: { variant: { include: { product: true } } },
    });
    const { product } = size.variant;
    shoe = { id: product.id, price: product.price, salePrice: product.salePrice, sizeId: size.id, size: size.value, stock: size.stock };
  });

  afterEach(async () => {
    await prisma.order.deleteMany({ where: { checkoutId: { in: checkoutIds } } });
    await prisma.size.update({ where: { id: shoe.sizeId }, data: { stock: shoe.stock } });
  });

  afterAll(() => prisma.$disconnect());

  const setStock = (stock: number) => prisma.size.update({ where: { id: shoe.sizeId }, data: { stock } });
  const stockNow = async () => (await prisma.size.findUniqueOrThrow({ where: { id: shoe.sizeId } })).stock;

  /** An order for `quantity` pairs of the test shoe, at the right total unless one is given. */
  function request(quantity: number, expectedTotal?: number): OrderRequest {
    const checkoutId = crypto.randomUUID();
    checkoutIds.push(checkoutId);
    return {
      checkoutId,
      expectedTotal: expectedTotal ?? toCents(bagTotals([{ quantity, product: shoe }]).total),
      contact: { email: "test@example.com", firstName: "Test", lastName: "Shopper", address: "1 Test St", city: "Leeds", postcode: "LS1" },
      items: [{ productId: shoe.id, variant: 0, size: shoe.size, quantity }],
    };
  }

  test("saves the order with its lines and lowers the stock", async () => {
    await setStock(5);
    const { number } = await placeOrder(request(2));

    const order = await prisma.order.findUniqueOrThrow({ where: { number }, include: { lines: true } });
    expect(number).toMatch(/^RK-\d{6}$/);
    expect(order.lines).toHaveLength(1);
    expect(order.lines[0]).toMatchObject({ productId: shoe.id, size: shoe.size, quantity: 2 });
    expect(order.total).toBe(toCents(bagTotals([{ quantity: 2, product: shoe }]).total));
    expect(await stockNow()).toBe(3);
  });

  test("pressing Pay twice returns the same order and lowers the stock once", async () => {
    await setStock(5);
    const sameCheckout = request(1);
    const first = await placeOrder(sameCheckout);
    const second = await placeOrder(sameCheckout);

    expect(second.number).toBe(first.number);
    expect(await stockNow()).toBe(4);
  });

  test("the same checkout sent twice at once with one pair left: both get the one order", async () => {
    await setStock(1);
    const sameCheckout = request(1);
    const [first, second] = await Promise.all([placeOrder(sameCheckout), placeOrder(sameCheckout)]);

    expect(second.number).toBe(first.number);
    expect(await prisma.order.count({ where: { checkoutId: sameCheckout.checkoutId } })).toBe(1);
    expect(await stockNow()).toBe(0);
  });

  test("the same checkout with a different bag: says it was already placed and changes nothing", async () => {
    await setStock(5);
    const first = request(1);
    const { number } = await placeOrder(first);
    const changed = { ...request(2), checkoutId: first.checkoutId };

    const error = await placeOrder(changed).catch((caught) => caught);
    expect(error).toBeInstanceOf(AlreadyPlacedError);
    expect(error).toMatchObject({ number, items: first.items });
    expect(await stockNow()).toBe(4);
  });

  test("the same checkout with a different address: says it was already placed", async () => {
    await setStock(5);
    const first = request(1);
    await placeOrder(first);
    const moved = { ...first, contact: { ...first.contact, address: "2 Other Road" } };

    await expect(placeOrder(moved)).rejects.toBeInstanceOf(AlreadyPlacedError);
  });

  test("findOrderNumber: the saved order's number, or null when nothing was saved", async () => {
    await setStock(5);
    const sent = request(1);
    expect(await findOrderNumber(sent.checkoutId)).toBeNull();
    const { number } = await placeOrder(sent);
    expect(await findOrderNumber(sent.checkoutId)).toBe(number);
  });

  test("not enough pairs: throws SoldOutError and saves nothing", async () => {
    await setStock(1);
    const sold = request(2);

    await expect(placeOrder(sold)).rejects.toBeInstanceOf(SoldOutError);
    expect(await prisma.order.count({ where: { checkoutId: sold.checkoutId } })).toBe(0);
    expect(await stockNow()).toBe(1);
  });

  test("a different total than the server's: throws PriceChangedError and gives the stock back", async () => {
    await setStock(5);
    const wrong = request(1, 1);

    await expect(placeOrder(wrong)).rejects.toBeInstanceOf(PriceChangedError);
    expect(await prisma.order.count({ where: { checkoutId: wrong.checkoutId } })).toBe(0);
    expect(await stockNow()).toBe(5);
  });

  test("two shoppers buying the last pair at once: exactly one gets it", async () => {
    await setStock(1);
    const results = await Promise.allSettled([placeOrder(request(1)), placeOrder(request(1))]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const failed = results.find((result) => result.status === "rejected");
    expect(failed?.status === "rejected" && failed.reason).toBeInstanceOf(SoldOutError);
    expect(await stockNow()).toBe(0);
  });

  test("a shoe that isn't in the catalogue counts as sold out", async () => {
    const ghost = { ...request(1), items: [{ productId: "no-such-shoe", variant: 0, size: 9, quantity: 1 }] };
    await expect(placeOrder(ghost)).rejects.toBeInstanceOf(SoldOutError);
  });
});

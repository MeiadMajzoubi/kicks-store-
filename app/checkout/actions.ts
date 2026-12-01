"use server";

import { z } from "zod";
import { MAX_QUANTITY } from "@/lib/checkout";
import { CONTACT_CHECKS, findErrors, type ContactFields } from "@/lib/checkout-form";
import {
  AlreadyPlacedError,
  findOrderNumber,
  PriceChangedError,
  SoldOutError,
  placeOrder as saveOrder,
  type OrderItem,
} from "@/lib/orders";

/*
 * The Pay button's server side. Anyone can call this directly, so every part of the request
 * is checked here; prices and stock come from the database, never from the request.
 */

const MAX_LINES = 20;
const text = z.string().trim().max(200);

const OrderInput = z.object({
  checkoutId: z.uuid(),
  expectedTotal: z.number().int().nonnegative(),
  contact: z.object({ email: text, firstName: text, lastName: text, address: text, city: text, postcode: text }),
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(64),
        variant: z.number().int().min(0).max(50),
        size: z.number().min(0).max(30),
        quantity: z.number().int().min(1).max(MAX_QUANTITY),
      }),
    )
    .min(1)
    .max(MAX_LINES)
    // The bag keeps one line per shoe, colourway and size; a request with repeats is not from it.
    .refine((items) => new Set(items.map((item) => `${item.productId}|${item.variant}|${item.size}`)).size === items.length),
});

export type PlaceOrderResult =
  | { ok: true; number: string }
  | { ok: false; reason: "invalid"; fieldErrors: Partial<Record<keyof ContactFields, string>> }
  | { ok: false; reason: "sold-out"; items: OrderItem[] }
  | { ok: false; reason: "price-changed"; total: number }
  | { ok: false; reason: "already-placed"; number: string; items: OrderItem[] }
  | { ok: false; reason: "failed" };

export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  const parsed = OrderInput.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid", fieldErrors: {} };

  const fieldErrors = findErrors(CONTACT_CHECKS, parsed.data.contact);
  if (Object.keys(fieldErrors).length) return { ok: false, reason: "invalid", fieldErrors };

  try {
    const { number } = await saveOrder(parsed.data);
    return { ok: true, number };
  } catch (error) {
    if (error instanceof AlreadyPlacedError) {
      return { ok: false, reason: "already-placed", number: error.number, items: error.items };
    }
    if (error instanceof SoldOutError) return { ok: false, reason: "sold-out", items: error.items };
    if (error instanceof PriceChangedError) return { ok: false, reason: "price-changed", total: error.total };
    // Logged for us; the shopper gets a plain message and can try again.
    console.error("placeOrder failed", error);
    return { ok: false, reason: "failed" };
  }
}

export type CheckOrderResult = { status: "placed"; number: string } | { status: "not-found" } | { status: "unknown" };

const CheckInput = z.object({ checkoutId: z.uuid() });

/**
 * Asked when Pay got no clear answer: did this checkout's order get saved? Answers with the order
 * number only. The checkout id is a random code made in the shopper's browser, so it can't be guessed.
 */
export async function checkOrder(input: unknown): Promise<CheckOrderResult> {
  const parsed = CheckInput.safeParse(input);
  if (!parsed.success) return { status: "not-found" };
  try {
    const number = await findOrderNumber(parsed.data.checkoutId);
    return number ? { status: "placed", number } : { status: "not-found" };
  } catch (error) {
    console.error("checkOrder failed", error);
    return { status: "unknown" };
  }
}

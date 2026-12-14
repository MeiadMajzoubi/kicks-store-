"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { emailHasAccount } from "@/lib/accounts";
import { allow } from "@/lib/rate-limit";

/*
 * The first step of signing in: does this email already have an account? It answers only "account"
 * or "new", never anything about the person, and it is limited so nobody can test thousands of emails.
 */

export type CheckEmailResult = { status: "account" | "new" | "invalid" | "too-many" | "failed" };

const Input = z.object({ email: z.email().max(254) });

const MINUTE = 60_000;
const PER_VISITOR = 10;
// The visitor's address can be faked when nothing sits in front of the server, so there is a total too.
const IN_TOTAL = 200;

export async function checkEmail(input: unknown): Promise<CheckEmailResult> {
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { status: "invalid" };

  const visitor = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allow("check-email:all", IN_TOTAL, MINUTE) || !allow(`check-email:${visitor}`, PER_VISITOR, MINUTE)) {
    return { status: "too-many" };
  }

  try {
    return { status: (await emailHasAccount(parsed.data.email)) ? "account" : "new" };
  } catch (error) {
    console.error("checkEmail failed", error);
    return { status: "failed" };
  }
}

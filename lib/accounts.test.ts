// @vitest-environment node
import "dotenv/config";
import { afterAll, describe, expect, test } from "vitest";
import { emailHasAccount } from "@/lib/accounts";
import { prisma } from "@/lib/prisma";

/* Runs against the local Docker database (start it with `docker compose up -d`). */
const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "");

describe.skipIf(!isLocal)("emailHasAccount (database)", () => {
  const id = `test-${crypto.randomUUID()}`;
  const email = `${id}@example.com`;

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id } });
    await prisma.$disconnect();
  });

  test("false for an email with no account, true once it has one, whatever the capitals", async () => {
    expect(await emailHasAccount(email)).toBe(false);
    await prisma.user.create({ data: { id, email, name: "Test" } });
    expect(await emailHasAccount(email)).toBe(true);
    expect(await emailHasAccount(`  ${email.toUpperCase()}  `)).toBe(true);
  });
});

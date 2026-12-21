// @vitest-environment node
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { emailHasAccount } from "@/lib/accounts";
import { prisma } from "@/lib/prisma";
import { isLocalDatabase, requireDatabase } from "@/lib/test-database";

/* Runs against the local Docker database (start it with `docker compose up -d`). */

describe.skipIf(!isLocalDatabase)("emailHasAccount (database)", () => {
  beforeAll(requireDatabase);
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

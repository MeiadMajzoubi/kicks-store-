import "dotenv/config";
import { prisma } from "@/lib/prisma";

/*
 * For database tests only. They run against the local Docker database and never anywhere else.
 */

/** True only when DATABASE_URL points at this computer, so a test can never touch a real database. */
export const isLocalDatabase = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "");

/** Stops the tests with a clear message when Docker isn't running, instead of a long driver error. */
export async function requireDatabase() {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    throw new Error("Can't reach the local database. Start Docker Desktop, then run: docker compose up -d");
  }
}

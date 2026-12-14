import "server-only";
import { prisma } from "@/lib/prisma";

/**
 * Whether an account exists for this email, and nothing else about it. Emails are compared in
 * lowercase, the way Better Auth stores them.
 */
export async function emailHasAccount(email: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true },
  });
  return user !== null;
}

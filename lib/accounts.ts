import "server-only";
import { auth } from "@/lib/auth";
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

/**
 * The email a password reset code belongs to, or null when the code is fake or expired. Uses Better
 * Auth's own lookup and only looks: the code is used up later, when the new password is saved. The
 * email lets the reset page sign the person in on this device once the new password is saved.
 */
export async function resetCodeEmail(code: string) {
  if (!code || code.length > 100) return null;
  const { internalAdapter } = await auth.$context;
  const verification = await internalAdapter.findVerificationValue(`reset-password:${code}`);
  if (!verification || verification.expiresAt <= new Date()) return null;
  const user = await prisma.user.findUnique({ where: { id: verification.value }, select: { email: true } });
  return user?.email ?? null;
}

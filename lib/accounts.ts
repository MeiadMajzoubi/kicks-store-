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
 * Whether a password reset code is real and not expired, using Better Auth's own lookup. It only
 * looks: the code is used up later, when the new password is saved.
 */
export async function resetCodeIsValid(code: string) {
  if (!code || code.length > 100) return false;
  const { internalAdapter } = await auth.$context;
  const verification = await internalAdapter.findVerificationValue(`reset-password:${code}`);
  return verification !== null && verification.expiresAt > new Date();
}

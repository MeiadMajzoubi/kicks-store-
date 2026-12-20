import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { sendPasswordResetEmail } from "./email";
import { prisma } from "./prisma";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    // Not awaited (Better Auth's advice): the answer takes the same time whether or not the email has an account.
    sendResetPassword: async ({ url }) => {
      void sendPasswordResetEmail(url).catch((error) => console.error("Password reset email failed", error));
    },
    // A new password signs out every device, in case someone else was signed in.
    revokeSessionsOnPasswordReset: true,
    // A reset link works for 20 minutes (Better Auth's default is 1 hour), so a leaked link expires sooner.
    resetPasswordTokenExpiresIn: 60 * 20,
  },
  session: {
    // Signed out 10 days after signing in, however often they visit. Without this, a visit renews the
    // database session but not the cookie, so a copied cookie could stay signed in for longer.
    expiresIn: 60 * 60 * 24 * 10,
    disableSessionRefresh: true,
  },
  rateLimit: {
    // One reset email a minute from one visitor, so nobody can flood someone's inbox.
    customRules: { "/request-password-reset": { window: 60, max: 1 } },
  },
  plugins: [nextCookies()],
});

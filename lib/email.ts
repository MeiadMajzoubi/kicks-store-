/*
 * Emails the store sends. There is no email service yet (it needs a domain and an account with a
 * provider), so for now:
 *   - in development, the link is printed in the terminal running `npm run dev`, to test the flow;
 *   - in production, nothing is sent and an error is logged. Connect a real service before launch.
 * A reset link is a secret (it can change someone's password), so it is never printed in production.
 */

export async function sendPasswordResetEmail(url: string) {
  if (process.env.NODE_ENV !== "production") {
    console.info(`\n[dev email] Password reset link (valid 20 minutes, works once):\n${url}\n`);
    return;
  }
  console.error("No email service is set up: a password reset email was not sent.");
}

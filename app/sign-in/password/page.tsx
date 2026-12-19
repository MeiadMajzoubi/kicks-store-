import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in to your account", robots: { index: false } };

/** Step 2 for an email that has an account: its password. */
export default async function PasswordPage() {
  // Already signed in: nothing to do here.
  if (await getCurrentUser()) redirect("/account");

  return <h1 className="section-title text-center">Sign in to your account</h1>;
}

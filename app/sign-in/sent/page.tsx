import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Check your email", robots: { index: false } };

/** After "Forgot password?": a reset link is on its way. */
export default async function SentPage() {
  // Already signed in: nothing to do here.
  if (await getCurrentUser()) redirect("/account");

  return <h1 className="section-title text-center">Check your email</h1>;
}

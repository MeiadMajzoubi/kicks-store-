import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

/** Step 2 for a new email: a name and a password. */
export default async function JoinPage() {
  // Already signed in: nothing to do here.
  if (await getCurrentUser()) redirect("/account");

  return <h1 className="section-title text-center">Create an account</h1>;
}

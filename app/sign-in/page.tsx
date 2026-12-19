import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in or join" };

/** Step 1: the email, which decides the next page. The form itself is in the layout. */
export default async function SignInPage() {
  // Already signed in: nothing to do here.
  if (await getCurrentUser()) redirect("/account");

  return <h1 className="section-title text-center">Sign in or create an account</h1>;
}

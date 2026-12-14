import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import AuthFlow from "../components/auth/AuthFlow";

export const metadata: Metadata = { title: "Sign in or join" };

/** One page for signing in and creating an account: the email decides which. */
export default async function SignInPage() {
  // Already signed in: nothing to do here.
  if (await getCurrentUser()) redirect("/account");

  return (
    <main id="main-content" tabIndex={-1} className="content-shell flex-1 pt-8 pb-20 outline-none sm:pt-10">
      <div className="max-w-md">
        <h1 className="section-title">Sign in or create an account</h1>
        <AuthFlow />
      </div>
    </main>
  );
}

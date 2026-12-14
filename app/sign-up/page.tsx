import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import SignUpForm from "../components/auth/SignUpForm";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignUpPage() {
  // Already signed in: nothing to sign up for.
  if (await getCurrentUser()) redirect("/account");

  return (
    <main id="main-content" tabIndex={-1} className="content-shell flex-1 pt-8 pb-20 outline-none sm:pt-10">
      <div className="max-w-md">
        <h1 className="section-title">Create your account</h1>
        <SignUpForm />
      </div>
    </main>
  );
}

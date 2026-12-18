"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { finishCheckout } from "@/lib/checkout-id";
import Field from "../forms/Field";

type AuthError = { code?: string; status?: number } | null;

/**
 * A new password for the account the reset link belongs to. Saving it signs every device out, then
 * signs this one back in with the new password and opens the account page.
 */
export default function ResetPasswordForm({ token, email }: { token: string; email: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [problem, setProblem] = useState<"expired" | "too-many" | "unreachable" | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setProblem(null);
    if (password.length < 8 || password.length > 128) {
      setError("Use between 8 and 128 characters");
      document.getElementById("password")?.focus();
      return;
    }
    setError(undefined);
    setPending(true);
    const { error: failed } = await authClient
      .resetPassword({ newPassword: password, token })
      .catch((): { error: AuthError } => ({ error: { code: "NETWORK" } }));
    if (!failed) {
      // Every session was just deleted (other devices included); start a fresh one for this device only.
      const { error: signInFailed } = await authClient.signIn
        .email({ email, password })
        .catch((): { error: AuthError } => ({ error: { code: "NETWORK" } }));
      if (signInFailed) {
        setPending(false);
        return setDone(true); // saved, but not signed in: the message below asks them to sign in
      }
      finishCheckout();
      router.push("/account");
      router.refresh();
      return;
    }
    setPending(false);
    if (failed.code?.toUpperCase() === "INVALID_TOKEN") setProblem("expired");
    else if (failed.status === 429) setProblem("too-many");
    else setProblem("unreachable");
  }

  if (done) {
    return (
      <p role="status" className="mt-4 text-center text-[15px] text-muted-foreground">
        Your password is changed, and every device was signed out.{" "}
        <Link href="/sign-in" className="text-link">
          Sign in with your new password
        </Link>
      </p>
    );
  }

  return (
    <form noValidate onSubmit={submit} className="mt-4 grid gap-5">
      <p className="text-center text-[15px] text-muted-foreground">Pick a password you haven&rsquo;t used here before.</p>
      <Field
        name="password"
        label="New password (at least 8 characters)"
        type="password"
        revealable
        value={password}
        error={error}
        onChange={setPassword}
        autoComplete="new-password"
      />

      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {problem === "expired" && (
            <>
              This link has expired or was already used. Ask for a new one from the{" "}
              <Link href="/sign-in" className="text-link">
                sign-in page
              </Link>
              .
            </>
          )}
          {problem === "too-many" && "Too many tries. Wait a minute, then try again."}
          {problem === "unreachable" && "We couldn't reach Red Kicks. Check your connection and try again."}
        </p>
      )}

      <Button type="submit" variant="solid" size="pill-lg" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}

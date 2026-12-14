"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { isEmail } from "@/lib/checkout-form";
import { finishCheckout } from "@/lib/checkout-id";
import Field from "../forms/Field";

type Errors = { name?: string; email?: string; password?: string };

/** Name, email and password. On success Better Auth signs the new person in, and we go to their account. */
export default function SignUpForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState<ReactNode>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem(null);

    // 1. Check in the browser first, so obvious mistakes show at once. Better Auth checks again.
    const found: Errors = {};
    if (!name.trim()) found.name = "Enter your name";
    if (!isEmail(email)) found.email = "Enter an email like name@example.com";
    if (password.length < 8) found.password = "Use at least 8 characters";
    setErrors(found);
    const firstWrong = Object.keys(found)[0];
    if (firstWrong) {
      document.getElementById(firstWrong)?.focus();
      return;
    }

    // 2. Send it through the auth client to /api/auth.
    setPending(true);
    const { error } = await authClient.signUp
      .email({ name: name.trim(), email: email.trim(), password })
      .catch(() => ({ error: { code: "NETWORK" } }));
    setPending(false);

    // 3. Signed up and signed in: start a fresh checkout and go to the account.
    if (!error) {
      finishCheckout();
      router.push("/account");
      router.refresh();
      return;
    }

    // 4. Say what went wrong, in plain words.
    if (error.code === "USER_ALREADY_EXISTS" || error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
      // The "Already have an account? Sign in" link under the button is the way forward.
      setErrors({ email: "An account with this email already exists. Sign in below, or use another email." });
      document.getElementById("email")?.focus();
    } else if (error.code === "PASSWORD_TOO_SHORT" || error.code === "PASSWORD_TOO_LONG") {
      setErrors({ password: "Use between 8 and 128 characters" });
      document.getElementById("password")?.focus();
    } else {
      setProblem("Your account wasn't created. Check your connection and try again.");
    }
  }

  return (
    <form noValidate onSubmit={submit} className="mt-8 grid gap-5">
      <Field name="name" label="Name" value={name} error={errors.name} onChange={setName} autoComplete="name" />
      <Field
        name="email"
        label="Email"
        type="email"
        value={email}
        error={errors.email}
        onChange={setEmail}
        autoComplete="email"
        inputMode="email"
      />
      <Field
        name="password"
        label="Password (at least 8 characters)"
        type="password"
        value={password}
        error={errors.password}
        onChange={setPassword}
        autoComplete="new-password"
      />

      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}

      <Button type="submit" variant="solid" size="pill-lg" className="w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>

      <p className="text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="text-link">
          Sign in
        </Link>
      </p>
    </form>
  );
}

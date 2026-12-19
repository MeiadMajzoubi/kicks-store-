"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { checkEmail } from "@/app/sign-in/actions";
import { authClient } from "@/lib/auth-client";
import { isEmail } from "@/lib/checkout-form";
import { finishCheckout } from "@/lib/checkout-id";
import Field from "../forms/Field";

/*
 * Signing in and joining, email first (the way Nike does it). Each step has its own URL:
 *   1. /sign-in: email -> we check whether it has an account
 *   2a. /sign-in/password: it does -> password -> sign in
 *   2b. /sign-in/join: it doesn't -> name and a new password -> create the account
 *   /sign-in/sent: forgot password (from 2a) -> Better Auth sends a reset link
 * The URL decides the step, so the browser's Back button works. The email is kept here, never in the URL.
 */

type Step = "email" | "password" | "join" | "sent";
type Errors = { email?: string; name?: string; password?: string };
type AuthError = { code?: string; status?: number } | null;

const PATH: Record<Step, string> = {
  email: "/sign-in",
  password: "/sign-in/password",
  join: "/sign-in/join",
  sent: "/sign-in/sent",
};

const INTRO: Record<Step, string> = {
  email: "Enter your email to sign in, or to create an account if you don't have one yet.",
  password: "Welcome back. Enter your password to continue.",
  join: "You're new here. Add your name and a password to create your account.",
  sent: "If this email has an account, we've sent it a link to choose a new password. The link works once, for 20 minutes.",
};

const BUTTON: Record<Step, [string, string]> = {
  email: ["Continue", "Checking…"],
  password: ["Sign in", "Signing in…"],
  join: ["Create account", "Creating account…"],
  sent: ["Back to sign in", "Back to sign in"],
};

// The first box of each step, which gets the cursor when the step appears.
const FIRST_FIELD: Record<Step, string> = { email: "email", password: "password", join: "name", sent: "back" };

const TOO_MANY = "Too many tries. Wait a minute, then try again.";
const UNREACHABLE = "We couldn't reach Red Kicks. Check your connection and try again.";

export default function AuthFlow() {
  const router = useRouter();
  const pathname = usePathname();
  const step = (Object.keys(PATH) as Step[]).find((name) => PATH[name] === pathname) ?? "email";
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  // Remembers its step, so a message from one step never shows on another after Back.
  const [notice, setNotice] = useState<{ step: Step; text: string } | null>(null);
  const problem = notice?.step === step ? notice.text : null;
  const [pending, setPending] = useState(false);

  // Opened or reloaded on a later step: the email is gone, so start again from the first one.
  const lostEmail = step !== "email" && !email;
  useEffect(() => {
    if (lostEmail) router.replace(PATH.email);
  }, [lostEmail, router]);

  // Move the cursor to the new step's first box, but not when the page first opens.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    document.getElementById(FIRST_FIELD[step])?.focus();
  }, [step]);

  function goTo(next: Step) {
    setPassword("");
    setErrors({});
    router.push(PATH[next]);
  }

  function setProblem(text: string | null) {
    setNotice(text ? { step, text } : null);
  }

  /** Signed in: start a fresh checkout (the bag stays) and go to the account. */
  function done() {
    finishCheckout();
    router.push("/account");
    router.refresh();
  }

  function changeEmail() {
    setName("");
    setProblem(null);
    goTo("email");
  }

  /** Shows errors; returns true if there were any (the first wrong box gets the cursor). */
  function showErrors(found: Errors) {
    setErrors(found);
    const firstWrong = Object.keys(found)[0];
    if (firstWrong) document.getElementById(firstWrong)?.focus();
    return Boolean(firstWrong);
  }

  async function continueWithEmail() {
    if (showErrors(isEmail(email) ? {} : { email: "Enter an email like name@example.com" })) return;
    const { status } = await checkEmail({ email: email.trim() }).catch(() => ({ status: "failed" as const }));
    if (status === "account") goTo("password");
    else if (status === "new") goTo("join");
    else if (status === "invalid") showErrors({ email: "Enter an email like name@example.com" });
    else setProblem(status === "too-many" ? TOO_MANY : UNREACHABLE);
  }

  async function signIn() {
    if (showErrors(password ? {} : { password: "Enter your password" })) return;
    const { error } = await authClient.signIn
      .email({ email: email.trim(), password })
      .catch((): { error: AuthError } => ({ error: { code: "NETWORK" } }));
    if (!error) return done();
    if (error.status === 429) setProblem(TOO_MANY);
    else if (error.code === "INVALID_EMAIL_OR_PASSWORD") showErrors({ password: "That password isn't right." });
    else setProblem(UNREACHABLE);
  }

  async function join() {
    const found: Errors = {};
    if (!name.trim()) found.name = "Enter your name";
    if (password.length < 8) found.password = "Use at least 8 characters";
    if (showErrors(found)) return;
    const { error } = await authClient.signUp
      .email({ name: name.trim(), email: email.trim(), password })
      .catch((): { error: AuthError } => ({ error: { code: "NETWORK" } }));
    if (!error) return done();
    if (error.status === 429) setProblem(TOO_MANY);
    else if (error.code === "USER_ALREADY_EXISTS" || error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
      // Someone created an account with this email in the meantime: ask for its password instead.
      goTo("password");
    } else if (error.code === "PASSWORD_TOO_SHORT" || error.code === "PASSWORD_TOO_LONG") {
      showErrors({ password: "Use between 8 and 128 characters" });
    } else setProblem(UNREACHABLE);
  }

  async function forgotPassword() {
    if (pending) return;
    setProblem(null);
    setErrors({});
    setPending(true);
    const { error } = await authClient
      .requestPasswordReset({ email: email.trim(), redirectTo: new URL("/reset-password", window.location.origin).toString() })
      .catch((): { error: AuthError } => ({ error: { code: "NETWORK" } }));
    setPending(false);
    if (!error) goTo("sent");
    else setProblem(error.status === 429 ? TOO_MANY : UNREACHABLE);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setProblem(null);
    setPending(true);
    if (step === "email") await continueWithEmail();
    else if (step === "password") await signIn();
    else if (step === "join") await join();
    else goTo("password");
    setPending(false);
  }

  if (lostEmail) return null;

  return (
    <form noValidate onSubmit={submit} className="mt-4 grid gap-5">
      <p aria-live="polite" className="text-center text-[15px] text-muted-foreground">
        {INTRO[step]}
        {step === "sent" && process.env.NODE_ENV !== "production" && (
          <span className="mt-2 block">There&rsquo;s no email service yet: the link is in the terminal running npm run dev.</span>
        )}
      </p>

      {step === "email" ? (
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
      ) : (
        // min-w-0 lets this row shrink inside the grid, so a long email is cut short with "…" instead of
        // pushing "Change" off a phone screen.
        <div className="flex min-w-0 items-baseline justify-between gap-4 border-b border-border pb-4">
          <p className="min-w-0 truncate text-[15px] font-medium">{email.trim()}</p>
          <button type="button" onClick={changeEmail} className="text-link shrink-0">
            Change
          </button>
        </div>
      )}

      {step === "join" && (
        <Field name="name" label="Name" value={name} error={errors.name} onChange={setName} autoComplete="name" />
      )}

      {(step === "password" || step === "join") && (
        <Field
          name="password"
          label={step === "join" ? "Password (at least 8 characters)" : "Password"}
          type="password"
          revealable
          value={password}
          error={errors.password}
          onChange={setPassword}
          autoComplete={step === "join" ? "new-password" : "current-password"}
        />
      )}

      {step === "password" && (
        <button type="button" onClick={forgotPassword} disabled={pending} className="text-link justify-self-start">
          Forgot password?
        </button>
      )}

      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}

      <Button id="back" type="submit" variant="solid" size="pill-lg" className="w-full" disabled={pending}>
        {BUTTON[step][pending ? 1 : 0]}
      </Button>
    </form>
  );
}

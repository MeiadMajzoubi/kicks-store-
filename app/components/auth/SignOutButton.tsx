"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { finishCheckout } from "@/lib/checkout-id";

/** Ends the session, starts a fresh checkout for whoever uses this browser next, and goes home. */
export default function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setPending(true);
    setFailed(false);
    const { error } = await authClient.signOut().catch(() => ({ error: { code: "NETWORK" } }));
    setPending(false);
    if (error) return setFailed(true);
    // Another person may use this browser next: they must not reuse this checkout's code.
    finishCheckout();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mt-8">
      <Button type="button" variant="outline-pill" size="pill-lg" className="w-full" disabled={pending} onClick={signOut}>
        {pending ? "Signing out…" : "Sign out"}
      </Button>
      {failed && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          You&rsquo;re still signed in. Check your connection and try again.
        </p>
      )}
    </div>
  );
}

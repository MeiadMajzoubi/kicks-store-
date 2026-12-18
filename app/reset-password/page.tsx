import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { resetCodeEmail } from "@/lib/accounts";
import ResetPasswordForm from "../components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false },
  // The address holds a secret code: never pass it on to another site.
  referrer: "no-referrer",
};

/**
 * Opened from the reset link. Better Auth checks the code first and sends people here with
 * ?token=… when it is valid, or ?error=INVALID_TOKEN when it has expired or was already used.
 * The page checks the code again, so a typed or made-up ?token never shows the form.
 */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token, error } = await searchParams;
  const code = typeof token === "string" && !error ? token : null;
  const email = code ? await resetCodeEmail(code) : null;

  return (
    <main id="main-content" tabIndex={-1} className="content-shell flex-1 pt-8 pb-20 outline-none sm:pt-16">
      <div className="mx-auto max-w-md">
        {code && email ? (
          <>
            <h1 className="section-title text-center">Choose a new password</h1>
            <ResetPasswordForm token={code} email={email} />
          </>
        ) : (
          <div className="text-center">
            <h1 className="section-title">This reset link isn&rsquo;t valid</h1>
            <p className="mt-3 text-base text-foreground/75">
              It may have expired or already been used. Ask for a new one and we&rsquo;ll send it to you.
            </p>
            <Link href="/sign-in" className={buttonVariants({ variant: "solid", size: "pill-lg", className: "mt-8" })}>
              Get a new link
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}

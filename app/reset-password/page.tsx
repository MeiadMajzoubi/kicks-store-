import type { Metadata } from "next";
import Link from "next/link";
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
 */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token, error } = await searchParams;
  const code = typeof token === "string" && !error ? token : null;

  return (
    <main id="main-content" tabIndex={-1} className="content-shell flex-1 pt-8 pb-20 outline-none sm:pt-16">
      <div className="mx-auto max-w-md">
        <h1 className="section-title text-center">Choose a new password</h1>
        {code ? (
          <ResetPasswordForm token={code} />
        ) : (
          <p className="mt-4 text-center text-[15px] text-muted-foreground">
            This link has expired or was already used. Ask for a new one from the{" "}
            <Link href="/sign-in" className="text-link">
              sign-in page
            </Link>
            .
          </p>
        )}
      </div>
    </main>
  );
}

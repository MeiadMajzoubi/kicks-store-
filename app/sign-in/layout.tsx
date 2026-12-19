import type { ReactNode } from "react";
import AuthFlow from "../components/auth/AuthFlow";

/**
 * Shared by every sign-in step. Each page gives its own URL and heading; the form lives here because
 * a layout stays mounted between its pages, so the email typed on the first one is remembered.
 */
export default function SignInLayout({ children }: { children: ReactNode }) {
  return (
    <main id="main-content" tabIndex={-1} className="content-shell flex-1 pt-8 pb-20 outline-none sm:pt-16">
      {/* A centred column, like GitHub's sign-in; the fields inside stay left-aligned for easy reading. */}
      <div className="mx-auto max-w-md">
        {children}
        <AuthFlow />
      </div>
    </main>
  );
}

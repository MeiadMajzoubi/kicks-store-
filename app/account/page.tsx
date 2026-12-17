import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import SignOutButton from "../components/auth/SignOutButton";

// Personal page: keep it out of search engines.
export const metadata: Metadata = { title: "Your account", robots: { index: false } };

/** The signed-in person's details and a way out. Everyone else is sent to /sign-in by requireUser(). */
export default async function AccountPage() {
  const user = await requireUser();

  return (
    <main id="main-content" tabIndex={-1} className="content-shell flex-1 pt-8 pb-20 outline-none sm:pt-16">
      <div className="mx-auto max-w-md">
        <h1 className="section-title text-center">Hi, {user.name}</h1>

        <dl className="mt-8 divide-y divide-border border-y border-border">
          <div className="flex items-baseline justify-between gap-4 py-4">
            <dt className="text-[15px] text-muted-foreground">Name</dt>
            <dd className="min-w-0 truncate text-[15px] font-medium">{user.name}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-4">
            <dt className="text-[15px] text-muted-foreground">Email</dt>
            <dd className="min-w-0 truncate text-[15px] font-medium">{user.email}</dd>
          </div>
        </dl>

        <SignOutButton />
      </div>
    </main>
  );
}

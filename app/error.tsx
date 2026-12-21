"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/**
 * Shown when a page fails to load, for example while the database is down. The header and footer
 * stay, and "Try again" asks the server for the page once more.
 */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="content-shell flex flex-1 flex-col items-center justify-center py-20 text-center outline-none sm:py-28"
    >
      <h1 className="section-title">This page didn&rsquo;t load</h1>
      <p className="mt-3 max-w-[40ch] text-base text-foreground/75 sm:text-lg">
        Something went wrong on our side. Try again in a moment.
      </p>
      <Button type="button" variant="solid" size="pill-lg" className="mt-8" onClick={retry}>
        Try again
      </Button>
    </main>
  );
}

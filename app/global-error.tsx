"use client";

import "./globals.css";
import PageError from "./error";
import { anton, geistSans } from "./fonts";

/**
 * Shown when even the root layout fails (it loads the search bar's shoes, so this is what a visitor
 * sees while the database is down). It replaces the whole page, so it brings its own html, styles and fonts.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${anton.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <title>Something went wrong | Red Kicks</title>
        <PageError error={error} retry={retry} />
      </body>
    </html>
  );
}

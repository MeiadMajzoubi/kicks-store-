"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

/*
 * DEVELOPMENT ONLY: a "night view" to rest the eyes while working at night. It is not a designed dark
 * mode (DESIGN.md: the store is light only). It flips the page's colours with a CSS filter
 * (`html.dev-night` in globals.css) and keeps photos in their real colours. Never judge colours with it on.
 * Rendered only by `npm run dev` (see app/layout.tsx). To remove it: delete this file, the
 * `html.dev-night` block in globals.css and the <NightMode /> line in app/layout.tsx.
 */

const KEY = "red-kicks:dev-night";
const listeners = new Set<() => void>();
let memory = false; // used when the browser blocks storage

function isOn() {
  try {
    return window.localStorage.getItem(KEY) === "on";
  } catch {
    return memory;
  }
}

function setOn(on: boolean) {
  memory = on;
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export default function NightMode() {
  // Off on the server and during the first render, then the saved choice: no hydration mismatch.
  const on = useSyncExternalStore(subscribe, isOn, () => false);

  useEffect(() => {
    document.documentElement.classList.toggle("dev-night", on);
  }, [on]);

  return (
    <button
      type="button"
      onClick={() => setOn(!on)}
      aria-pressed={on}
      aria-label={on ? "Turn night view off (development only)" : "Turn night view on (development only)"}
      title="Night view (development only)"
      className="fixed right-4 bottom-4 z-[60] flex size-11 items-center justify-center rounded-full bg-foreground text-background shadow-sm"
    >
      {on ? <Sun aria-hidden="true" className="size-5" /> : <Moon aria-hidden="true" className="size-5" />}
    </button>
  );
}

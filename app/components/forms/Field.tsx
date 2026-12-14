"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

/*
 * One form field: its label, the box you type in, and a message under it when something is wrong.
 * Shared by every form (checkout, sign-in, reset password), so they all look and behave the same.
 * Password boxes can show an eye button that reveals what was typed (`revealable`).
 */

export type FieldProps = {
  type?: string;
  autoComplete?: string;
  inputMode?: "email" | "numeric" | "text";
  maxLength?: number;
  format?: (value: string) => string;
  /** Password boxes only: an eye button to show or hide the password. */
  revealable?: boolean;
};

const BOX =
  "h-14 w-full rounded-lg border border-foreground/25 bg-background px-4 text-base tabular-nums transition-[border-color,box-shadow] duration-150 outline-none hover:border-foreground/50 focus-visible:border-foreground focus-visible:shadow-[0_0_0_1px_var(--foreground)] focus-visible:outline-none aria-invalid:border-brand aria-invalid:focus-visible:shadow-[0_0_0_1px_var(--brand)]";

export default function Field({
  name,
  label,
  value,
  error,
  onChange,
  type = "text",
  autoComplete,
  inputMode,
  maxLength,
  revealable = false,
}: FieldProps & { name: string; label: string; value: string; error?: string; onChange: (value: string) => void }) {
  const [shown, setShown] = useState(false);

  const input = (
    <input
      id={name}
      name={name}
      type={revealable && shown ? "text" : type}
      value={value}
      autoComplete={autoComplete}
      inputMode={inputMode}
      maxLength={maxLength}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${name}-error` : undefined}
      onChange={(event) => onChange(event.target.value)}
      className={revealable ? `${BOX} pr-14` : BOX}
    />
  );

  return (
    <div className="grid gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      {revealable ? (
        <div className="relative">
          {input}
          <button
            type="button"
            onClick={() => setShown((current) => !current)}
            aria-label={shown ? "Hide password" : "Show password"}
            aria-pressed={shown}
            aria-controls={name}
            className="absolute inset-y-0 right-1.5 my-auto flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-foreground"
          >
            {shown ? (
              <EyeOff aria-hidden="true" className="size-5" strokeWidth={1.75} />
            ) : (
              <Eye aria-hidden="true" className="size-5" strokeWidth={1.75} />
            )}
          </button>
        </div>
      ) : (
        input
      )}
      {error && (
        <p id={`${name}-error`} className="text-sm text-brand">
          {error}
        </p>
      )}
    </div>
  );
}

/*
 * One form field: its label, the box you type in, and a message under it when something is wrong.
 * Shared by every form (checkout, sign-up, sign-in), so they all look and behave the same.
 */

export type FieldProps = {
  type?: string;
  autoComplete?: string;
  inputMode?: "email" | "numeric" | "text";
  maxLength?: number;
  format?: (value: string) => string;
};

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
}: FieldProps & { name: string; label: string; value: string; error?: string; onChange: (value: string) => void }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        autoComplete={autoComplete}
        inputMode={inputMode}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className="h-14 w-full rounded-lg border border-foreground/25 bg-background px-4 text-base tabular-nums transition-[border-color,box-shadow] duration-150 outline-none hover:border-foreground/50 focus-visible:border-foreground focus-visible:shadow-[0_0_0_1px_var(--foreground)] focus-visible:outline-none aria-invalid:border-brand aria-invalid:focus-visible:shadow-[0_0_0_1px_var(--brand)]"
      />
      {error && (
        <p id={`${name}-error`} className="text-sm text-brand">
          {error}
        </p>
      )}
    </div>
  );
}

import { useId, type ComponentProps } from "react";

type TextFieldProps = Omit<ComponentProps<"input">, "id" | "className"> & {
  label: string;
  hint?: string;
  error?: string;
};

export function TextField({ label, hint, error, ...props }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const descriptions = [hint && hintId, error && errorId].filter(Boolean);

  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold text-navy-950">
        {label}
      </label>
      <input
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={descriptions.join(" ") || undefined}
        className="min-h-12 w-full rounded-md border border-slate-500 bg-white px-4 text-ink aria-[invalid]:border-red-700"
      />
      {hint && (
        <p id={hintId} className="mt-2 text-sm break-words text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

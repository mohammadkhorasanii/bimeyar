import { useId, type ComponentProps, type ReactNode } from "react";

type FieldProps = { label: string; hint?: string; error?: string };

type TextFieldProps = Omit<ComponentProps<"input">, "id" | "className"> &
  FieldProps;

type TextAreaProps = Omit<ComponentProps<"textarea">, "id" | "className"> &
  FieldProps;

type SelectFieldProps = Omit<ComponentProps<"select">, "id" | "className"> &
  FieldProps;

const controlClassName =
  "w-full rounded-md border border-slate-500 bg-white px-4 text-ink aria-[invalid]:border-red-700";

export function TextField({ label, hint, error, ...props }: TextFieldProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <input
          {...props}
          {...control}
          className={`${controlClassName} min-h-12`}
        />
      )}
    </Field>
  );
}

export function SelectField({
  label,
  hint,
  error,
  ...props
}: SelectFieldProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <select
          {...props}
          {...control}
          className={`${controlClassName} min-h-12`}
        />
      )}
    </Field>
  );
}

export function TextArea({ label, hint, error, ...props }: TextAreaProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <textarea
          {...props}
          {...control}
          className={`${controlClassName} block py-3`}
        />
      )}
    </Field>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: FieldProps & {
  children: (control: {
    id: string;
    "aria-invalid": true | undefined;
    "aria-describedby": string | undefined;
  }) => ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const descriptions = [hint && hintId, error && errorId].filter(Boolean);

  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold text-navy-950">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": descriptions.join(" ") || undefined,
      })}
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

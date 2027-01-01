"use client";

import { useLayoutEffect, useRef, useState, type SubmitEvent } from "react";
import { ApiError } from "@/lib/api/client";

export type FieldErrors = Record<string, string>;

/**
 * Validates on submit, then runs `onSubmit`. Errors of either step appear at
 * their field, and the first invalid field gets the focus.
 */
export function useForm(
  validate: (form: FormData) => FieldErrors,
  onSubmit: (form: FormData) => Promise<void>,
) {
  const formRef = useRef<HTMLFormElement>(null);
  const isPendingRef = useRef(false);
  const visitRef = useRef(0);
  const [isPending, setIsPending] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);

  // Hidden routes stay mounted, so do not leave personal data behind.
  useLayoutEffect(() => {
    const form = formRef.current;
    return () => {
      visitRef.current += 1;
      form?.reset();
      setErrors({});
      setMessage(null);
    };
  }, []);

  function showErrors(form: HTMLFormElement, nextErrors: FieldErrors) {
    setErrors(nextErrors);
    const firstInvalid = Object.keys(nextErrors)[0];
    form.querySelector<HTMLInputElement>(`[name="${firstInvalid}"]`)?.focus();
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPendingRef.current) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const invalid = validate(data);
    setMessage(null);
    setErrors({});
    if (Object.keys(invalid).length > 0) {
      showErrors(form, invalid);
      return;
    }

    const visit = visitRef.current;
    isPendingRef.current = true;
    setIsPending(true);
    try {
      await onSubmit(data);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      // The visitor may have left the page while waiting.
      if (visit === visitRef.current) {
        const known = Object.entries(error.fields).filter(([name]) =>
          form.elements.namedItem(name),
        );
        if (known.length > 0) {
          showErrors(
            form,
            Object.fromEntries(
              known.map(([name, messages]) => [name, messages[0]]),
            ),
          );
        } else {
          setMessage(error.message);
        }
      }
    } finally {
      isPendingRef.current = false;
      setIsPending(false);
    }
  }

  return { formRef, errors, message, isPending, handleSubmit };
}

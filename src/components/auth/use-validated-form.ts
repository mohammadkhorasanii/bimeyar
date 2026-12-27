"use client";

import { useLayoutEffect, useRef, useState, type SubmitEvent } from "react";

export type FieldErrors = Record<string, string>;

/**
 * Runs `validate` on submit and focuses the first invalid field. `onValid`
 * returns the message to show below the form.
 */
export function useValidatedForm(
  validate: (form: FormData) => FieldErrors,
  onValid: (form: FormData) => string,
) {
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);

  // Hidden routes stay mounted, so do not leave personal data behind.
  useLayoutEffect(() => {
    const form = formRef.current;
    return () => {
      form?.reset();
      setErrors({});
      setMessage(null);
    };
  }, []);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const nextErrors = validate(data);
    setErrors(nextErrors);

    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      setMessage(null);
      form.querySelector<HTMLInputElement>(`[name=${firstInvalid}]`)?.focus();
      return;
    }
    setMessage(onValid(data));
  }

  return { formRef, errors, message, handleSubmit };
}

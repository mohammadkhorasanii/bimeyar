"use client";

import { useLayoutEffect, useRef, useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { isEmail, isIranianMobile } from "@/lib/validation";

type Errors = { identifier?: string; password?: string };

function validate(form: FormData): Errors {
  const identifier = String(form.get("identifier") ?? "");
  const errors: Errors = {};

  if (!identifier.trim()) {
    errors.identifier = "ایمیل یا شماره موبایل را وارد کنید.";
  } else if (!isEmail(identifier) && !isIranianMobile(identifier)) {
    errors.identifier =
      "ایمیل یا شماره موبایل معتبر نیست. نمونه: 09123456789";
  }
  if (!form.get("password")) {
    errors.password = "رمز عبور را وارد کنید.";
  }
  return errors;
}

export function LoginForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);

  // Hidden routes stay mounted, so do not leave a typed password behind.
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
    const nextErrors = validate(new FormData(form));
    setErrors(nextErrors);
    setMessage(null);

    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      form.querySelector<HTMLInputElement>(`[name=${firstInvalid}]`)?.focus();
      return;
    }

    // TODO: call the login endpoint once the API contract is agreed.
    setMessage("ورود به حساب کاربری هنوز فعال نشده است.");
  }

  return (
    // method="post" keeps the password out of the URL if JavaScript has not loaded.
    <form
      ref={formRef}
      method="post"
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-5"
    >
      <TextField
        label="ایمیل یا شماره موبایل"
        name="identifier"
        dir="ltr"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        error={errors.identifier}
      />
      <TextField
        label="رمز عبور"
        name="password"
        type="password"
        dir="ltr"
        autoComplete="current-password"
        required
        error={errors.password}
      />
      <Button type="submit">ورود</Button>
      <p role="status" className="font-medium text-navy-900 empty:hidden">
        {message}
      </p>
    </form>
  );
}

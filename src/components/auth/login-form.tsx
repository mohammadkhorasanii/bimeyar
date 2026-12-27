"use client";

import Link from "next/link";
import { TextField } from "@/components/ui/text-field";
import { login } from "@/lib/api/auth";
import { setSession } from "@/lib/session";
import { isEmail, isIranianMobile } from "@/lib/validation";
import { FormFeedback } from "./form-feedback";
import { useForm, type FieldErrors } from "./use-form";
import { useRedirectWhen } from "./use-redirect";

function validate(form: FormData): FieldErrors {
  const identifier = String(form.get("identifier") ?? "");
  const errors: FieldErrors = {};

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

async function submit(form: FormData) {
  const user = await login({
    identifier: String(form.get("identifier")),
    password: String(form.get("password")),
  });
  setSession({ status: "signed_in", user });
}

export function LoginForm() {
  useRedirectWhen("signed_in", "/account");
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    validate,
    submit,
  );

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
      <Link
        href="/forgot-password"
        className="justify-self-start font-semibold text-navy-700 underline underline-offset-4 hover:text-navy-900"
      >
        رمز عبور را فراموش کرده‌اید؟
      </Link>
      <FormFeedback {...feedback}>ورود</FormFeedback>
    </form>
  );
}

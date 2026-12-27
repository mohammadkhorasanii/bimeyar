"use client";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { isEmail, isIranianMobile } from "@/lib/validation";
import { useValidatedForm, type FieldErrors } from "./use-validated-form";

function validate(form: FormData): FieldErrors {
  const mobile = String(form.get("mobile") ?? "").trim();
  const email = String(form.get("email") ?? "").trim();
  const errors: FieldErrors = {};

  if (!String(form.get("full_name") ?? "").trim()) {
    errors.full_name = "نام و نام خانوادگی را وارد کنید.";
  }
  if (!mobile) {
    errors.mobile = "شماره موبایل را وارد کنید.";
  } else if (!isIranianMobile(mobile)) {
    errors.mobile = "شماره موبایل معتبر نیست. نمونه: 09123456789";
  }
  if (!email) {
    errors.email = "ایمیل را وارد کنید.";
  } else if (!isEmail(email)) {
    errors.email = "ایمیل معتبر نیست. نمونه: name@example.com";
  }
  return errors;
}

/** First registration step; the email code and password steps follow it. */
export function RegisterForm() {
  const { formRef, errors, message, handleSubmit } = useValidatedForm(
    validate,
    // TODO: request the email code once the API contract is agreed.
    () => "ساخت حساب کاربری هنوز فعال نشده است.",
  );

  return (
    <form
      ref={formRef}
      method="post"
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-5"
    >
      <TextField
        label="نام و نام خانوادگی"
        name="full_name"
        autoComplete="name"
        required
        error={errors.full_name}
      />
      <TextField
        label="شماره موبایل"
        name="mobile"
        type="tel"
        dir="ltr"
        autoComplete="tel"
        required
        error={errors.mobile}
      />
      <TextField
        label="ایمیل"
        name="email"
        type="email"
        dir="ltr"
        autoComplete="email"
        required
        error={errors.email}
      />
      <Button type="submit">ساخت حساب کاربری</Button>
      <p role="status" className="font-medium text-navy-900 empty:hidden">
        {message}
      </p>
    </form>
  );
}

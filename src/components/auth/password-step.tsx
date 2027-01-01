"use client";

import { TextField } from "@/components/ui/text-field";
import { FormFeedback } from "./form-feedback";
import { useForm, type FieldErrors } from "./use-form";

const MIN_LENGTH = 8;

function readPasswords(form: FormData) {
  return {
    password: String(form.get("password") ?? ""),
    password_confirm: String(form.get("password_confirm") ?? ""),
  };
}

function validate(form: FormData): FieldErrors {
  const { password, password_confirm } = readPasswords(form);
  if (password.length < MIN_LENGTH) {
    return { password: "رمز عبور باید دست‌کم ۸ نویسه باشد." };
  }
  if (password !== password_confirm) {
    return { password_confirm: "رمز عبور و تکرار آن یکسان نیستند." };
  }
  return {};
}

export function PasswordStep({
  email,
  submitLabel,
  onSubmit,
}: {
  email: string;
  submitLabel: string;
  onSubmit: (passwords: ReturnType<typeof readPasswords>) => Promise<void>;
}) {
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    validate,
    (form) => onSubmit(readPasswords(form)),
  );

  return (
    <form
      ref={formRef}
      method="post"
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-5"
    >
      {/* Tells password managers which account the password belongs to. */}
      <input
        hidden
        readOnly
        type="text"
        autoComplete="username"
        value={email}
      />
      <TextField
        label="رمز عبور"
        name="password"
        type="password"
        dir="ltr"
        autoComplete="new-password"
        autoFocus
        required
        hint="دست‌کم ۸ نویسه. از رمزهای ساده یا فقط عددی استفاده نکنید."
        error={errors.password}
      />
      <TextField
        label="تکرار رمز عبور"
        name="password_confirm"
        type="password"
        dir="ltr"
        autoComplete="new-password"
        required
        error={errors.password_confirm}
      />
      <FormFeedback {...feedback}>{submitLabel}</FormFeedback>
    </form>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { resendCode, type OtpChallenge } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { formatNumber } from "@/lib/format";
import { toAsciiDigits } from "@/lib/validation";
import { FormFeedback } from "./form-feedback";
import { useForm, type FieldErrors } from "./use-form";

const MAX_RESEND_DELAY = 60;

function readCode(form: FormData): string {
  return toAsciiDigits(String(form.get("code") ?? "")).replace(/\s/g, "");
}

function validate(form: FormData): FieldErrors {
  return /^\d{6}$/.test(readCode(form))
    ? {}
    : { code: "کد تأیید ۶ رقمی را وارد کنید." };
}

/** Clamped because the clock of the device can be wrong. */
function secondsUntilResend(challenge: OtpChallenge): number {
  const seconds = Math.ceil(
    (Date.parse(challenge.resend_available_at) - Date.now()) / 1000,
  );
  return Math.min(Math.max(seconds, 0), MAX_RESEND_DELAY);
}

export function CodeStep({
  challenge,
  hint,
  verify,
  onVerified,
}: {
  challenge: OtpChallenge;
  hint: string;
  verify: (code: string) => Promise<unknown>;
  onVerified: () => void;
}) {
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    validate,
    async (form) => {
      await verify(readCode(form));
      onVerified();
    },
  );
  const [delay, setDelay] = useState(() => secondsUntilResend(challenge));
  const [resendMessage, setResendMessage] = useState("");
  const isWaiting = delay > 0;

  useEffect(() => {
    if (!isWaiting) return;
    const timer = setInterval(() => setDelay((seconds) => seconds - 1), 1000);
    return () => clearInterval(timer);
  }, [isWaiting]);

  async function handleResend() {
    setResendMessage("");
    setDelay(MAX_RESEND_DELAY);
    try {
      setDelay(secondsUntilResend(await resendCode()));
      setResendMessage("درخواست تازه ثبت شد. ایمیل خود را بررسی کنید. کد قبلی دیگر معتبر نیست.");
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setDelay(Math.min(error.retryAfter ?? 0, MAX_RESEND_DELAY));
      setResendMessage(error.message);
    }
  }

  return (
    <form
      ref={formRef}
      method="post"
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-5"
    >
      <TextField
        label="کد تأیید"
        name="code"
        dir="ltr"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        required
        hint={hint}
        error={errors.code}
      />
      <FormFeedback {...feedback}>تأیید کد</FormFeedback>
      <Button variant="outline" disabled={isWaiting} onClick={handleResend}>
        {isWaiting
          ? `ارسال دوباره تا ${formatNumber(delay)} ثانیه دیگر`
          : "ارسال دوباره کد"}
      </Button>
      <p role="status" className="text-navy-900 empty:hidden">
        {resendMessage}
      </p>
    </form>
  );
}

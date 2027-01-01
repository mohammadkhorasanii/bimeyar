"use client";

import { ButtonLink } from "@/components/ui/button-link";
import { TextField } from "@/components/ui/text-field";
import {
  completePasswordReset,
  startPasswordReset,
  verifyPasswordReset,
  type OtpChallenge,
} from "@/lib/api/auth";
import { setSession } from "@/lib/session";
import { isEmail } from "@/lib/validation";
import { CodeStep } from "./code-step";
import { FormFeedback } from "./form-feedback";
import { PasswordStep } from "./password-step";
import { RestartButton } from "./restart-button";
import { useEmailFlow } from "./use-email-flow";
import { useForm, type FieldErrors } from "./use-form";

function readEmail(form: FormData): string {
  return String(form.get("email") ?? "").trim();
}

function validate(form: FormData): FieldErrors {
  return isEmail(readEmail(form))
    ? {}
    : { email: "ایمیل معتبر وارد کنید. نمونه: name@example.com" };
}

export function ForgotPasswordForm() {
  const flow = useEmailFlow<string>();
  const { step } = flow;

  if (step.name === "code") {
    return (
      <>
        <CodeStep
          challenge={step.challenge}
          hint={`اگر حسابی با ایمیل ${step.details} وجود داشته باشد، کد ۶ رقمی به آن ارسال شده است.`}
          verify={verifyPasswordReset}
          onVerified={flow.codeVerified}
        />
        <RestartButton label="تغییر ایمیل" onClick={flow.restart} />
      </>
    );
  }
  if (step.name === "password") {
    return (
      <>
        <PasswordStep
          email={step.details}
          submitLabel="ثبت رمز تازه"
          onSubmit={async (passwords) => {
            await completePasswordReset(passwords);
            // The reset ends every session, including one in this browser.
            setSession({ status: "anonymous" });
            flow.finish();
          }}
        />
        <RestartButton label="شروع دوباره" onClick={flow.restart} />
      </>
    );
  }
  if (step.name === "done") {
    return (
      <div className="grid gap-5">
        <p role="status" className="font-medium text-navy-900">
          رمز عبور تغییر کرد. حالا با رمز تازه وارد شوید.
        </p>
        <ButtonLink href="/login">ورود</ButtonLink>
      </div>
    );
  }
  return <EmailStep initial={flow.details} onSent={flow.codeSent} />;
}

function EmailStep({
  initial,
  onSent,
}: {
  initial: string | null;
  onSent: (email: string, challenge: OtpChallenge) => void;
}) {
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    validate,
    async (form) => {
      const email = readEmail(form);
      onSent(email, await startPasswordReset(email));
    },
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
        label="ایمیل"
        name="email"
        type="email"
        dir="ltr"
        autoComplete="email"
        required
        hint="ایمیلی که با آن ثبت‌نام کرده‌اید."
        defaultValue={initial ?? undefined}
        error={errors.email}
      />
      <FormFeedback {...feedback}>دریافت کد تأیید</FormFeedback>
    </form>
  );
}

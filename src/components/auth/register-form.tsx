"use client";

import { TextField } from "@/components/ui/text-field";
import {
  completeRegistration,
  startRegistration,
  verifyRegistration,
  type OtpChallenge,
} from "@/lib/api/auth";
import { setSession } from "@/lib/session";
import { isEmail, isIranianMobile } from "@/lib/validation";
import { CodeStep } from "./code-step";
import { FormFeedback } from "./form-feedback";
import { PasswordStep } from "./password-step";
import { RestartButton } from "./restart-button";
import { useEmailFlow } from "./use-email-flow";
import { useForm, type FieldErrors } from "./use-form";
import { useRedirectWhen } from "./use-redirect";

type Details = { full_name: string; mobile: string; email: string };

function readDetails(form: FormData): Details {
  const read = (name: string) => String(form.get(name) ?? "").trim();
  return {
    full_name: read("full_name"),
    mobile: read("mobile"),
    email: read("email"),
  };
}

function validate(form: FormData): FieldErrors {
  const { full_name, mobile, email } = readDetails(form);
  const errors: FieldErrors = {};

  if (!full_name) {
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

export function RegisterForm() {
  useRedirectWhen("signed_in", "/account");
  const flow = useEmailFlow<Details>();
  const { step } = flow;

  if (step.name === "code") {
    return (
      <>
        <CodeStep
          challenge={step.challenge}
          hint={`ایمیل ${step.details.email} را بررسی کنید و کد ۶ رقمی را وارد کنید. اگر از قبل با این ایمیل حساب دارید، به‌جای کد، راهنمای ورود دریافت می‌کنید.`}
          verify={verifyRegistration}
          onVerified={flow.codeVerified}
        />
        <RestartButton label="ویرایش اطلاعات" onClick={flow.restart} />
      </>
    );
  }
  if (step.name === "password") {
    return (
      <>
        <PasswordStep
          email={step.details.email}
          submitLabel="ساخت حساب کاربری"
          onSubmit={async (passwords) => {
            const user = await completeRegistration(passwords);
            setSession({ status: "signed_in", user });
          }}
        />
        <RestartButton label="شروع دوباره" onClick={flow.restart} />
      </>
    );
  }
  return <DetailsStep initial={flow.details} onSent={flow.codeSent} />;
}

function DetailsStep({
  initial,
  onSent,
}: {
  initial: Details | null;
  onSent: (details: Details, challenge: OtpChallenge) => void;
}) {
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    validate,
    async (form) => {
      const details = readDetails(form);
      onSent(details, await startRegistration(details));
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
        label="نام و نام خانوادگی"
        name="full_name"
        autoComplete="name"
        maxLength={150}
        required
        defaultValue={initial?.full_name}
        error={errors.full_name}
      />
      <TextField
        label="شماره موبایل"
        name="mobile"
        type="tel"
        dir="ltr"
        autoComplete="tel"
        required
        defaultValue={initial?.mobile}
        error={errors.mobile}
      />
      <TextField
        label="ایمیل"
        name="email"
        type="email"
        dir="ltr"
        autoComplete="email"
        required
        hint="کد تأیید به این ایمیل ارسال می‌شود."
        defaultValue={initial?.email}
        error={errors.email}
      />
      <FormFeedback {...feedback}>دریافت کد تأیید</FormFeedback>
    </form>
  );
}

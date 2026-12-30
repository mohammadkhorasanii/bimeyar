import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "بازیابی رمز عبور",
  description: "تعیین رمز عبور تازه با کد تأیید ایمیل.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="بازیابی رمز عبور"
      alternative={{
        question: "رمز عبور را به یاد آوردید؟",
        href: "/login",
        label: "ورود",
      }}
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}

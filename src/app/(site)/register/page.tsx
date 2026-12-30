import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "ساخت حساب کاربری",
  description: "ثبت‌نام با نام، شماره موبایل و ایمیل.",
};

export default function RegisterPage() {
  return (
    <AuthCard
      title="ساخت حساب کاربری"
      alternative={{
        question: "قبلاً حساب ساخته‌اید؟",
        href: "/login",
        label: "ورود",
      }}
    >
      <RegisterForm />
    </AuthCard>
  );
}

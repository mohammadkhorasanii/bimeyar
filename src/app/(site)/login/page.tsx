import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "ورود",
  description: "ورود به حساب کاربری با ایمیل یا شماره موبایل.",
};

export default function LoginPage() {
  return (
    <AuthCard
      title="ورود به حساب کاربری"
      alternative={{
        question: "اولین بار است که وارد می‌شوید؟",
        href: "/register",
        label: "ساخت حساب کاربری",
      }}
    >
      <LoginForm />
    </AuthCard>
  );
}

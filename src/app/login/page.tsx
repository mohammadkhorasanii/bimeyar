import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "ورود",
  description: "ورود به حساب کاربری با ایمیل یا شماره موبایل.",
};

export default function LoginPage() {
  return (
    <div className="h-full bg-navy-50 py-12 sm:py-20">
      <Container>
        <div className="mx-auto max-w-md rounded-lg border border-line bg-white p-6 sm:p-8">
          <h1 className="mb-6 text-2xl font-bold text-navy-950">
            ورود به حساب کاربری
          </h1>
          <LoginForm />
        </div>
      </Container>
    </div>
  );
}

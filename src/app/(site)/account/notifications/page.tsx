import type { Metadata } from "next";
import Link from "next/link";
import { AccountNotifications } from "@/components/account/account-notifications";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "اعلان‌ها",
  robots: { index: false },
};

export default function NotificationsPage() {
  return (
    <div className="h-full bg-navy-50 py-12 sm:py-16">
      <Container>
        <div className="mx-auto max-w-3xl">
          <Link
            href="/account"
            className="mb-4 inline-block py-1 font-semibold text-navy-800 underline underline-offset-4"
          >
            حساب من
          </Link>
          <div className="rounded-lg border border-line bg-white p-6 sm:p-8">
            <h1 className="mb-5 text-2xl font-bold text-navy-950">اعلان‌ها</h1>
            <AccountNotifications />
          </div>
        </div>
      </Container>
    </div>
  );
}

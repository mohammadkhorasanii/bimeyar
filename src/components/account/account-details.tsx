"use client";

import { useState } from "react";
import { useRedirectWhen } from "@/components/auth/use-redirect";
import { ConsultationList } from "@/components/consultations/consultation-list";
import { UnreadBadge } from "@/components/notifications/unread-badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { logout } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { isStaff, setSession } from "@/lib/session";

export function AccountDetails() {
  const session = useRedirectWhen("anonymous", "/login");
  const [message, setMessage] = useState("");

  async function handleLogout() {
    setMessage("");
    try {
      await logout();
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      // An expired session is already signed out.
      if (error.code !== "not_authenticated") {
        setMessage(error.message);
        return;
      }
    }
    setSession({ status: "anonymous" });
  }

  if (session.status === "unavailable") {
    return (
      <p role="alert">ارتباط با سرور برقرار نشد. کمی بعد صفحه را تازه کنید.</p>
    );
  }
  if (session.status !== "signed_in") {
    return <p role="status">در حال بارگذاری…</p>;
  }

  const { full_name, email, mobile } = session.user;
  const staff = isStaff(session.user);
  return (
    <div
      className={`grid items-start gap-6 ${staff ? "max-w-xl" : "lg:grid-cols-[1fr_20rem]"}`}
    >
      {!staff && (
        <section className="min-w-0 rounded-lg border border-line bg-white p-6 sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-navy-950">
              درخواست‌های مشاوره
            </h2>
            <ButtonLink href="/#methods">درخواست مشاوره جدید</ButtonLink>
          </div>
          <ConsultationList />
        </section>
      )}
      <section className="grid min-w-0 gap-6 rounded-lg border border-line bg-white p-6 sm:p-8">
        <h2 className="text-xl font-bold text-navy-950">مشخصات</h2>
        <dl className="grid gap-4">
          <Detail label="نام و نام خانوادگی" value={full_name} />
          <Detail label="ایمیل" value={email} />
          <Detail label="شماره موبایل" value={mobile} />
        </dl>
        <ButtonLink href="/account/notifications" variant="outline">
          اعلان‌ها
          <UnreadBadge />
        </ButtonLink>
        {staff && <ButtonLink href="/admin">پنل مدیریت</ButtonLink>}
        <Button variant="outline" onClick={handleLogout}>
          خروج از حساب
        </Button>
        <p role="alert" className="font-medium text-red-700 empty:hidden">
          {message}
        </p>
      </section>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold break-words text-navy-950">
        <bdi>{value}</bdi>
      </dd>
    </div>
  );
}

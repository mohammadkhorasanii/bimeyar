"use client";

import { useState } from "react";
import { useRedirectWhen } from "@/components/auth/use-redirect";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { setSession } from "@/lib/session";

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
      <p role="alert">
        ارتباط با سرور برقرار نشد. کمی بعد صفحه را تازه کنید.
      </p>
    );
  }
  if (session.status !== "signed_in") {
    return <p role="status">در حال بارگذاری…</p>;
  }

  const { full_name, email, mobile } = session.user;
  return (
    <div className="grid gap-6">
      <dl className="grid gap-4">
        <Detail label="نام و نام خانوادگی" value={full_name} />
        <Detail label="ایمیل" value={email} />
        <Detail label="شماره موبایل" value={mobile} />
      </dl>
      <Button variant="outline" onClick={handleLogout}>
        خروج از حساب
      </Button>
      <p role="alert" className="font-medium text-red-700 empty:hidden">
        {message}
      </p>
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

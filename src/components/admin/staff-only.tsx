"use client";

import { useEffect, type ReactNode } from "react";
import { setReturnPath, useRedirectWhen } from "@/components/auth/use-redirect";
import { ButtonLink } from "@/components/ui/button-link";
import { isStaff } from "@/lib/session";

/**
 * Wraps the content of every page of the panel. Only decides what to show: the
 * backend checks the role on every request. Around the pages, in the layout, it
 * would keep Next.js from rendering them ahead of time.
 */
export function StaffOnly({ children }: { children: ReactNode }) {
  const session = useRedirectWhen("anonymous", "/login");
  const { status } = session;

  useEffect(() => {
    if (status === "anonymous") setReturnPath("/admin");
    if (status === "signed_in") setReturnPath(null);
  }, [status]);

  if (session.status === "unavailable") {
    return (
      <p role="alert">ارتباط با سرور برقرار نشد. کمی بعد صفحه را تازه کنید.</p>
    );
  }
  if (session.status !== "signed_in") {
    return <p role="status">در حال بارگذاری…</p>;
  }
  if (!isStaff(session.user)) {
    return (
      <div className="grid justify-items-start gap-5">
        <p role="alert">این بخش فقط برای مدیر و مشاور است.</p>
        <ButtonLink href="/account">رفتن به حساب من</ButtonLink>
      </div>
    );
  }
  return children;
}

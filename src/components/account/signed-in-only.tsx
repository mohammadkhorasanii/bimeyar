"use client";

import type { ReactNode } from "react";
import { useRedirectWhen } from "@/components/auth/use-redirect";

/** Only decides what to show: the backend checks every request. */
export function SignedInOnly({ children }: { children: ReactNode }) {
  const { status } = useRedirectWhen("anonymous", "/login");

  if (status === "unavailable") {
    return (
      <p role="alert">ارتباط با سرور برقرار نشد. کمی بعد صفحه را تازه کنید.</p>
    );
  }
  if (status !== "signed_in") return <p role="status">در حال بارگذاری…</p>;
  return children;
}

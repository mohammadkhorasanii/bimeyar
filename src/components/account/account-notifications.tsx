"use client";

import { useRedirectWhen } from "@/components/auth/use-redirect";
import { NotificationList } from "@/components/notifications/notification-list";
import { isStaff } from "@/lib/session";

export function AccountNotifications() {
  const session = useRedirectWhen("anonymous", "/login");

  if (session.status === "unavailable") {
    return (
      <p role="alert">ارتباط با سرور برقرار نشد. کمی بعد صفحه را تازه کنید.</p>
    );
  }
  if (session.status !== "signed_in") {
    return <p role="status">در حال بارگذاری…</p>;
  }
  return (
    <NotificationList
      // Staff hear about the requests of others, which only the panel shows.
      requestsPath={
        isStaff(session.user) ? "/admin/requests" : "/account/requests"
      }
    />
  );
}

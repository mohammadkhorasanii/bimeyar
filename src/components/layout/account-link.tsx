"use client";

import { UnreadBadge } from "@/components/notifications/unread-badge";
import { ButtonLink } from "@/components/ui/button-link";
import { useSession } from "@/lib/session";

export function AccountLink() {
  const isSignedIn = useSession().status === "signed_in";

  return (
    <ButtonLink href={isSignedIn ? "/account" : "/login"}>
      {isSignedIn ? "حساب من" : "ورود / ثبت‌نام"}
      <UnreadBadge />
    </ButtonLink>
  );
}

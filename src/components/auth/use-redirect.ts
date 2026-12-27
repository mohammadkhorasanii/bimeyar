"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession, type Session } from "@/lib/session";

/** Leaves the page, without a history entry, when the session has `status`. */
export function useRedirectWhen(status: Session["status"], href: string) {
  const router = useRouter();
  const session = useSession();
  const shouldRedirect = session.status === status;

  useEffect(() => {
    if (shouldRedirect) router.replace(href);
  }, [shouldRedirect, router, href]);

  return session;
}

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

const RETURN_PATH_KEY = "return_path";

/** Where login and registration lead to; `null` means the account page. */
export function setReturnPath(path: string | null) {
  if (path) sessionStorage.setItem(RETURN_PATH_KEY, path);
  else sessionStorage.removeItem(RETURN_PATH_KEY);
}

/** For the login and registration pages, which signed-in users do not need. */
export function useRedirectAfterLogin() {
  const router = useRouter();
  const isSignedIn = useSession().status === "signed_in";

  useEffect(() => {
    if (!isSignedIn) return;
    router.replace(sessionStorage.getItem(RETURN_PATH_KEY) ?? "/account");
  }, [isSignedIn, router]);
}

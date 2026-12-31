"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ApiError } from "./api/client";
import { listNotifications } from "./api/notifications";
import { useSession } from "./session";

const REFRESH_INTERVAL = 60_000;

// Shared by the header, the account and the panel.
let count = 0;
const listeners = new Set<() => void>();

export function setUnreadCount(next: number) {
  count = next;
  listeners.forEach((listener) => listener());
}

export async function refreshUnreadCount() {
  try {
    setUnreadCount((await listNotifications(1, 1)).unread_count);
  } catch (error) {
    // The count is a hint: the page itself reports what is wrong.
    if (!(error instanceof ApiError)) throw error;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** How many notifications are unread, kept fresh while the page is visible. */
export function useUnreadCount(): number {
  const isSignedIn = useSession().status === "signed_in";
  const unread = useSyncExternalStore(
    subscribe,
    () => count,
    () => 0,
  );

  useEffect(() => {
    if (!isSignedIn) return;
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void refreshUnreadCount();
    };

    refreshIfVisible();
    const timer = setInterval(refreshIfVisible, REFRESH_INTERVAL);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [isSignedIn]);

  // The count of the previous account may still be there.
  return isSignedIn ? unread : 0;
}

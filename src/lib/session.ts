"use client";

import { useSyncExternalStore } from "react";
import { getCurrentUser, type CurrentUser } from "./api/auth";
import { ApiError } from "./api/client";

export type Session =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "signed_in"; user: CurrentUser }
  | { status: "unavailable" };

const LOADING: Session = { status: "loading" };

// Shared by every component, so the header changes as soon as a form signs in.
let session: Session = LOADING;
let isRequested = false;
const listeners = new Set<() => void>();

export function setSession(next: Session) {
  session = next;
  listeners.forEach((listener) => listener());
}

async function loadSession() {
  let loaded: Session;
  try {
    loaded = { status: "signed_in", user: await getCurrentUser() };
  } catch (error) {
    const isAnonymous =
      error instanceof ApiError && error.code === "not_authenticated";
    loaded = { status: isAnonymous ? "anonymous" : "unavailable" };
  }
  // A login that finished in the meantime is more recent than this answer.
  if (session === LOADING) setSession(loaded);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!isRequested) {
    isRequested = true;
    void loadSession();
  }
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Who is signed in, for display only. The session itself is an HttpOnly
 * cookie, and the backend checks it on every request.
 */
export function useSession(): Session {
  return useSyncExternalStore(
    subscribe,
    () => session,
    () => LOADING,
  );
}

/** For display only, like the session itself. */
export function isStaff(user: CurrentUser): boolean {
  return user.roles.includes("consultant") || user.roles.includes("admin");
}

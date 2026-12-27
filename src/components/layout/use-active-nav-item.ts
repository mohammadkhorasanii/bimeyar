"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { navigation } from "@/lib/site-config";

/** Distance from the viewport top, just below where a clicked section lands. */
const ACTIVATION_OFFSET = 120;

function subscribe(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
}

/** The navigation section under the activation line, if there is one. */
function getVisibleSection(): string | null {
  const { scrollHeight } = document.documentElement;
  // The last section may be too short to ever reach the activation line.
  if (
    window.scrollY > 0 &&
    window.scrollY + window.innerHeight >= scrollHeight - 2
  ) {
    return navigation[navigation.length - 1].sectionId;
  }

  const visible = navigation.find(({ sectionId }) => {
    const rect = document.getElementById(sectionId)?.getBoundingClientRect();
    return (
      rect && rect.top <= ACTIVATION_OFFSET && rect.bottom > ACTIVATION_OFFSET
    );
  });
  return visible?.sectionId ?? null;
}

/** Section in view on the homepage, or the matching item on other pages. */
export function useActiveNavItem(): string | null {
  const pathname = usePathname();
  const visibleSection = useSyncExternalStore(
    subscribe,
    getVisibleSection,
    () => null,
  );

  if (pathname === "/") return visibleSection;

  return (
    navigation.find(({ page }) => page !== "/" && pathname.startsWith(page))
      ?.sectionId ?? null
  );
}

"use client";

import { useEffect } from "react";

const SETTLE_TIME = 3000;
const USER_INPUT = ["wheel", "touchstart", "pointerdown", "keydown"];

let isFirstPage = true;

/**
 * Keeps the target of the opened URL in place while the content above it is
 * still arriving, until the visitor does something.
 */
export function InitialHashScroll() {
  useEffect(() => {
    if (!isFirstPage) return;
    isFirstPage = false;

    const [entry] = performance.getEntriesByType("navigation");
    const target = document.getElementById(window.location.hash.slice(1));
    // On a reload the browser restores the position of the visitor instead.
    if (
      !target ||
      (entry as PerformanceNavigationTiming)?.type !== "navigate"
    ) {
      return;
    }

    const observer = new ResizeObserver(() =>
      target.scrollIntoView({ behavior: "instant" }),
    );
    const stop = () => {
      observer.disconnect();
      window.clearTimeout(timer);
      USER_INPUT.forEach((type) => window.removeEventListener(type, stop));
    };
    const timer = window.setTimeout(stop, SETTLE_TIME);
    USER_INPUT.forEach((type) =>
      window.addEventListener(type, stop, { passive: true }),
    );
    observer.observe(document.body);
    return stop;
  }, []);

  return null;
}

"use client";

import Link from "next/link";

export function NavLink({
  sectionId,
  label,
  isActive,
  className,
  onNavigate,
}: {
  sectionId: string;
  label: string;
  isActive: boolean;
  className: string;
  onNavigate?: () => void;
}) {
  function handleNavigate() {
    // Next.js does not scroll again when the URL already has this hash.
    if (
      window.location.pathname === "/" &&
      window.location.hash === `#${sectionId}`
    ) {
      document.getElementById(sectionId)?.scrollIntoView();
    }
    onNavigate?.();
  }

  return (
    <Link
      href={`/#${sectionId}`}
      onNavigate={handleNavigate}
      aria-current={isActive ? "location" : undefined}
      className={className}
    >
      {label}
    </Link>
  );
}

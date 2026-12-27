"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button-link";
import { consultationCta, navigation } from "@/lib/site-config";
import { NavLink } from "./nav-link";
import { useActiveNavItem } from "./use-active-nav-item";

export function MobileNav() {
  const [isOpen, setIsOpen] = useState(false);
  const activeId = useActiveNavItem();
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  return (
    <div className="xl:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={menuId}
        onClick={() => setIsOpen((open) => !open)}
        className="flex min-h-11 items-center gap-2 rounded-md border border-line px-3 font-medium sm:px-4 text-navy-950"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        >
          <path d={isOpen ? "M5 5l10 10M15 5L5 15" : "M3 6h14M3 10h14M3 14h14"} />
        </svg>
        {isOpen ? "بستن" : "منو"}
      </button>

      <nav
        id={menuId}
        hidden={!isOpen}
        aria-label="منوی اصلی"
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-b border-line bg-white px-5 py-3 shadow-lg sm:px-8"
      >
        <ul className="divide-y divide-line">
          {navigation.map((item) => (
            <li key={item.sectionId}>
              <NavLink
                sectionId={item.sectionId}
                label={item.label}
                isActive={item.sectionId === activeId}
                onNavigate={() => setIsOpen(false)}
                className="block py-3 font-medium text-ink aria-[current]:font-bold aria-[current]:text-navy-700"
              />
            </li>
          ))}
        </ul>
        <div className="grid py-3 sm:hidden">
          <ButtonLink
            href={consultationCta.href}
            onNavigate={() => setIsOpen(false)}
          >
            {consultationCta.label}
          </ButtonLink>
        </div>
      </nav>
    </div>
  );
}

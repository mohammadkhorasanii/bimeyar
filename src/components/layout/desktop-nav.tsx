"use client";

import { navigation } from "@/lib/site-config";
import { NavLink } from "./nav-link";
import { useActiveNavItem } from "./use-active-nav-item";

export function DesktopNav() {
  const activeId = useActiveNavItem();

  return (
    <nav aria-label="منوی اصلی" className="hidden xl:block">
      <ul className="flex gap-6">
        {navigation.map((item) => (
          <li key={item.sectionId}>
            <NavLink
              sectionId={item.sectionId}
              label={item.label}
              isActive={item.sectionId === activeId}
              className="block border-b-2 border-transparent py-5 font-medium text-muted transition-colors hover:text-navy-950 aria-[current]:border-navy-700 aria-[current]:text-navy-950"
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

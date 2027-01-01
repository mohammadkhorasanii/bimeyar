"use client";

import { Suspense } from "react";
import { navigation } from "@/lib/site-config";
import { NavLink } from "./nav-link";
import { useActiveNavItem } from "./use-active-nav-item";

export function DesktopNav() {
  // Pages with an id in their URL are prerendered before the path is known.
  return (
    <Suspense fallback={<Nav activeId={null} />}>
      <ActiveNav />
    </Suspense>
  );
}

function ActiveNav() {
  return <Nav activeId={useActiveNavItem()} />;
}

function Nav({ activeId }: { activeId: string | null }) {
  return (
    <nav aria-label="منوی اصلی" className="hidden lg:block">
      <ul className="flex gap-5 text-[0.9375rem]">
        {navigation.map((item) => (
          <li key={item.sectionId}>
            <NavLink
              sectionId={item.sectionId}
              label={item.label}
              isActive={item.sectionId === activeId}
              className="flex h-18 items-center border-b-2 border-transparent font-medium text-muted transition-colors hover:text-navy-950 aria-[current]:border-navy-700 aria-[current]:text-navy-950"
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Links between the pages of one part of the panel. */
export function TabNav({
  label,
  items,
}: {
  label: string;
  items: { href: string; label: string }[];
}) {
  const pathname = usePathname();

  return (
    <nav aria-label={label} className="mb-6">
      <ul className="flex flex-wrap gap-2">
        {items.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className="block rounded-md border border-navy-200 bg-white px-4 py-2 font-medium text-navy-900 hover:bg-navy-100 aria-[current]:border-navy-800 aria-[current]:bg-navy-800 aria-[current]:text-white"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

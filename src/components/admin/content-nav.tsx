"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin/content", label: "معرفی و تماس" },
  { href: "/admin/content/methods", label: "روش‌های مشاوره" },
  { href: "/admin/content/services", label: "خدمات" },
  { href: "/admin/content/faqs", label: "پرسش‌ها" },
  { href: "/admin/content/articles", label: "مقررات و بخشنامه‌ها" },
];

export function ContentNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="بخش‌های محتوا" className="mb-6">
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

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { SkipLink } from "@/components/layout/skip-link";
import { UnreadBadge } from "@/components/notifications/unread-badge";
import type { StaffRole } from "@/lib/roles";
import { useSession } from "@/lib/session";
import { siteConfig } from "@/lib/site-config";

const NOTIFICATIONS = "/admin/notifications";

const items: { href: string; label: string; role?: StaffRole }[] = [
  { href: "/admin", label: "کارهای امروز" },
  { href: "/admin/requests", label: "درخواست‌ها" },
  { href: "/admin/appointments", label: "نوبت‌ها" },
  { href: "/admin/conversations", label: "گفت‌وگوها", role: "consultant" },
  { href: NOTIFICATIONS, label: "اعلان‌ها" },
  { href: "/admin/schedule", label: "تقویم کاری", role: "admin" },
  { href: "/admin/payments", label: "پرداخت‌ها", role: "admin" },
  { href: "/admin/refunds", label: "بازپرداخت‌ها", role: "admin" },
  { href: "/admin/users", label: "کاربران", role: "admin" },
  { href: "/admin/content", label: "محتوای سایت", role: "admin" },
];

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <SkipLink targetId="admin-main" />
      <header className="on-dark bg-navy-950 text-navy-200 lg:w-64 lg:shrink-0">
        <div className="flex flex-col gap-3 px-4 py-4 sm:px-6 lg:sticky lg:top-0 lg:gap-8 lg:py-8">
          <div className="flex items-center justify-between gap-4 lg:block">
            <p className="text-lg font-bold text-white">
              {siteConfig.brandName}
              <span className="block text-sm font-normal text-navy-200">
                پنل مدیریت
              </span>
            </p>
            <Link
              href="/account"
              className="py-1 hover:text-white hover:underline lg:mt-4 lg:inline-block"
            >
              حساب من
            </Link>
          </div>
          {/* Pages with an id are prerendered before their path is known. */}
          <Suspense fallback={<Nav pathname={null} />}>
            <CurrentNav />
          </Suspense>
        </div>
      </header>
      <main
        id="admin-main"
        tabIndex={-1}
        className="min-w-0 flex-1 bg-navy-50 px-4 py-8 outline-none sm:px-6 lg:px-10"
      >
        <div className="max-w-5xl">{children}</div>
      </main>
    </div>
  );
}

function CurrentNav() {
  return <Nav pathname={usePathname()} />;
}

function Nav({ pathname }: { pathname: string | null }) {
  const session = useSession();
  const roles = session.status === "signed_in" ? session.user.roles : [];

  return (
    <nav aria-label="منوی پنل">
      <ul className="flex flex-wrap gap-2 lg:flex-col">
        {items
          .filter(({ role }) => !role || roles.includes(role))
          .map(({ href, label }) => {
            const isCurrent =
              href === "/admin"
                ? pathname === href
                : pathname?.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={isCurrent ? "page" : undefined}
                  className="block rounded-md px-4 py-2 font-medium hover:bg-white/10 hover:text-white aria-[current]:bg-white aria-[current]:text-navy-950"
                >
                  {label}
                  {href === NOTIFICATIONS && <UnreadBadge />}
                </Link>
              </li>
            );
          })}
      </ul>
    </nav>
  );
}

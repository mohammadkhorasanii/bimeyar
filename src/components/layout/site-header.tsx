import Link from "next/link";
import { Container } from "@/components/ui/container";
import { navigation, siteConfig } from "@/lib/site-config";
import { MobileNav } from "./mobile-nav";
import { NavLink } from "./nav-link";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <Container className="flex h-18 items-center justify-between gap-6">
        <Link href="/" className="text-lg font-bold text-navy-950">
          {siteConfig.brandName}
        </Link>
        <nav aria-label="منوی اصلی" className="hidden lg:block">
          <ul className="flex gap-7">
            {navigation.map((item) => (
              <li key={item.href}>
                <NavLink
                  {...item}
                  className="block border-b-2 border-transparent py-5 font-medium text-muted transition-colors hover:text-navy-950 aria-[current=page]:border-navy-700 aria-[current=page]:text-navy-950"
                />
              </li>
            ))}
          </ul>
        </nav>
        <MobileNav />
      </Container>
    </header>
  );
}

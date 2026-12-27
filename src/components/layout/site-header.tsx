import Link from "next/link";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/lib/site-config";
import { DesktopNav } from "./desktop-nav";
import { MobileNav } from "./mobile-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <Container className="flex h-18 items-center justify-between gap-6">
        <Link href="/" className="text-lg font-bold text-navy-950">
          {siteConfig.brandName}
        </Link>
        <DesktopNav />
        <MobileNav />
      </Container>
    </header>
  );
}

import Link from "next/link";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { consultationCta, siteConfig } from "@/lib/site-config";
import { AccountLink } from "./account-link";
import { DesktopNav } from "./desktop-nav";
import { MobileNav } from "./mobile-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <Container className="flex h-18 items-center justify-between gap-4">
        <Link href="/" className="text-lg font-bold text-navy-950">
          {siteConfig.brandName}
        </Link>
        <DesktopNav />
        <div className="flex items-center gap-2 sm:gap-3">
          <AccountLink />
          {/* Too wide for phones, where the menu contains it instead. */}
          <div className="hidden sm:block">
            <ButtonLink href={consultationCta.href}>
              {consultationCta.label}
            </ButtonLink>
          </div>
          <MobileNav />
        </div>
      </Container>
    </header>
  );
}

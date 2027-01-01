import Link from "next/link";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/lib/site-config";
import { AccountLink } from "./account-link";
import { DesktopNav } from "./desktop-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <Container className="flex h-18 items-center justify-between gap-4">
        <Link href="/" className="text-lg font-bold text-navy-950">
          {siteConfig.brandName}
        </Link>
        {/* Hidden on small screens, where the footer has the same links. */}
        <DesktopNav />
        <AccountLink />
      </Container>
    </header>
  );
}

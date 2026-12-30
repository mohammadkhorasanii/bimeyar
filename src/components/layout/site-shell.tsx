import type { ReactNode } from "react";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { SkipLink } from "./skip-link";

/** Header and footer of the public pages and of the client's account. */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <>
      <SkipLink targetId="main" />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}

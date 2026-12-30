import type { Metadata } from "next";
import { NotFoundMessage } from "@/components/layout/not-found-message";
import { SiteShell } from "@/components/layout/site-shell";

export const metadata: Metadata = { title: "صفحه پیدا نشد" };

/** For URLs that match no page, which have no layout but the root. */
export default function NotFound() {
  return (
    <SiteShell>
      <NotFoundMessage />
    </SiteShell>
  );
}

import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: {
    default: "پنل مدیریت",
    template: `%s | پنل مدیریت ${siteConfig.brandName}`,
  },
  robots: { index: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}

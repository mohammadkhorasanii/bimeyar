import type { Metadata } from "next";
import { FaqManager } from "@/components/admin/faq-manager";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "پرسش‌های متداول" };

export default function AdminFaqsPage() {
  return (
    <>
      <h2 className="sr-only">پرسش‌های متداول</h2>
      <StaffOnly isAdminOnly>
        <FaqManager />
      </StaffOnly>
    </>
  );
}

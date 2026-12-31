import type { Metadata } from "next";
import { MethodForms } from "@/components/admin/method-forms";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "روش‌های مشاوره" };

export default function AdminMethodsPage() {
  return (
    <>
      <h2 className="sr-only">روش‌های مشاوره</h2>
      <StaffOnly isAdminOnly>
        <MethodForms />
      </StaffOnly>
    </>
  );
}

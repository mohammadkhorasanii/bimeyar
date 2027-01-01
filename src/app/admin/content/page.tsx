import type { Metadata } from "next";
import { SiteForm } from "@/components/admin/site-form";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "معرفی و تماس" };

export default function AdminContentPage() {
  return (
    <>
      <h2 className="sr-only">معرفی و تماس</h2>
      <StaffOnly isAdminOnly>
        <SiteForm />
      </StaffOnly>
    </>
  );
}

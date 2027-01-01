import type { Metadata } from "next";
import { ServiceManager } from "@/components/admin/service-manager";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "خدمات" };

export default function AdminServicesPage() {
  return (
    <>
      <h2 className="sr-only">خدمات</h2>
      <StaffOnly isAdminOnly>
        <ServiceManager />
      </StaffOnly>
    </>
  );
}

import type { Metadata } from "next";
import { Schedule } from "@/components/admin/schedule";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "تقویم مشاوره تلفنی" };

export default function PhoneSchedulePage() {
  return (
    <StaffOnly isAdminOnly>
      <Schedule method="phone" />
    </StaffOnly>
  );
}

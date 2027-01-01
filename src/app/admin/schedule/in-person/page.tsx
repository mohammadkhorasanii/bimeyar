import type { Metadata } from "next";
import { Schedule } from "@/components/admin/schedule";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "تقویم مشاوره حضوری" };

export default function InPersonSchedulePage() {
  return (
    <StaffOnly isAdminOnly>
      <Schedule method="in_person" />
    </StaffOnly>
  );
}

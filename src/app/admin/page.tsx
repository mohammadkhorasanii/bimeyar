import type { Metadata } from "next";
import { Today } from "@/components/admin/today";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "کارهای امروز" };

export default function AdminPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">کارهای امروز</h1>
      <StaffOnly>
        <Today />
      </StaffOnly>
    </>
  );
}

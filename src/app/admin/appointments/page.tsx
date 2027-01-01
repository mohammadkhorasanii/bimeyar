import type { Metadata } from "next";
import { AppointmentList } from "@/components/admin/appointment-list";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "نوبت‌ها" };

export default function AdminAppointmentsPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">نوبت‌ها</h1>
      <StaffOnly>
        <AppointmentList />
      </StaffOnly>
    </>
  );
}

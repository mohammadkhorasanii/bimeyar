import type { Metadata } from "next";
import { RefundList } from "@/components/admin/refund-list";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "بازپرداخت‌ها" };

export default function RefundsPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">بازپرداخت‌ها</h1>
      <StaffOnly isAdminOnly>
        <RefundList />
      </StaffOnly>
    </>
  );
}

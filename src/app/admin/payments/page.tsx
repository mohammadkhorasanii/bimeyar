import type { Metadata } from "next";
import { ReceiptList } from "@/components/admin/receipt-list";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "رسیدهای پرداخت" };

export default function ReceiptsPage() {
  return (
    <StaffOnly isAdminOnly>
      <ReceiptList />
    </StaffOnly>
  );
}

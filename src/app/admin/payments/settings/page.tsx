import type { Metadata } from "next";
import { PaymentSettings } from "@/components/admin/payment-settings";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "تنظیمات پرداخت" };

export default function PaymentSettingsPage() {
  return (
    <StaffOnly isAdminOnly>
      <PaymentSettings />
    </StaffOnly>
  );
}

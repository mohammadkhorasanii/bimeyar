import type { Metadata } from "next";
import { Suspense } from "react";
import { RefundDetails } from "@/components/admin/refund-details";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "بررسی بازپرداخت" };

export default function RefundPage({
  params,
}: PageProps<"/admin/refunds/[id]">) {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">بررسی بازپرداخت</h1>
      <Suspense fallback={<p role="status">در حال بارگذاری…</p>}>
        <StaffOnly isAdminOnly>
          <RefundDetails params={params} />
        </StaffOnly>
      </Suspense>
    </>
  );
}

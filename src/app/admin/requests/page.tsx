import type { Metadata } from "next";
import { Suspense } from "react";
import { RequestList } from "@/components/admin/request-list";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "درخواست‌ها" };

export default function AdminRequestsPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">
        درخواست‌های مشاوره
      </h1>
      <Suspense fallback={<p role="status">در حال بارگذاری…</p>}>
        <StaffOnly>
          <RequestList />
        </StaffOnly>
      </Suspense>
    </>
  );
}

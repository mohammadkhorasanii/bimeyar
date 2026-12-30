import type { Metadata } from "next";
import { Suspense } from "react";
import { RequestDetails } from "@/components/admin/request-details";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "بررسی درخواست" };

export default function AdminRequestPage({
  params,
}: PageProps<"/admin/requests/[id]">) {
  return (
    <Suspense fallback={<p role="status">در حال بارگذاری…</p>}>
      <StaffOnly>
        <RequestDetails params={params} />
      </StaffOnly>
    </Suspense>
  );
}

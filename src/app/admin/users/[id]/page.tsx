import type { Metadata } from "next";
import { Suspense } from "react";
import { StaffOnly } from "@/components/admin/staff-only";
import { UserDetails } from "@/components/admin/user-details";

export const metadata: Metadata = { title: "مشخصات کاربر" };

export default function AdminUserPage({
  params,
}: PageProps<"/admin/users/[id]">) {
  return (
    <Suspense fallback={<p role="status">در حال بارگذاری…</p>}>
      <StaffOnly isAdminOnly>
        <UserDetails params={params} />
      </StaffOnly>
    </Suspense>
  );
}

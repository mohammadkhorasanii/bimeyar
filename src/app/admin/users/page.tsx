import type { Metadata } from "next";
import { Suspense } from "react";
import { StaffOnly } from "@/components/admin/staff-only";
import { UserList } from "@/components/admin/user-list";

export const metadata: Metadata = { title: "کاربران" };

export default function AdminUsersPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">کاربران</h1>
      <Suspense fallback={<p role="status">در حال بارگذاری…</p>}>
        <StaffOnly isAdminOnly>
          <UserList />
        </StaffOnly>
      </Suspense>
    </>
  );
}

import type { Metadata } from "next";
import { ArticleManager } from "@/components/admin/article-manager";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "مقررات و بخشنامه‌ها" };

export default function AdminArticlesPage() {
  return (
    <>
      <h2 className="sr-only">مقررات و بخشنامه‌ها</h2>
      <StaffOnly isAdminOnly>
        <ArticleManager />
      </StaffOnly>
    </>
  );
}

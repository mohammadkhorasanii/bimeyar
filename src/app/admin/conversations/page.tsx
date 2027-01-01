import type { Metadata } from "next";
import { Suspense } from "react";
import { ConversationList } from "@/components/admin/conversation-list";
import { StaffOnly } from "@/components/admin/staff-only";

export const metadata: Metadata = { title: "گفت‌وگوها" };

export default function AdminConversationsPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">گفت‌وگوها</h1>
      <Suspense fallback={<p role="status">در حال بارگذاری…</p>}>
        <StaffOnly>
          <ConversationList />
        </StaffOnly>
      </Suspense>
    </>
  );
}

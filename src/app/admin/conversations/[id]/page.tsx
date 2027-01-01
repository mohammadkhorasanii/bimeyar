import type { Metadata } from "next";
import { Suspense } from "react";
import { Panel } from "@/components/admin/admin-panel";
import { StaffOnly } from "@/components/admin/staff-only";
import { ConversationView } from "@/components/chat/conversation-view";

export const metadata: Metadata = { title: "گفت‌وگو" };

export default function AdminConversationPage({
  params,
}: PageProps<"/admin/conversations/[id]">) {
  return (
    <Panel>
      <Suspense fallback={<p role="status">در حال بارگذاری…</p>}>
        <StaffOnly>
          <ConversationView
            params={params}
            role="consultant"
            requestsPath="/admin/requests"
          />
        </StaffOnly>
      </Suspense>
    </Panel>
  );
}

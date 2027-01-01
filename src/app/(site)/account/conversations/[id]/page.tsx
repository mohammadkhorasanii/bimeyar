import type { Metadata } from "next";
import { Suspense } from "react";
import { SignedInOnly } from "@/components/account/signed-in-only";
import { ConversationView } from "@/components/chat/conversation-view";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "گفت‌وگو با مشاور",
  robots: { index: false },
};

export default function ConversationPage({
  params,
}: PageProps<"/account/conversations/[id]">) {
  return (
    <div className="h-full bg-navy-50 py-6 sm:py-12">
      <Container>
        <div className="mx-auto max-w-3xl rounded-lg border border-line bg-white p-4 sm:p-8">
          <Suspense fallback={<p role="status">در حال بارگذاری…</p>}>
            <SignedInOnly>
              <ConversationView
                params={params}
                role="client"
                requestsPath="/account/requests"
              />
            </SignedInOnly>
          </Suspense>
        </div>
      </Container>
    </div>
  );
}

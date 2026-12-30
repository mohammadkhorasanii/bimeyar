import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ConsultationDetails } from "@/components/consultations/consultation-details";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "درخواست مشاوره",
  robots: { index: false },
};

export default function ConsultationPage({
  params,
}: PageProps<"/account/requests/[id]">) {
  return (
    <div className="h-full bg-navy-50 py-12 sm:py-16">
      <Container>
        <div className="mx-auto max-w-3xl">
          <Link
            href="/account"
            className="mb-4 inline-block py-1 font-semibold text-navy-800 underline underline-offset-4"
          >
            همه درخواست‌های من
          </Link>
          <div className="rounded-lg border border-line bg-white p-6 sm:p-8">
            <Suspense fallback={<p role="status">در حال بارگذاری…</p>}>
              <ConsultationDetails params={params} />
            </Suspense>
          </div>
        </div>
      </Container>
    </div>
  );
}

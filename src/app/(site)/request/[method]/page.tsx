import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RequestForm } from "@/components/request/request-form";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { LiveContent } from "@/components/ui/live-content";
import { PageHeader } from "@/components/ui/page-header";
import { methodLabels, type ConsultationMethodId } from "@/lib/consultations";
import { getConsultationMethods } from "@/lib/content";

type Props = PageProps<"/request/[method]">;

const methodIds = Object.keys(methodLabels) as ConsultationMethodId[];

async function getMethodId({ params }: Props) {
  const { method } = await params;
  return methodIds.find((id) => id === method) ?? notFound();
}

export function generateStaticParams() {
  return methodIds.map((method) => ({ method }));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: `درخواست ${methodLabels[await getMethodId(props)]}` };
}

export default function RequestPage(props: Props) {
  return (
    <Suspense
      fallback={
        <PageHeader title="درخواست مشاوره" description="در حال بارگذاری…" />
      }
    >
      <RequestContent {...props} />
    </Suspense>
  );
}

async function RequestContent(props: Props) {
  const id = await getMethodId(props);

  return (
    <>
      <PageHeader
        title={`درخواست ${methodLabels[id]}`}
        description="موضوع و شرح مسئله را بنویسید. مشاور آن را بررسی می‌کند و نتیجه را اعلام می‌کند."
      />
      <Container className="grid gap-10 py-12 sm:py-16 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
        <LiveContent
          load={async () =>
            (await getConsultationMethods()).find((method) => method.id === id)
          }
        >
          {(method) =>
            method?.is_enabled ? (
              <>
                <RequestForm key={id} method={id} />
                <Steps steps={method.steps} />
              </>
            ) : (
              <div className="grid justify-items-start gap-5">
                <EmptyState
                  title="این روش موقتاً در دسترس نیست"
                  description="روش دیگری را انتخاب کنید یا بعداً دوباره سر بزنید."
                />
                <ButtonLink href="/#methods">دیدن روش‌های دیگر</ButtonLink>
              </div>
            )
          }
        </LiveContent>
      </Container>
    </>
  );
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <aside className="h-fit rounded-lg bg-navy-50 p-6">
      <h2 className="text-lg font-bold text-navy-950">مراحل این روش</h2>
      <ol className="mt-3 list-inside list-[persian] space-y-1 font-medium text-navy-900 marker:text-navy-600">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="mt-4 text-muted">
        ثبت درخواست هزینه‌ای ندارد. مشاور پس از بررسی، هزینه را اعلام می‌کند و
        تصمیم پرداخت با شماست.
      </p>
    </aside>
  );
}

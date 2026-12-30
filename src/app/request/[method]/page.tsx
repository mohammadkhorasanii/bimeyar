import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RequestForm } from "@/components/request/request-form";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getConsultationMethods } from "@/lib/content";

type Props = PageProps<"/request/[method]">;

async function getMethod({ params }: Props) {
  const { method: id } = await params;
  const methods = await getConsultationMethods();
  return methods.find((method) => method.id === id) ?? notFound();
}

export async function generateStaticParams() {
  const methods = await getConsultationMethods();
  return methods.map(({ id }) => ({ method: id }));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { title } = await getMethod(props);
  return { title: `درخواست ${title}` };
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
  const method = await getMethod(props);

  return (
    <>
      <PageHeader
        title={`درخواست ${method.title}`}
        description={method.description}
      />
      <Container className="grid gap-10 py-12 sm:py-16 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
        {method.isEnabled ? (
          <RequestForm key={method.id} method={method.id} />
        ) : (
          <div className="grid justify-items-start gap-5">
            <EmptyState
              title="این روش موقتاً در دسترس نیست"
              description="روش دیگری را انتخاب کنید یا بعداً دوباره سر بزنید."
            />
            <ButtonLink href="/#methods">دیدن روش‌های دیگر</ButtonLink>
          </div>
        )}
        <aside className="h-fit rounded-lg bg-navy-50 p-6">
          <h2 className="text-lg font-bold text-navy-950">مراحل این روش</h2>
          <ol className="mt-3 list-inside list-[persian] space-y-1 font-medium text-navy-900 marker:text-navy-600">
            {method.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="mt-4 text-muted">
            ثبت درخواست هزینه‌ای ندارد. مشاور پس از بررسی، هزینه را اعلام
            می‌کند و تصمیم پرداخت با شماست.
          </p>
        </aside>
      </Container>
    </>
  );
}

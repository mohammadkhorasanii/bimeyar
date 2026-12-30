"use client";

import Link from "next/link";
import { ConsultationItems } from "@/components/consultations/consultation-items";
import { listAllConsultations } from "@/lib/api/admin";
import { useApiData } from "@/lib/api/use-api-data";
import { formatNumber } from "@/lib/format";

const list = (status: string) =>
  listAllConsultations({ status, page_size: "5" });

// The statuses in which a request waits for the consultant.
const groups = [
  {
    status: "pending_review",
    title: "درخواست‌های تازه",
    load: () => list("pending_review"),
  },
  {
    status: "under_review",
    title: "در انتظار پذیرش یا رد",
    load: () => list("under_review"),
  },
  {
    status: "awaiting_price",
    title: "در انتظار تعیین هزینه",
    load: () => list("awaiting_price"),
  },
];

export function Today() {
  return (
    <div className="grid gap-6">
      {groups.map((group) => (
        <Group key={group.status} {...group} />
      ))}
    </div>
  );
}

function Group({ status, title, load }: (typeof groups)[number]) {
  const { data, error } = useApiData(load);

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold text-navy-950">
          {title}
          {data && ` (${formatNumber(data.count)})`}
        </h2>
        {data && data.count > data.results.length && (
          <Link
            href={`/admin/requests?status=${status}`}
            className="font-semibold text-navy-800 underline underline-offset-4"
          >
            دیدن همه
          </Link>
        )}
      </div>
      {error ? (
        <p role="alert">{error.message}</p>
      ) : !data ? (
        <p role="status">در حال بارگذاری…</p>
      ) : data.count === 0 ? (
        <p className="text-muted">موردی در این بخش نیست.</p>
      ) : (
        <ConsultationItems items={data.results} basePath="/admin/requests" />
      )}
    </section>
  );
}

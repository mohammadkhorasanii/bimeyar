"use client";

import { use, useCallback, type ReactNode } from "react";
import { useRedirectWhen } from "@/components/auth/use-redirect";
import { getConsultation } from "@/lib/api/consultations";
import { useApiData } from "@/lib/api/use-api-data";
import { getStatusText, methodLabels } from "@/lib/consultations";
import { formatJalaliDateTime, formatToman } from "@/lib/format";
import { CancelRequest } from "./cancel-request";
import { StatusBadge } from "./status-badge";

const applicantLabels = { individual: "شخص حقیقی", company: "شرکت یا کارگاه" };

export function ConsultationDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const session = useRedirectWhen("anonymous", "/login");

  if (session.status === "unavailable") {
    return (
      <p role="alert">
        ارتباط با سرور برقرار نشد. کمی بعد صفحه را تازه کنید.
      </p>
    );
  }
  if (session.status !== "signed_in") {
    return <p role="status">در حال بارگذاری…</p>;
  }
  return <Details id={id} />;
}

function Details({ id }: { id: string }) {
  const load = useCallback(() => getConsultation(id), [id]);
  const { data, error, setData } = useApiData(load);

  if (error) return <p role="alert">{error.message}</p>;
  if (!data) return <p role="status">در حال بارگذاری…</p>;

  const reason = data.rejection_reason ?? data.cancellation_reason;
  return (
    <div className="grid gap-8">
      <div>
        <StatusBadge status={data.status} />
        <h1 className="mt-4 text-2xl leading-relaxed font-bold break-words text-navy-950">
          <bdi>{data.subject}</bdi>
        </h1>
        <p role="status" className="mt-2">
          {getStatusText(data.status).description}
        </p>
        {reason && (
          <p className="mt-3 rounded-md bg-navy-50 p-4 break-words whitespace-pre-line">
            <span className="font-semibold text-navy-950">توضیح: </span>
            {reason}
          </p>
        )}
      </div>

      <dl className="grid gap-5 sm:grid-cols-2">
        <Detail label="روش">{methodLabels[data.method]}</Detail>
        {data.applicant_type && (
          <Detail label="نوع متقاضی">
            {applicantLabels[data.applicant_type]}
          </Detail>
        )}
        <Detail label="هزینه">
          {data.amount_rial === null
            ? "هنوز اعلام نشده"
            : formatToman(data.amount_rial)}
        </Detail>
        <Detail label="تاریخ ثبت">
          {formatJalaliDateTime(data.created_at)}
        </Detail>
      </dl>

      <section>
        <h2 className="font-bold text-navy-950">شرح مسئله</h2>
        <p className="mt-2 break-words whitespace-pre-line">
          {data.description}
        </p>
      </section>

      <section>
        <h2 className="font-bold text-navy-950">روند درخواست</h2>
        <ol className="mt-3 space-y-3 border-r-2 border-navy-200 pr-4">
          {data.status_history.map((change) => (
            <li key={change.changed_at}>
              <span className="font-semibold text-navy-900">
                {getStatusText(change.status).label}
              </span>
              <span className="block text-sm text-muted">
                {formatJalaliDateTime(change.changed_at)}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {data.allowed_actions.includes("cancel") && (
        <CancelRequest id={data.id} onCancelled={setData} />
      )}
    </div>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold text-navy-950">{children}</dd>
    </div>
  );
}

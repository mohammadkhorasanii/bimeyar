"use client";

import { use, useCallback } from "react";
import { useRedirectWhen } from "@/components/auth/use-redirect";
import {
  cancelConsultation,
  getConsultation,
  type Consultation,
} from "@/lib/api/consultations";
import { useApiData } from "@/lib/api/use-api-data";
import { describeNextStep } from "@/lib/consultations";
import { ButtonLink } from "@/components/ui/button-link";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { AppointmentSection } from "@/components/scheduling/appointment-section";
import { PaymentSection } from "@/components/payments/payment-section";
import { RefundSection } from "@/components/payments/refund-section";
import { RequestOverview } from "./request-overview";

export function ConsultationDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const session = useRedirectWhen("anonymous", "/login");

  if (session.status === "unavailable") {
    return (
      <p role="alert">ارتباط با سرور برقرار نشد. کمی بعد صفحه را تازه کنید.</p>
    );
  }
  if (session.status !== "signed_in") {
    return <p role="status">در حال بارگذاری…</p>;
  }
  return <Details id={id} />;
}

function Details({ id }: { id: string }) {
  const load = useCallback(() => getConsultation(id), [id]);
  const { data, error, setData, reload } = useApiData(load);

  if (error) return <p role="alert">{error.message}</p>;
  if (!data) return <p role="status">در حال بارگذاری…</p>;

  return (
    <div className="grid gap-8">
      <RequestOverview
        consultation={data}
        statusDescription={describeNextStep(data)}
      />
      {data.conversation_id && (
        <div>
          <ButtonLink href={`/account/conversations/${data.conversation_id}`}>
            {data.status === "active" ? "گفت‌وگو با مشاور" : "سابقه گفت‌وگو"}
          </ButtonLink>
        </div>
      )}
      <PaymentSection consultation={data} onChange={reload} />
      <AppointmentSection consultation={data} onChange={reload} />
      {data.payment?.status === "confirmed" && isFinished(data) && (
        <RefundSection consultation={data} onChange={reload} />
      )}
      {data.allowed_actions.includes("cancel") && (
        <section className="border-t border-line pt-6">
          <ConfirmAction
            label="لغو درخواست"
            question="این درخواست لغو شود؟"
            reasonLabel="دلیل لغو (اختیاری)"
            hint={
              data.payment?.status === "confirmed"
                ? "درخواست لغوشده دوباره فعال نمی‌شود. لغو به‌تنهایی وجه را بازنمی‌گرداند؛ پس از آن می‌توانید در همین صفحه بازپرداخت درخواست کنید."
                : "درخواست لغوشده دوباره فعال نمی‌شود، ولی می‌توانید درخواست تازه ثبت کنید."
            }
            confirmLabel="بله، لغو شود"
            onConfirm={async (reason) =>
              setData(await cancelConsultation(id, reason))
            }
          />
        </section>
      )}
    </div>
  );
}

function isFinished({ status }: Consultation): boolean {
  return status === "cancelled" || status === "completed";
}

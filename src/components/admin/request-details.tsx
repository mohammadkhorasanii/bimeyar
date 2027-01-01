"use client";

import Link from "next/link";
import { use, useCallback } from "react";
import {
  Detail,
  RequestOverview,
} from "@/components/consultations/request-overview";
import { ButtonLink } from "@/components/ui/button-link";
import { getAnyConsultation, type AdminConsultation } from "@/lib/api/admin";
import { useApiData } from "@/lib/api/use-api-data";
import { useSession } from "@/lib/session";
import { AppointmentActions } from "./appointment-actions";
import { ReceiptReview } from "./receipt-review";
import { RequestActions } from "./request-actions";

export function RequestDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const load = useCallback(() => getAnyConsultation(id), [id]);
  const { data, error, setData, reload } = useApiData(load);

  const session = useSession();
  const roles = session.status === "signed_in" ? session.user.roles : [];
  const isAdmin = roles.includes("admin");

  if (error) return <p role="alert">{error.message}</p>;
  if (!data) return <p role="status">در حال بارگذاری…</p>;

  const { full_name, mobile, email } = data.client;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
      <section className="grid min-w-0 gap-8 rounded-lg border border-line bg-white p-6 sm:p-8">
        <RequestOverview
          consultation={data}
          details={
            <>
              <Detail label="متقاضی">
                <bdi>{full_name}</bdi>
              </Detail>
              <Detail label="موبایل">
                <a href={`tel:${mobile}`} className="underline">
                  <bdi>{mobile}</bdi>
                </a>
              </Detail>
              <Detail label="ایمیل">
                <a href={`mailto:${email}`} className="underline">
                  <bdi>{email}</bdi>
                </a>
              </Detail>
            </>
          }
        />
      </section>
      {/* The next step comes first where there is no second column. */}
      <section className="-order-1 min-w-0 rounded-lg border border-line bg-white p-6 xl:order-none">
        <h2 className="mb-4 text-lg font-bold text-navy-950">مرحله بعد</h2>
        {isAdmin && data.payment && (
          <PaymentStep consultation={data} onChange={reload} />
        )}
        {/* An admin without the role of consultant cannot read it. */}
        {roles.includes("consultant") && data.conversation_id && (
          <div className="mb-5 grid">
            <ButtonLink href={`/admin/conversations/${data.conversation_id}`}>
              {data.status === "active" ? "گفت‌وگو با متقاضی" : "سابقه گفت‌وگو"}
            </ButtonLink>
          </div>
        )}
        <RequestActions
          // Closes the forms of the previous status.
          key={data.status}
          consultation={data}
          onChange={setData}
        />
        {data.appointment?.status === "confirmed" && (
          <AppointmentActions
            appointment={data.appointment}
            onChange={reload}
          />
        )}
      </section>
    </div>
  );
}

/** What an admin has to do about the money of a request. */
function PaymentStep({
  consultation: { status, payment },
  onChange,
}: {
  consultation: AdminConsultation;
  onChange: () => Promise<void>;
}) {
  if (payment?.status === "under_review") {
    return (
      <div className="mb-5 border-b border-line pb-5">
        <ReceiptReview payment={payment} onChange={onChange} />
      </div>
    );
  }
  const isFinished = status === "cancelled" || status === "completed";
  if (payment?.status !== "confirmed" || !isFinished) return null;
  return (
    <Link
      href="/admin/refunds"
      className="mb-4 inline-block font-semibold text-navy-800 underline underline-offset-4"
    >
      دیدن بازپرداخت‌ها
    </Link>
  );
}

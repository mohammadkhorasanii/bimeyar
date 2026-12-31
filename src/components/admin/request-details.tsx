"use client";

import { use, useCallback } from "react";
import {
  Detail,
  RequestOverview,
} from "@/components/consultations/request-overview";
import { getAnyConsultation } from "@/lib/api/admin";
import { useApiData } from "@/lib/api/use-api-data";
import { AppointmentActions } from "./appointment-actions";
import { RequestActions } from "./request-actions";

export function RequestDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const load = useCallback(() => getAnyConsultation(id), [id]);
  const { data, error, setData, reload } = useApiData(load);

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

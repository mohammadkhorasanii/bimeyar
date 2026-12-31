"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { SelectField } from "@/components/ui/text-field";
import { listAppointments, type AdminAppointment } from "@/lib/api/scheduling";
import { useApiData } from "@/lib/api/use-api-data";
import { appointmentStatusLabels, groupByDay } from "@/lib/appointments";
import { methodLabels } from "@/lib/consultations";
import { formatTime } from "@/lib/format";
import { addDays, formatDay, tehranDay } from "@/lib/jalali";
import { Panel, PanelStatus } from "./admin-panel";

const DAYS = 7;

/** The appointments of a week, from today by default. */
export function AppointmentList() {
  const [week, setWeek] = useState(0);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const from = addDays(tehranDay(), week * DAYS);
  const to = addDays(from, DAYS - 1);

  const load = useCallback(
    () =>
      listAppointments({
        from,
        to,
        page: String(page),
        page_size: "50",
        ...(status && { status }),
      }),
    [from, to, page, status],
  );
  const { data, error } = useApiData(load);
  const days = groupByDay(data?.results ?? []);

  function showWeek(next: number) {
    setWeek(next);
    setPage(1);
  }

  return (
    <div className="grid gap-6">
      <Panel>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={() => showWeek(week - 1)}>
              هفته قبل
            </Button>
            <p role="status" className="font-bold text-navy-950">
              {formatDay(from)} تا {formatDay(to)}
            </p>
            <Button variant="outline" onClick={() => showWeek(week + 1)}>
              هفته بعد
            </Button>
          </div>
          <div className="w-full sm:w-52">
            <SelectField
              label="وضعیت"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="">همه</option>
              {Object.entries(appointmentStatusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </SelectField>
          </div>
        </div>
      </Panel>
      <Panel>
        {!data ? (
          <PanelStatus error={error} />
        ) : data.count === 0 ? (
          <p className="text-muted">در این بازه نوبتی نیست.</p>
        ) : (
          <div className="grid gap-8">
            {[...days].map(([day, items]) => (
              <section key={day}>
                <h2 className="mb-3 text-lg font-bold text-navy-950">
                  {formatDay(day)}
                </h2>
                <ul className="divide-y divide-line border-y border-line">
                  {items.map((item) => (
                    <Item key={item.id} item={item} />
                  ))}
                </ul>
              </section>
            ))}
            <Pagination data={data} onChange={setPage} />
          </div>
        )}
      </Panel>
    </div>
  );
}

function Item({ item }: { item: AdminAppointment }) {
  return (
    <li className="flex flex-wrap items-start gap-x-6 gap-y-2 py-4">
      <p className="w-28 shrink-0 font-bold text-navy-950">
        {formatTime(item.starts_at)} تا {formatTime(item.ends_at)}
      </p>
      <div className="min-w-0 flex-1 basis-60 break-words">
        <Link
          href={`/admin/requests/${item.consultation_id}`}
          className="font-semibold text-navy-800 underline underline-offset-4 hover:text-navy-950"
        >
          <bdi>{item.subject}</bdi>
        </Link>
        <p className="text-sm text-muted">
          {methodLabels[item.method]}، <bdi>{item.client_name}</bdi>،{" "}
          <a href={`tel:${item.client_mobile}`} className="underline">
            <bdi>{item.client_mobile}</bdi>
          </a>
        </p>
      </div>
      <span className="rounded-md bg-navy-100 px-3 py-1 text-sm font-semibold text-navy-900">
        {appointmentStatusLabels[item.status]}
      </span>
    </li>
  );
}

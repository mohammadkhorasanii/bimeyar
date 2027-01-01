"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Pagination } from "@/components/ui/pagination";
import { SelectField } from "@/components/ui/text-field";
import { listAllRefunds } from "@/lib/api/payments";
import { useApiData } from "@/lib/api/use-api-data";
import { formatJalaliDateTime } from "@/lib/format";
import { refundStatusLabels } from "@/lib/payments";
import { Panel, PanelStatus } from "./admin-panel";

export function RefundList() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const load = useCallback(
    () => listAllRefunds({ page: String(page), ...(status && { status }) }),
    [page, status],
  );
  const { data, error } = useApiData(load);

  return (
    <div className="grid gap-6">
      <div className="sm:w-60">
        <SelectField
          label="وضعیت"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">همه</option>
          {Object.entries(refundStatusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
      </div>
      <Panel>
        {!data ? (
          <PanelStatus error={error} />
        ) : data.count === 0 ? (
          <p className="text-muted">بازپرداختی در این بخش نیست.</p>
        ) : (
          <>
            <ul className="divide-y divide-line border-y border-line">
              {data.results.map((refund) => (
                <li
                  key={refund.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-4"
                >
                  <div className="min-w-0 break-words">
                    <Link
                      href={`/admin/refunds/${refund.id}`}
                      className="font-semibold text-navy-800 underline underline-offset-4 hover:text-navy-950"
                    >
                      <bdi>{refund.client_name}</bdi>
                    </Link>
                    <p className="text-sm text-muted">
                      {formatJalaliDateTime(refund.created_at)}
                    </p>
                  </div>
                  <span className="rounded-md bg-navy-100 px-3 py-1 text-sm font-semibold text-navy-900">
                    {refundStatusLabels[refund.status]}
                  </span>
                </li>
              ))}
            </ul>
            <Pagination data={data} onChange={setPage} />
          </>
        )}
      </Panel>
    </div>
  );
}

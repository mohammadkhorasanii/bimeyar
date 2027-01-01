"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { FileList } from "@/components/files/file-list";
import { Pagination } from "@/components/ui/pagination";
import { SelectField } from "@/components/ui/text-field";
import { listReceipts, type AdminReceipt } from "@/lib/api/payments";
import { useApiData } from "@/lib/api/use-api-data";
import { formatJalaliDateTime, formatToman } from "@/lib/format";
import { receiptStatusLabels } from "@/lib/payments";
import { Panel, PanelStatus } from "./admin-panel";
import { ReceiptReview } from "./receipt-review";

export function ReceiptList() {
  const [status, setStatus] = useState("pending_review");
  const [page, setPage] = useState(1);
  const load = useCallback(
    () => listReceipts({ page: String(page), ...(status && { status }) }),
    [page, status],
  );
  const { data, error, reload } = useApiData(load);

  async function handleChange() {
    // The last receipt of a page leaves it empty.
    if (page > 1 && data?.results.length === 1) setPage(page - 1);
    else await reload();
  }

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
          {Object.entries(receiptStatusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
      </div>
      {!data ? (
        <Panel>
          <PanelStatus error={error} />
        </Panel>
      ) : data.count === 0 ? (
        <Panel>
          <p className="text-muted">رسیدی در این بخش نیست.</p>
        </Panel>
      ) : (
        <>
          {data.results.map((receipt) => (
            <Item key={receipt.id} receipt={receipt} onChange={handleChange} />
          ))}
          <Pagination data={data} onChange={setPage} />
        </>
      )}
    </div>
  );
}

function Item({
  receipt,
  onChange,
}: {
  receipt: AdminReceipt;
  onChange: () => Promise<void>;
}) {
  const { payment, client_name, rejection_reason } = receipt;

  return (
    <Panel>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-bold break-words text-navy-950">
            <bdi>{client_name}</bdi>، {formatToman(payment.amount_rial)}
          </h2>
          <p className="text-sm text-muted">
            {formatJalaliDateTime(receipt.submitted_at)}،{" "}
            <Link
              href={`/admin/requests/${payment.consultation_id}`}
              className="font-semibold text-navy-800 underline underline-offset-4"
            >
              دیدن درخواست
            </Link>
          </p>
        </div>
        <span className="rounded-md bg-navy-100 px-3 py-1 text-sm font-semibold text-navy-900">
          {receiptStatusLabels[receipt.status]}
        </span>
      </div>
      {receipt.status === "pending_review" ? (
        <ReceiptReview payment={payment} onChange={onChange} />
      ) : (
        <>
          <FileList files={[receipt.file]} />
          {rejection_reason && (
            <p className="mt-3 break-words whitespace-pre-line">
              دلیل رد: {rejection_reason}
            </p>
          )}
          {receipt.status === "approved" && (
            <p className="mt-3 break-words">
              شماره پیگیری: <bdi>{payment.reference}</bdi>
            </p>
          )}
        </>
      )}
    </Panel>
  );
}

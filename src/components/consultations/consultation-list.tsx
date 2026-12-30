"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { listConsultations } from "@/lib/api/consultations";
import { useApiData } from "@/lib/api/use-api-data";
import { methodLabels } from "@/lib/consultations";
import { formatJalaliDate, formatNumber, formatToman } from "@/lib/format";
import { StatusBadge } from "./status-badge";

export function ConsultationList() {
  const [page, setPage] = useState(1);
  const load = useCallback(() => listConsultations(page), [page]);
  const { data, error } = useApiData(load);

  if (error) return <p role="alert">{error.message}</p>;
  if (!data) return <p role="status">در حال بارگذاری…</p>;
  if (data.count === 0) {
    return (
      <div className="grid justify-items-start gap-5">
        <p className="text-muted">هنوز درخواستی ثبت نکرده‌اید.</p>
        <ButtonLink href="/#methods">درخواست مشاوره</ButtonLink>
      </div>
    );
  }

  const pageCount = Math.ceil(data.count / data.page_size);
  return (
    <>
      <ul className="divide-y divide-line border-y border-line">
        {data.results.map((item) => (
          <li key={item.id} className="py-5">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
              <Link
                href={`/account/requests/${item.id}`}
                className="min-w-0 font-semibold break-words text-navy-800 underline underline-offset-4 hover:text-navy-950"
              >
                <bdi>{item.subject}</bdi>
              </Link>
              <StatusBadge status={item.status} />
            </div>
            <p className="mt-2 text-sm text-muted">
              {methodLabels[item.method]}، ثبت در{" "}
              {formatJalaliDate(item.created_at)}
              {item.amount_rial !== null &&
                `، هزینه ${formatToman(item.amount_rial)}`}
            </p>
          </li>
        ))}
      </ul>
      {pageCount > 1 && (
        <nav
          aria-label="صفحه‌های درخواست‌ها"
          className="mt-6 flex items-center gap-4"
        >
          <Button
            variant="outline"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            قبلی
          </Button>
          <span>
            {formatNumber(page)} از {formatNumber(pageCount)}
          </span>
          <Button
            variant="outline"
            disabled={page === pageCount}
            onClick={() => setPage(page + 1)}
          >
            بعدی
          </Button>
        </nav>
      )}
    </>
  );
}

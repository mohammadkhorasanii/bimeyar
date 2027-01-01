"use client";

import { useCallback, useState } from "react";
import { Pagination } from "@/components/ui/pagination";
import { listConsultations } from "@/lib/api/consultations";
import { useApiData } from "@/lib/api/use-api-data";
import { ConsultationItems } from "./consultation-items";

export function ConsultationList() {
  const [page, setPage] = useState(1);
  const load = useCallback(() => listConsultations(page), [page]);
  const { data, error } = useApiData(load);

  if (error) return <p role="alert">{error.message}</p>;
  if (!data) return <p role="status">در حال بارگذاری…</p>;
  if (data.count === 0) {
    return <p className="text-muted">هنوز درخواستی ثبت نکرده‌اید.</p>;
  }

  return (
    <>
      <ConsultationItems items={data.results} basePath="/account/requests" />
      <Pagination data={data} onChange={setPage} />
    </>
  );
}

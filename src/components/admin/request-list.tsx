"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, type SubmitEvent } from "react";
import { ConsultationItems } from "@/components/consultations/consultation-items";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { SelectField, TextField } from "@/components/ui/text-field";
import { listAllConsultations } from "@/lib/api/admin";
import { useApiData } from "@/lib/api/use-api-data";
import { methodLabels, statusOptions } from "@/lib/consultations";
import { formatNumber } from "@/lib/format";

/** The filters live in the URL, so that going back keeps them. */
export function RequestList() {
  const router = useRouter();
  const query = useSearchParams().toString();
  const filters = Object.fromEntries(new URLSearchParams(query));

  const load = useCallback(
    () => listAllConsultations(Object.fromEntries(new URLSearchParams(query))),
    [query],
  );
  const { data, error } = useApiData(load);

  function show(next: Record<string, string>) {
    const filled = Object.entries(next).filter(([, value]) => value);
    router.replace(`/admin/requests?${new URLSearchParams(filled)}`);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    show({
      search: String(form.get("search")).trim(),
      status: String(form.get("status")),
      method: String(form.get("method")),
    });
  }

  return (
    <div className="grid gap-6">
      <form
        // Shows the filters of the URL again when they change.
        key={query}
        onSubmit={handleSubmit}
        className="grid items-end gap-4 rounded-lg border border-line bg-white p-6 md:grid-cols-[2fr_1.5fr_1fr_auto]"
      >
        <TextField
          label="جست‌وجو"
          name="search"
          type="search"
          placeholder="موضوع، نام، موبایل یا ایمیل"
          defaultValue={filters.search}
        />
        <SelectField
          label="وضعیت"
          name="status"
          defaultValue={filters.status ?? ""}
        >
          <option value="">همه</option>
          {statusOptions.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="روش"
          name="method"
          defaultValue={filters.method ?? ""}
        >
          <option value="">همه</option>
          {Object.entries(methodLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <Button type="submit">نمایش</Button>
      </form>

      <section className="rounded-lg border border-line bg-white p-6">
        {error ? (
          <p role="alert">{error.message}</p>
        ) : !data ? (
          <p role="status">در حال بارگذاری…</p>
        ) : data.count === 0 ? (
          <p className="text-muted">درخواستی با این مشخصات پیدا نشد.</p>
        ) : (
          <>
            <p role="status" className="mb-4 text-muted">
              {formatNumber(data.count)} درخواست
            </p>
            <ConsultationItems
              items={data.results}
              basePath="/admin/requests"
            />
            <Pagination
              data={data}
              onChange={(page) => show({ ...filters, page: String(page) })}
            />
          </>
        )}
      </section>
    </div>
  );
}

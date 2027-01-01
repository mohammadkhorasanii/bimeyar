"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { SelectField, TextField } from "@/components/ui/text-field";
import { listUsers, type AdminUser } from "@/lib/api/admin";
import { useApiData } from "@/lib/api/use-api-data";
import { formatNumber } from "@/lib/format";
import { getRoleNames, roleLabels } from "@/lib/roles";
import { Panel, PanelStatus } from "./admin-panel";

/** The filters live in the URL, so that going back keeps them. */
export function UserList() {
  const router = useRouter();
  const query = useSearchParams().toString();
  const filters = Object.fromEntries(new URLSearchParams(query));

  const load = useCallback(
    () => listUsers(Object.fromEntries(new URLSearchParams(query))),
    [query],
  );
  const { data, error } = useApiData(load);

  function show(next: Record<string, string>) {
    const filled = Object.entries(next).filter(([, value]) => value);
    router.replace(`/admin/users?${new URLSearchParams(filled)}`);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    show({
      search: String(form.get("search")).trim(),
      role: String(form.get("role")),
    });
  }

  return (
    <div className="grid gap-6">
      <form
        // Shows the filters of the URL again when they change.
        key={query}
        onSubmit={handleSubmit}
        className="grid items-end gap-4 rounded-lg border border-line bg-white p-6 md:grid-cols-[2fr_1fr_auto]"
      >
        <TextField
          label="جست‌وجو"
          name="search"
          type="search"
          placeholder="نام، موبایل یا ایمیل"
          defaultValue={filters.search}
        />
        <SelectField label="نقش" name="role" defaultValue={filters.role ?? ""}>
          <option value="">همه</option>
          {Object.entries(roleLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <Button type="submit">نمایش</Button>
      </form>

      <Panel>
        {!data ? (
          <PanelStatus error={error} />
        ) : data.count === 0 ? (
          <p className="text-muted">کاربری با این مشخصات پیدا نشد.</p>
        ) : (
          <>
            <p role="status" className="mb-4 text-muted">
              {formatNumber(data.count)} کاربر
            </p>
            <ul className="divide-y divide-line border-y border-line">
              {data.results.map((user) => (
                <Row key={user.id} user={user} />
              ))}
            </ul>
            <Pagination
              data={data}
              onChange={(page) => show({ ...filters, page: String(page) })}
            />
          </>
        )}
      </Panel>
    </div>
  );
}

function Row({ user }: { user: AdminUser }) {
  return (
    <li className="py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <Link
          href={`/admin/users/${user.id}`}
          className="min-w-0 font-semibold break-words text-navy-800 underline underline-offset-4 hover:text-navy-950"
        >
          <bdi>{user.full_name}</bdi>
        </Link>
        <span className="flex flex-wrap gap-2 text-sm font-semibold">
          {!user.is_active && (
            <span className="rounded-md border border-line px-3 py-1 text-muted">
              غیرفعال
            </span>
          )}
          {getRoleNames(user.roles).map((name) => (
            <span
              key={name}
              className="rounded-md bg-navy-100 px-3 py-1 text-navy-900"
            >
              {name}
            </span>
          ))}
        </span>
      </div>
      <p className="mt-2 text-sm break-words text-muted">
        <bdi>{user.mobile}</bdi>، <bdi>{user.email}</bdi>
      </p>
    </li>
  );
}

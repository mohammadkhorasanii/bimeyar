"use client";

import Link from "next/link";
import { ConsultationItems } from "@/components/consultations/consultation-items";
import { listAllConsultations } from "@/lib/api/admin";
import { listConversations } from "@/lib/api/conversations";
import { listAllRefunds, listReceipts } from "@/lib/api/payments";
import { useApiData } from "@/lib/api/use-api-data";
import { formatNumber } from "@/lib/format";
import { useSession } from "@/lib/session";
import { Panel, PanelStatus } from "./admin-panel";
import { ConversationItems } from "./conversation-list";

const list = (status: string) =>
  listAllConsultations({ status, page_size: "5" });

// The statuses in which a request waits for the consultant.
const groups = [
  {
    status: "pending_review",
    title: "درخواست‌های تازه",
    load: () => list("pending_review"),
  },
  {
    status: "under_review",
    title: "در انتظار پذیرش یا رد",
    load: () => list("under_review"),
  },
  {
    status: "awaiting_price",
    title: "در انتظار تعیین هزینه",
    load: () => list("awaiting_price"),
  },
];

export function Today() {
  const session = useSession();
  const roles = session.status === "signed_in" ? session.user.roles : [];

  return (
    <div className="grid gap-6">
      {roles.includes("admin") && <MoneyTasks />}
      {roles.includes("consultant") && <OpenConversations />}
      {groups.map((group) => (
        <Group key={group.status} {...group} />
      ))}
    </div>
  );
}

// What waits for an admin. Each needs only its count.
const moneyTasks = [
  {
    label: "رسید در انتظار بررسی",
    href: "/admin/payments",
    load: () => listReceipts({ status: "pending_review", page_size: "1" }),
  },
  {
    label: "بازپرداخت در انتظار تصمیم",
    href: "/admin/refunds",
    load: () => listAllRefunds({ status: "pending_review", page_size: "1" }),
  },
  {
    label: "بازپرداخت در انتظار واریز",
    href: "/admin/refunds",
    load: () => listAllRefunds({ status: "approved", page_size: "1" }),
  },
];

function MoneyTasks() {
  return (
    <Panel>
      <h2 className="mb-4 text-lg font-bold text-navy-950">پرداخت‌ها</h2>
      <ul className="grid gap-3 sm:grid-cols-3">
        {moneyTasks.map((task) => (
          <MoneyTask key={task.label} {...task} />
        ))}
      </ul>
    </Panel>
  );
}

function MoneyTask({ label, href, load }: (typeof moneyTasks)[number]) {
  const { data, error } = useApiData<{ count: number }>(load);

  return (
    <li>
      {data ? (
        <Link
          href={href}
          className="font-semibold text-navy-800 underline underline-offset-4"
        >
          {formatNumber(data.count)} {label}
        </Link>
      ) : (
        <PanelStatus error={error} />
      )}
    </li>
  );
}

const loadConversations = () => listConversations(true, 1, 5);

function OpenConversations() {
  const { data, error } = useApiData(loadConversations);

  return (
    <Panel>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold text-navy-950">
          گفت‌وگوهای باز
          {data && ` (${formatNumber(data.count)})`}
        </h2>
        {data && data.count > data.results.length && (
          <Link
            href="/admin/conversations"
            className="font-semibold text-navy-800 underline underline-offset-4"
          >
            دیدن همه
          </Link>
        )}
      </div>
      {!data ? (
        <PanelStatus error={error} />
      ) : data.count === 0 ? (
        <p className="text-muted">موردی در این بخش نیست.</p>
      ) : (
        <ConversationItems items={data.results} />
      )}
    </Panel>
  );
}

function Group({ status, title, load }: (typeof groups)[number]) {
  const { data, error } = useApiData(load);

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold text-navy-950">
          {title}
          {data && ` (${formatNumber(data.count)})`}
        </h2>
        {data && data.count > data.results.length && (
          <Link
            href={`/admin/requests?status=${status}`}
            className="font-semibold text-navy-800 underline underline-offset-4"
          >
            دیدن همه
          </Link>
        )}
      </div>
      {error ? (
        <p role="alert">{error.message}</p>
      ) : !data ? (
        <p role="status">در حال بارگذاری…</p>
      ) : data.count === 0 ? (
        <p className="text-muted">موردی در این بخش نیست.</p>
      ) : (
        <ConsultationItems items={data.results} basePath="/admin/requests" />
      )}
    </section>
  );
}

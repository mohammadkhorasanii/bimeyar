"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { listConversations, type Conversation } from "@/lib/api/conversations";
import { useApiData } from "@/lib/api/use-api-data";
import { formatJalaliDateTime, formatNumber } from "@/lib/format";
import { Panel, PanelStatus } from "./admin-panel";

const REFRESH_INTERVAL = 30_000;

const views = [
  { isOpen: true, label: "باز" },
  { isOpen: false, label: "پایان‌یافته" },
];

export function ConversationList() {
  const [{ isOpen, page }, setView] = useState({ isOpen: true, page: 1 });
  const load = useCallback(
    () => listConversations(isOpen, page),
    [isOpen, page],
  );
  const { data, error, reload } = useApiData(load);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) void reload();
    }, REFRESH_INTERVAL);
    return () => clearInterval(timer);
  }, [reload]);

  return (
    <Panel>
      <div className="mb-5 flex flex-wrap gap-3">
        {views.map((view) => (
          <Button
            key={view.label}
            variant={view.isOpen === isOpen ? "primary" : "outline"}
            aria-pressed={view.isOpen === isOpen}
            onClick={() => setView({ isOpen: view.isOpen, page: 1 })}
          >
            {view.label}
          </Button>
        ))}
      </div>
      {!data ? (
        <PanelStatus error={error} />
      ) : data.count === 0 ? (
        <p className="text-muted">گفت‌وگویی در این بخش نیست.</p>
      ) : (
        <>
          <ConversationItems items={data.results} />
          <Pagination
            data={data}
            onChange={(page) => setView({ isOpen, page })}
          />
        </>
      )}
    </Panel>
  );
}

export function ConversationItems({ items }: { items: Conversation[] }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {items.map((item) => (
        <li key={item.id} className="py-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <Link
              href={`/admin/conversations/${item.id}`}
              className="min-w-0 font-semibold break-words text-navy-800 underline underline-offset-4 hover:text-navy-950"
            >
              <bdi>{item.subject}</bdi>
            </Link>
            {item.unread_count > 0 && (
              <span className="rounded-md bg-red-700 px-3 py-1 text-sm font-semibold text-white">
                {formatNumber(item.unread_count)} پیام تازه
              </span>
            )}
          </div>
          <p className="mt-2 text-sm break-words text-muted">
            <bdi className="font-semibold text-ink">{item.client_name}</bdi>
            {item.last_message_at
              ? `، آخرین پیام ${formatJalaliDateTime(item.last_message_at)}`
              : "، هنوز پیامی نیست"}
            {item.awaiting_reply_from === "consultant" && "، منتظر پاسخ شما"}
          </p>
        </li>
      ))}
    </ul>
  );
}

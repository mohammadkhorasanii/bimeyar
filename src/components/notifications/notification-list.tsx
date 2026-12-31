"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { ApiError } from "@/lib/api/client";
import {
  listNotifications,
  readAllNotifications,
  readNotification,
  type Notification,
} from "@/lib/api/notifications";
import { useApiData } from "@/lib/api/use-api-data";
import { formatJalaliDateTime } from "@/lib/format";
import { refreshUnreadCount, setUnreadCount } from "@/lib/unread-count";

export function NotificationList({
  requestsPath,
}: {
  /** Where the page of a request is, without its id. */
  requestsPath: string;
}) {
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState("");
  const load = useCallback(() => listNotifications(page), [page]);
  const { data, error, reload } = useApiData(load);

  const unread = data?.unread_count;
  useEffect(() => {
    if (unread !== undefined) setUnreadCount(unread);
  }, [unread]);

  async function markAsRead(read: () => Promise<void>) {
    setMessage("");
    try {
      await read();
      // The list may be hidden by now, after a click on its link.
      await Promise.all([reload(), refreshUnreadCount()]);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setMessage(error.message);
    }
  }

  if (error) return <p role="alert">{error.message}</p>;
  if (!data) return <p role="status">در حال بارگذاری…</p>;
  if (data.count === 0)
    return <p className="text-muted">هنوز اعلانی ندارید.</p>;

  return (
    <>
      {data.unread_count > 0 && (
        <div className="mb-5">
          <Button
            variant="outline"
            onClick={() => markAsRead(readAllNotifications)}
          >
            همه را خوانده‌شده کن
          </Button>
        </div>
      )}
      <p role="alert" className="mb-4 font-medium text-red-700 empty:hidden">
        {message}
      </p>
      <ul className="divide-y divide-line border-y border-line">
        {data.results.map((item) => (
          <Item
            key={item.id}
            item={item}
            requestsPath={requestsPath}
            onRead={() => markAsRead(() => readNotification(item.id))}
          />
        ))}
      </ul>
      <Pagination data={data} onChange={setPage} />
    </>
  );
}

function Item({
  item,
  requestsPath,
  onRead,
}: {
  item: Notification;
  requestsPath: string;
  onRead: () => void;
}) {
  return (
    <li className={`px-3 py-5 ${item.is_read ? "" : "bg-navy-50"}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {item.consultation_id ? (
          <Link
            href={`${requestsPath}/${item.consultation_id}`}
            onClick={item.is_read ? undefined : onRead}
            className="font-semibold text-navy-800 underline underline-offset-4 hover:text-navy-950"
          >
            {item.title}
          </Link>
        ) : (
          <span className="font-semibold text-navy-950">{item.title}</span>
        )}
        {!item.is_read && (
          <span className="rounded-md bg-navy-800 px-2 text-sm font-semibold text-white">
            جدید
          </span>
        )}
      </div>
      <p className="mt-1 break-words">{item.body}</p>
      <p className="mt-1 text-sm text-muted">
        {formatJalaliDateTime(item.created_at)}
      </p>
    </li>
  );
}

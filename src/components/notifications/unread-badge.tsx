"use client";

import { formatNumber } from "@/lib/format";
import { useUnreadCount } from "@/lib/unread-count";

/** Number of unread notifications, for use inside a link. */
export function UnreadBadge() {
  const count = useUnreadCount();
  if (count === 0) return null;

  return (
    <span className="mr-2 inline-flex min-w-6 items-center justify-center rounded-full bg-red-700 px-1.5 text-sm leading-6 font-bold text-white">
      {count > 99 ? `+${formatNumber(99)}` : formatNumber(count)}
      <span className="sr-only"> اعلان خوانده‌نشده</span>
    </span>
  );
}

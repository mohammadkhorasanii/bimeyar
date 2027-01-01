import type { Appointment } from "./api/scheduling";
import { formatTime } from "./format";
import { formatDay, tehranDay } from "./jalali";

export const appointmentStatusLabels: Record<Appointment["status"], string> = {
  held: "رزرو موقت",
  confirmed: "قطعی",
  completed: "برگزار شده",
  cancelled: "لغو شده",
  expired: "مهلت تمام شده",
};

/** For example «یکشنبه ۱۳ دی، ساعت ۰۹:۳۰ تا ۱۰:۰۰». */
export function formatAppointment({
  starts_at,
  ends_at,
}: Pick<Appointment, "starts_at" | "ends_at">): string {
  const day = formatDay(tehranDay(starts_at));
  return `${day}، ساعت ${formatTime(starts_at)} تا ${formatTime(ends_at)}`;
}

/** Groups by day in Tehran, in the order of the items. */
export function groupByDay<T extends { starts_at: string }>(
  items: T[],
): Map<string, T[]> {
  const days = new Map<string, T[]>();
  for (const item of items) {
    const day = tehranDay(item.starts_at);
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  return days;
}

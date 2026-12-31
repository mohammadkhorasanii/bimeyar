/**
 * Calendar days as Gregorian `YYYY-MM-DD` strings, which the API uses and which
 * sort by themselves, with what the Jalali calendar says about them.
 */

const jalaliNumbers = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const monthName = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const fullDay = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const tehranDate = new Intl.DateTimeFormat("en-CA", {
  dateStyle: "short",
  timeZone: "Asia/Tehran",
});

const parse = (day: string) => new Date(`${day}T00:00:00Z`);

/** The day of a moment in Tehran, by default of now. */
export function tehranDay(moment: string | Date = new Date()): string {
  return tehranDate.format(new Date(moment));
}

export function addDays(day: string, count: number): string {
  const date = parse(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

/** Day of the Jalali month, from 1 to 31. */
export function dayOfMonth(day: string): number {
  const parts = jalaliNumbers.formatToParts(parse(day));
  return Number(parts.find(({ type }) => type === "day")?.value);
}

/** Position in the Iranian week: 0 is Saturday. */
export function dayOfWeek(day: string): number {
  return (parse(day).getUTCDay() + 1) % 7;
}

/** First day of the Jalali month of a day. */
export function monthStart(day: string): string {
  return addDays(day, 1 - dayOfMonth(day));
}

/** First day of another month, counted from the month that starts at `start`. */
export function shiftMonth(start: string, by: 1 | -1): string {
  // No month is longer than 31 days, and the next one is at least 29.
  return monthStart(addDays(start, by === 1 ? 31 : -1));
}

/** Days of the month that starts at `start`. */
export function monthDays(start: string): string[] {
  const days = [];
  const end = shiftMonth(start, 1);
  for (let day = start; day < end; day = addDays(day, 1)) days.push(day);
  return days;
}

/** For example «دی ۱۴۰۵». */
export function formatMonth(day: string): string {
  const parts = monthName.formatToParts(parse(day));
  const read = (name: string) => parts.find(({ type }) => type === name)?.value;
  return `${read("month")} ${read("year")}`;
}

/** For example «یکشنبه ۱۳ دی». */
export function formatDay(day: string): string {
  const parts = fullDay.formatToParts(parse(day));
  const read = (name: string) => parts.find(({ type }) => type === name)?.value;
  return `${read("weekday")} ${read("day")} ${read("month")}`;
}

/** A moment from a day and a time (HH:MM) in Tehran, which has no summer time. */
export function tehranMoment(day: string, time: string): string {
  return `${day}T${time}:00+03:30`;
}

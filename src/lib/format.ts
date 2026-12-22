const jalaliDate = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  dateStyle: "long",
  timeZone: "Asia/Tehran",
});

const persianNumber = new Intl.NumberFormat("fa-IR");

/** Formats an ISO date in the Jalali calendar, e.g. «۱ فروردین ۱۴۰۴». */
export function formatJalaliDate(iso: string): string {
  return jalaliDate.format(new Date(iso));
}

export function formatNumber(value: number): string {
  return persianNumber.format(value);
}

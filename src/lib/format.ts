const jalaliDate = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  dateStyle: "long",
  timeZone: "Asia/Tehran",
});

const jalaliDateTime = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

const persianNumber = new Intl.NumberFormat("fa-IR");

/** Formats an ISO date in the Jalali calendar, e.g. «۱ فروردین ۱۴۰۴». */
export function formatJalaliDate(iso: string): string {
  return jalaliDate.format(new Date(iso));
}

export function formatJalaliDateTime(iso: string): string {
  return jalaliDateTime.format(new Date(iso));
}

/** The API counts in rial, people in toman. */
export function formatToman(amountRial: number): string {
  return `${formatNumber(amountRial / 10)} تومان`;
}

export function formatNumber(value: number): string {
  return persianNumber.format(value);
}

export function formatFileSize(bytes: number): string {
  const megabytes = bytes / 1024 / 1024;
  return megabytes >= 1
    ? `${formatNumber(Math.round(megabytes * 10) / 10)} مگابایت`
    : `${formatNumber(Math.ceil(bytes / 1024))} کیلوبایت`;
}

const tehranTime = new Intl.DateTimeFormat("fa-IR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Tehran",
});

export function formatTime(iso: string): string {
  return tehranTime.format(new Date(iso));
}

/** Shows the digits of a text such as «09:30» in Persian. */
export function toPersianDigits(value: string): string {
  return value.replace(/\d/g, (digit) => formatNumber(Number(digit)));
}

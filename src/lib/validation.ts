/** An amount typed in toman, with any digits and separators, or `null`. */
export function parseToman(value: string): number | null {
  const digits = toAsciiDigits(value).replace(/[\s,،٬.]/g, "");
  const amount = Number(digits);
  return /^\d+$/.test(digits) && amount > 0 && Number.isSafeInteger(amount * 10)
    ? amount
    : null;
}

/** A whole number typed with any digits, or `null` outside the limits. */
export function parseInteger(
  value: string,
  min: number,
  max: number,
): number | null {
  const digits = toAsciiDigits(value).trim();
  const number = Number(digits);
  return /^\d+$/.test(digits) && number >= min && number <= max ? number : null;
}

/** Converts Persian (۰-۹) and Arabic (٠-٩) digits to ASCII. */
export function toAsciiDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) =>
    String(digit.charCodeAt(0) & 0xf),
  );
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Accepts 09…, +989… and 00989…, in any digit script. */
export function isIranianMobile(value: string): boolean {
  const digits = toAsciiDigits(value).replace(/[\s-]/g, "");
  return /^(0|\+98|0098)9\d{9}$/.test(digits);
}

export function readText(form: FormData, name: string): string {
  return String(form.get(name) ?? "").trim();
}

/** An error for each of the named fields that is empty. */
export function requireFields(
  form: FormData,
  names: string[],
): Record<string, string> {
  return Object.fromEntries(
    names
      .filter((name) => !readText(form, name))
      .map((name) => [name, "این قسمت را پر کنید."]),
  );
}

/** The characters of an account number, without separators. */
export function compactAccountNumber(value: string): string {
  return toAsciiDigits(value).replace(/[\s-]/g, "").toUpperCase();
}

/** Checks the 16 digits of a card, whose last one catches typos. */
export function isCardNumber(value: string): boolean {
  const number = compactAccountNumber(value);
  if (!/^\d{16}$/.test(number)) return false;
  const sum = Array.from(number, Number)
    .map((digit, index) => (index % 2 ? digit : digit * 2))
    .reduce((sum, value) => sum + (value > 9 ? value - 9 : value), 0);
  return sum % 10 === 0;
}

/** Checks an Iranian IBAN: IR and 24 digits, of which two catch typos. */
export function isIban(value: string): boolean {
  const number = compactAccountNumber(value);
  if (!/^IR\d{24}$/.test(number)) return false;
  // The letters count as numbers: I is 18 and R is 27.
  const digits = `${number.slice(4)}1827${number.slice(2, 4)}`;
  return BigInt(digits) % BigInt(97) === BigInt(1);
}

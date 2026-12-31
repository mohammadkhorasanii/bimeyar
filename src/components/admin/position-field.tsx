import { TextField } from "@/components/ui/text-field";
import type { FieldErrors } from "@/components/auth/use-form";
import { readText, toAsciiDigits } from "@/lib/validation";

type Positioned = { position: number };

export function PositionField({
  item,
  items,
  error,
}: {
  item: Positioned | null;
  items: Positioned[];
  error?: string;
}) {
  const last = Math.max(0, ...items.map(({ position }) => position));

  return (
    <TextField
      label="ترتیب نمایش"
      name="position"
      inputMode="numeric"
      autoComplete="off"
      required
      defaultValue={item ? item.position : last + 1}
      hint="عدد کوچک‌تر بالاتر نمایش داده می‌شود."
      error={error}
    />
  );
}

export function readPosition(form: FormData): number {
  return Number(toAsciiDigits(readText(form, "position")));
}

export function validatePosition(form: FormData): FieldErrors {
  const isValid = /^\d{1,6}$/.test(toAsciiDigits(readText(form, "position")));
  return isValid ? {} : { position: "یک عدد وارد کنید." };
}

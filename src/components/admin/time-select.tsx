import type { ComponentProps } from "react";
import { SelectField } from "@/components/ui/text-field";
import { toPersianDigits } from "@/lib/format";

const quarters = Array.from({ length: 96 }, (_, index) => {
  const hour = String(Math.floor(index / 4)).padStart(2, "0");
  return `${hour}:${String((index % 4) * 15).padStart(2, "0")}`;
});

/** A time of day by the quarter, as `HH:MM`. */
export function TimeSelect({
  value,
  ...props
}: Omit<ComponentProps<typeof SelectField>, "children" | "value"> & {
  value?: string;
}) {
  // A time that was set elsewhere may lie between two quarters.
  const options =
    value && !quarters.includes(value) ? [value, ...quarters] : quarters;

  return (
    <SelectField {...props} value={value}>
      {options.map((time) => (
        <option key={time} value={time}>
          {toPersianDigits(time)}
        </option>
      ))}
    </SelectField>
  );
}

"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatDay, monthStart, tehranDay } from "@/lib/jalali";
import { JalaliCalendar } from "./jalali-calendar";

/** Chooses a day from today on. The form receives it as `YYYY-MM-DD`. */
export function DateField({
  label,
  name,
  error,
}: {
  label: string;
  name: string;
  error?: string;
}) {
  const id = useId();
  const [value, setValue] = useState<string | null>(null);
  const [month, setMonth] = useState(() => monthStart(tehranDay()));
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div role="group" aria-labelledby={`${id}-label`}>
      <p id={`${id}-label`} className="mb-1 font-semibold text-navy-950">
        {label}
      </p>
      <input type="hidden" name={name} value={value ?? ""} />
      <Button
        variant="outline"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        {value ? formatDay(value) : "انتخاب از تقویم"}
      </Button>
      {isOpen && (
        <div className="mt-3">
          <JalaliCalendar
            month={month}
            selected={value}
            isEnabled={(day) => day >= tehranDay()}
            onMonthChange={setMonth}
            onSelect={(day) => {
              setValue(day);
              setIsOpen(false);
            }}
          />
        </div>
      )}
      <p role="alert" className="mt-1 text-sm text-red-700 empty:hidden">
        {error}
      </p>
    </div>
  );
}

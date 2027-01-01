"use client";

import { useCallback, useState, type ReactNode } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm, type FieldErrors } from "@/components/auth/use-form";
import { ApiError } from "@/lib/api/client";
import type { SlotList } from "@/lib/api/scheduling";
import { useApiData } from "@/lib/api/use-api-data";
import { groupByDay } from "@/lib/appointments";
import { formatTime } from "@/lib/format";
import {
  addDays,
  formatDay,
  monthStart,
  shiftMonth,
  tehranDay,
} from "@/lib/jalali";
import { JalaliCalendar } from "./jalali-calendar";

/** Chooses a free time: first the day, then the hour. */
export function SlotPicker({
  loadSlots,
  submitLabel,
  children,
  validate,
  onSubmit,
}: {
  /** Must keep its identity between renders. */
  loadSlots: (from: string, to: string) => Promise<SlotList>;
  submitLabel: string;
  /** More fields, checked by `validate`. */
  children?: (errors: FieldErrors) => ReactNode;
  validate?: (form: FormData) => FieldErrors;
  onSubmit: (startsAt: string, form: FormData) => Promise<void>;
}) {
  const [month, setMonth] = useState(() => monthStart(tehranDay()));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const load = useCallback(() => {
    const today = tehranDay();
    const lastDay = addDays(shiftMonth(month, 1), -1);
    return loadSlots(month > today ? month : today, lastDay);
  }, [loadSlots, month]);
  const { data, error, reload } = useApiData(load);

  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      const errors = validate?.(form) ?? {};
      if (!form.get("starts_at")) {
        return { starts_at: "روز و ساعت را انتخاب کنید.", ...errors };
      }
      return errors;
    },
    async (form) => {
      try {
        await onSubmit(String(form.get("starts_at")), form);
      } catch (error) {
        // Someone else was faster: show what is left.
        if (error instanceof ApiError && error.code === "slot_unavailable") {
          await reload();
        }
        throw error;
      }
    },
  );

  const slotsByDay = groupByDay(data?.slots ?? []);
  const slots = (selectedDay && slotsByDay.get(selectedDay)) || [];

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-5"
    >
      <JalaliCalendar
        month={month}
        selected={selectedDay}
        isEnabled={(day) => slotsByDay.has(day)}
        onSelect={setSelectedDay}
        onMonthChange={(next) => {
          setMonth(next);
          setSelectedDay(null);
        }}
      />
      {error ? (
        <p role="alert">{error.message}</p>
      ) : !data ? (
        <p role="status">در حال بارگذاری…</p>
      ) : data.slots.length === 0 ? (
        <p role="status">در این ماه زمان آزادی نیست. ماه بعد را ببینید.</p>
      ) : slots.length === 0 ? (
        <p className="text-muted">روزهای پررنگ زمان آزاد دارند.</p>
      ) : (
        <fieldset key={selectedDay}>
          <legend className="mb-2 font-semibold text-navy-950">
            ساعت‌های آزاد {selectedDay && formatDay(selectedDay)}
          </legend>
          <div className="flex flex-wrap gap-2">
            {slots.map(({ starts_at }) => (
              <label
                key={starts_at}
                className="cursor-pointer rounded-md border border-navy-200 px-4 py-2 font-semibold text-navy-900 hover:bg-navy-100 has-checked:border-navy-800 has-checked:bg-navy-800 has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-navy-600"
              >
                <input
                  type="radio"
                  name="starts_at"
                  value={starts_at}
                  className="sr-only"
                />
                {formatTime(starts_at)}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <p role="alert" className="text-sm text-red-700 empty:hidden">
        {errors.starts_at}
      </p>
      {children?.(errors)}
      <FormFeedback {...feedback}>{submitLabel}</FormFeedback>
    </form>
  );
}

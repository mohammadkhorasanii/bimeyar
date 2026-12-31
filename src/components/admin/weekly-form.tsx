"use client";

import { useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm, type FieldErrors } from "@/components/auth/use-form";
import { Button } from "@/components/ui/button";
import {
  replaceWeek,
  type ScheduledMethodId,
  type WeeklyWindow,
} from "@/lib/api/scheduling";
import { TimeSelect } from "./time-select";

const weekdays: [WeeklyWindow["weekday"], string][] = [
  ["saturday", "شنبه"],
  ["sunday", "یکشنبه"],
  ["monday", "دوشنبه"],
  ["tuesday", "سه‌شنبه"],
  ["wednesday", "چهارشنبه"],
  ["thursday", "پنجشنبه"],
  ["friday", "جمعه"],
];

type Row = WeeklyWindow & { key: number };

export function WeeklyForm({
  method,
  windows,
}: {
  method: ScheduledMethodId;
  windows: WeeklyWindow[];
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    windows.map((window, key) => ({ ...window, key })),
  );
  const [nextKey, setNextKey] = useState(windows.length);
  const [isSaved, setIsSaved] = useState(false);
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    () => findErrors(rows),
    async () => {
      await replaceWeek(
        method,
        rows.map(({ weekday, start_time, end_time }) => ({
          weekday,
          start_time,
          end_time,
        })),
      );
      setIsSaved(true);
    },
  );

  function change(next: Row[]) {
    setIsSaved(false);
    setRows(next);
  }

  function add(weekday: Row["weekday"]) {
    const last = rows.filter((row) => row.weekday === weekday).at(-1);
    const isEvening = last && last.end_time >= "14:00";
    const [start_time, end_time] = !last
      ? ["09:00", "13:00"]
      : isEvening
        ? [last.end_time, "23:45"]
        : ["16:00", "19:00"];
    change([...rows, { key: nextKey, weekday, start_time, end_time }]);
    setNextKey(nextKey + 1);
  }

  const update = (key: number, changes: Partial<Row>) =>
    change(rows.map((row) => (row.key === key ? { ...row, ...changes } : row)));

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-5"
    >
      <ul className="divide-y divide-line border-y border-line">
        {weekdays.map(([weekday, label]) => {
          const ofDay = rows.filter((row) => row.weekday === weekday);
          return (
            <li
              key={weekday}
              className="grid gap-4 py-4 sm:grid-cols-[7rem_1fr]"
            >
              <div>
                <h3 className="font-semibold text-navy-950">{label}</h3>
                {ofDay.length === 0 && (
                  <p className="text-sm text-muted">تعطیل</p>
                )}
              </div>
              <div className="grid min-w-0 justify-items-start gap-4">
                {ofDay.map(({ key, start_time, end_time }) => (
                  <div
                    key={key}
                    className="grid w-full grid-cols-2 items-end gap-3 sm:grid-cols-[8rem_8rem_auto] sm:justify-start"
                  >
                    <TimeSelect
                      label="از ساعت"
                      name={`start-${key}`}
                      value={start_time}
                      onChange={(event) =>
                        update(key, { start_time: event.target.value })
                      }
                    />
                    <TimeSelect
                      label="تا ساعت"
                      name={`end-${key}`}
                      value={end_time}
                      onChange={(event) =>
                        update(key, { end_time: event.target.value })
                      }
                    />
                    <Button
                      variant="outline"
                      aria-label={`حذف این بازه از ${label}`}
                      onClick={() =>
                        change(rows.filter((row) => row.key !== key))
                      }
                    >
                      حذف
                    </Button>
                    <p
                      role="alert"
                      className="col-span-full text-sm text-red-700 empty:hidden"
                    >
                      {errors[`start-${key}`]}
                    </p>
                  </div>
                ))}
                <Button
                  variant="outline"
                  aria-label={`افزودن بازه به ${label}`}
                  onClick={() => add(weekday)}
                >
                  افزودن بازه
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <FormFeedback {...feedback}>ذخیره برنامه هفتگی</FormFeedback>
      <p role="status" className="font-medium text-navy-900 empty:hidden">
        {isSaved && "برنامه هفتگی ذخیره شد."}
      </p>
    </form>
  );
}

function findErrors(rows: Row[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const row of rows) {
    if (row.end_time <= row.start_time) {
      errors[`start-${row.key}`] = "ساعت پایان باید پس از ساعت شروع باشد.";
    } else if (
      rows.some(
        (other) =>
          other.key < row.key &&
          other.weekday === row.weekday &&
          other.start_time < row.end_time &&
          row.start_time < other.end_time,
      )
    ) {
      errors[`start-${row.key}`] = "این بازه با بازه دیگر همین روز تداخل دارد.";
    }
  }
  return errors;
}

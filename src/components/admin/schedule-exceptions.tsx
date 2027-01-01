"use client";

import { useCallback, useState, type ReactNode } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm, type FieldErrors } from "@/components/auth/use-form";
import { DateField } from "@/components/scheduling/date-field";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Checkbox, TextField } from "@/components/ui/text-field";
import {
  addBlockedPeriod,
  addDateWindow,
  deleteBlockedPeriod,
  deleteDateWindow,
  listBlockedPeriods,
  listDateWindows,
  type ScheduledMethodId,
} from "@/lib/api/scheduling";
import { useApiData } from "@/lib/api/use-api-data";
import { formatTime, toPersianDigits } from "@/lib/format";
import { addDays, formatDay, tehranDay, tehranMoment } from "@/lib/jalali";
import { readText } from "@/lib/validation";
import { PanelStatus } from "./admin-panel";
import { TimeSelect } from "./time-select";

type Props = { method: ScheduledMethodId };

/** Days with their own hours instead of those of the week. */
export function DateWindows({ method }: Props) {
  const load = useCallback(() => listDateWindows(method), [method]);
  const { data, error, reload } = useApiData(load);
  // Empties the form after a change.
  const [version, setVersion] = useState(0);
  if (!data) return <PanelStatus error={error} />;

  return (
    <div className="grid gap-6">
      <DateWindowForm
        key={version}
        method={method}
        onChange={async () => {
          await reload();
          setVersion(version + 1);
        }}
      />
      <List
        items={data}
        empty="تاریخ ویژه‌ای ثبت نشده است."
        summary={({ date, start_time, end_time }) =>
          `${formatDay(date)}، ساعت ${toPersianDigits(start_time)} تا ${toPersianDigits(end_time)}`
        }
        remove={async (id) => {
          await deleteDateWindow(method, id);
          await reload();
        }}
      />
    </div>
  );
}

function DateWindowForm({
  method,
  onChange,
}: Props & { onChange: () => Promise<void> }) {
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      const errors: FieldErrors = {};
      if (!readText(form, "date")) errors.date = "تاریخ را انتخاب کنید.";
      if (readText(form, "end_time") <= readText(form, "start_time")) {
        errors.end_time = "ساعت پایان باید پس از ساعت شروع باشد.";
      }
      return errors;
    },
    async (form) => {
      await addDateWindow(method, {
        date: readText(form, "date"),
        start_time: readText(form, "start_time"),
        end_time: readText(form, "end_time"),
      });
      await onChange();
    },
  );

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-5"
    >
      <DateField label="تاریخ" name="date" error={errors.date} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TimeSelect
          label="از ساعت"
          name="start_time"
          defaultValue="09:00"
          error={errors.start_time}
        />
        <TimeSelect
          label="تا ساعت"
          name="end_time"
          defaultValue="13:00"
          error={errors.end_time}
        />
      </div>
      <FormFeedback {...feedback}>افزودن این تاریخ</FormFeedback>
    </form>
  );
}

/** Holidays and hours in which nobody can book. */
export function BlockedPeriods({ method }: Props) {
  const load = useCallback(() => listBlockedPeriods(method), [method]);
  const { data, error, reload } = useApiData(load);
  const [version, setVersion] = useState(0);
  if (!data) return <PanelStatus error={error} />;

  return (
    <div className="grid gap-6">
      <BlockForm
        key={version}
        method={method}
        onChange={async () => {
          await reload();
          setVersion(version + 1);
        }}
      />
      <List
        items={data}
        empty="بازه بسته‌ای ثبت نشده است."
        summary={(period) => (
          <>
            {formatPeriod(period.starts_at, period.ends_at)}
            {period.note && (
              <span className="block text-sm font-normal text-muted">
                {period.note}
              </span>
            )}
          </>
        )}
        remove={async (id) => {
          await deleteBlockedPeriod(method, id);
          await reload();
        }}
      />
    </div>
  );
}

function BlockForm({
  method,
  onChange,
}: Props & { onChange: () => Promise<void> }) {
  const [isWholeDay, setIsWholeDay] = useState(true);
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      const errors: FieldErrors = {};
      const first = readText(form, "first");
      const last = readText(form, "last") || first;
      if (!first) errors.first = "تاریخ را انتخاب کنید.";
      else if (last < first) errors.last = "این تاریخ پیش از تاریخ شروع است.";
      else if (!isWholeDay && !isInOrder(readPeriod(form, false))) {
        errors.end_time = "پایان بازه باید پس از شروع آن باشد.";
      }
      return errors;
    },
    async (form) => {
      await addBlockedPeriod(method, {
        ...readPeriod(form, isWholeDay),
        note: readText(form, "note"),
      });
      await onChange();
    },
  );

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-5"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <DateField label="از تاریخ" name="first" error={errors.first} />
        <DateField
          label="تا پایان تاریخ (برای بیش از یک روز)"
          name="last"
          error={errors.last}
        />
      </div>
      <Checkbox
        label="تمام روز"
        checked={isWholeDay}
        onChange={(event) => setIsWholeDay(event.target.checked)}
      />
      {!isWholeDay && (
        <div className="grid gap-5 sm:grid-cols-2">
          <TimeSelect label="از ساعت" name="start_time" defaultValue="09:00" />
          <TimeSelect
            label="تا ساعت"
            name="end_time"
            defaultValue="13:00"
            error={errors.end_time}
          />
        </div>
      )}
      <TextField
        label="یادداشت (اختیاری)"
        name="note"
        maxLength={200}
        hint="فقط در پنل دیده می‌شود."
        error={errors.note}
      />
      <FormFeedback {...feedback}>بستن این بازه</FormFeedback>
    </form>
  );
}

type Period = { starts_at: string; ends_at: string };

function readPeriod(form: FormData, isWholeDay: boolean): Period {
  const first = readText(form, "first");
  const last = readText(form, "last") || first;
  return isWholeDay
    ? {
        starts_at: tehranMoment(first, "00:00"),
        ends_at: tehranMoment(addDays(last, 1), "00:00"),
      }
    : {
        starts_at: tehranMoment(first, readText(form, "start_time")),
        ends_at: tehranMoment(last, readText(form, "end_time")),
      };
}

// Both have the same offset, so they compare as text.
const isInOrder = ({ starts_at, ends_at }: Period) => starts_at < ends_at;

function formatPeriod(startsAt: string, endsAt: string): string {
  const first = tehranDay(startsAt);
  const isWholeDays = [startsAt, endsAt].every(
    (moment) =>
      Date.parse(moment) ===
      Date.parse(tehranMoment(tehranDay(moment), "00:00")),
  );
  if (isWholeDays) {
    const last = addDays(tehranDay(endsAt), -1);
    return first === last
      ? `${formatDay(first)}، تمام روز`
      : `${formatDay(first)} تا پایان ${formatDay(last)}`;
  }
  const last = tehranDay(endsAt);
  return first === last
    ? `${formatDay(first)}، ساعت ${formatTime(startsAt)} تا ${formatTime(endsAt)}`
    : `${formatDay(first)} ساعت ${formatTime(startsAt)} تا ${formatDay(last)} ساعت ${formatTime(endsAt)}`;
}

function List<T extends { id: number }>({
  items,
  empty,
  summary,
  remove,
}: {
  items: T[];
  empty: string;
  summary: (item: T) => ReactNode;
  remove: (id: number) => Promise<void>;
}) {
  if (items.length === 0) return <p className="text-muted">{empty}</p>;

  return (
    <ul className="divide-y divide-line border-y border-line">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-center justify-between gap-4 py-4"
        >
          <p className="min-w-0 flex-1 basis-60 font-semibold break-words text-navy-950">
            {summary(item)}
          </p>
          <ConfirmAction
            label="حذف"
            question="این مورد حذف شود؟"
            hint="زمان‌های آزاد دوباره از روی برنامه هفتگی حساب می‌شوند."
            confirmLabel="بله، حذف شود"
            onConfirm={() => remove(item.id)}
          />
        </li>
      ))}
    </ul>
  );
}

"use client";

import { useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm, type FieldErrors } from "@/components/auth/use-form";
import { TextArea, TextField } from "@/components/ui/text-field";
import { updateSchedule, type ScheduleSettings } from "@/lib/api/scheduling";
import { formatNumber } from "@/lib/format";
import { parseInteger, readText, requireFields } from "@/lib/validation";

type NumberField = {
  name: Exclude<keyof ScheduleSettings, "method" | "default_location">;
  label: string;
  hint?: string;
  min: number;
  max: number;
  /** How many minutes one unit is, for values stored in minutes. */
  unit?: number;
};

const fields: NumberField[] = [
  { name: "duration_minutes", label: "مدت هر نوبت (دقیقه)", min: 5, max: 480 },
  {
    name: "gap_minutes",
    label: "فاصله بین نوبت‌ها (دقیقه)",
    min: 0,
    max: 240,
  },
  {
    name: "min_notice_minutes",
    label: "حداقل فاصله تا نوبت (ساعت)",
    hint: "متقاضی باید دست‌کم این‌قدر زودتر نوبت بگیرد.",
    min: 0,
    max: 720,
    unit: 60,
  },
  {
    name: "max_advance_days",
    label: "تا چند روز بعد نوبت داده شود",
    min: 1,
    max: 365,
  },
  {
    name: "hold_minutes",
    label: "مهلت پرداخت (دقیقه)",
    hint: "زمان انتخاب‌شده تا این مدت برای متقاضی نگه داشته می‌شود.",
    min: 5,
    max: 1440,
  },
  {
    name: "cancellation_notice_minutes",
    label: "مهلت لغو نوبت (ساعت)",
    hint: "متقاضی تا این‌قدر پیش از نوبت می‌تواند آن را لغو کند.",
    min: 0,
    max: 720,
    unit: 60,
  },
];

export function ScheduleSettingsForm({
  settings,
}: {
  settings: ScheduleSettings;
}) {
  const hasLocation = settings.method === "in_person";
  const [isSaved, setIsSaved] = useState(false);
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      setIsSaved(false);
      const errors: FieldErrors = {};
      for (const { name, min, max } of fields) {
        if (parseInteger(readText(form, name), min, max) === null) {
          errors[name] =
            `عددی از ${formatNumber(min)} تا ${formatNumber(max)} وارد کنید.`;
        }
      }
      // Both parts of the location, or none.
      return readText(form, "title") || readText(form, "address")
        ? { ...errors, ...requireFields(form, ["title", "address"]) }
        : errors;
    },
    async (form) => {
      const read = (name: NumberField["name"]) => {
        const {
          min,
          max,
          unit = 1,
        } = fields.find((field) => field.name === name)!;
        return (parseInteger(readText(form, name), min, max) ?? min) * unit;
      };
      const title = readText(form, "title");
      await updateSchedule(settings.method, {
        duration_minutes: read("duration_minutes"),
        gap_minutes: read("gap_minutes"),
        min_notice_minutes: read("min_notice_minutes"),
        max_advance_days: read("max_advance_days"),
        hold_minutes: read("hold_minutes"),
        cancellation_notice_minutes: read("cancellation_notice_minutes"),
        default_location: title
          ? { title, address: readText(form, "address") }
          : null,
      });
      setIsSaved(true);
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
        {fields.map(({ name, label, hint, unit = 1 }) => (
          <TextField
            key={name}
            label={label}
            name={name}
            inputMode="numeric"
            autoComplete="off"
            required
            defaultValue={String(Math.round(settings[name] / unit))}
            hint={hint}
            error={errors[name]}
          />
        ))}
      </div>
      {hasLocation && (
        <>
          <TextField
            label="نام مکان جلسه (اختیاری)"
            name="title"
            maxLength={150}
            defaultValue={settings.default_location?.title}
            hint="برای نوبت‌های تازه به‌کار می‌رود. اگر خالی باشد، مکان هر نوبت را جداگانه ثبت کنید."
            error={errors.title}
          />
          <TextArea
            label="نشانی (اختیاری)"
            name="address"
            rows={3}
            maxLength={500}
            defaultValue={settings.default_location?.address}
            error={errors.address}
          />
        </>
      )}
      <FormFeedback {...feedback}>ذخیره تنظیمات</FormFeedback>
      <p role="status" className="font-medium text-navy-900 empty:hidden">
        {isSaved && "تنظیمات ذخیره شد و برای نوبت‌های تازه اعمال می‌شود."}
      </p>
    </form>
  );
}

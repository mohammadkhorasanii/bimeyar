"use client";

import { useCallback, useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm } from "@/components/auth/use-form";
import { SlotPicker } from "@/components/scheduling/slot-picker";
import { Button } from "@/components/ui/button";
import { TextArea, TextField } from "@/components/ui/text-field";
import {
  listRescheduleSlots,
  reschedule,
  setLocation,
  type Appointment,
} from "@/lib/api/scheduling";
import { useSession } from "@/lib/session";
import { readText, requireFields } from "@/lib/validation";

type ActionProps = {
  appointment: Appointment;
  /** Reads the request again. */
  onChange: () => Promise<void>;
};

/** What staff can do with a confirmed appointment. */
export function AppointmentActions({ appointment, onChange }: ActionProps) {
  const session = useSession();
  const isAdmin =
    session.status === "signed_in" && session.user.roles.includes("admin");
  const [open, setOpen] = useState<"time" | "location" | null>(null);

  async function handleChange() {
    await onChange();
    setOpen(null);
  }

  return (
    <div className="mt-5 grid gap-5 border-t border-line pt-5">
      {open === "time" ? (
        <RescheduleForm appointment={appointment} onChange={handleChange} />
      ) : (
        <Button variant="outline" onClick={() => setOpen("time")}>
          تغییر زمان نوبت
        </Button>
      )}
      {isAdmin &&
        appointment.method === "in_person" &&
        (open === "location" ? (
          <LocationForm appointment={appointment} onChange={handleChange} />
        ) : (
          <Button variant="outline" onClick={() => setOpen("location")}>
            {appointment.location ? "تغییر مکان" : "ثبت مکان"}
          </Button>
        ))}
      {open && (
        <Button variant="outline" onClick={() => setOpen(null)}>
          انصراف
        </Button>
      )}
    </div>
  );
}

function RescheduleForm({ appointment: { id }, onChange }: ActionProps) {
  const loadSlots = useCallback(
    (from: string, to: string) => listRescheduleSlots(id, from, to),
    [id],
  );

  return (
    <SlotPicker
      loadSlots={loadSlots}
      submitLabel="ثبت زمان تازه"
      validate={(form) => requireFields(form, ["reason"])}
      onSubmit={async (startsAt, form) => {
        await reschedule(id, startsAt, readText(form, "reason"));
        await onChange();
      }}
    >
      {(errors) => (
        <TextArea
          label="دلیل تغییر"
          name="reason"
          rows={2}
          maxLength={1000}
          required
          hint="در سابقه نوبت ثبت می‌شود. متقاضی فقط از تغییر زمان باخبر می‌شود."
          error={errors.reason}
        />
      )}
    </SlotPicker>
  );
}

function LocationForm({ appointment, onChange }: ActionProps) {
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => requireFields(form, ["title", "address"]),
    async (form) => {
      await setLocation(appointment.id, {
        title: readText(form, "title"),
        address: readText(form, "address"),
      });
      await onChange();
    },
  );

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-4"
    >
      <TextField
        label="نام مکان"
        name="title"
        maxLength={150}
        required
        autoFocus
        defaultValue={appointment.location?.title}
        error={errors.title}
      />
      <TextArea
        label="نشانی"
        name="address"
        rows={3}
        maxLength={500}
        required
        defaultValue={appointment.location?.address}
        error={errors.address}
      />
      <FormFeedback {...feedback}>ثبت مکان</FormFeedback>
    </form>
  );
}

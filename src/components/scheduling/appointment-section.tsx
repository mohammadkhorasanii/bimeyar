"use client";

import { useCallback, useEffect } from "react";
import { ConfirmAction } from "@/components/ui/confirm-action";
import type { Consultation } from "@/lib/api/consultations";
import { listSlots, releaseSlot, selectSlot } from "@/lib/api/scheduling";
import { SlotPicker } from "./slot-picker";

/** What the client can do about the time of a request. */
export function AppointmentSection({
  consultation: { id, allowed_actions, appointment },
  onChange,
}: {
  consultation: Consultation;
  /** Reads the request again. */
  onChange: () => Promise<void>;
}) {
  const loadSlots = useCallback(
    (from: string, to: string) => listSlots(id, from, to),
    [id],
  );

  if (allowed_actions.includes("select_slot")) {
    return (
      <section className="border-t border-line pt-6">
        <h2 className="mb-1 text-lg font-bold text-navy-950">انتخاب زمان</h2>
        <p className="mb-5 text-muted">همه ساعت‌ها به وقت تهران است.</p>
        <SlotPicker
          loadSlots={loadSlots}
          submitLabel="انتخاب این زمان"
          onSubmit={async (startsAt) => {
            await selectSlot(id, startsAt);
            await onChange();
          }}
        />
      </section>
    );
  }
  if (allowed_actions.includes("release_slot")) {
    return (
      <section className="grid border-t border-line pt-6">
        {appointment?.hold_expires_at && (
          <WhenPassed moment={appointment.hold_expires_at} run={onChange} />
        )}
        <ConfirmAction
          label="تغییر زمان"
          question="این زمان آزاد شود؟"
          hint="پس از آن می‌توانید زمان دیگری انتخاب کنید. شاید کسی زودتر این زمان را بگیرد."
          confirmLabel="بله، آزاد شود"
          onConfirm={async () => {
            await releaseSlot(id);
            await onChange();
          }}
        />
      </section>
    );
  }
  return null;
}

/** Runs once when a moment of today has passed. */
function WhenPassed({ moment, run }: { moment: string; run: () => void }) {
  useEffect(() => {
    // A second later, so that the clock of the server has passed it too.
    const delay = Math.max(0, Date.parse(moment) - Date.now()) + 1000;
    const timer = setTimeout(run, delay);
    return () => clearTimeout(timer);
  }, [moment, run]);
  return null;
}

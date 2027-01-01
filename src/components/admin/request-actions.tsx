"use client";

import { useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm, type FieldErrors } from "@/components/auth/use-form";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { TextField } from "@/components/ui/text-field";
import {
  acceptConsultation,
  cancelAnyConsultation,
  completeConsultation,
  rejectConsultation,
  setConsultationPrice,
  startReview,
  type AdminConsultation,
} from "@/lib/api/admin";
import { formatNumber } from "@/lib/format";
import { useSession } from "@/lib/session";
import { parseToman } from "@/lib/validation";

type ActionProps = {
  consultation: AdminConsultation;
  onChange: (consultation: AdminConsultation) => void;
};

export function RequestActions({ consultation, onChange }: ActionProps) {
  const session = useSession();
  const isConsultant =
    session.status === "signed_in" && session.user.roles.includes("consultant");
  const { id, status } = consultation;

  // `allowed_actions` is about the client, whose limits staff do not have.
  if (["rejected", "cancelled", "completed"].includes(status)) {
    return <p>این درخواست بسته شده است.</p>;
  }
  if (consultation.payment?.status === "under_review") {
    return (
      <p>
        رسید پرداخت در انتظار بررسی مدیر است. تا آن زمان لغو درخواست ممکن نیست.
      </p>
    );
  }

  return (
    <div className="grid gap-5">
      {isConsultant ? (
        <ConsultantStep consultation={consultation} onChange={onChange} />
      ) : (
        <p className="text-muted">
          {status === "active"
            ? "این مشاوره فعال است. پایان آن را مشاور ثبت می‌کند."
            : "بررسی و تعیین هزینه با مشاور است."}
        </p>
      )}
      {isConsultant && status === "under_review" && (
        <ConfirmAction
          label="رد درخواست"
          question="این درخواست رد شود؟"
          reasonLabel="دلیل رد"
          hint="متقاضی این متن را می‌بیند. درخواست ردشده دوباره باز نمی‌شود."
          confirmLabel="بله، رد شود"
          isReasonRequired
          onConfirm={async (reason) =>
            onChange(await rejectConsultation(id, reason))
          }
        />
      )}
      <div className="grid border-t border-line pt-5">
        <ConfirmAction
          label="لغو درخواست"
          question="این درخواست لغو شود؟"
          reasonLabel="دلیل لغو"
          hint={
            consultation.payment?.status === "confirmed"
              ? "متقاضی این متن را می‌بیند. چون هزینه پرداخت شده است، یک بازپرداخت هم ساخته می‌شود."
              : "متقاضی این متن را می‌بیند. درخواست لغوشده دوباره باز نمی‌شود."
          }
          confirmLabel="بله، لغو شود"
          isReasonRequired
          onConfirm={async (reason) =>
            onChange(await cancelAnyConsultation(id, reason))
          }
        />
      </div>
    </div>
  );
}

function ConsultantStep({ consultation, onChange }: ActionProps) {
  const { id, status } = consultation;

  if (status === "pending_review") {
    return (
      <Step
        label="شروع بررسی"
        onConfirm={async () => onChange(await startReview(id))}
      />
    );
  }
  if (status === "under_review") {
    return (
      <Step
        label="پذیرش درخواست"
        onConfirm={async () => onChange(await acceptConsultation(id))}
      />
    );
  }
  if (status === "active") {
    return (
      <ConfirmAction
        label="پایان مشاوره"
        question="پایان این مشاوره ثبت شود؟"
        hint={
          consultation.conversation_id
            ? "گفت‌وگو بسته می‌شود و فقط سابقه آن می‌ماند. مشاوره دوباره فعال نمی‌شود."
            : "پس از آن مشاوره دوباره فعال نمی‌شود."
        }
        confirmLabel="بله، پایان یافت"
        onConfirm={async () => onChange(await completeConsultation(id))}
      />
    );
  }
  if (consultation.payment) {
    return <p>پرداخت شروع شده است و هزینه دیگر تغییر نمی‌کند.</p>;
  }
  return <PriceForm consultation={consultation} onChange={onChange} />;
}

function Step({
  label,
  onConfirm,
}: {
  label: string;
  onConfirm: () => Promise<void>;
}) {
  const { formRef, handleSubmit, isPending, message } = useForm(
    () => ({}),
    onConfirm,
  );

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="grid gap-3">
      <FormFeedback isPending={isPending} message={message}>
        {label}
      </FormFeedback>
    </form>
  );
}

function PriceForm({ consultation, onChange }: ActionProps) {
  const current = consultation.amount_rial;
  const [amount, setAmount] = useState<number | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      const errors: FieldErrors = {};
      setIsSaved(false);
      if (parseToman(String(form.get("amount_rial"))) === null) {
        errors.amount_rial = "مبلغ را به تومان و با عدد وارد کنید.";
      }
      return errors;
    },
    async (form) => {
      const toman = parseToman(String(form.get("amount_rial"))) ?? 0;
      onChange(await setConsultationPrice(consultation.id, toman * 10));
      setIsSaved(true);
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
        label="هزینه مشاوره به تومان"
        name="amount_rial"
        inputMode="numeric"
        autoComplete="off"
        required
        defaultValue={current === null ? undefined : String(current / 10)}
        onChange={(event) => setAmount(parseToman(event.target.value))}
        hint={
          amount === null
            ? "نمونه: ۵۰۰۰۰۰"
            : `متقاضی این مبلغ را می‌بیند: ${formatNumber(amount)} تومان`
        }
        error={errors.amount_rial}
      />
      <FormFeedback {...feedback}>
        {current === null ? "اعلام هزینه" : "اصلاح هزینه"}
      </FormFeedback>
      <p role="status" className="font-medium text-navy-900 empty:hidden">
        {isSaved && "هزینه ثبت شد."}
      </p>
    </form>
  );
}

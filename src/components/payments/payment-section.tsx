"use client";

import { useCallback } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm } from "@/components/auth/use-form";
import type { Consultation } from "@/lib/api/consultations";
import {
  getPaymentOptions,
  startPayment,
  type Payment,
  type PaymentMethod,
} from "@/lib/api/payments";
import { useApiData } from "@/lib/api/use-api-data";
import { formatToman } from "@/lib/format";
import { paymentMethodLabels } from "@/lib/payments";
import { BankCard } from "./bank-card";
import { ReceiptForm } from "./receipt-form";

type SectionProps = {
  consultation: Consultation;
  /** Reads the request again. */
  onChange: () => Promise<void>;
};

/** How the client pays for a request. */
export function PaymentSection({ consultation, onChange }: SectionProps) {
  const { id, allowed_actions, payment } = consultation;
  const canPay = allowed_actions.includes("pay");
  const canSendReceipt = allowed_actions.includes("upload_receipt");
  if (!canPay && !canSendReceipt) return null;

  return (
    <section className="border-t border-line pt-6">
      <h2 className="mb-3 text-lg font-bold text-navy-950">پرداخت</h2>
      {canPay && <Methods consultationId={id} onChange={onChange} />}
      {canSendReceipt && payment?.bank_transfer && (
        <Transfer payment={payment} onChange={onChange} />
      )}
    </section>
  );
}

function Methods({
  consultationId,
  onChange,
}: {
  consultationId: string;
  onChange: () => Promise<void>;
}) {
  const load = useCallback(
    () => getPaymentOptions(consultationId),
    [consultationId],
  );
  const { data, error } = useApiData(load);

  if (error) return <p role="alert">{error.message}</p>;
  if (!data) return <p role="status">در حال بارگذاری…</p>;
  if (data.methods.length === 0) {
    return <p>هنوز روشی برای پرداخت در سایت فعال نشده است.</p>;
  }
  return (
    <div className="grid gap-4">
      <p>
        مبلغ قابل پرداخت{" "}
        <strong className="text-navy-950">
          {formatToman(data.amount_rial)}
        </strong>{" "}
        است. روش پرداخت را انتخاب کنید:
      </p>
      {data.methods.map((method) => (
        <StartForm
          key={method}
          method={method}
          onStart={async () => {
            await startPayment(consultationId, method);
            await onChange();
          }}
        />
      ))}
    </div>
  );
}

function StartForm({
  method,
  onStart,
}: {
  method: PaymentMethod;
  onStart: () => Promise<void>;
}) {
  const { formRef, handleSubmit, isPending, message } = useForm(
    () => ({}),
    onStart,
  );

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="grid gap-3">
      <FormFeedback isPending={isPending} message={message}>
        {paymentMethodLabels[method]}
      </FormFeedback>
    </form>
  );
}

function Transfer({
  payment,
  onChange,
}: {
  payment: Payment;
  onChange: () => Promise<void>;
}) {
  // The newest receipt comes first.
  const rejectionReason =
    payment.status === "rejected" && payment.receipts[0]?.rejection_reason;

  return (
    <div className="grid gap-5">
      {rejectionReason && (
        <p className="rounded-md bg-navy-50 p-4 break-words whitespace-pre-line">
          <span className="font-semibold text-navy-950">دلیل رد رسید: </span>
          {rejectionReason}
        </p>
      )}
      <p>
        مبلغ دقیق{" "}
        <strong className="text-navy-950">
          {formatToman(payment.amount_rial)}
        </strong>{" "}
        را به کارت زیر واریز کنید و تصویر رسید را بفرستید. پرداخت پس از بررسی
        واریز توسط مدیر تأیید می‌شود.
      </p>
      {payment.bank_transfer && <BankCard card={payment.bank_transfer} />}
      <ReceiptForm paymentId={payment.id} onSent={onChange} />
    </div>
  );
}

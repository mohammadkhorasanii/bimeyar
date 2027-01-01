"use client";

import { useCallback, useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm } from "@/components/auth/use-form";
import { Button } from "@/components/ui/button";
import { SelectField, TextArea, TextField } from "@/components/ui/text-field";
import { Detail } from "@/components/consultations/request-overview";
import type { Consultation } from "@/lib/api/consultations";
import {
  listRefunds,
  requestRefund,
  setRefundDestination,
  type Refund,
  type RefundDestination,
} from "@/lib/api/payments";
import { useApiData } from "@/lib/api/use-api-data";
import { formatJalaliDate, formatToman } from "@/lib/format";
import { refundStatusLabels } from "@/lib/payments";
import {
  compactAccountNumber,
  isCardNumber,
  isIban,
  readText,
  requireFields,
} from "@/lib/validation";

type RefundSectionProps = {
  consultation: Consultation;
  /** Reads the request again. */
  onChange: () => Promise<void>;
};

/** The refunds of a request that was paid for and then ended. */
export function RefundSection({ consultation, onChange }: RefundSectionProps) {
  const { id, payment, allowed_actions } = consultation;
  const load = useCallback(
    async () =>
      (await listRefunds()).results.filter(
        (refund) => refund.consultation_id === id,
      ),
    [id],
  );
  const { data, error, reload } = useApiData(load);
  const [isOpen, setIsOpen] = useState(false);

  if (error) return <p role="alert">{error.message}</p>;
  if (!data || !payment) return null;

  const canRequest = allowed_actions.includes("request_refund");
  if (data.length === 0 && !canRequest) return null;

  async function handleChange() {
    await Promise.all([reload(), onChange()]);
    setIsOpen(false);
  }

  return (
    <section className="grid gap-5 border-t border-line pt-6">
      <h2 className="text-lg font-bold text-navy-950">بازپرداخت</h2>
      {data.map((refund) => (
        <Item key={refund.id} refund={refund} onChange={handleChange} />
      ))}
      {canRequest &&
        (isOpen ? (
          <DestinationForm
            submitLabel="ثبت درخواست بازپرداخت"
            hasReason
            onSubmit={async (destination, reason) => {
              await requestRefund({
                payment_id: payment.id,
                reason,
                destination,
              });
              await handleChange();
            }}
            onClose={() => setIsOpen(false)}
          />
        ) : (
          <Button variant="outline" onClick={() => setIsOpen(true)}>
            درخواست بازپرداخت
          </Button>
        ))}
    </section>
  );
}

function Item({
  refund,
  onChange,
}: {
  refund: Refund;
  onChange: () => Promise<void>;
}) {
  return (
    <div className="grid gap-5">
      <dl className="grid gap-4 rounded-md bg-navy-50 p-4 sm:grid-cols-2">
        <Detail label="وضعیت">{refundStatusLabels[refund.status]}</Detail>
        <Detail label="تاریخ">{formatJalaliDate(refund.created_at)}</Detail>
        {refund.destination_masked && (
          <Detail label="حساب مقصد">
            <bdi dir="ltr">{refund.destination_masked}</bdi>
          </Detail>
        )}
        {refund.approved_amount_rial && (
          <Detail label="مبلغ تأییدشده">
            {formatToman(refund.approved_amount_rial)}
          </Detail>
        )}
        {refund.decision_note && (
          <Detail label="توضیح مدیر">{refund.decision_note}</Detail>
        )}
        {refund.tracking_code && (
          <Detail label="کد پیگیری واریز">
            <bdi>{refund.tracking_code}</bdi>
          </Detail>
        )}
      </dl>
      {refund.status === "awaiting_destination" && (
        <>
          <p>مشاوره از سوی ما لغو شد. برای بازگشت وجه، حساب خود را ثبت کنید.</p>
          <DestinationForm
            submitLabel="ثبت حساب"
            onSubmit={async (destination) => {
              await setRefundDestination(refund.id, destination);
              await onChange();
            }}
          />
        </>
      )}
    </div>
  );
}

function DestinationForm({
  submitLabel,
  hasReason = false,
  onSubmit,
  onClose,
}: {
  submitLabel: string;
  hasReason?: boolean;
  onSubmit: (destination: RefundDestination, reason: string) => Promise<void>;
  onClose?: () => void;
}) {
  const [type, setType] = useState<RefundDestination["type"]>("card");
  const isCard = type === "card";
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      const number = readText(form, "number");
      const errors = requireFields(form, [
        ...(hasReason ? ["reason"] : []),
        "number",
        "account_holder",
      ]);
      if (number && !(isCard ? isCardNumber(number) : isIban(number))) {
        errors.number = isCard
          ? "شماره کارت درست نیست. ۱۶ رقم روی کارت را وارد کنید."
          : "شماره شبا درست نیست. IR و ۲۴ رقم پس از آن را وارد کنید.";
      }
      return errors;
    },
    (form) =>
      onSubmit(
        {
          type,
          number: compactAccountNumber(readText(form, "number")),
          account_holder: readText(form, "account_holder"),
        },
        readText(form, "reason"),
      ),
  );

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-4"
    >
      {hasReason && (
        <TextArea
          label="دلیل درخواست"
          name="reason"
          rows={3}
          maxLength={1000}
          required
          autoFocus
          hint="مدیر درخواست را بررسی می‌کند و ممکن است همه یا بخشی از مبلغ را بازگرداند."
          error={errors.reason}
        />
      )}
      <SelectField
        label="نوع حساب"
        value={type}
        onChange={(event) =>
          setType(event.target.value as RefundDestination["type"])
        }
      >
        <option value="card">شماره کارت</option>
        <option value="iban">شماره شبا</option>
      </SelectField>
      <TextField
        label={isCard ? "شماره کارت" : "شماره شبا"}
        name="number"
        dir="ltr"
        inputMode={isCard ? "numeric" : "text"}
        autoComplete="off"
        maxLength={50}
        required
        hint="این شماره رمزنگاری‌شده نگه‌داری می‌شود."
        error={errors.number}
      />
      <TextField
        label="نام صاحب حساب"
        name="account_holder"
        autoComplete="name"
        maxLength={150}
        required
        error={errors.account_holder}
      />
      <FormFeedback {...feedback}>{submitLabel}</FormFeedback>
      {onClose && (
        <Button variant="outline" onClick={onClose}>
          انصراف
        </Button>
      )}
    </form>
  );
}

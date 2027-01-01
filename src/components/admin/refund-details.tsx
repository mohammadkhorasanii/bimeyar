"use client";

import Link from "next/link";
import { use, useCallback } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm } from "@/components/auth/use-form";
import { Detail } from "@/components/consultations/request-overview";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { TextArea, TextField } from "@/components/ui/text-field";
import {
  approveRefund,
  getAnyRefund,
  markRefundPaid,
  rejectRefund,
  type AdminRefund,
} from "@/lib/api/payments";
import { useApiData } from "@/lib/api/use-api-data";
import { formatJalaliDateTime, formatToman } from "@/lib/format";
import { formatAccountNumber, refundStatusLabels } from "@/lib/payments";
import { parseToman, readText, requireFields } from "@/lib/validation";
import { Panel, PanelStatus } from "./admin-panel";

export function RefundDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const load = useCallback(() => getAnyRefund(id), [id]);
  const { data, error, setData } = useApiData(load);

  if (!data) return <PanelStatus error={error} />;
  const { destination } = data;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
      <Panel>
        <dl className="grid gap-5 sm:grid-cols-2">
          <Detail label="وضعیت">{refundStatusLabels[data.status]}</Detail>
          <Detail label="متقاضی">
            <bdi>{data.client_name}</bdi>
          </Detail>
          <Detail label="قابل بازگشت">
            {formatToman(data.refundable_amount_rial)}
          </Detail>
          {data.approved_amount_rial && (
            <Detail label="مبلغ تأییدشده">
              {formatToman(data.approved_amount_rial)}
            </Detail>
          )}
          {destination && (
            <>
              <Detail
                label={destination.type === "card" ? "شماره کارت" : "شماره شبا"}
              >
                <bdi dir="ltr">{formatAccountNumber(destination.number)}</bdi>
              </Detail>
              <Detail label="صاحب حساب">
                <bdi>{destination.account_holder}</bdi>
              </Detail>
            </>
          )}
          <Detail label="تاریخ درخواست">
            {formatJalaliDateTime(data.created_at)}
          </Detail>
          {data.tracking_code && (
            <Detail label="کد پیگیری واریز">
              <bdi>{data.tracking_code}</bdi>
            </Detail>
          )}
        </dl>
        <h2 className="mt-8 font-bold text-navy-950">دلیل</h2>
        <p className="mt-2 break-words whitespace-pre-line">{data.reason}</p>
        {data.decision_note && (
          <>
            <h2 className="mt-6 font-bold text-navy-950">توضیح مدیر</h2>
            <p className="mt-2 break-words whitespace-pre-line">
              {data.decision_note}
            </p>
          </>
        )}
        <Link
          href={`/admin/requests/${data.consultation_id}`}
          className="mt-6 inline-block font-semibold text-navy-800 underline underline-offset-4"
        >
          دیدن درخواست مشاوره
        </Link>
      </Panel>
      <div className="-order-1 xl:order-none">
        <Panel>
          <h2 className="mb-4 text-lg font-bold text-navy-950">مرحله بعد</h2>
          <NextStep refund={data} onChange={setData} />
        </Panel>
      </div>
    </div>
  );
}

type StepProps = {
  refund: AdminRefund;
  onChange: (refund: AdminRefund) => void;
};

function NextStep({ refund, onChange }: StepProps) {
  switch (refund.status) {
    case "awaiting_destination":
      return <p>متقاضی باید حساب خود را ثبت کند.</p>;
    case "pending_review":
      return (
        <div className="grid gap-5">
          <ApproveForm refund={refund} onChange={onChange} />
          <ConfirmAction
            label="رد بازپرداخت"
            question="این بازپرداخت رد شود؟"
            reasonLabel="دلیل رد"
            hint="متقاضی این متن را می‌بیند."
            confirmLabel="بله، رد شود"
            isReasonRequired
            onConfirm={async (reason) =>
              onChange(await rejectRefund(refund.id, reason))
            }
          />
        </div>
      );
    case "approved":
      return <PaidForm refund={refund} onChange={onChange} />;
    default:
      return <p>این بازپرداخت بسته شده است.</p>;
  }
}

function ApproveForm({ refund, onChange }: StepProps) {
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      const errors: Record<string, string> = {};
      const toman = parseToman(readText(form, "amount_rial"));
      if (toman === null) {
        errors.amount_rial = "مبلغ را به تومان و با عدد وارد کنید.";
      } else if (toman * 10 > refund.refundable_amount_rial) {
        errors.amount_rial = `مبلغ نباید بیشتر از ${formatToman(refund.refundable_amount_rial)} باشد.`;
      }
      return errors;
    },
    async (form) => {
      const toman = parseToman(readText(form, "amount_rial")) ?? 0;
      onChange(
        await approveRefund(refund.id, toman * 10, readText(form, "note")),
      );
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
        label="مبلغ بازپرداخت به تومان"
        name="amount_rial"
        inputMode="numeric"
        autoComplete="off"
        required
        defaultValue={String(refund.refundable_amount_rial / 10)}
        error={errors.amount_rial}
      />
      <TextArea
        label="توضیح (اختیاری)"
        name="note"
        rows={3}
        maxLength={1000}
        hint="متقاضی این متن را می‌بیند."
      />
      <FormFeedback {...feedback}>تأیید بازپرداخت</FormFeedback>
    </form>
  );
}

function PaidForm({ refund, onChange }: StepProps) {
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => requireFields(form, ["tracking_code"]),
    async (form) =>
      onChange(
        await markRefundPaid(refund.id, readText(form, "tracking_code")),
      ),
  );

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-4"
    >
      <p>
        مبلغ تأییدشده را خودتان به حساب متقاضی واریز کنید و سپس کد پیگیری را
        اینجا بنویسید. سایت پولی جابه‌جا نمی‌کند.
      </p>
      <TextField
        label="کد پیگیری واریز"
        name="tracking_code"
        autoComplete="off"
        maxLength={100}
        required
        error={errors.tracking_code}
      />
      <FormFeedback {...feedback}>واریز انجام شد</FormFeedback>
    </form>
  );
}

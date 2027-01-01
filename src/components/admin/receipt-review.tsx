"use client";

import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm } from "@/components/auth/use-form";
import { FileList } from "@/components/files/file-list";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Checkbox, TextField } from "@/components/ui/text-field";
import {
  approveReceipt,
  rejectReceipt,
  type Payment,
} from "@/lib/api/payments";
import { formatToman } from "@/lib/format";
import { readText, requireFields } from "@/lib/validation";

/** Where an admin decides about the receipt that a payment waits for. */
export function ReceiptReview({
  payment,
  onChange,
}: {
  payment: Payment;
  onChange: () => Promise<void>;
}) {
  const receipt = payment.receipts.find(
    ({ status }) => status === "pending_review",
  );
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      const errors = requireFields(form, ["bank_reference"]);
      if (!form.get("deposit_verified")) {
        errors.deposit_verified =
          "پیش از تأیید، واریز را در حساب بانکی ببینید.";
      }
      return errors;
    },
    async (form) => {
      if (!receipt) return;
      await approveReceipt(receipt.id, readText(form, "bank_reference"));
      await onChange();
    },
  );
  if (!receipt) return null;

  return (
    <div className="grid gap-5">
      <p>
        واریز{" "}
        <strong className="text-navy-950">
          {formatToman(payment.amount_rial)}
        </strong>{" "}
        {payment.bank_transfer && (
          <>
            به کارت{" "}
            <bdi dir="ltr">
              {payment.bank_transfer.card_number.slice(-4)}
            </bdi>{" "}
          </>
        )}
        را در حساب بانکی بررسی کنید. تصویر رسید به‌تنهایی مدرک واریز نیست.
      </p>
      <FileList files={[receipt.file]} />
      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className="grid gap-4"
      >
        <TextField
          label="شماره پیگیری واریز"
          name="bank_reference"
          autoComplete="off"
          maxLength={100}
          required
          hint="همان شماره‌ای که در گردش حساب بانکی می‌بینید."
          error={errors.bank_reference}
        />
        <div>
          <Checkbox
            label="این واریز را در حساب بانکی دیدم."
            name="deposit_verified"
          />
          <p role="alert" className="mt-1 text-sm text-red-700 empty:hidden">
            {errors.deposit_verified}
          </p>
        </div>
        <FormFeedback {...feedback}>تأیید پرداخت</FormFeedback>
      </form>
      <ConfirmAction
        label="رد رسید"
        question="این رسید رد شود؟"
        reasonLabel="دلیل رد"
        hint="متقاضی این متن را می‌بیند و می‌تواند رسید دیگری بفرستد."
        confirmLabel="بله، رد شود"
        isReasonRequired
        onConfirm={async (reason) => {
          await rejectReceipt(receipt.id, reason);
          await onChange();
        }}
      />
    </div>
  );
}

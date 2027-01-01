"use client";

import { useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm } from "@/components/auth/use-form";
import { TextField } from "@/components/ui/text-field";
import {
  getPaymentSettings,
  updatePaymentSettings,
  type BankTransferDetails,
} from "@/lib/api/payments";
import { useApiData } from "@/lib/api/use-api-data";
import { formatAccountNumber } from "@/lib/payments";
import {
  compactAccountNumber,
  isCardNumber,
  readText,
  requireFields,
} from "@/lib/validation";
import { Panel, PanelStatus } from "./admin-panel";

export function PaymentSettings() {
  const { data, error } = useApiData(getPaymentSettings);

  return (
    <Panel>
      <h2 className="text-lg font-bold text-navy-950">کارت به کارت</h2>
      <p className="mt-1 mb-5 text-muted">
        متقاضی وجه را به این کارت واریز می‌کند. تا وقتی مشخصات آن ثبت نشود،
        پرداختی در سایت ممکن نیست.
      </p>
      {data ? (
        <BankTransferForm card={data.bank_transfer} />
      ) : (
        <PanelStatus error={error} />
      )}
    </Panel>
  );
}

function BankTransferForm({ card }: { card: BankTransferDetails | null }) {
  const [isSaved, setIsSaved] = useState(false);
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      setIsSaved(false);
      const errors = requireFields(form, [
        "card_number",
        "account_holder",
        "bank_name",
      ]);
      if (!errors.card_number && !isCardNumber(readText(form, "card_number"))) {
        errors.card_number =
          "شماره کارت درست نیست. ۱۶ رقم آن را دوباره ببینید.";
      }
      return errors;
    },
    async (form) => {
      await updatePaymentSettings({
        card_number: compactAccountNumber(readText(form, "card_number")),
        account_holder: readText(form, "account_holder"),
        bank_name: readText(form, "bank_name"),
      });
      setIsSaved(true);
    },
  );

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="grid max-w-xl gap-5"
    >
      <TextField
        label="شماره کارت"
        name="card_number"
        dir="ltr"
        inputMode="numeric"
        autoComplete="off"
        maxLength={30}
        required
        defaultValue={card ? formatAccountNumber(card.card_number) : undefined}
        error={errors.card_number}
      />
      <TextField
        label="نام صاحب حساب"
        name="account_holder"
        autoComplete="off"
        maxLength={150}
        required
        defaultValue={card?.account_holder}
        hint="همان نامی که هنگام واریز نمایش داده می‌شود."
        error={errors.account_holder}
      />
      <TextField
        label="نام بانک"
        name="bank_name"
        autoComplete="off"
        maxLength={50}
        required
        defaultValue={card?.bank_name}
        hint="بدون کلمه «بانک»، مانند: ملت"
        error={errors.bank_name}
      />
      <FormFeedback {...feedback}>ذخیره مشخصات</FormFeedback>
      <p role="status" className="font-medium text-navy-900 empty:hidden">
        {isSaved &&
          "ذخیره شد. پرداخت‌هایی که پیش‌تر شروع شده‌اند کارت قبلی را نشان می‌دهند."}
      </p>
    </form>
  );
}

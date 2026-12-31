"use client";

import { useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm, type FieldErrors } from "@/components/auth/use-form";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/text-field";

type ConfirmActionProps = {
  /** Text of the button that opens the form. */
  label: string;
  question: string;
  /** Asks for a reason when set. */
  reasonLabel?: string;
  hint: string;
  confirmLabel: string;
  isReasonRequired?: boolean;
  onConfirm: (reason: string) => Promise<void>;
};

/** A button for an important decision, which asks for confirmation. */
export function ConfirmAction(props: ConfirmActionProps) {
  const [isOpen, setIsOpen] = useState(false);

  return isOpen ? (
    <ConfirmForm {...props} onClose={() => setIsOpen(false)} />
  ) : (
    <Button variant="outline" onClick={() => setIsOpen(true)}>
      {props.label}
    </Button>
  );
}

function ConfirmForm({
  question,
  reasonLabel,
  hint,
  confirmLabel,
  isReasonRequired = false,
  onConfirm,
  onClose,
}: ConfirmActionProps & { onClose: () => void }) {
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      const errors: FieldErrors = {};
      if (isReasonRequired && !readReason(form)) {
        errors.reason = "دلیل را بنویسید.";
      }
      return errors;
    },
    (form) => onConfirm(readReason(form)),
  );

  return (
    <form
      ref={formRef}
      method="post"
      noValidate
      onSubmit={handleSubmit}
      className="grid w-full gap-4"
    >
      <h2 className="font-bold text-navy-950">{question}</h2>
      {reasonLabel ? (
        <TextArea
          label={reasonLabel}
          name="reason"
          rows={3}
          maxLength={1000}
          required={isReasonRequired}
          autoFocus
          hint={hint}
          error={errors.reason}
        />
      ) : (
        <p>{hint}</p>
      )}
      <FormFeedback {...feedback}>{confirmLabel}</FormFeedback>
      <Button variant="outline" autoFocus={!reasonLabel} onClick={onClose}>
        انصراف
      </Button>
    </form>
  );
}

function readReason(form: FormData): string {
  return String(form.get("reason") ?? "").trim();
}

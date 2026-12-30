"use client";

import { useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm, type FieldErrors } from "@/components/auth/use-form";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/text-field";

type ReasonActionProps = {
  /** Text of the button that opens the form. */
  label: string;
  question: string;
  reasonLabel: string;
  hint: string;
  confirmLabel: string;
  isReasonRequired?: boolean;
  onConfirm: (reason: string) => Promise<void>;
};

/** A button for a final decision, which asks for a reason and confirmation. */
export function ReasonAction(props: ReasonActionProps) {
  const [isOpen, setIsOpen] = useState(false);

  return isOpen ? (
    <ReasonForm {...props} onClose={() => setIsOpen(false)} />
  ) : (
    <Button variant="outline" onClick={() => setIsOpen(true)}>
      {props.label}
    </Button>
  );
}

function ReasonForm({
  question,
  reasonLabel,
  hint,
  confirmLabel,
  isReasonRequired = false,
  onConfirm,
  onClose,
}: ReasonActionProps & { onClose: () => void }) {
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
      <FormFeedback {...feedback}>{confirmLabel}</FormFeedback>
      <Button variant="outline" onClick={onClose}>
        انصراف
      </Button>
    </form>
  );
}

function readReason(form: FormData): string {
  return String(form.get("reason") ?? "").trim();
}

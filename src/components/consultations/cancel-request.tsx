"use client";

import { useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm } from "@/components/auth/use-form";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/text-field";
import { cancelConsultation, type Consultation } from "@/lib/api/consultations";

type CancelRequestProps = {
  id: string;
  onCancelled: (consultation: Consultation) => void;
};

export function CancelRequest(props: CancelRequestProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className="border-t border-line pt-6">
      {isOpen ? (
        <CancelForm {...props} onClose={() => setIsOpen(false)} />
      ) : (
        <Button variant="outline" onClick={() => setIsOpen(true)}>
          لغو درخواست
        </Button>
      )}
    </section>
  );
}

function CancelForm({
  id,
  onCancelled,
  onClose,
}: CancelRequestProps & { onClose: () => void }) {
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    () => ({}),
    async (form) =>
      onCancelled(
        await cancelConsultation(id, String(form.get("reason")).trim()),
      ),
  );

  return (
    <form
      ref={formRef}
      method="post"
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-4"
    >
      <h2 className="font-bold text-navy-950">این درخواست لغو شود؟</h2>
      <TextArea
        label="دلیل لغو (اختیاری)"
        name="reason"
        rows={3}
        maxLength={1000}
        autoFocus
        hint="درخواست لغوشده دوباره فعال نمی‌شود، ولی می‌توانید درخواست تازه ثبت کنید."
        error={errors.reason}
      />
      <FormFeedback {...feedback}>بله، لغو شود</FormFeedback>
      <Button variant="outline" onClick={onClose}>
        انصراف
      </Button>
    </form>
  );
}

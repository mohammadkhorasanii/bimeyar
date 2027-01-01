"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm, type FieldErrors } from "@/components/auth/use-form";
import {
  findFileProblem,
  IMAGE_TYPES,
} from "@/components/files/find-file-problem";
import { UploadProgress } from "@/components/files/upload-progress";
import { Button } from "@/components/ui/button";
import { uploadFile } from "@/lib/api/files";
import { submitReceipt } from "@/lib/api/payments";

export function ReceiptForm({
  paymentId,
  onSent,
}: {
  paymentId: string;
  onSent: () => Promise<void>;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [progress, setProgress] = useState(0);
  const aborterRef = useRef<AbortController>(null);
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      const errors: FieldErrors = {};
      const file = form.get("receipt") as File;
      const problem = file.name
        ? findFileProblem(file, IMAGE_TYPES)
        : "تصویر رسید را انتخاب کنید.";
      if (problem) errors.receipt = problem;
      return errors;
    },
    async (form) => {
      const aborter = new AbortController();
      aborterRef.current = aborter;
      setProgress(0);
      const file = await uploadFile(
        form.get("receipt") as File,
        "receipt",
        setProgress,
        aborter.signal,
      );
      await submitReceipt(paymentId, file.id);
      await onSent();
    },
  );

  useEffect(() => () => aborterRef.current?.abort(), []);

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      onReset={() => setFileName("")}
      className="grid gap-4"
    >
      <div role="group" aria-labelledby={`${id}-label`}>
        <p id={`${id}-label`} className="mb-1 font-semibold text-navy-950">
          تصویر رسید
        </p>
        <p id={`${id}-hint`} className="mb-3 text-sm text-muted">
          JPG یا PNG، حداکثر ۱۰ مگابایت. فقط شما و مدیر سایت آن را می‌بینید.
        </p>
        <input
          ref={inputRef}
          type="file"
          name="receipt"
          hidden
          accept={IMAGE_TYPES.join(",")}
          onChange={(event) => setFileName(event.target.files?.[0]?.name ?? "")}
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button
            variant="outline"
            aria-describedby={`${id}-hint`}
            onClick={() => inputRef.current?.click()}
          >
            انتخاب تصویر
          </Button>
          <p role="status" className="min-w-0 break-words">
            <bdi>{fileName}</bdi>
          </p>
        </div>
        <p role="alert" className="mt-2 text-sm text-red-700 empty:hidden">
          {errors.receipt}
        </p>
      </div>
      {feedback.isPending && <UploadProgress name="رسید" value={progress} />}
      <FormFeedback {...feedback}>ارسال رسید</FormFeedback>
    </form>
  );
}

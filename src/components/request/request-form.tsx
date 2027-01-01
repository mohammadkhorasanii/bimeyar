"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm, type FieldErrors } from "@/components/auth/use-form";
import { setReturnPath } from "@/components/auth/use-redirect";
import { FilePicker } from "@/components/files/file-picker";
import { MAX_FILES, useUploads } from "@/components/files/use-uploads";
import { ButtonLink } from "@/components/ui/button-link";
import { TextArea, TextField } from "@/components/ui/text-field";
import { createConsultation } from "@/lib/api/consultations";
import type { ConsultationMethodId } from "@/lib/consultations";
import { isStaff, useSession } from "@/lib/session";

const applicantTypes = [
  { value: "individual", label: "شخص حقیقی" },
  { value: "company", label: "شرکت یا کارگاه" },
] as const;

export function RequestForm({ method }: { method: ConsultationMethodId }) {
  const session = useSession();
  const isSignedIn = session.status === "signed_in";

  // The visit that login should return to is over once the form is shown.
  useEffect(() => {
    if (isSignedIn) setReturnPath(null);
  }, [isSignedIn]);

  if (session.status === "loading") {
    return <p role="status">در حال بارگذاری…</p>;
  }
  if (session.status === "unavailable") {
    return (
      <p role="alert">ارتباط با سرور برقرار نشد. کمی بعد صفحه را تازه کنید.</p>
    );
  }
  if (session.status === "anonymous") {
    const rememberPage = () => setReturnPath(`/request/${method}`);
    return (
      <div>
        <h2 className="text-xl font-bold text-navy-950">
          ابتدا وارد حساب خود شوید
        </h2>
        <p className="mt-2 text-muted">
          پاسخ مشاور و وضعیت درخواست در حساب کاربری شما نمایش داده می‌شود. پس از
          ورود به همین صفحه برمی‌گردید.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/login" onNavigate={rememberPage}>
            ورود
          </ButtonLink>
          <ButtonLink
            href="/register"
            variant="outline"
            onNavigate={rememberPage}
          >
            ساخت حساب کاربری
          </ButtonLink>
        </div>
      </div>
    );
  }
  // The backend refuses their requests too.
  if (isStaff(session.user)) {
    return (
      <div>
        <h2 className="text-xl font-bold text-navy-950">
          ثبت درخواست برای مدیر و مشاور بسته است
        </h2>
        <p className="mt-2 mb-6 text-muted">
          فقط مراجعان می‌توانند درخواست مشاوره ثبت کنند. درخواست‌های آن‌ها را در
          پنل مدیریت ببینید.
        </p>
        <ButtonLink href="/admin/requests">درخواست‌ها در پنل مدیریت</ButtonLink>
      </div>
    );
  }
  return <Fields method={method} mobile={session.user.mobile} />;
}

function Fields({
  method,
  mobile,
}: {
  method: ConsultationMethodId;
  mobile: string;
}) {
  const asksApplicantType = method !== "online";
  const router = useRouter();
  const { uploads, add, remove } = useUploads();

  function validate(form: FormData): FieldErrors {
    const errors: FieldErrors = {};
    if (asksApplicantType && !form.get("applicant_type")) {
      errors.applicant_type = "نوع متقاضی را انتخاب کنید.";
    }
    if (!String(form.get("subject") ?? "").trim()) {
      errors.subject = "موضوع درخواست را وارد کنید.";
    }
    if (!String(form.get("description") ?? "").trim()) {
      errors.description = "شرح مسئله را وارد کنید.";
    }
    if (uploads.length > MAX_FILES) {
      errors.files = "حداکثر ۱۰ فایل بفرستید. بقیه را حذف کنید.";
    } else if (uploads.some(({ error }) => error)) {
      errors.files = "فایل‌هایی را که خطا دارند حذف کنید.";
    } else if (uploads.some(({ fileId }) => !fileId)) {
      errors.files = "تا پایان بارگذاری فایل‌ها صبر کنید.";
    }
    return errors;
  }

  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    validate,
    async (form) => {
      const type = applicantTypes.find(
        ({ value }) => value === form.get("applicant_type"),
      );
      const { id } = await createConsultation({
        method,
        applicant_type: type?.value,
        subject: String(form.get("subject")),
        description: String(form.get("description")),
        file_ids: uploads.flatMap(({ fileId }) => fileId ?? []),
      });
      // Replaces the form, so that going back does not lead to it again.
      router.replace(`/account/requests/${id}`);
    },
  );

  return (
    <form
      ref={formRef}
      method="post"
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-6"
    >
      {asksApplicantType && (
        <fieldset
          aria-describedby={errors.applicant_type && "applicant-type-error"}
        >
          <legend className="mb-2 font-semibold text-navy-950">
            نوع متقاضی
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {applicantTypes.map(({ value, label }) => (
              <label
                key={value}
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-slate-500 px-4 has-checked:border-navy-700 has-checked:bg-navy-50"
              >
                <input
                  type="radio"
                  name="applicant_type"
                  value={value}
                  required
                  className="size-5 accent-navy-700"
                />
                {label}
              </label>
            ))}
          </div>
          {errors.applicant_type && (
            <p id="applicant-type-error" className="mt-1 text-sm text-red-700">
              {errors.applicant_type}
            </p>
          )}
        </fieldset>
      )}
      <TextField
        label="موضوع"
        name="subject"
        maxLength={200}
        required
        hint="در یک جمله. نمونه: اعتراض به بدهی اعلام‌شده کارگاه"
        error={errors.subject}
      />
      <TextArea
        label="شرح مسئله"
        name="description"
        rows={7}
        maxLength={5000}
        required
        hint="آنچه پیش آمده و پرسش خود را بنویسید."
        error={errors.description}
      />
      <FilePicker
        uploads={uploads}
        onAdd={add}
        onRemove={remove}
        error={errors.files}
      />
      {method === "phone" && (
        <p className="text-muted">
          مشاور در زمان نوبت با شماره{" "}
          <bdi className="font-semibold text-navy-950">{mobile}</bdi> تماس
          می‌گیرد.
        </p>
      )}
      <FormFeedback {...feedback}>ثبت درخواست</FormFeedback>
    </form>
  );
}

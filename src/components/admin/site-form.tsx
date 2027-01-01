"use client";

import { useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm } from "@/components/auth/use-form";
import { TextArea, TextField } from "@/components/ui/text-field";
import { readSite, updateSite, type Site } from "@/lib/api/admin-content";
import { useApiData } from "@/lib/api/use-api-data";
import { readText, requireFields } from "@/lib/validation";
import { Panel, PanelStatus } from "./admin-panel";
import { SavedMessage } from "./saved-message";

export function SiteForm() {
  const { data, error, setData } = useApiData(readSite);

  return (
    <Panel>
      {data ? (
        <Form site={data} onSave={setData} />
      ) : (
        <PanelStatus error={error} />
      )}
    </Panel>
  );
}

function Form({
  site: { brand_name, consultant_bio, contact },
  onSave,
}: {
  site: Site;
  onSave: (site: Site) => void;
}) {
  const [isSaved, setIsSaved] = useState(false);
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      setIsSaved(false);
      return requireFields(form, ["consultant_bio"]);
    },
    async (form) => {
      onSave(
        await updateSite({
          // The site does not show this value yet, so the form leaves it out.
          brand_name,
          consultant_bio: readText(form, "consultant_bio"),
          contact: {
            phone: readText(form, "contact.phone") || null,
            email: readText(form, "contact.email") || null,
            address: readText(form, "contact.address") || null,
            hours: readText(form, "contact.hours") || null,
          },
        }),
      );
      setIsSaved(true);
    },
  );

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="grid gap-5"
    >
      <TextArea
        label="معرفی مشاور"
        name="consultant_bio"
        rows={6}
        maxLength={3000}
        required
        defaultValue={consultant_bio}
        error={errors.consultant_bio}
      />
      <p className="text-muted">
        هر کدام از موارد زیر که خالی بماند، در سایت «به‌زودی اعلام می‌شود» نشان
        داده می‌شود.
      </p>
      <TextField
        label="تلفن"
        name="contact.phone"
        type="tel"
        dir="ltr"
        autoComplete="off"
        maxLength={30}
        defaultValue={contact.phone ?? ""}
        error={errors["contact.phone"]}
      />
      <TextField
        label="ایمیل"
        name="contact.email"
        type="email"
        dir="ltr"
        autoComplete="off"
        maxLength={254}
        defaultValue={contact.email ?? ""}
        error={errors["contact.email"]}
      />
      <TextField
        label="نشانی"
        name="contact.address"
        autoComplete="off"
        maxLength={500}
        defaultValue={contact.address ?? ""}
        error={errors["contact.address"]}
      />
      <TextField
        label="ساعات پاسخ‌گویی"
        name="contact.hours"
        maxLength={200}
        defaultValue={contact.hours ?? ""}
        error={errors["contact.hours"]}
      />
      <FormFeedback {...feedback}>ذخیره</FormFeedback>
      <SavedMessage isSaved={isSaved} />
    </form>
  );
}

"use client";

import { useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm } from "@/components/auth/use-form";
import { Checkbox, TextArea } from "@/components/ui/text-field";
import {
  readMethods,
  updateMethod,
  type Method,
} from "@/lib/api/admin-content";
import { useApiData } from "@/lib/api/use-api-data";
import { methodLabels } from "@/lib/consultations";
import { readText, requireFields } from "@/lib/validation";
import { Panel, PanelStatus } from "./admin-panel";
import { SavedMessage } from "./saved-message";

const MAX_STEPS = 8;
const MAX_STEP_LENGTH = 100;

export function MethodForms() {
  const { data, error } = useApiData(readMethods);

  if (!data) {
    return (
      <Panel>
        <PanelStatus error={error} />
      </Panel>
    );
  }
  return (
    <div className="grid gap-6">
      {data.map((method) => (
        <Panel key={method.id}>
          <h3 className="mb-4 text-lg font-bold text-navy-950">
            {methodLabels[method.id]}
          </h3>
          <MethodForm method={method} />
        </Panel>
      ))}
    </div>
  );
}

function MethodForm({ method }: { method: Method }) {
  const [isSaved, setIsSaved] = useState(false);
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    (form) => {
      setIsSaved(false);
      const errors = requireFields(form, ["description", "steps"]);
      const steps = readSteps(form);
      if (steps.length > MAX_STEPS) {
        errors.steps = "حداکثر ۸ مرحله بنویسید.";
      } else if (steps.some((step) => step.length > MAX_STEP_LENGTH)) {
        errors.steps = "هر مرحله حداکثر ۱۰۰ نویسه باشد.";
      }
      return errors;
    },
    async (form) => {
      await updateMethod(method.id, {
        is_enabled: form.has("is_enabled"),
        description: readText(form, "description"),
        steps: readSteps(form),
      });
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
      <Checkbox
        name="is_enabled"
        label="این روش فعال است"
        hint="غیرفعال کردن فقط ثبت درخواست تازه را می‌بندد و درخواست‌های قبلی ادامه پیدا می‌کنند."
        defaultChecked={method.is_enabled}
      />
      <TextArea
        label="توضیح"
        name="description"
        rows={3}
        maxLength={500}
        required
        defaultValue={method.description}
        error={errors.description}
      />
      <TextArea
        label="مراحل"
        name="steps"
        rows={5}
        required
        defaultValue={method.steps.join("\n")}
        hint="هر مرحله را در یک خط بنویسید."
        error={errors.steps}
      />
      <FormFeedback {...feedback}>ذخیره</FormFeedback>
      <SavedMessage isSaved={isSaved} />
    </form>
  );
}

function readSteps(form: FormData): string[] {
  return readText(form, "steps")
    .split("\n")
    .map((step) => step.trim())
    .filter(Boolean);
}

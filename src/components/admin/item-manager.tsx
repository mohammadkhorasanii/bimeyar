"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm, type FieldErrors } from "@/components/auth/use-form";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { SavedMessage } from "./saved-message";

type Item = { id: number };

type FormProps<T extends Item> = {
  /** Fields of the form, for a new item when `item` is `null`. */
  fields: (item: T | null, errors: FieldErrors) => ReactNode;
  validate: (form: FormData) => FieldErrors;
  save: (id: number | null, form: FormData) => Promise<unknown>;
  remove: (id: number) => Promise<unknown>;
};

type ItemManagerProps<T extends Item> = FormProps<T> & {
  items: T[];
  /** What one item is called, e.g. «پرسش». */
  itemName: string;
  summary: (item: T) => ReactNode;
  /** Reads the items again after a change. */
  onChange: () => Promise<void>;
};

/** A list whose items are added, edited and deleted in place. */
export function ItemManager<T extends Item>({
  items,
  itemName,
  summary,
  onChange,
  ...formProps
}: ItemManagerProps<T>) {
  const [openId, setOpenId] = useState<number | "new" | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const messageRef = useRef<HTMLDivElement>(null);

  // The form with the focus is gone by then.
  useEffect(() => {
    if (isSaved) messageRef.current?.focus();
  }, [isSaved]);

  function open(id: typeof openId) {
    setIsSaved(false);
    setOpenId(id);
  }

  async function handleChange() {
    await onChange();
    setOpenId(null);
    setIsSaved(true);
  }

  const form = (item: T | null) => (
    <ItemForm
      {...formProps}
      item={item}
      itemName={itemName}
      onChange={handleChange}
      onClose={() => open(null)}
    />
  );

  return (
    <div className="grid gap-5">
      <div ref={messageRef} tabIndex={-1} className="outline-none has-[p:empty]:hidden">
        <SavedMessage isSaved={isSaved} />
      </div>
      {openId === "new" ? (
        form(null)
      ) : (
        <div>
          <Button onClick={() => open("new")}>افزودن {itemName}</Button>
        </div>
      )}
      {items.length === 0 ? (
        <p className="text-muted">هنوز {itemName}ی ثبت نشده است.</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {items.map((item) => (
            <li key={item.id} className="py-5">
              {openId === item.id ? (
                form(item)
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 basis-60 break-words">
                    {summary(item)}
                  </div>
                  <Button variant="outline" onClick={() => open(item.id)}>
                    ویرایش
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ItemForm<T extends Item>({
  item,
  itemName,
  fields,
  validate,
  save,
  remove,
  onChange,
  onClose,
}: FormProps<T> & {
  item: T | null;
  itemName: string;
  onChange: () => Promise<void>;
  onClose: () => void;
}) {
  const { formRef, errors, handleSubmit, ...feedback } = useForm(
    validate,
    async (form) => {
      await save(item?.id ?? null, form);
      await onChange();
    },
  );

  return (
    <div className="grid gap-5 rounded-md bg-navy-50 p-4 sm:p-6">
      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className="grid gap-5"
      >
        {fields(item, errors)}
        <FormFeedback {...feedback}>ذخیره</FormFeedback>
      </form>
      <Button variant="outline" onClick={onClose}>
        بستن بدون ذخیره
      </Button>
      {item && (
        <div className="grid border-t border-line pt-5">
          <ConfirmAction
            label={`حذف ${itemName}`}
            question={`این ${itemName} حذف شود؟`}
            hint="پس از حذف نمی‌توان آن را برگرداند."
            confirmLabel="بله، حذف شود"
            onConfirm={async () => {
              await remove(item.id);
              await onChange();
            }}
          />
        </div>
      )}
    </div>
  );
}

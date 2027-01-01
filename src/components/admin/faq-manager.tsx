"use client";

import { TextArea, TextField } from "@/components/ui/text-field";
import { deleteFaq, listFaqs, saveFaq } from "@/lib/api/admin-content";
import { useApiData } from "@/lib/api/use-api-data";
import { readText, requireFields } from "@/lib/validation";
import { Panel, PanelStatus } from "./admin-panel";
import { ItemManager } from "./item-manager";
import {
  PositionField,
  readPosition,
  validatePosition,
} from "./position-field";

export function FaqManager() {
  const { data, error, reload } = useApiData(listFaqs);

  return (
    <Panel>
      {!data ? (
        <PanelStatus error={error} />
      ) : (
        <ItemManager
          items={data}
          itemName="پرسش"
          onChange={reload}
          summary={(item) => (
            <>
              <h3 className="font-semibold text-navy-950">{item.question}</h3>
              <p className="mt-1 text-sm whitespace-pre-line text-muted">
                {item.answer}
              </p>
            </>
          )}
          fields={(item, errors) => (
            <>
              <TextField
                label="پرسش"
                name="question"
                maxLength={300}
                required
                autoFocus
                defaultValue={item?.question}
                error={errors.question}
              />
              <TextArea
                label="پاسخ"
                name="answer"
                rows={6}
                maxLength={3000}
                required
                defaultValue={item?.answer}
                error={errors.answer}
              />
              <PositionField item={item} items={data} error={errors.position} />
            </>
          )}
          validate={(form) => ({
            ...requireFields(form, ["question", "answer"]),
            ...validatePosition(form),
          })}
          save={(id, form) =>
            saveFaq(id, {
              question: readText(form, "question"),
              answer: readText(form, "answer"),
              position: readPosition(form),
            })
          }
          remove={deleteFaq}
        />
      )}
    </Panel>
  );
}

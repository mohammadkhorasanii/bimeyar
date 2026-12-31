"use client";

import { TextArea, TextField } from "@/components/ui/text-field";
import {
  deleteService,
  listServices,
  saveService,
} from "@/lib/api/admin-content";
import { useApiData } from "@/lib/api/use-api-data";
import { readText, requireFields } from "@/lib/validation";
import { Panel, PanelStatus } from "./admin-panel";
import { ItemManager } from "./item-manager";
import {
  PositionField,
  readPosition,
  validatePosition,
} from "./position-field";

export function ServiceManager() {
  const { data, error, reload } = useApiData(listServices);

  return (
    <Panel>
      {!data ? (
        <PanelStatus error={error} />
      ) : (
        <ItemManager
          items={data}
          itemName="خدمت"
          onChange={reload}
          summary={(item) => (
            <>
              <h3 className="font-semibold text-navy-950">{item.title}</h3>
              <p className="mt-1 text-sm whitespace-pre-line text-muted">
                {item.description}
              </p>
            </>
          )}
          fields={(item, errors) => (
            <>
              <TextField
                label="عنوان"
                name="title"
                maxLength={150}
                required
                autoFocus
                defaultValue={item?.title}
                error={errors.title}
              />
              <TextArea
                label="توضیح"
                name="description"
                rows={3}
                maxLength={500}
                required
                defaultValue={item?.description}
                error={errors.description}
              />
              <PositionField item={item} items={data} error={errors.position} />
            </>
          )}
          validate={(form) => ({
            ...requireFields(form, ["title", "description"]),
            ...validatePosition(form),
          })}
          save={(id, form) =>
            saveService(id, {
              title: readText(form, "title"),
              description: readText(form, "description"),
              position: readPosition(form),
            })
          }
          remove={deleteService}
        />
      )}
    </Panel>
  );
}

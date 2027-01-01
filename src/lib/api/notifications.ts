import { request } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type Notification = Schemas["Notification"];

export const listNotifications = (page: number, pageSize = 20) =>
  request<Schemas["NotificationPage"]>(
    "GET",
    `notifications/?page=${page}&page_size=${pageSize}`,
  );

export const readNotification = (id: string) =>
  request("POST", `notifications/${id}/read/`);

export const readAllNotifications = () =>
  request("POST", "notifications/read-all/");

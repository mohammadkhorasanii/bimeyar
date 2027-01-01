import { request } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type AdminConsultation = Schemas["AdminConsultation"];

const path = (id: string, action = "") =>
  `admin/consultations/${encodeURIComponent(id)}/${action}`;

/** `query` holds the filters and page of the endpoint. */
export const listAllConsultations = (query: Record<string, string>) =>
  request<Schemas["AdminConsultationSummaryPage"]>(
    "GET",
    `admin/consultations/?${new URLSearchParams(query)}`,
  );

export const getAnyConsultation = (id: string) =>
  request<AdminConsultation>("GET", path(id));

export const startReview = (id: string) =>
  request<AdminConsultation>("POST", path(id, "review/"));

export const acceptConsultation = (id: string) =>
  request<AdminConsultation>("POST", path(id, "accept/"));

export const rejectConsultation = (id: string, reason: string) =>
  request<AdminConsultation>("POST", path(id, "reject/"), { reason });

export const setConsultationPrice = (id: string, amountRial: number) =>
  request<AdminConsultation>("PUT", path(id, "price/"), {
    amount_rial: amountRial,
  });

export const completeConsultation = (id: string) =>
  request<AdminConsultation>("POST", path(id, "complete/"));

export const cancelAnyConsultation = (id: string, reason: string) =>
  request<AdminConsultation>("POST", path(id, "cancel/"), { reason });

export type AdminUser = Schemas["AdminUser"];

export const listUsers = (query: Record<string, string>) =>
  request<Schemas["AdminUserPage"]>(
    "GET",
    `admin/users/?${new URLSearchParams(query)}`,
  );

export const getUser = (id: string) =>
  request<AdminUser>("GET", `admin/users/${encodeURIComponent(id)}/`);

export const updateUser = (
  id: number,
  changes: Schemas["AdminUpdateUserRequest"],
) => request<AdminUser>("PATCH", `admin/users/${id}/`, changes);

import { request } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type Consultation = Schemas["Consultation"];
export type ConsultationSummary = Schemas["ConsultationSummary"];

export const createConsultation = (
  body: Schemas["CreateConsultationRequest"],
) => request<Consultation>("POST", "consultations/", body);

export const listConsultations = (page: number) =>
  request<Schemas["ConsultationSummaryPage"]>(
    "GET",
    `consultations/?page=${page}`,
  );

export const getConsultation = (id: string) =>
  request<Consultation>("GET", `consultations/${encodeURIComponent(id)}/`);

export const cancelConsultation = (id: string, reason: string) =>
  request<Consultation>("POST", `consultations/${id}/cancel/`, { reason });

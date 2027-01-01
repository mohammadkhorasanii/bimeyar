import { request } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type Appointment = Schemas["Appointment"];
export type AdminAppointment = Schemas["AdminAppointment"];
export type SlotList = Schemas["SlotList"];
export type ScheduledMethodId = Schemas["ScheduledMethodId"];
export type ScheduleSettings = Schemas["ScheduleSettings"];
export type WeeklyWindow = Schemas["WeeklyWindow"];
export type Location = Schemas["Location"];

// Dates are Gregorian (YYYY-MM-DD), in Tehran time.
const range = (from: string, to: string) => new URLSearchParams({ from, to });

const appointmentOf = (consultationId: string) =>
  `consultations/${consultationId}/appointment/`;

export const listSlots = (consultationId: string, from: string, to: string) =>
  request<SlotList>(
    "GET",
    `consultations/${consultationId}/slots/?${range(from, to)}`,
  );

export const selectSlot = (consultationId: string, startsAt: string) =>
  request<Appointment>("POST", appointmentOf(consultationId), {
    starts_at: startsAt,
  });

export const releaseSlot = (consultationId: string) =>
  request("DELETE", appointmentOf(consultationId));

export const listAppointments = (query: Record<string, string>) =>
  request<Schemas["AdminAppointmentPage"]>(
    "GET",
    `admin/appointments/?${new URLSearchParams(query)}`,
  );

export const listRescheduleSlots = (id: string, from: string, to: string) =>
  request<SlotList>(
    "GET",
    `admin/appointments/${id}/slots/?${range(from, to)}`,
  );

export const reschedule = (id: string, startsAt: string, reason: string) =>
  request<AdminAppointment>("POST", `admin/appointments/${id}/reschedule/`, {
    starts_at: startsAt,
    reason,
  });

export const setLocation = (id: string, location: Location) =>
  request<AdminAppointment>(
    "PUT",
    `admin/appointments/${id}/location/`,
    location,
  );

const schedule = (method: ScheduledMethodId, part = "") =>
  `admin/schedules/${method}/${part}`;

export const getSchedule = (method: ScheduledMethodId) =>
  request<ScheduleSettings>("GET", schedule(method));

export const updateSchedule = (
  method: ScheduledMethodId,
  settings: Omit<ScheduleSettings, "method">,
) => request<ScheduleSettings>("PUT", schedule(method), settings);

export const getWeek = (method: ScheduledMethodId) =>
  request<WeeklyWindow[]>("GET", schedule(method, "weekly/"));

export const replaceWeek = (
  method: ScheduledMethodId,
  windows: WeeklyWindow[],
) => request<WeeklyWindow[]>("PUT", schedule(method, "weekly/"), windows);

export const listDateWindows = (method: ScheduledMethodId) =>
  request<Schemas["DateWindow"][]>("GET", schedule(method, "dates/"));

export const addDateWindow = (
  method: ScheduledMethodId,
  window: Schemas["DateWindowInput"],
) => request("POST", schedule(method, "dates/"), window);

export const deleteDateWindow = (method: ScheduledMethodId, id: number) =>
  request("DELETE", schedule(method, `dates/${id}/`));

export const listBlockedPeriods = (method: ScheduledMethodId) =>
  request<Schemas["BlockedPeriod"][]>("GET", schedule(method, "blocks/"));

export const addBlockedPeriod = (
  method: ScheduledMethodId,
  period: Schemas["BlockedPeriodInput"],
) => request("POST", schedule(method, "blocks/"), period);

export const deleteBlockedPeriod = (method: ScheduledMethodId, id: number) =>
  request("DELETE", schedule(method, `blocks/${id}/`));

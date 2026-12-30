import type { components } from "./api/schema";

type Schemas = components["schemas"];
export type ConsultationMethodId = Schemas["ConsultationMethodId"];
export type ConsultationStatus = Schemas["ConsultationStatus"];

/** Names of the methods where the texts of the backend are not at hand. */
export const methodLabels: Record<ConsultationMethodId, string> = {
  online: "مشاوره اینترنتی",
  phone: "مشاوره تلفنی",
  in_person: "مشاوره حضوری",
};

type StatusText = {
  label: string;
  /** What the client can expect next. */
  description: string;
};

const statusTexts: Record<ConsultationStatus, StatusText> = {
  pending_review: {
    label: "در انتظار بررسی",
    description:
      "درخواست شما ثبت شد. مشاور آن را بررسی می‌کند و نتیجه در همین صفحه نمایش داده می‌شود.",
  },
  under_review: {
    label: "در حال بررسی",
    description: "مشاور در حال بررسی درخواست شماست.",
  },
  rejected: {
    label: "رد شده",
    description: "مشاور این درخواست را نپذیرفت.",
  },
  awaiting_price: {
    label: "پذیرفته شده، در انتظار تعیین هزینه",
    description: "درخواست پذیرفته شد. هزینه مشاوره به‌زودی اعلام می‌شود.",
  },
  // TODO: name the next step once booking (B5) and payment (B6) exist.
  awaiting_appointment: {
    label: "در انتظار انتخاب زمان",
    description:
      "هزینه مشاوره اعلام شد. انتخاب زمان هنوز در سایت فعال نشده است.",
  },
  awaiting_payment: {
    label: "در انتظار پرداخت",
    description: "هزینه مشاوره اعلام شد. پرداخت هنوز در سایت فعال نشده است.",
  },
  active: { label: "فعال", description: "مشاوره شما فعال است." },
  completed: { label: "تکمیل شده", description: "این مشاوره پایان یافته است." },
  cancelled: { label: "لغو شده", description: "این درخواست لغو شده است." },
};

export const statusOptions = Object.entries(statusTexts).map(
  ([value, { label }]) => ({ value, label }),
);

/** The backend may add statuses before this site knows them. */
export function getStatusText(status: string): StatusText {
  return status in statusTexts
    ? statusTexts[status as ConsultationStatus]
    : { label: "نامشخص", description: "" };
}

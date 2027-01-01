import type { components } from "./api/schema";
import { formatTime } from "./format";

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
  awaiting_appointment: {
    label: "در انتظار انتخاب زمان",
    description:
      "هزینه مشاوره اعلام شد. زمان مناسب خود را از تقویم پایین انتخاب کنید.",
  },
  awaiting_payment: {
    label: "در انتظار پرداخت",
    description: "هزینه مشاوره اعلام شد. در همین صفحه پرداخت کنید.",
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

/** Tells the client what comes next. */
export function describeNextStep({
  status,
  method,
  appointment,
  payment,
}: Schemas["Consultation"]): string {
  if (status === "awaiting_appointment" && payment) {
    return "پرداخت شما تأیید شده است، ولی زمان نوبت گذشت. زمان دیگری انتخاب کنید؛ پرداخت دوباره لازم نیست.";
  }
  if (status === "awaiting_payment") {
    if (payment?.status === "under_review") {
      return "رسید پرداخت را فرستاده‌اید و مدیر واریز را بررسی می‌کند. نتیجه در همین صفحه نمایش داده می‌شود.";
    }
    const isRejected = payment?.status === "rejected";
    if (isRejected && !appointment) {
      return "رسید شما پذیرفته نشد. دلیل را پایین همین صفحه ببینید و رسید دیگری بفرستید.";
    }
    if (appointment?.hold_expires_at) {
      const deadline = formatTime(appointment.hold_expires_at);
      const prefix = isRejected ? "رسید شما پذیرفته نشد. " : "";
      return `${prefix}این زمان تا ساعت ${deadline} برای شما نگه داشته می‌شود. اگر تا آن موقع رسید پرداخت را نفرستید، آزاد می‌شود.`;
    }
  }
  if (status === "active") return describeActive(method, appointment);
  return getStatusText(status).description;
}

function describeActive(
  method: ConsultationMethodId,
  appointment: Schemas["Appointment"] | null,
): string {
  if (method === "phone") {
    return "نوبت شما قطعی است. مشاور در زمان نوبت با شماره موبایل شما تماس می‌گیرد.";
  }
  if (method === "in_person") {
    return appointment?.location
      ? "نوبت شما قطعی است. در زمان نوبت به نشانی زیر مراجعه کنید."
      : "نوبت شما قطعی است. نشانی محل مراجعه بعداً در همین صفحه اعلام می‌شود.";
  }
  // TODO: point to the conversation once it exists (phase B7).
  return "مشاوره شما فعال است. گفت‌وگو با مشاور هنوز در سایت راه‌اندازی نشده است.";
}

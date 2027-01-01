import type {
  AdminReceipt,
  Payment,
  PaymentMethod,
  Refund,
} from "./api/payments";

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  bank_transfer: "کارت به کارت",
  gateway: "درگاه آنلاین",
};

export const paymentStatusLabels: Record<Payment["status"], string> = {
  pending: "در انتظار واریز و رسید",
  under_review: "رسید در حال بررسی",
  rejected: "رسید پذیرفته نشد",
  confirmed: "تأیید شده",
  failed: "ناموفق",
  expired: "مهلت تمام شده",
  cancelled: "لغو شده",
};

export const receiptStatusLabels: Record<AdminReceipt["status"], string> = {
  pending_review: "در انتظار بررسی",
  approved: "تأیید شده",
  rejected: "رد شده",
};

export const refundStatusLabels: Record<Refund["status"], string> = {
  awaiting_destination: "در انتظار حساب متقاضی",
  pending_review: "در انتظار تصمیم",
  approved: "تأیید شده، در انتظار واریز",
  rejected: "پذیرفته نشده",
  paid: "واریز شده",
};

/** Groups of four, as printed on a card. */
export function formatAccountNumber(number: string): string {
  return number.replace(/(.{4})(?=.)/g, "$1 ");
}

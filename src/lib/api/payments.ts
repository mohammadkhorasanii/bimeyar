import { request } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type Payment = Schemas["Payment"];
export type PaymentMethod = Schemas["PaymentMethod"];
export type AdminReceipt = Schemas["AdminReceipt"];
export type PaymentSettings = Schemas["PaymentSettings"];
export type BankTransferDetails = Schemas["BankTransferDetails"];
export type Refund = Schemas["Refund"];
export type AdminRefund = Schemas["AdminRefund"];
export type RefundDestination = Schemas["RefundDestination"];

export const getPaymentOptions = (consultationId: string) =>
  request<Schemas["PaymentOptions"]>(
    "GET",
    `consultations/${consultationId}/payment-options/`,
  );

export const startPayment = (consultationId: string, method: PaymentMethod) =>
  request<Payment>("POST", `consultations/${consultationId}/payments/`, {
    method,
  });

export const submitReceipt = (paymentId: string, fileId: string) =>
  request<Payment>("POST", `payments/${paymentId}/receipts/`, {
    file_id: fileId,
  });

export const listRefunds = () =>
  request<Schemas["RefundPage"]>("GET", "refunds/?page_size=100");

export const requestRefund = (body: Schemas["CreateRefundRequest"]) =>
  request<Refund>("POST", "refunds/", body);

export const setRefundDestination = (
  id: string,
  destination: RefundDestination,
) => request<Refund>("PUT", `refunds/${id}/destination/`, destination);

export const listReceipts = (query: Record<string, string>) =>
  request<Schemas["AdminReceiptPage"]>(
    "GET",
    `admin/receipts/?${new URLSearchParams(query)}`,
  );

export const approveReceipt = (id: string, bankReference: string) =>
  request<AdminReceipt>("POST", `admin/receipts/${id}/approve/`, {
    bank_reference: bankReference,
    deposit_verified: true,
  });

export const rejectReceipt = (id: string, reason: string) =>
  request<AdminReceipt>("POST", `admin/receipts/${id}/reject/`, { reason });

export const getPaymentSettings = () =>
  request<PaymentSettings>("GET", "admin/payment-settings/");

export const updatePaymentSettings = (bankTransfer: BankTransferDetails) =>
  request<PaymentSettings>("PUT", "admin/payment-settings/", {
    gateway_enabled: false,
    bank_transfer_enabled: true,
    bank_transfer: bankTransfer,
  });

const refundPath = (id: string, action = "") =>
  `admin/refunds/${encodeURIComponent(id)}/${action}`;

export const listAllRefunds = (query: Record<string, string>) =>
  request<Schemas["AdminRefundPage"]>(
    "GET",
    `admin/refunds/?${new URLSearchParams(query)}`,
  );

export const getAnyRefund = (id: string) =>
  request<AdminRefund>("GET", refundPath(id));

export const approveRefund = (id: string, amountRial: number, note: string) =>
  request<AdminRefund>("POST", refundPath(id, "approve/"), {
    amount_rial: amountRial,
    note,
  });

export const rejectRefund = (id: string, reason: string) =>
  request<AdminRefund>("POST", refundPath(id, "reject/"), { reason });

export const markRefundPaid = (id: string, trackingCode: string) =>
  request<AdminRefund>("POST", refundPath(id, "mark-paid/"), {
    tracking_code: trackingCode,
  });

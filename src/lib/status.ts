import type { CateringStatus, OrderStatus, PaymentStatus, ReviewStatus, CateringFulfillment, FulfillmentType } from "@prisma/client";
import type { Lang } from "./i18n";

export const ORDER_STATUS_FLOW: OrderStatus[] = ["PENDING", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "COMPLETED"];

export const ORDER_STATUS_LABELS: Record<OrderStatus, [string, string]> = {
  PENDING: ["Pending", "በመጠባበቅ ላይ"],
  CONFIRMED: ["Confirmed", "ተረጋግጧል"],
  PREPARING: ["Preparing", "በዝግጅት ላይ"],
  READY: ["Ready", "ተዘጋጅቷል"],
  OUT_FOR_DELIVERY: ["Out for delivery", "ወደ ማድረስ ወጥቷል"],
  COMPLETED: ["Completed", "ተጠናቅቋል"],
  CANCELLED: ["Cancelled", "ተሰርዟል"],
};

export const ORDER_STATUS_TONE: Record<OrderStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  CONFIRMED: "bg-sky-100 text-sky-800 border-sky-200",
  PREPARING: "bg-indigo-100 text-indigo-800 border-indigo-200",
  READY: "bg-teal-100 text-teal-800 border-teal-200",
  OUT_FOR_DELIVERY: "bg-blue-100 text-blue-800 border-blue-200",
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-rose-100 text-rose-800 border-rose-200",
};

export const CATERING_STATUS_FLOW: CateringStatus[] = [
  "REQUEST_RECEIVED", "UNDER_REVIEW", "QUOTATION_PREPARED", "AWAITING_CUSTOMER_APPROVAL",
  "CONFIRMED", "PREPARING", "DISPATCHED", "EVENT_SETUP", "COMPLETED",
];

export const CATERING_STATUS_LABELS: Record<CateringStatus, [string, string]> = {
  REQUEST_RECEIVED: ["Request received", "ጥያቄ ተቀብሏል"],
  UNDER_REVIEW: ["Under review", "በግምገማ ላይ"],
  QUOTATION_PREPARED: ["Quotation prepared", "ዋጋ ተዘጋጅቷል"],
  AWAITING_CUSTOMER_APPROVAL: ["Awaiting customer approval", "የደንበኛ ማጽደቅ በመጠባበቅ"],
  CONFIRMED: ["Confirmed", "ተረጋግጧል"],
  PREPARING: ["Preparing", "በዝግጅት ላይ"],
  DISPATCHED: ["Dispatched", "ተልቋል"],
  EVENT_SETUP: ["Event setup", "የዝግጅት ዝግጅት"],
  COMPLETED: ["Completed", "ተጠናቅቋል"],
  REJECTED: ["Rejected", "ተቀባይነት አላገኘም"],
  CANCELLED: ["Cancelled", "ተሰርዟል"],
};

export const CATERING_STATUS_TONE: Record<CateringStatus, string> = {
  REQUEST_RECEIVED: "bg-amber-100 text-amber-800 border-amber-200",
  UNDER_REVIEW: "bg-yellow-100 text-yellow-800 border-yellow-200",
  QUOTATION_PREPARED: "bg-sky-100 text-sky-800 border-sky-200",
  AWAITING_CUSTOMER_APPROVAL: "bg-violet-100 text-violet-800 border-violet-200",
  CONFIRMED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  PREPARING: "bg-indigo-100 text-indigo-800 border-indigo-200",
  DISPATCHED: "bg-blue-100 text-blue-800 border-blue-200",
  EVENT_SETUP: "bg-teal-100 text-teal-800 border-teal-200",
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200",
  CANCELLED: "bg-stone-200 text-stone-700 border-stone-300",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, [string, string]> = {
  UNPAID: ["Unpaid", "አልተከፈለም"],
  PAID: ["Paid", "ተከፍሏል"],
  REFUNDED: ["Refunded", "ተመላሽ ሆኗል"],
};

export const PAYMENT_STATUS_TONE: Record<PaymentStatus, string> = {
  UNPAID: "bg-amber-100 text-amber-800 border-amber-200",
  PAID: "bg-emerald-100 text-emerald-800 border-emerald-200",
  REFUNDED: "bg-stone-200 text-stone-700 border-stone-300",
};

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, [string, string]> = {
  PENDING: ["Pending moderation", "በግምገማ በመጠባበቅ"],
  APPROVED: ["Published", "ታትሟል"],
  HIDDEN: ["Hidden", "ተደብቋል"],
};

export const FULFILLMENT_LABELS: Record<FulfillmentType, [string, string]> = {
  DELIVERY: ["Delivery", "ማድረስ"],
  PICKUP: ["Pickup", "በራስ መውሰድ"],
};

export const CATERING_FULFILLMENT_LABELS: Record<CateringFulfillment, [string, string]> = {
  DELIVERY: ["Delivery", "ማድረስ"],
  PICKUP: ["Pickup", "በራስ መውሰድ"],
  EVENT_SETUP: ["Event delivery & setup", "የዝግጅት ማድረስና ዝግጅት"],
};

export function label(pair: [string, string], lang: Lang): string {
  return lang === "am" ? pair[1] : pair[0];
}

export function pick(lang: Lang, en: string | null | undefined, am: string | null | undefined): string {
  if (lang === "am") return (am && am.trim()) ? am : (en ?? "");
  return en ?? "";
}

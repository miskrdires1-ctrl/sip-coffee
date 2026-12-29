import { z } from "zod";
import { normalizePhone } from "./utils";

const phoneField = z
  .string()
  .trim()
  .min(7, "Phone number is too short")
  .max(22, "Phone number is too long")
  .refine((v) => normalizePhone(v).length >= 9, "Phone number must have at least 9 digits");

const optionalEmail = z
  .union([z.email("Invalid email address").max(120), z.literal("")])
  .optional()
  .nullable()
  .transform((v) => (v ? v.toLowerCase() : null));

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

export const orderItemSchema = z.object({
  productId: z.string().min(1).max(60),
  variantId: z.string().min(1).max(60).optional().nullable(),
  addOnIds: z.array(z.string().min(1).max(60)).max(20).optional().default([]),
  quantity: z.number().int().min(1).max(99),
  instructions: optionalText(300),
});

export const orderSchema = z.object({
  customerName: z.string().trim().min(2, "Name is too short").max(80),
  customerPhone: phoneField,
  customerEmail: optionalEmail,
  fulfillment: z.enum(["DELIVERY", "PICKUP"]),
  deliveryZoneId: optionalText(60),
  deliveryAddress: optionalText(220),
  addressDetails: optionalText(120),
  landmark: optionalText(120),
  deliveryLat: z.number().min(-90).max(90).optional().nullable(),
  deliveryLng: z.number().min(-180).max(180).optional().nullable(),
  preferredTime: optionalText(80),
  instructions: optionalText(500),
  paymentMethod: z.literal("CASH_ON_DELIVERY").optional().default("CASH_ON_DELIVERY"),
  idempotencyKey: z.string().min(8).max(80),
  items: z.array(orderItemSchema).min(1).max(60),
});

export type OrderInput = z.infer<typeof orderSchema>;

export const trackOrderSchema = z.object({
  reference: z.string().trim().min(4).max(24),
  phone: phoneField,
});

export const cateringItemSchema = z.object({
  productId: z.string().min(1).max(60),
  quantity: z.number().int().min(1).max(5000),
  notes: optionalText(200),
});

const timeField = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM (24h)");

export const setupRequirementsSchema = z.object({
  tables: z.boolean().optional().default(false),
  chairs: z.boolean().optional().default(false),
  linens: z.boolean().optional().default(false),
  servingEquipment: z.boolean().optional().default(false),
  foodArrangement: z.boolean().optional().default(false),
  beverageStation: z.boolean().optional().default(false),
  cleanup: z.boolean().optional().default(false),
});

export const cateringSchema = z.object({
  customerName: z.string().trim().min(2, "Name is too short").max(80),
  customerPhone: phoneField,
  customerEmail: optionalEmail,
  eventTypeId: z.string().min(1).max(60),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  startTime: timeField,
  endTime: timeField.optional().nullable(),
  guestCount: z.number().int().min(1).max(50000),
  packageId: z.string().min(1).max(60),
  fulfillment: z.enum(["DELIVERY", "PICKUP", "EVENT_SETUP"]),
  venueName: optionalText(120),
  location: optionalText(220),
  deliveryAddress: optionalText(220),
  landmark: optionalText(120),
  pickupDate: optionalText(10),
  pickupTime: optionalText(5),
  setupArrivalTime: optionalText(5),
  staffCount: z.number().int().min(0).max(500).optional().nullable(),
  tablesRequired: z.number().int().min(0).max(2000).optional().nullable(),
  setupRequirements: setupRequirementsSchema.optional().nullable(),
  dietaryPreferences: optionalText(300),
  specialInstructions: optionalText(800),
  additionalServices: z
    .array(z.object({ serviceId: z.string().min(1).max(60), quantity: z.number().int().min(1).max(10000) }))
    .max(20)
    .optional()
    .default([]),
  idempotencyKey: z.string().min(8).max(80),
  items: z.array(cateringItemSchema).max(100).optional().default([]),
});

export type CateringInput = z.infer<typeof cateringSchema>;

export const trackCateringSchema = z.object({
  reference: z.string().trim().min(4).max(24),
  phone: phoneField,
});

export const cateringDecisionSchema = z.object({
  reference: z.string().trim().min(4).max(24),
  phone: phoneField,
  decision: z.enum(["APPROVE", "DECLINE"]),
  note: optionalText(500),
});

export const reviewSchema = z.object({
  customerName: z.string().trim().min(2).max(60),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10, "Please write at least 10 characters").max(1500),
  category: z.enum(["food", "service", "delivery", "catering", "other"]).optional().default("other"),
});

export type ReviewInput = z.infer<typeof reviewSchema>;

export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid input";
  const path = issue.path.join(".");
  return path ? `${path}: ${issue.message}` : issue.message;
}

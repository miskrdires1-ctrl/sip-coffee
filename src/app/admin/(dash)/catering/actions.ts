"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { CateringStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { actionError, audit } from "@/lib/admin";
import { round2 } from "@/lib/money";

export type CateringActionResult = { ok: true; status?: CateringStatus; message?: string } | { ok: false; error: string };

type TransitionCtx = { fulfilment: "DELIVERY" | "PICKUP" | "EVENT_SETUP" };

/** Allowed next statuses for staff. Customer approval is the only path into CONFIRMED. */
function allowedNext(status: CateringStatus, ctx: TransitionCtx): CateringStatus[] {
  switch (status) {
    case "REQUEST_RECEIVED":
      return ["UNDER_REVIEW", "REJECTED"];
    case "UNDER_REVIEW":
      return ["REJECTED"];
    case "QUOTATION_PREPARED":
      return ["AWAITING_CUSTOMER_APPROVAL", "REJECTED"];
    case "AWAITING_CUSTOMER_APPROVAL":
      return ["CONFIRMED", "UNDER_REVIEW", "REJECTED"];
    case "CONFIRMED":
      return ["PREPARING", "CANCELLED"];
    case "PREPARING":
      return ctx.fulfilment === "PICKUP" ? ["COMPLETED", "CANCELLED"] : ["DISPATCHED", "CANCELLED"];
    case "DISPATCHED":
      return ctx.fulfilment === "EVENT_SETUP" ? ["EVENT_SETUP", "CANCELLED"] : ["COMPLETED", "CANCELLED"];
    case "EVENT_SETUP":
      return ["COMPLETED"];
    default:
      return [];
  }
}

function revalidateCatering(id?: string) {
  revalidatePath("/admin/catering");
  if (id) revalidatePath(`/admin/catering/${id}`);
  revalidatePath("/admin");
  revalidatePath("/admin/notifications");
}

export async function advanceCateringStatus(input: { requestId: string; status: string; note?: string }): Promise<CateringActionResult> {
  try {
    const session = await requirePermission("catering");
    const request = await prisma.cateringRequest.findUnique({
      where: { id: input.requestId },
      select: {
        id: true,
        reference: true,
        status: true,
        fulfillment: true,
        customerApprovedAt: true,
        quotedTotal: true,
        quoteValidUntil: true,
        confirmedAt: true,
      },
    });
    if (!request) return { ok: false, error: "Catering request not found." };
    const next = input.status as CateringStatus;
    const allowed = allowedNext(request.status, { fulfilment: request.fulfillment });
    if (!allowed.includes(next)) {
      return { ok: false, error: "That status change is not allowed from the current state. Refresh the page and try again." };
    }
    if (next === "AWAITING_CUSTOMER_APPROVAL") {
      if (request.quotedTotal == null) return { ok: false, error: "Prepare a quotation before sending it to the customer." };
      if (request.quoteValidUntil && request.quoteValidUntil.getTime() < Date.now()) {
        return { ok: false, error: "The quotation validity date has already passed. Update the quotation before sending it." };
      }
    }
    if (next === "CONFIRMED" && !request.customerApprovedAt) {
      return { ok: false, error: "The customer has not approved the quotation yet. Bookings are only confirmed after the customer approves." };
    }

    const note = input.note?.trim().slice(0, 400) || null;
    const now = new Date();
    const defaultNotes: Partial<Record<CateringStatus, string>> = {
      UNDER_REVIEW: "Request is under review by our catering team.",
      AWAITING_CUSTOMER_APPROVAL: "Quotation sent to the customer for approval.",
      CONFIRMED: "Booking confirmed after customer approval.",
      PREPARING: "The kitchen has started preparing your event.",
      DISPATCHED: "Your catering order has been dispatched.",
      EVENT_SETUP: "Our team is on site setting up for the event.",
      COMPLETED: "Event completed. Thank you for choosing Sip Coffee!",
      REJECTED: "Request rejected by our team.",
      CANCELLED: "Booking cancelled by our team.",
    };

    await prisma.$transaction([
      prisma.cateringRequest.update({
        where: { id: request.id },
        data: {
          status: next,
          ...(next === "CONFIRMED" ? { confirmedAt: request.confirmedAt ?? now } : {}),
          ...(next === "COMPLETED" ? { completedAt: now } : {}),
          ...(next === "REJECTED" ? { rejectionReason: note ?? "Rejected by staff" } : {}),
          ...(next === "UNDER_REVIEW" && request.status === "AWAITING_CUSTOMER_APPROVAL" ? { customerApprovedAt: null } : {}),
        },
      }),
      prisma.cateringStatusEvent.create({
        data: { requestId: request.id, status: next, note: note ?? defaultNotes[next] ?? null, userId: session.userId },
      }),
    ]);
    await audit(session.userId, `CATERING_${next}`, "CateringRequest", request.id, { reference: request.reference, from: request.status, note });
    revalidateCatering(request.id);
    return { ok: true, status: next };
  } catch (e) {
    return actionError(e);
  }
}

const moneyField = z.number().min(0, "Amounts cannot be negative").max(100_000_000);

const quotationSchema = z.object({
  requestId: z.string().min(1),
  quotedSubtotal: moneyField,
  quotedDeliveryFee: moneyField,
  quotedSetupFee: moneyField,
  quotedDiscount: moneyField,
  quoteNotes: z.string().trim().max(1200).optional().default(""),
  quoteValidUntil: z.string().trim().max(10).optional().default(""),
});

export type QuotationInput = z.input<typeof quotationSchema>;

export async function saveQuotation(input: QuotationInput): Promise<CateringActionResult> {
  try {
    const session = await requirePermission("catering");
    const parsed = quotationSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the quotation amounts." };
    const d = parsed.data;
    if (d.quotedDiscount > d.quotedSubtotal + d.quotedDeliveryFee + d.quotedSetupFee) {
      return { ok: false, error: "The discount cannot be larger than the quotation subtotal plus fees." };
    }
    let validUntil: Date | null = null;
    if (d.quoteValidUntil) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.quoteValidUntil)) return { ok: false, error: "Invalid validity date." };
      validUntil = new Date(`${d.quoteValidUntil}T23:59:59+03:00`);
      if (Number.isNaN(validUntil.getTime())) return { ok: false, error: "Invalid validity date." };
    }
    const request = await prisma.cateringRequest.findUnique({
      where: { id: d.requestId },
      select: { id: true, reference: true, status: true, quotedTotal: true },
    });
    if (!request) return { ok: false, error: "Catering request not found." };
    if (!["REQUEST_RECEIVED", "UNDER_REVIEW", "QUOTATION_PREPARED", "AWAITING_CUSTOMER_APPROVAL"].includes(request.status)) {
      return { ok: false, error: "The quotation can only be edited before the customer approves or the request is closed." };
    }
    const total = round2(d.quotedSubtotal + d.quotedDeliveryFee + d.quotedSetupFee - d.quotedDiscount);
    const notes = d.quoteNotes || null;
    const wasPrepared = request.status === "QUOTATION_PREPARED";
    const resend = request.status === "AWAITING_CUSTOMER_APPROVAL";

    await prisma.$transaction([
      prisma.cateringRequest.update({
        where: { id: request.id },
        data: {
          quotedSubtotal: d.quotedSubtotal,
          quotedDeliveryFee: d.quotedDeliveryFee,
          quotedSetupFee: d.quotedSetupFee,
          quotedDiscount: d.quotedDiscount,
          quotedTotal: total,
          quoteNotes: notes,
          quoteValidUntil: validUntil,
          status: "QUOTATION_PREPARED",
          customerApprovedAt: null,
          customerApprovalNote: null,
        },
      }),
      prisma.cateringStatusEvent.create({
        data: {
          requestId: request.id,
          status: "QUOTATION_PREPARED",
          note: resend
            ? `Quotation revised to ${total.toFixed(2)} ETB — needs to be sent to the customer again.`
            : wasPrepared
              ? `Quotation updated to ${total.toFixed(2)} ETB.`
              : `Quotation prepared: ${total.toFixed(2)} ETB.`,
          userId: session.userId,
        },
      }),
    ]);
    await audit(session.userId, "CATERING_QUOTATION", "CateringRequest", request.id, {
      reference: request.reference,
      subtotal: d.quotedSubtotal,
      delivery: d.quotedDeliveryFee,
      setup: d.quotedSetupFee,
      discount: d.quotedDiscount,
      total,
    });
    revalidateCatering(request.id);
    return { ok: true, status: "QUOTATION_PREPARED" };
  } catch (e) {
    return actionError(e);
  }
}

const paymentSchema = z.object({
  requestId: z.string().min(1),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]),
  finalAmount: z.number().min(0, "Amount cannot be negative").max(100_000_000).nullable().optional(),
});

export async function updateCateringPayment(input: z.input<typeof paymentSchema>): Promise<CateringActionResult> {
  try {
    const session = await requirePermission("catering");
    const parsed = paymentSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid payment details." };
    const d = parsed.data;
    const request = await prisma.cateringRequest.findUnique({
      where: { id: d.requestId },
      select: { id: true, reference: true, status: true, finalAmount: true, paidAt: true, quotedTotal: true },
    });
    if (!request) return { ok: false, error: "Catering request not found." };
    if (d.paymentStatus === "PAID" && ["REJECTED", "CANCELLED"].includes(request.status)) {
      return { ok: false, error: "A rejected or cancelled request cannot be marked as paid." };
    }
    if (d.paymentStatus === "PAID" && request.status === "REQUEST_RECEIVED") {
      return { ok: false, error: "Confirm the booking before recording a payment." };
    }
    const status = d.paymentStatus as PaymentStatus;
    const finalAmount = d.finalAmount ?? (request.quotedTotal != null ? Number(request.quotedTotal) : request.finalAmount != null ? Number(request.finalAmount) : null);
    const paidAt = status === "PAID" ? (request.paidAt ?? new Date()) : null;
    await prisma.cateringRequest.update({
      where: { id: request.id },
      data: { paymentStatus: status, finalAmount, paidAt },
    });
    await audit(session.userId, "CATERING_PAYMENT", "CateringRequest", request.id, { reference: request.reference, status, finalAmount });
    revalidateCatering(request.id);
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

const staffSchema = z.object({
  requestId: z.string().min(1),
  staffName: z.string().trim().min(2, "Staff name is required").max(80),
  role: z.string().trim().max(80).optional().default(""),
  notes: z.string().trim().max(300).optional().default(""),
  userId: z.string().max(60).optional().nullable(),
});

export async function addStaffAssignment(input: z.input<typeof staffSchema>): Promise<CateringActionResult> {
  try {
    const session = await requirePermission("catering");
    const parsed = staffSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid staff details." };
    const d = parsed.data;
    const request = await prisma.cateringRequest.findUnique({ where: { id: d.requestId }, select: { id: true, reference: true } });
    if (!request) return { ok: false, error: "Catering request not found." };
    let userId: string | null = null;
    if (d.userId) {
      const u = await prisma.user.findUnique({ where: { id: d.userId }, select: { id: true } });
      userId = u?.id ?? null;
    }
    await prisma.staffAssignment.create({
      data: { requestId: request.id, staffName: d.staffName, role: d.role || null, notes: d.notes || null, userId },
    });
    await audit(session.userId, "CATERING_STAFF_ADD", "CateringRequest", request.id, { reference: request.reference, staffName: d.staffName, role: d.role });
    revalidateCatering(request.id);
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function removeStaffAssignment(input: { id: string; requestId: string }): Promise<CateringActionResult> {
  try {
    const session = await requirePermission("catering");
    const row = await prisma.staffAssignment.findUnique({ where: { id: input.id }, select: { id: true, requestId: true, staffName: true } });
    if (!row || row.requestId !== input.requestId) return { ok: false, error: "Assignment not found." };
    await prisma.staffAssignment.delete({ where: { id: row.id } });
    await audit(session.userId, "CATERING_STAFF_REMOVE", "CateringRequest", row.requestId, { staffName: row.staffName });
    revalidateCatering(row.requestId);
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function setStaffAssignmentStatus(input: { id: string; requestId: string; status: "ASSIGNED" | "COMPLETED" }): Promise<CateringActionResult> {
  try {
    const session = await requirePermission("catering");
    if (!["ASSIGNED", "COMPLETED"].includes(input.status)) return { ok: false, error: "Unknown status." };
    const row = await prisma.staffAssignment.findUnique({ where: { id: input.id }, select: { id: true, requestId: true } });
    if (!row || row.requestId !== input.requestId) return { ok: false, error: "Assignment not found." };
    await prisma.staffAssignment.update({ where: { id: row.id }, data: { status: input.status } });
    await audit(session.userId, "CATERING_STAFF_STATUS", "CateringRequest", row.requestId, { status: input.status });
    revalidateCatering(row.requestId);
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

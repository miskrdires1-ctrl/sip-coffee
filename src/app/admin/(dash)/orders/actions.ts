"use server";

import { revalidatePath } from "next/cache";
import type { OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { actionError, audit } from "@/lib/admin";

export type OrderActionResult = { ok: true; status?: OrderStatus } | { ok: false; error: string };

const ALLOWED_NEXT: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"],
  OUT_FOR_DELIVERY: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export async function updateOrderStatus(input: { orderId: string; status: string; note?: string }): Promise<OrderActionResult> {
  try {
    const session = await requirePermission("orders");
    const order = await prisma.order.findUnique({
      where: { id: input.orderId },
      select: { id: true, reference: true, status: true, fulfillment: true },
    });
    if (!order) return { ok: false, error: "Order not found." };
    const next = input.status as OrderStatus;
    const allowed = ALLOWED_NEXT[order.status] ?? [];
    if (!allowed.includes(next)) {
      return { ok: false, error: "That status change is not allowed from the order's current state. Refresh the page and try again." };
    }
    if (next === "OUT_FOR_DELIVERY" && order.fulfillment === "PICKUP") {
      return { ok: false, error: "Pickup orders cannot be sent out for delivery." };
    }
    const note = input.note?.trim().slice(0, 300) || null;
    const now = new Date();
    await prisma.$transaction([
      prisma.order.update({
        where: { id: order.id },
        data: {
          status: next,
          ...(next === "CONFIRMED" ? { confirmedAt: now } : {}),
          ...(next === "COMPLETED" ? { completedAt: now } : {}),
          ...(next === "CANCELLED" ? { cancelledAt: now, cancelReason: note ?? "Cancelled by staff" } : {}),
        },
      }),
      prisma.orderStatusEvent.create({
        data: { orderId: order.id, status: next, note, userId: session.userId },
      }),
    ]);
    await audit(session.userId, `ORDER_${next}`, "Order", order.id, { reference: order.reference, from: order.status, note });
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${order.id}`);
    revalidatePath("/admin");
    revalidatePath("/admin/notifications");
    return { ok: true, status: next };
  } catch (e) {
    return actionError(e);
  }
}

export async function updateOrderPromise(input: { orderId: string; promisedAt: string }): Promise<OrderActionResult> {
  try {
    const session = await requirePermission("orders");
    const when = new Date(input.promisedAt);
    if (Number.isNaN(when.getTime())) return { ok: false, error: "Enter a valid date and time." };
    const now = Date.now();
    if (when.getTime() < now - 12 * 3600_000) return { ok: false, error: "The promised time cannot be more than 12 hours in the past." };
    if (when.getTime() > now + 14 * 24 * 3600_000) return { ok: false, error: "The promised time must be within the next 14 days." };
    const order = await prisma.order.findUnique({ where: { id: input.orderId }, select: { id: true, reference: true, status: true } });
    if (!order) return { ok: false, error: "Order not found." };
    if (order.status === "CANCELLED") return { ok: false, error: "Cancelled orders have no promised time." };
    await prisma.order.update({ where: { id: order.id }, data: { promisedAt: when } });
    await audit(session.userId, "ORDER_PROMISE", "Order", order.id, { reference: order.reference, promisedAt: when.toISOString() });
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${order.id}`);
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function setOrderPayment(input: { orderId: string; paid: boolean }): Promise<OrderActionResult> {
  try {
    const session = await requirePermission("orders");
    const order = await prisma.order.findUnique({
      where: { id: input.orderId },
      select: { id: true, reference: true, status: true, total: true },
    });
    if (!order) return { ok: false, error: "Order not found." };
    if (order.status === "CANCELLED") return { ok: false, error: "Cancelled orders cannot take a payment." };
    const now = new Date();
    const status = input.paid ? "PAID" : "UNPAID";
    await prisma.$transaction([
      prisma.order.update({ where: { id: order.id }, data: { paymentStatus: status } }),
      prisma.payment.upsert({
        where: { orderId: order.id },
        create: {
          orderId: order.id,
          method: "CASH_ON_DELIVERY",
          status,
          amount: order.total,
          paidAt: input.paid ? now : null,
          recordedById: session.userId,
        },
        update: { status, paidAt: input.paid ? now : null, recordedById: session.userId },
      }),
    ]);
    await audit(session.userId, input.paid ? "ORDER_PAYMENT_RECEIVED" : "ORDER_PAYMENT_REVERSED", "Order", order.id, {
      reference: order.reference,
      amount: Number(order.total),
    });
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${order.id}`);
    revalidatePath("/admin");
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

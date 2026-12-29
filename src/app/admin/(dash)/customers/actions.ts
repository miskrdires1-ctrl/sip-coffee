"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { actionError, audit } from "@/lib/admin";

export type CustomerActionResult = { ok: true } | { ok: false; error: string };

const noteSchema = z.object({
  customerId: z.string().min(1),
  notes: z.string().trim().max(2000).default(""),
});

export type CustomerNoteInput = z.input<typeof noteSchema>;

export async function saveCustomerNote(input: CustomerNoteInput): Promise<CustomerActionResult> {
  try {
    const session = await requirePermission("customers");
    const parsed = noteSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid note." };
    const { customerId, notes } = parsed.data;
    const existing = await prisma.customer.findUnique({ where: { id: customerId }, select: { id: true } });
    if (!existing) return { ok: false, error: "Customer not found." };
    await prisma.customer.update({ where: { id: customerId }, data: { notes: notes || null } });
    await audit(session.userId, "CUSTOMER_NOTE_UPDATE", "Customer", customerId);
    revalidatePath(`/admin/customers/${customerId}`);
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { actionError, audit } from "@/lib/admin";
import { addisDate } from "@/lib/dates";

export type OfferActionResult = { ok: true; id?: string } | { ok: false; error: string };

function revalidateOffers() {
  for (const p of ["/admin/offers", "/admin", "/", "/menu"]) revalidatePath(p);
}

const dateStr = z
  .string()
  .trim()
  .regex(/^$|^\d{4}-\d{2}-\d{2}$/, "Use a valid date (YYYY-MM-DD).")
  .optional()
  .default("");

const offerSchema = z.object({
  id: z.string().max(60).optional().nullable(),
  title: z.string().trim().min(2, "Offer title is required").max(100),
  titleAm: z.string().trim().max(120).optional().default(""),
  description: z.string().trim().min(1, "Description is required").max(600),
  descriptionAm: z.string().trim().max(700).optional().default(""),
  badge: z.string().trim().max(30).optional().default(""),
  image: z.string().trim().max(400).optional().nullable(),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(-9999).max(9999).optional().default(0),
  startsAt: dateStr,
  endsAt: dateStr,
});

export type OfferInput = z.input<typeof offerSchema>;

export async function saveOffer(input: OfferInput): Promise<OfferActionResult> {
  try {
    const session = await requirePermission("reviews");
    const parsed = offerSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid offer." };
    const d = parsed.data;
    const startsAt = d.startsAt ? addisDate(d.startsAt) : null;
    const endsAt = d.endsAt ? new Date(addisDate(d.endsAt).getTime() + 24 * 60 * 60 * 1000 - 1000) : null;
    if (startsAt && endsAt && endsAt.getTime() < startsAt.getTime()) {
      return { ok: false, error: "The end date cannot be before the start date." };
    }
    const data = {
      title: d.title,
      titleAm: d.titleAm || d.title,
      description: d.description,
      descriptionAm: d.descriptionAm || d.description,
      badge: d.badge || null,
      image: d.image?.trim() || null,
      isActive: d.isActive,
      sortOrder: d.sortOrder,
      startsAt,
      endsAt,
    };
    let id = d.id ?? null;
    if (id) {
      const existing = await prisma.offer.findUnique({ where: { id }, select: { id: true } });
      if (!existing) return { ok: false, error: "This offer no longer exists." };
      await prisma.offer.update({ where: { id }, data });
    } else {
      const created = await prisma.offer.create({ data, select: { id: true } });
      id = created.id;
    }
    await audit(session.userId, d.id ? "OFFER_UPDATE" : "OFFER_CREATE", "Offer", id, { title: d.title, isActive: d.isActive });
    revalidateOffers();
    return { ok: true, id: id ?? undefined };
  } catch (e) {
    return actionError(e);
  }
}

export async function setOfferActive(id: string, value: boolean): Promise<OfferActionResult> {
  try {
    const session = await requirePermission("reviews");
    await prisma.offer.update({ where: { id }, data: { isActive: value } });
    await audit(session.userId, "OFFER_FLAG", "Offer", id, { isActive: value });
    revalidateOffers();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteOffer(id: string): Promise<OfferActionResult> {
  try {
    const session = await requirePermission("reviews");
    const row = await prisma.offer.findUnique({ where: { id }, select: { title: true } });
    if (!row) return { ok: false, error: "Offer not found." };
    await prisma.offer.delete({ where: { id } });
    await audit(session.userId, "OFFER_DELETE", "Offer", id, { title: row.title });
    revalidateOffers();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

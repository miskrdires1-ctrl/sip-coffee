"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { actionError, audit } from "@/lib/admin";

export type SettingsActionResult = { ok: true } | { ok: false; error: string };

function revalidateAll() {
  revalidatePath("/", "layout");
}

const timeOpt = z.string().trim().regex(/^$|^(?:[01]\d|2[0-3]):[0-5]\d$/, "Times must use the HH:MM format (24-hour).");
const urlOpt = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Enter a full URL starting with http:// or https://");

const hourRow = z.object({
  day: z.string().trim().min(1).max(20),
  open: timeOpt.optional().default(""),
  close: timeOpt.optional().default(""),
  closed: z.boolean().optional().default(false),
});

const money = z.number().min(0, "Amount cannot be negative").max(100_000_000);

const settingsSchema = z.object({
  name: z.string().trim().min(2, "Brand name is required").max(80),
  nameAm: z.string().trim().max(100).optional().default(""),
  tagline: z.string().trim().min(2, "Tagline is required").max(160),
  taglineAm: z.string().trim().max(200).optional().default(""),
  logoUrl: z.string().trim().max(400).optional().nullable(),

  heroTitle: z.string().trim().min(2, "Hero title is required").max(120),
  heroTitleAm: z.string().trim().max(160).optional().default(""),
  heroSubtitle: z.string().trim().min(2, "Hero subtitle is required").max(400),
  heroSubtitleAm: z.string().trim().max(500).optional().default(""),
  heroImage: z.string().trim().max(400).optional().nullable(),

  aboutTitle: z.string().trim().min(2, "About title is required").max(120),
  aboutTitleAm: z.string().trim().max(160).optional().default(""),
  aboutText: z.string().trim().min(10, "About text should be at least 10 characters").max(4000),
  aboutTextAm: z.string().trim().max(5000).optional().default(""),
  aboutImage: z.string().trim().max(400).optional().nullable(),

  phone: z.string().trim().max(40).optional().default(""),
  phoneAlt: z.string().trim().max(40).optional().default(""),
  email: z
    .string()
    .trim()
    .max(120)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address.")
    .optional()
    .default(""),
  address: z.string().trim().max(240).optional().default(""),
  addressAm: z.string().trim().max(300).optional().default(""),
  city: z.string().trim().max(80).optional().default(""),
  mapUrl: urlOpt.optional().default(""),

  openingHours: z.array(hourRow).min(1, "Opening hours are required").max(14),

  deliveryEnabled: z.boolean().optional().default(true),
  pickupEnabled: z.boolean().optional().default(true),
  cateringEnabled: z.boolean().optional().default(true),
  deliveryFee: money.optional().default(0),
  prepMinutes: z.number().int("Prep time must be a whole number of minutes").min(0, "Prep time cannot be negative").max(600).optional().default(25),
  freeDeliveryThreshold: money.nullable().optional(),
  minOrderAmount: money.optional().default(0),
  deliveryNote: z.string().trim().max(400).optional().default(""),
  deliveryNoteAm: z.string().trim().max(500).optional().default(""),

  defaultLanguage: z.enum(["en", "am"]).optional().default("en"),

  facebook: urlOpt.optional().default(""),
  instagram: urlOpt.optional().default(""),
  tiktok: urlOpt.optional().default(""),
  telegram: urlOpt.optional().default(""),
  twitter: urlOpt.optional().default(""),

  cateringIntro: z.string().trim().max(1500).optional().default(""),
  cateringIntroAm: z.string().trim().max(1800).optional().default(""),
  cateringImage: z.string().trim().max(400).optional().nullable(),
});

export type SettingsInput = z.input<typeof settingsSchema>;

export async function saveSettings(input: SettingsInput): Promise<SettingsActionResult> {
  try {
    const session = await requirePermission("settings");
    const parsed = settingsSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the settings and try again." };
    const d = parsed.data;

    if (!d.deliveryEnabled && !d.pickupEnabled) {
      return { ok: false, error: "Enable at least one fulfilment option — delivery or pickup — so customers can order." };
    }
    for (const h of d.openingHours) {
      if (!h.closed && (!h.open || !h.close)) {
        return { ok: false, error: `Set opening and closing times for ${h.day}, or mark it as closed.` };
      }
    }

    const hours = d.openingHours.map((h) => ({ day: h.day, open: h.closed ? "" : h.open, close: h.closed ? "" : h.close, closed: h.closed }));

    const data = {
      name: d.name,
      nameAm: d.nameAm || d.name,
      tagline: d.tagline,
      taglineAm: d.taglineAm || d.tagline,
      logoUrl: d.logoUrl?.trim() || null,
      heroTitle: d.heroTitle,
      heroTitleAm: d.heroTitleAm || d.heroTitle,
      heroSubtitle: d.heroSubtitle,
      heroSubtitleAm: d.heroSubtitleAm || d.heroSubtitle,
      heroImage: d.heroImage?.trim() || null,
      aboutTitle: d.aboutTitle,
      aboutTitleAm: d.aboutTitleAm || d.aboutTitle,
      aboutText: d.aboutText,
      aboutTextAm: d.aboutTextAm || d.aboutText,
      aboutImage: d.aboutImage?.trim() || null,
      phone: d.phone,
      phoneAlt: d.phoneAlt || null,
      email: d.email,
      address: d.address,
      addressAm: d.addressAm || d.address,
      city: d.city,
      mapUrl: d.mapUrl || null,
      openingHours: hours as unknown as Prisma.InputJsonValue,
      deliveryEnabled: d.deliveryEnabled,
      pickupEnabled: d.pickupEnabled,
      cateringEnabled: d.cateringEnabled,
      deliveryFee: d.deliveryFee,
      prepMinutes: d.prepMinutes,
      freeDeliveryThreshold: d.freeDeliveryThreshold ?? null,
      minOrderAmount: d.minOrderAmount,
      deliveryNote: d.deliveryNote || null,
      deliveryNoteAm: d.deliveryNoteAm || null,
      defaultLanguage: d.defaultLanguage,
      facebook: d.facebook || null,
      instagram: d.instagram || null,
      tiktok: d.tiktok || null,
      telegram: d.telegram || null,
      twitter: d.twitter || null,
      cateringIntro: d.cateringIntro,
      cateringIntroAm: d.cateringIntroAm || d.cateringIntro,
      cateringImage: d.cateringImage?.trim() || null,
    };

    await prisma.restaurantSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
    await audit(session.userId, "SETTINGS_UPDATE", "RestaurantSettings", "1");
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

// ─────────────────────────── Delivery zones ───────────────────────────

const zoneSchema = z.object({
  id: z.string().max(60).optional().nullable(),
  name: z.string().trim().min(2, "Zone name is required").max(80),
  nameAm: z.string().trim().max(100).optional().default(""),
  fee: money,
  etaMinutes: z.number().int("Delivery time must be a whole number of minutes").min(1, "Delivery time must be at least 1 minute").max(600).optional().default(45),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(-9999).max(9999).optional().default(0),
});

export type ZoneInput = z.input<typeof zoneSchema>;

function revalidateZones() {
  revalidatePath("/admin/settings");
  revalidatePath("/checkout");
  revalidatePath("/menu");
  revalidatePath("/");
}

export async function saveZone(input: ZoneInput): Promise<SettingsActionResult> {
  try {
    const session = await requirePermission("settings");
    const parsed = zoneSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid delivery zone." };
    const d = parsed.data;
    const data = { name: d.name, nameAm: d.nameAm || d.name, fee: d.fee, etaMinutes: d.etaMinutes, isActive: d.isActive, sortOrder: d.sortOrder };
    let id = d.id ?? null;
    if (id) {
      const existing = await prisma.deliveryZone.findUnique({ where: { id }, select: { id: true } });
      if (!existing) return { ok: false, error: "This zone no longer exists." };
      await prisma.deliveryZone.update({ where: { id }, data });
    } else {
      const created = await prisma.deliveryZone.create({ data, select: { id: true } });
      id = created.id;
    }
    await audit(session.userId, d.id ? "ZONE_UPDATE" : "ZONE_CREATE", "DeliveryZone", id, { name: d.name, fee: d.fee });
    revalidateZones();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function setZoneActive(id: string, value: boolean): Promise<SettingsActionResult> {
  try {
    const session = await requirePermission("settings");
    await prisma.deliveryZone.update({ where: { id }, data: { isActive: value } });
    await audit(session.userId, "ZONE_FLAG", "DeliveryZone", id, { isActive: value });
    revalidateZones();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteZone(id: string): Promise<SettingsActionResult> {
  try {
    const session = await requirePermission("settings");
    const row = await prisma.deliveryZone.findUnique({ where: { id }, select: { name: true, _count: { select: { orders: true } } } });
    if (!row) return { ok: false, error: "Zone not found." };
    if (row._count.orders > 0) return { ok: false, error: "This zone is referenced by existing orders — hide it instead so order history stays intact." };
    await prisma.deliveryZone.delete({ where: { id } });
    await audit(session.userId, "ZONE_DELETE", "DeliveryZone", id, { name: row.name });
    revalidateZones();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

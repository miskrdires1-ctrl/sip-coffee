"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { actionError, audit } from "@/lib/admin";
import { slugify } from "@/lib/utils";

export type SetupActionResult = { ok: true; id?: string } | { ok: false; error: string };

function revalidateSetup() {
  for (const p of ["/admin/catering/setup", "/admin/catering", "/catering", "/catering/book"]) revalidatePath(p);
}

// ─────────────────────────── Event types ───────────────────────────

const eventTypeSchema = z.object({
  id: z.string().max(60).optional().nullable(),
  name: z.string().trim().min(2, "Event type name is required").max(80),
  nameAm: z.string().trim().max(100).optional().default(""),
  description: z.string().trim().max(400).optional().default(""),
  descriptionAm: z.string().trim().max(500).optional().default(""),
  image: z.string().trim().max(400).optional().nullable(),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(-9999).max(9999).optional().default(0),
});

export type EventTypeInput = z.input<typeof eventTypeSchema>;

export async function saveEventType(input: EventTypeInput): Promise<SetupActionResult> {
  try {
    const session = await requirePermission("catering");
    const parsed = eventTypeSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid event type." };
    const d = parsed.data;
    const root = slugify(d.name).slice(0, 60) || "event";
    let slug = root;
    let i = 2;
    while (await prisma.eventType.findFirst({ where: { slug, ...(d.id ? { NOT: { id: d.id } } : {}) }, select: { id: true } })) {
      slug = `${root}-${i++}`;
    }
    const data = {
      slug,
      name: d.name,
      nameAm: d.nameAm || d.name,
      description: d.description || null,
      descriptionAm: d.descriptionAm || null,
      image: d.image?.trim() || null,
      isActive: d.isActive,
      sortOrder: d.sortOrder,
    };
    let id = d.id ?? null;
    if (id) {
      const existing = await prisma.eventType.findUnique({ where: { id }, select: { id: true } });
      if (!existing) return { ok: false, error: "Event type no longer exists." };
      await prisma.eventType.update({ where: { id }, data });
    } else {
      const created = await prisma.eventType.create({ data, select: { id: true } });
      id = created.id;
    }
    await audit(session.userId, d.id ? "EVENT_TYPE_UPDATE" : "EVENT_TYPE_CREATE", "EventType", id, { name: d.name });
    revalidateSetup();
    return { ok: true, id: id ?? undefined };
  } catch (e) {
    return actionError(e);
  }
}

export async function setEventTypeActive(id: string, value: boolean): Promise<SetupActionResult> {
  try {
    const session = await requirePermission("catering");
    await prisma.eventType.update({ where: { id }, data: { isActive: value } });
    await audit(session.userId, "EVENT_TYPE_FLAG", "EventType", id, { isActive: value });
    revalidateSetup();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteEventType(id: string): Promise<SetupActionResult> {
  try {
    const session = await requirePermission("catering");
    const row = await prisma.eventType.findUnique({ where: { id }, select: { name: true, _count: { select: { cateringRequests: true } } } });
    if (!row) return { ok: false, error: "Event type not found." };
    if (row._count.cateringRequests > 0) return { ok: false, error: "This event type is used by existing catering requests — hide it instead." };
    await prisma.eventType.delete({ where: { id } });
    await audit(session.userId, "EVENT_TYPE_DELETE", "EventType", id, { name: row.name });
    revalidateSetup();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

// ─────────────────────────── Packages ───────────────────────────

const packageItemSchema = z.object({
  label: z.string().trim().min(1, "Every package item needs a name").max(120),
  labelAm: z.string().trim().max(150).optional().default(""),
  quantity: z.number().int().min(1, "Quantity must be at least 1").max(1000),
  isBeverage: z.boolean().optional().default(false),
});

const packageSchema = z.object({
  id: z.string().max(60).optional().nullable(),
  name: z.string().trim().min(2, "Package name is required").max(80),
  nameAm: z.string().trim().max(100).optional().default(""),
  description: z.string().trim().min(1, "Description is required").max(800),
  descriptionAm: z.string().trim().max(1000).optional().default(""),
  pricing: z.enum(["PER_PERSON", "FLAT", "CUSTOM"]),
  price: z.number().min(0, "Price cannot be negative").max(10_000_000).nullable().optional(),
  minGuests: z.number().int().min(1).max(100_000).nullable().optional(),
  maxGuests: z.number().int().min(1).max(100_000).nullable().optional(),
  features: z.array(z.string().trim().min(1).max(140)).max(20).optional().default([]),
  featuresAm: z.array(z.string().trim().min(1).max(180)).max(20).optional().default([]),
  isActive: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  sortOrder: z.number().int().min(-9999).max(9999).optional().default(0),
  items: z.array(packageItemSchema).max(60).optional().default([]),
});

export type PackageInput = z.input<typeof packageSchema>;

export async function savePackage(input: PackageInput): Promise<SetupActionResult> {
  try {
    const session = await requirePermission("catering");
    const parsed = packageSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid package." };
    const d = parsed.data;
    if (d.pricing !== "CUSTOM" && (d.price == null || d.price <= 0)) {
      return { ok: false, error: "Set a price for per-person or flat-priced packages, or choose “Custom quote”." };
    }
    if (d.minGuests != null && d.maxGuests != null && d.minGuests > d.maxGuests) {
      return { ok: false, error: "Minimum guests cannot be greater than maximum guests." };
    }
    const root = slugify(d.name).slice(0, 60) || "package";
    let slug = root;
    let i = 2;
    while (await prisma.cateringPackage.findFirst({ where: { slug, ...(d.id ? { NOT: { id: d.id } } : {}) }, select: { id: true } })) {
      slug = `${root}-${i++}`;
    }
    const data = {
      slug,
      name: d.name,
      nameAm: d.nameAm || d.name,
      description: d.description,
      descriptionAm: d.descriptionAm || d.description,
      pricing: d.pricing,
      price: d.pricing === "CUSTOM" ? null : (d.price ?? null),
      minGuests: d.minGuests ?? null,
      maxGuests: d.maxGuests ?? null,
      features: d.features,
      featuresAm: d.featuresAm,
      isActive: d.isActive,
      isFeatured: d.isFeatured,
      sortOrder: d.sortOrder,
    };

    const id = await prisma.$transaction(async (tx) => {
      let packageId = d.id ?? null;
      if (packageId) {
        const existing = await tx.cateringPackage.findUnique({ where: { id: packageId }, select: { id: true } });
        if (!existing) throw new Error("NOT_FOUND");
        await tx.cateringPackage.update({ where: { id: packageId }, data });
      } else {
        const created = await tx.cateringPackage.create({ data, select: { id: true } });
        packageId = created.id;
      }
      await tx.cateringPackageItem.deleteMany({ where: { packageId } });
      if (d.items.length > 0) {
        await tx.cateringPackageItem.createMany({
          data: d.items.map((it, idx) => ({
            packageId,
            label: it.label,
            labelAm: it.labelAm || null,
            quantity: it.quantity,
            isBeverage: it.isBeverage,
            sortOrder: idx,
          })),
        });
      }
      return packageId;
    }, { timeout: 20000, maxWait: 15000 });

    await audit(session.userId, d.id ? "CATERING_PACKAGE_UPDATE" : "CATERING_PACKAGE_CREATE", "CateringPackage", id, {
      name: d.name,
      pricing: d.pricing,
      price: d.price ?? null,
    });
    revalidateSetup();
    return { ok: true, id: id ?? undefined };
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") return { ok: false, error: "This package no longer exists." };
    return actionError(e);
  }
}

export async function setPackageFlag(id: string, field: "isActive" | "isFeatured", value: boolean): Promise<SetupActionResult> {
  try {
    const session = await requirePermission("catering");
    if (!["isActive", "isFeatured"].includes(field)) return { ok: false, error: "Unknown field." };
    await prisma.cateringPackage.update({ where: { id }, data: { [field]: value } });
    await audit(session.userId, "CATERING_PACKAGE_FLAG", "CateringPackage", id, { [field]: value });
    revalidateSetup();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function deletePackage(id: string): Promise<SetupActionResult> {
  try {
    const session = await requirePermission("catering");
    const row = await prisma.cateringPackage.findUnique({ where: { id }, select: { name: true, _count: { select: { requests: true } } } });
    if (!row) return { ok: false, error: "Package not found." };
    if (row._count.requests > 0) return { ok: false, error: "This package is referenced by existing catering requests — hide it instead." };
    await prisma.cateringPackage.delete({ where: { id } });
    await audit(session.userId, "CATERING_PACKAGE_DELETE", "CateringPackage", id, { name: row.name });
    revalidateSetup();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

// ─────────────────────────── Services ───────────────────────────

const serviceSchema = z.object({
  id: z.string().max(60).optional().nullable(),
  name: z.string().trim().min(2, "Service name is required").max(100),
  nameAm: z.string().trim().max(120).optional().default(""),
  description: z.string().trim().max(400).optional().default(""),
  descriptionAm: z.string().trim().max(500).optional().default(""),
  price: z.number().min(0, "Price cannot be negative").max(1_000_000),
  unit: z.enum(["FLAT", "PER_GUEST"]),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(-9999).max(9999).optional().default(0),
});

export type ServiceInput = z.input<typeof serviceSchema>;

export async function saveService(input: ServiceInput): Promise<SetupActionResult> {
  try {
    const session = await requirePermission("catering");
    const parsed = serviceSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid service." };
    const d = parsed.data;
    const data = {
      name: d.name,
      nameAm: d.nameAm || d.name,
      description: d.description || null,
      descriptionAm: d.descriptionAm || null,
      price: d.price,
      unit: d.unit,
      isActive: d.isActive,
      sortOrder: d.sortOrder,
    };
    let id = d.id ?? null;
    if (id) {
      const existing = await prisma.cateringService.findUnique({ where: { id }, select: { id: true } });
      if (!existing) return { ok: false, error: "Service no longer exists." };
      await prisma.cateringService.update({ where: { id }, data });
    } else {
      const created = await prisma.cateringService.create({ data, select: { id: true } });
      id = created.id;
    }
    await audit(session.userId, d.id ? "CATERING_SERVICE_UPDATE" : "CATERING_SERVICE_CREATE", "CateringService", id, { name: d.name, price: d.price, unit: d.unit });
    revalidateSetup();
    return { ok: true, id: id ?? undefined };
  } catch (e) {
    return actionError(e);
  }
}

export async function setServiceActive(id: string, value: boolean): Promise<SetupActionResult> {
  try {
    const session = await requirePermission("catering");
    await prisma.cateringService.update({ where: { id }, data: { isActive: value } });
    await audit(session.userId, "CATERING_SERVICE_FLAG", "CateringService", id, { isActive: value });
    revalidateSetup();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteService(id: string): Promise<SetupActionResult> {
  try {
    const session = await requirePermission("catering");
    const row = await prisma.cateringService.findUnique({ where: { id }, select: { name: true } });
    if (!row) return { ok: false, error: "Service not found." };
    await prisma.cateringService.delete({ where: { id } });
    await audit(session.userId, "CATERING_SERVICE_DELETE", "CateringService", id, { name: row.name });
    revalidateSetup();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

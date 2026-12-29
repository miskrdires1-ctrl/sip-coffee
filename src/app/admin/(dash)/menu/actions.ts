"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { actionError, audit } from "@/lib/admin";
import { slugify } from "@/lib/utils";

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

function revalidateMenu() {
  for (const p of ["/admin/menu", "/admin/categories", "/admin/addons", "/menu", "/"]) revalidatePath(p);
}

const variantSchema = z.object({
  id: z.string().max(60).optional().nullable(),
  name: z.string().trim().min(1, "Size / option name is required").max(60),
  nameAm: z.string().trim().max(60).optional(),
  priceDelta: z.number().min(-1_000_000).max(1_000_000),
  isDefault: z.boolean().optional().default(false),
  isAvailable: z.boolean().optional().default(true),
});

const productSchema = z.object({
  id: z.string().max(60).optional().nullable(),
  categoryId: z.string().min(1, "Choose a category"),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  nameAm: z.string().trim().max(120).optional().default(""),
  slug: z.string().trim().max(80).optional().default(""),
  description: z.string().trim().min(1, "Description is required").max(1200),
  descriptionAm: z.string().trim().max(1500).optional().default(""),
  basePrice: z.number().min(0, "Price cannot be negative").max(10_000_000),
  image: z.string().trim().max(400).optional().nullable(),
  isAvailable: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  isPopular: z.boolean().optional().default(false),
  sortOrder: z.number().int().min(-9999).max(9999).optional().default(0),
  prepMinutes: z.number().int().min(0).max(600).optional().nullable(),
  variants: z.array(variantSchema).max(12).optional().default([]),
  addOnIds: z.array(z.string().max(60)).max(30).optional().default([]),
});

export type ProductInput = z.input<typeof productSchema>;

async function uniqueProductSlug(base: string, excludeId?: string | null): Promise<string> {
  const root = slugify(base).slice(0, 70) || "item";
  let slug = root;
  let i = 2;
  while (await prisma.product.findFirst({ where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) }, select: { id: true } })) {
    slug = `${root}-${i++}`;
  }
  return slug;
}

export async function saveProduct(input: ProductInput): Promise<ActionResult> {
  try {
    const session = await requirePermission("menu");
    const parsed = productSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the product details." };
    const d = parsed.data;

    const category = await prisma.category.findUnique({ where: { id: d.categoryId }, select: { id: true } });
    if (!category) return { ok: false, error: "The selected category no longer exists." };

    const validAddOns = d.addOnIds.length
      ? await prisma.addOn.findMany({ where: { id: { in: d.addOnIds } }, select: { id: true } })
      : [];
    const addOnIds = validAddOns.map((a) => a.id);

    if (d.variants.length > 0 && !d.variants.some((v) => v.isDefault)) d.variants[0]!.isDefault = true;
    let seenDefault = false;
    for (const v of d.variants) {
      if (v.isDefault) {
        if (seenDefault) v.isDefault = false;
        seenDefault = true;
      }
    }

    const slug = await uniqueProductSlug(d.slug || d.name, d.id);
    const productData = {
      categoryId: d.categoryId,
      slug,
      name: d.name,
      nameAm: d.nameAm || d.name,
      description: d.description,
      descriptionAm: d.descriptionAm || d.description,
      basePrice: d.basePrice,
      image: d.image?.trim() || null,
      isAvailable: d.isAvailable,
      isFeatured: d.isFeatured,
      isPopular: d.isPopular,
      sortOrder: d.sortOrder,
      prepMinutes: d.prepMinutes ?? null,
    };

    const id = await prisma.$transaction(async (tx) => {
      let productId = d.id ?? null;
      if (productId) {
        const existing = await tx.product.findUnique({ where: { id: productId }, select: { id: true } });
        if (!existing) throw new Error("NOT_FOUND");
        await tx.product.update({ where: { id: productId }, data: productData });
      } else {
        const created = await tx.product.create({ data: productData, select: { id: true } });
        productId = created.id;
      }

      const keepVariantIds: string[] = [];
      for (let i = 0; i < d.variants.length; i++) {
        const v = d.variants[i]!;
        const vData = {
          name: v.name,
          nameAm: v.nameAm?.trim() || null,
          priceDelta: v.priceDelta,
          isDefault: v.isDefault,
          isAvailable: v.isAvailable,
          sortOrder: i,
        };
        if (v.id) {
          const owned = await tx.productVariant.findFirst({ where: { id: v.id, productId }, select: { id: true } });
          if (owned) {
            await tx.productVariant.update({ where: { id: owned.id }, data: vData });
            keepVariantIds.push(owned.id);
            continue;
          }
        }
        const createdVariant = await tx.productVariant.create({ data: { ...vData, productId }, select: { id: true } });
        keepVariantIds.push(createdVariant.id);
      }
      await tx.productVariant.deleteMany({ where: { productId, id: { notIn: keepVariantIds } } });

      await tx.productAddOn.deleteMany({ where: { productId, addOnId: { notIn: addOnIds } } });
      if (addOnIds.length > 0) {
        await tx.productAddOn.createMany({
          data: addOnIds.map((addOnId, i) => ({ productId, addOnId, sortOrder: i })),
          skipDuplicates: true,
        });
      }
      return productId;
    }, { timeout: 20000, maxWait: 15000 });

    await audit(session.userId, d.id ? "PRODUCT_UPDATE" : "PRODUCT_CREATE", "Product", id, { name: d.name, basePrice: d.basePrice });
    revalidateMenu();
    revalidatePath(`/admin/menu/${id}`);
    return { ok: true, id };
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") return { ok: false, error: "This product no longer exists." };
    return actionError(e);
  }
}

export type ProductFlag = "isAvailable" | "isFeatured" | "isPopular";

export async function setProductFlag(id: string, field: ProductFlag, value: boolean): Promise<ActionResult> {
  try {
    const session = await requirePermission("menu");
    if (!["isAvailable", "isFeatured", "isPopular"].includes(field)) return { ok: false, error: "Unknown field." };
    await prisma.product.update({ where: { id }, data: { [field]: value } });
    await audit(session.userId, "PRODUCT_FLAG", "Product", id, { [field]: value });
    revalidateMenu();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  try {
    const session = await requirePermission("menu");
    const product = await prisma.product.findUnique({
      where: { id },
      select: { name: true, _count: { select: { orderItems: true, packageItems: true, cateringItems: true } } },
    });
    if (!product) return { ok: false, error: "Product not found." };
    const used = product._count.orderItems + product._count.packageItems + product._count.cateringItems;
    if (used > 0) {
      return { ok: false, error: "This product is part of existing orders or catering packages. Mark it unavailable instead of deleting it." };
    }
    await prisma.product.delete({ where: { id } });
    await audit(session.userId, "PRODUCT_DELETE", "Product", id, { name: product.name });
    revalidateMenu();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

// ─────────────────────────── Categories ───────────────────────────

const categorySchema = z.object({
  id: z.string().max(60).optional().nullable(),
  name: z.string().trim().min(2, "Category name is required").max(80),
  nameAm: z.string().trim().max(100).optional().default(""),
  slug: z.string().trim().max(80).optional().default(""),
  description: z.string().trim().max(400).optional().default(""),
  descriptionAm: z.string().trim().max(500).optional().default(""),
  image: z.string().trim().max(400).optional().nullable(),
  sortOrder: z.number().int().min(-9999).max(9999).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export type CategoryInput = z.input<typeof categorySchema>;

export async function saveCategory(input: CategoryInput): Promise<ActionResult> {
  try {
    const session = await requirePermission("menu");
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid category." };
    const d = parsed.data;

    const root = slugify(d.slug || d.name).slice(0, 70) || "category";
    let slug = root;
    let i = 2;
    while (await prisma.category.findFirst({ where: { slug, ...(d.id ? { NOT: { id: d.id } } : {}) }, select: { id: true } })) {
      slug = `${root}-${i++}`;
    }

    const data = {
      slug,
      name: d.name,
      nameAm: d.nameAm || d.name,
      description: d.description || null,
      descriptionAm: d.descriptionAm || null,
      image: d.image?.trim() || null,
      sortOrder: d.sortOrder,
      isActive: d.isActive,
    };

    let id = d.id ?? null;
    if (id) {
      const existing = await prisma.category.findUnique({ where: { id }, select: { id: true } });
      if (!existing) return { ok: false, error: "Category no longer exists." };
      await prisma.category.update({ where: { id }, data });
    } else {
      const created = await prisma.category.create({ data, select: { id: true } });
      id = created.id;
    }
    await audit(session.userId, d.id ? "CATEGORY_UPDATE" : "CATEGORY_CREATE", "Category", id, { name: d.name });
    revalidateMenu();
    return { ok: true, id: id ?? undefined };
  } catch (e) {
    return actionError(e);
  }
}

export async function setCategoryActive(id: string, value: boolean): Promise<ActionResult> {
  try {
    const session = await requirePermission("menu");
    await prisma.category.update({ where: { id }, data: { isActive: value } });
    await audit(session.userId, "CATEGORY_FLAG", "Category", id, { isActive: value });
    revalidateMenu();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  try {
    const session = await requirePermission("menu");
    const cat = await prisma.category.findUnique({ where: { id }, select: { name: true, _count: { select: { products: true } } } });
    if (!cat) return { ok: false, error: "Category not found." };
    if (cat._count.products > 0) {
      return { ok: false, error: `This category still has ${cat._count.products} product(s). Move them to another category first.` };
    }
    await prisma.category.delete({ where: { id } });
    await audit(session.userId, "CATEGORY_DELETE", "Category", id, { name: cat.name });
    revalidateMenu();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

// ─────────────────────────── Add-ons ───────────────────────────

const addOnSchema = z.object({
  id: z.string().max(60).optional().nullable(),
  name: z.string().trim().min(2, "Add-on name is required").max(80),
  nameAm: z.string().trim().max(100).optional().default(""),
  price: z.number().min(0, "Price cannot be negative").max(1_000_000),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(-9999).max(9999).optional().default(0),
});

export type AddOnInput = z.input<typeof addOnSchema>;

export async function saveAddOn(input: AddOnInput): Promise<ActionResult> {
  try {
    const session = await requirePermission("menu");
    const parsed = addOnSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid add-on." };
    const d = parsed.data;
    const data = { name: d.name, nameAm: d.nameAm || d.name, price: d.price, isActive: d.isActive, sortOrder: d.sortOrder };
    let id = d.id ?? null;
    if (id) {
      const existing = await prisma.addOn.findUnique({ where: { id }, select: { id: true } });
      if (!existing) return { ok: false, error: "Add-on no longer exists." };
      await prisma.addOn.update({ where: { id }, data });
    } else {
      const created = await prisma.addOn.create({ data, select: { id: true } });
      id = created.id;
    }
    await audit(session.userId, d.id ? "ADDON_UPDATE" : "ADDON_CREATE", "AddOn", id, { name: d.name, price: d.price });
    revalidateMenu();
    revalidatePath("/admin/menu/new");
    return { ok: true, id: id ?? undefined };
  } catch (e) {
    return actionError(e);
  }
}

export async function setAddOnActive(id: string, value: boolean): Promise<ActionResult> {
  try {
    const session = await requirePermission("menu");
    await prisma.addOn.update({ where: { id }, data: { isActive: value } });
    await audit(session.userId, "ADDON_FLAG", "AddOn", id, { isActive: value });
    revalidateMenu();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteAddOn(id: string): Promise<ActionResult> {
  try {
    const session = await requirePermission("menu");
    const addon = await prisma.addOn.findUnique({ where: { id }, select: { name: true } });
    if (!addon) return { ok: false, error: "Add-on not found." };
    await prisma.addOn.delete({ where: { id } });
    await audit(session.userId, "ADDON_DELETE", "AddOn", id, { name: addon.name });
    revalidateMenu();
    revalidatePath("/admin/menu/new");
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

import "server-only";
import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type { CategoryDTO, EventTypeDTO, PackageDTO, ProductDTO, ServiceDTO, ZoneDTO } from "./types";

const productInclude = {
  category: { select: { id: true, slug: true, name: true, nameAm: true, image: true } },
  variants: { orderBy: { sortOrder: "asc" } },
  addOns: { orderBy: { sortOrder: "asc" }, include: { addOn: true } },
} satisfies Prisma.ProductInclude;

type ProductWithRelations = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

function toProductDTO(p: ProductWithRelations): ProductDTO {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    nameAm: p.nameAm,
    description: p.description,
    descriptionAm: p.descriptionAm,
    basePrice: Number(p.basePrice),
    image: p.image,
    categoryImage: p.category.image,
    isAvailable: p.isAvailable,
    isFeatured: p.isFeatured,
    isPopular: p.isPopular,
    categoryId: p.categoryId,
    categorySlug: p.category.slug,
    categoryName: p.category.name,
    categoryNameAm: p.category.nameAm,
    variants: p.variants
      .filter((v) => v.isAvailable)
      .map((v) => ({
        id: v.id,
        name: v.name,
        nameAm: v.nameAm,
        priceDelta: Number(v.priceDelta),
        isDefault: v.isDefault,
        isAvailable: v.isAvailable,
      })),
    addOns: p.addOns
      .filter((a) => a.addOn.isActive)
      .map((a) => ({ id: a.addOn.id, name: a.addOn.name, nameAm: a.addOn.nameAm, price: Number(a.addOn.price) })),
  };
}

export const getMenu = cache(async (): Promise<{ categories: CategoryDTO[]; products: ProductDTO[] }> => {
  const [categories, products] = await Promise.all([
    prisma.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.product.findMany({
      where: { category: { isActive: true } },
      include: productInclude,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);
  const counts = new Map<string, number>();
  for (const p of products) counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
  return {
    categories: categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      nameAm: c.nameAm,
      description: c.description,
      descriptionAm: c.descriptionAm,
      image: c.image,
      productCount: counts.get(c.id) ?? 0,
    })),
    products: products.map(toProductDTO),
  };
});

export async function getProductBySlug(slug: string): Promise<ProductDTO | null> {
  const p = await prisma.product.findFirst({
    where: { slug, category: { isActive: true } },
    include: productInclude,
  });
  return p ? toProductDTO(p) : null;
}

export async function getZones(): Promise<ZoneDTO[]> {
  const zones = await prisma.deliveryZone.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  return zones.map((z) => ({ id: z.id, name: z.name, nameAm: z.nameAm, fee: Number(z.fee), etaMinutes: z.etaMinutes }));
}

export const getApprovedReviews = cache(async (limit = 12) => {
  return prisma.review.findMany({
    where: { status: "APPROVED" },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: { id: true, customerName: true, rating: true, comment: true, category: true, createdAt: true },
  });
});

export const getActiveOffers = cache(async () => {
  const now = new Date();
  const offers = await prisma.offer.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
  return offers.filter((o) => (!o.startsAt || o.startsAt <= now) && (!o.endsAt || o.endsAt >= now));
});

export const getCateringCatalog = cache(
  async (): Promise<{ eventTypes: EventTypeDTO[]; packages: PackageDTO[]; services: ServiceDTO[] }> => {
    const [eventTypes, packages, services] = await Promise.all([
      prisma.eventType.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
      prisma.cateringPackage.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: { items: { orderBy: { sortOrder: "asc" }, include: { product: { select: { name: true, nameAm: true } } } } },
      }),
      prisma.cateringService.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    ]);
    return {
      eventTypes: eventTypes.map((e) => ({
        id: e.id,
        slug: e.slug,
        name: e.name,
        nameAm: e.nameAm,
        description: e.description,
        descriptionAm: e.descriptionAm,
        image: e.image,
      })),
      packages: packages.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        nameAm: p.nameAm,
        description: p.description,
        descriptionAm: p.descriptionAm,
        pricing: p.pricing,
        price: p.price != null ? Number(p.price) : null,
        minGuests: p.minGuests,
        maxGuests: p.maxGuests,
        features: p.features,
        featuresAm: p.featuresAm,
        isFeatured: p.isFeatured,
        items: p.items.map((it) => ({
          name: it.product?.name ?? it.label,
          nameAm: it.product?.nameAm ?? it.labelAm,
          quantity: it.quantity,
        })),
      })),
      services: services.map((s) => ({
        id: s.id,
        name: s.name,
        nameAm: s.nameAm,
        description: s.description,
        descriptionAm: s.descriptionAm,
        price: Number(s.price),
        unit: s.unit,
      })),
    };
  },
);

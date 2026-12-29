import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { PageHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/ProductForm";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  await requirePageAccess("menu");
  const { id } = await params;
  const { saved } = await searchParams;

  const [product, categories, addOns] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: {
        variants: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
        addOns: { orderBy: { sortOrder: "asc" } },
      },
    }),
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, isActive: true } }),
    prisma.addOn.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);
  if (!product) notFound();

  return (
    <div>
      <PageHeader title={product.name} subtitle={`Editing product · /product/${product.slug}`} back={{ href: "/admin/menu", label: "Menu" }} />
      {saved && (
        <div className="mb-5 flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
          <CheckCircle2 size={17} />
          Product saved. Changes are live on the website.
        </div>
      )}
      <ProductForm
        categories={categories}
        addOns={addOns.map((a) => ({ id: a.id, name: a.name, nameAm: a.nameAm, price: Number(a.price), isActive: a.isActive }))}
        initial={{
          id: product.id,
          slug: product.slug,
          categoryId: product.categoryId,
          name: product.name,
          nameAm: product.nameAm,
          description: product.description,
          descriptionAm: product.descriptionAm,
          basePrice: Number(product.basePrice).toString(),
          image: product.image,
          isAvailable: product.isAvailable,
          isFeatured: product.isFeatured,
          isPopular: product.isPopular,
          sortOrder: String(product.sortOrder),
          prepMinutes: product.prepMinutes != null ? String(product.prepMinutes) : "",
          variants: product.variants.map((v) => ({
            key: v.id,
            id: v.id,
            name: v.name,
            nameAm: v.nameAm ?? "",
            priceDelta: Number(v.priceDelta).toString(),
            isDefault: v.isDefault,
            isAvailable: v.isAvailable,
          })),
          addOnIds: product.addOns.map((a) => a.addOnId),
        }}
      />
    </div>
  );
}

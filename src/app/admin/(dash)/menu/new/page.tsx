import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { PageHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/ProductForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "New product · Admin" };

export default async function NewProductPage() {
  await requirePageAccess("menu");
  const [categories, addOns] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, isActive: true } }),
    prisma.addOn.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);

  return (
    <div>
      <PageHeader title="Add product" subtitle="Create a new item for the menu. It goes live as soon as you save." back={{ href: "/admin/menu", label: "Menu" }} />
      <ProductForm
        categories={categories}
        addOns={addOns.map((a) => ({ id: a.id, name: a.name, nameAm: a.nameAm, price: Number(a.price), isActive: a.isActive }))}
        initial={{
          categoryId: categories[0]?.id ?? "",
          name: "",
          nameAm: "",
          slug: "",
          description: "",
          descriptionAm: "",
          basePrice: "",
          image: null,
          isAvailable: true,
          isFeatured: false,
          isPopular: false,
          sortOrder: "0",
          prepMinutes: "",
          variants: [],
          addOnIds: [],
        }}
      />
    </div>
  );
}

import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { PageHeader } from "@/components/admin/ui";
import { CategoriesManager } from "@/components/admin/MenuTaxonomy";

export const dynamic = "force-dynamic";
export const metadata = { title: "Categories · Admin" };

export default async function AdminCategoriesPage() {
  await requirePageAccess("menu");
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });

  return (
    <div>
      <PageHeader
        title="Menu categories"
        subtitle="Categories group products on the menu page. Hidden categories disappear from the website along with their products."
        back={{ href: "/admin/menu", label: "Menu" }}
      />
      <CategoriesManager
        categories={categories.map((c) => ({
          id: c.id,
          name: c.name,
          nameAm: c.nameAm,
          slug: c.slug,
          description: c.description ?? "",
          descriptionAm: c.descriptionAm ?? "",
          image: c.image,
          sortOrder: c.sortOrder,
          isActive: c.isActive,
          productCount: c._count.products,
        }))}
      />
    </div>
  );
}

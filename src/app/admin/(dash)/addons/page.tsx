import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { PageHeader } from "@/components/admin/ui";
import { AddOnsManager } from "@/components/admin/MenuTaxonomy";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add-ons · Admin" };

export default async function AdminAddOnsPage() {
  await requirePageAccess("menu");
  const addOns = await prisma.addOn.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });

  return (
    <div>
      <PageHeader
        title="Add-ons"
        subtitle="Reusable extras (sauces, toppings, milk alternatives…). Attach them to products from the product editor."
        back={{ href: "/admin/menu", label: "Menu" }}
      />
      <AddOnsManager
        addOns={addOns.map((a) => ({
          id: a.id,
          name: a.name,
          nameAm: a.nameAm,
          price: Number(a.price),
          isActive: a.isActive,
          sortOrder: a.sortOrder,
          usage: a._count.products,
        }))}
      />
    </div>
  );
}

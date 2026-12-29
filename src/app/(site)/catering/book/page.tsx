import type { Metadata } from "next";
import { CateringWizard, type WizardProduct } from "@/components/catering/CateringWizard";
import { getCateringCatalog, getMenu } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Request catering",
  description: "Build your catering request — event details, menu, fulfilment and review in four steps.",
};

export const dynamic = "force-dynamic";

function todayInAddis(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export default async function CateringBookPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string; package?: string }>;
}) {
  const { event, package: pkg } = await searchParams;
  const [catalog, menu] = await Promise.all([getCateringCatalog(), getMenu()]);

  const products: WizardProduct[] = menu.products.map((p) => ({
    id: p.id,
    name: p.name,
    nameAm: p.nameAm,
    basePrice: p.basePrice,
    image: p.image,
    categoryImage: p.categoryImage,
    categoryName: p.categoryName,
    categoryNameAm: p.categoryNameAm,
    isAvailable: p.isAvailable,
  }));

  return (
    <div className="bg-cream-50">
      <CateringWizard
        eventTypes={catalog.eventTypes}
        packages={catalog.packages}
        services={catalog.services}
        products={products}
        today={todayInAddis()}
        initialEventSlug={typeof event === "string" ? event.slice(0, 60) : undefined}
        initialPackageSlug={typeof pkg === "string" ? pkg.slice(0, 60) : undefined}
      />
    </div>
  );
}

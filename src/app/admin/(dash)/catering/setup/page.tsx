import Link from "next/link";
import { requirePageAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/admin/ui";
import { EventTypesManager, PackagesManager, ServicesManager, type EventTypeRow, type PackageRow, type ServiceRow } from "@/components/admin/CateringSetup";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "Catering setup · Admin" };

const TABS = [
  { key: "packages", label: "Packages" },
  { key: "events", label: "Event types" },
  { key: "services", label: "Services" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default async function CateringSetupPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePageAccess("catering");
  const sp = await searchParams;
  const tab: TabKey = TABS.some((t) => t.key === sp.tab) ? (sp.tab as TabKey) : "packages";

  const [eventTypes, packages, services] = await Promise.all([
    tab === "events"
      ? prisma.eventType.findMany({
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          include: { _count: { select: { cateringRequests: true } } },
        })
      : Promise.resolve([]),
    tab === "packages"
      ? prisma.cateringPackage.findMany({
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          include: {
            items: { orderBy: { sortOrder: "asc" } },
            _count: { select: { requests: true } },
          },
        })
      : Promise.resolve([]),
    tab === "services" ? prisma.cateringService.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }) : Promise.resolve([]),
  ]);

  const eventTypeRows: EventTypeRow[] = eventTypes.map((t) => ({
    id: t.id,
    name: t.name,
    nameAm: t.nameAm,
    description: t.description ?? "",
    descriptionAm: t.descriptionAm ?? "",
    image: t.image,
    isActive: t.isActive,
    sortOrder: t.sortOrder,
    requestCount: t._count.cateringRequests,
  }));

  const packageRows: PackageRow[] = packages.map((p) => ({
    id: p.id,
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
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    sortOrder: p.sortOrder,
    requestCount: p._count.requests,
    items: p.items.map((it) => ({
      label: it.label,
      labelAm: it.labelAm ?? "",
      quantity: it.quantity,
      isBeverage: it.isBeverage,
    })),
  }));

  const serviceRows: ServiceRow[] = services.map((s) => ({
    id: s.id,
    name: s.name,
    nameAm: s.nameAm,
    description: s.description ?? "",
    descriptionAm: s.descriptionAm ?? "",
    price: Number(s.price),
    unit: s.unit === "PER_GUEST" ? "PER_GUEST" : "FLAT",
    isActive: s.isActive,
    sortOrder: s.sortOrder,
  }));

  return (
    <div>
      <PageHeader
        title="Catering setup"
        subtitle="Manage the packages, event types and add-on services customers can choose when they request catering."
        back={{ href: "/admin/catering", label: "Catering requests" }}
      />

      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/catering/setup?tab=${t.key}`}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition",
              tab === t.key ? "border-forest-700 text-forest-900" : "border-transparent text-ink-muted hover:text-forest-800",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "packages" && <PackagesManager packages={packageRows} />}
      {tab === "events" && <EventTypesManager eventTypes={eventTypeRows} />}
      {tab === "services" && <ServicesManager services={serviceRows} />}
    </div>
  );
}

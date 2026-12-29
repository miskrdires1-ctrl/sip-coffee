import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { addisYmd, toDateInput } from "@/lib/dates";
import { PageHeader } from "@/components/admin/ui";
import { OffersManager, type OfferRow, type OfferStatus } from "@/components/admin/OffersManager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Offers · Admin" };

export default async function AdminOffersPage() {
  await requirePageAccess("reviews");
  const offers = await prisma.offer.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
  const now = new Date();
  const today = addisYmd(now);

  const rows: OfferRow[] = offers.map((o) => {
    const startsAt = toDateInput(o.startsAt);
    const endsAt = toDateInput(o.endsAt);
    let status: OfferStatus;
    if (!o.isActive) status = "inactive";
    else if (o.startsAt && o.startsAt > now) status = "scheduled";
    else if (o.endsAt && o.endsAt < now) status = "expired";
    else status = "live";
    return {
      id: o.id,
      title: o.title,
      titleAm: o.titleAm,
      description: o.description,
      descriptionAm: o.descriptionAm,
      badge: o.badge ?? "",
      image: o.image,
      isActive: o.isActive,
      sortOrder: o.sortOrder,
      startsAt,
      endsAt,
      status,
    };
  });

  const liveCount = rows.filter((r) => r.status === "live").length;

  return (
    <div>
      <PageHeader
        title="Special offers"
        subtitle={`Offers shown on the homepage and menu. ${liveCount} live today (${today}).`}
      />
      <OffersManager offers={rows} />
    </div>
  );
}

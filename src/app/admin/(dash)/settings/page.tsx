import { AlertTriangle } from "lucide-react";
import { requirePageAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DAY_NAMES, getSettings, parseHours, profileGaps } from "@/lib/settings";
import { PageHeader } from "@/components/admin/ui";
import { SettingsForm, type SettingsFormValues, type SettingsHourRow } from "@/components/admin/SettingsForm";
import { ZonesManager, type ZoneRow } from "@/components/admin/ZonesManager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings · Admin" };

const GAP_LABELS: Record<string, string> = {
  phone: "phone number",
  email: "email address",
  address: "address",
  openingHours: "opening hours",
  mapUrl: "map link",
  settings: "settings record",
};

export default async function AdminSettingsPage() {
  await requirePageAccess("settings");

  const [settings, zones] = await Promise.all([
    getSettings(),
    prisma.deliveryZone.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { orders: true } } },
    }),
  ]);

  if (!settings) {
    return (
      <div>
        <PageHeader title="Settings" />
        <div className="card flex items-start gap-3 p-5 text-sm text-ink-soft">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold text-forest-950">Settings have not been initialised yet.</p>
            <p className="mt-1">
              Run <code className="rounded bg-cream-200 px-1.5 py-0.5 text-xs">npm run db:seed</code> to create the default settings record, then reload this page.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const storedHours = parseHours(settings.openingHours);
  const openingHours: SettingsHourRow[] = DAY_NAMES.map((d) => {
    const found = storedHours.find((h) => h.day.toLowerCase() === d.en.toLowerCase());
    return found ? { day: d.en, open: found.open, close: found.close, closed: Boolean(found.closed) } : { day: d.en, open: "", close: "", closed: true };
  });

  const initial: SettingsFormValues = {
    name: settings.name,
    nameAm: settings.nameAm,
    tagline: settings.tagline,
    taglineAm: settings.taglineAm,
    logoUrl: settings.logoUrl,
    heroTitle: settings.heroTitle,
    heroTitleAm: settings.heroTitleAm,
    heroSubtitle: settings.heroSubtitle,
    heroSubtitleAm: settings.heroSubtitleAm,
    heroImage: settings.heroImage,
    aboutTitle: settings.aboutTitle,
    aboutTitleAm: settings.aboutTitleAm,
    aboutText: settings.aboutText,
    aboutTextAm: settings.aboutTextAm,
    aboutImage: settings.aboutImage,
    cateringIntro: settings.cateringIntro,
    cateringIntroAm: settings.cateringIntroAm,
    cateringImage: settings.cateringImage,
    phone: settings.phone,
    phoneAlt: settings.phoneAlt ?? "",
    email: settings.email,
    address: settings.address,
    addressAm: settings.addressAm,
    city: settings.city,
    mapUrl: settings.mapUrl ?? "",
    openingHours,
    deliveryEnabled: settings.deliveryEnabled,
    pickupEnabled: settings.pickupEnabled,
    cateringEnabled: settings.cateringEnabled,
    deliveryFee: String(Number(settings.deliveryFee)),
    prepMinutes: String(settings.prepMinutes),
    freeDeliveryThreshold: settings.freeDeliveryThreshold != null ? String(Number(settings.freeDeliveryThreshold)) : "",
    minOrderAmount: String(Number(settings.minOrderAmount)),
    deliveryNote: settings.deliveryNote ?? "",
    deliveryNoteAm: settings.deliveryNoteAm ?? "",
    defaultLanguage: settings.defaultLanguage === "am" ? "am" : "en",
    facebook: settings.facebook ?? "",
    instagram: settings.instagram ?? "",
    tiktok: settings.tiktok ?? "",
    telegram: settings.telegram ?? "",
    twitter: settings.twitter ?? "",
  };

  const gaps = profileGaps(settings);

  const zoneRows: ZoneRow[] = zones.map((z) => ({
    id: z.id,
    name: z.name,
    nameAm: z.nameAm ?? "",
    fee: Number(z.fee),
    etaMinutes: z.etaMinutes,
    isActive: z.isActive,
    sortOrder: z.sortOrder,
    orderCount: z._count.orders,
  }));

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Brand, content, contact details, opening hours, ordering rules and delivery zones. Everything here is managed by you — nothing is hard-coded."
      />

      {gaps.length > 0 && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="note">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <p>
            <span className="font-semibold">Some public details are still missing:</span> {gaps.map((g) => GAP_LABELS[g] ?? g).join(", ")}. Customers will not see these
            until you add them below.
          </p>
        </div>
      )}

      <SettingsForm initial={initial} />

      <section className="card mt-8 p-5">
        <h2 className="font-display text-lg font-semibold text-forest-950">Delivery zones</h2>
        <p className="mt-0.5 text-sm text-ink-muted">
          Customers pick a zone at checkout and its fee is added to the order. Each zone&apos;s delivery time is added to the average prep time to promise the customer an arrival time. If no zones are active, the default delivery fee above applies with a 45-minute delivery time.
        </p>
        <div className="mt-4">
          <ZonesManager zones={zoneRows} />
        </div>
      </section>
    </div>
  );
}

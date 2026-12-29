import type { Metadata } from "next";
import { CheckoutForm, type CheckoutSettings } from "@/components/checkout/CheckoutForm";
import { getZones } from "@/lib/catalog";
import { getLang } from "@/lib/lang-server";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Checkout" };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const [lang, settings, zones] = await Promise.all([getLang(), getSettings(), getZones()]);

  const payload: CheckoutSettings = {
    deliveryEnabled: settings?.deliveryEnabled ?? true,
    pickupEnabled: settings?.pickupEnabled ?? true,
    deliveryFee: Number(settings?.deliveryFee ?? 0),
    prepMinutes: settings?.prepMinutes ?? 25,
    freeDeliveryThreshold:
      settings?.freeDeliveryThreshold != null ? Number(settings.freeDeliveryThreshold) : null,
    minOrderAmount: Number(settings?.minOrderAmount ?? 0),
    address: settings?.address ?? "",
    addressAm: settings?.addressAm ?? "",
    phone: settings?.phone ?? "",
  };

  return (
    <div className="bg-cream-50">
      <CheckoutForm settings={payload} zones={zones} />
    </div>
  );
}

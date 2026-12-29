"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Banknote, Check, CheckCircle2, Clock, Copy, Loader2, MapPin, ShoppingBag, Store, Truck } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { LocationPicker } from "@/components/map/LocationPicker";
import type { LatLng } from "@/components/map/LeafletMap";
import { itemLineTotal } from "@/lib/cart";
import { estimateEtaMinutes } from "@/lib/eta";
import { fmt, lx } from "@/lib/i18n";
import { formatETB } from "@/lib/money";
import type { ZoneDTO } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

export type CheckoutSettings = {
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryFee: number;
  prepMinutes: number;
  freeDeliveryThreshold: number | null;
  minOrderAmount: number;
  address: string;
  addressAm: string;
  phone: string;
};

function makeIdemKey(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `k-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function CheckoutForm({ settings, zones }: { settings: CheckoutSettings; zones: ZoneDTO[] }) {
  const { items, subtotal, clear, hydrated, lang, t } = useCart();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [fulfillment, setFulfillment] = useState<"DELIVERY" | "PICKUP">(
    settings.deliveryEnabled ? "DELIVERY" : "PICKUP",
  );
  const [zoneId, setZoneId] = useState("");
  const [address, setAddress] = useState("");
  const [addressDetails, setAddressDetails] = useState("");
  const [landmark, setLandmark] = useState("");
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [preferredTime, setPreferredTime] = useState("");
  const [instructions, setInstructions] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<{
    reference: string;
    subtotal: number;
    deliveryFee: number;
    total: number;
    promisedAt: string | null;
    fulfillment: "DELIVERY" | "PICKUP";
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [idemKey] = useState(() => makeIdemKey());
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const isDelivery = fulfillment === "DELIVERY";
  const zone = zones.find((z) => z.id === zoneId) ?? null;

  const etaMinutes = estimateEtaMinutes({
    prepMinutes: settings.prepMinutes,
    fulfillment,
    zoneEtaMinutes: isDelivery && zones.length > 0 ? zone?.etaMinutes ?? null : null,
  });
  const etaTime =
    now != null ? formatDate(new Date(now + etaMinutes * 60_000), lang, true) : null;

  let deliveryFee: number | null = 0;
  if (isDelivery) {
    deliveryFee = zones.length > 0 ? (zone ? zone.fee : null) : settings.deliveryFee;
    if (
      deliveryFee != null &&
      settings.freeDeliveryThreshold != null &&
      settings.freeDeliveryThreshold > 0 &&
      subtotal >= settings.freeDeliveryThreshold
    ) {
      deliveryFee = 0;
    }
  }
  const total = subtotal + (deliveryFee ?? 0);
  const belowMin = settings.minOrderAmount > 0 && subtotal < settings.minOrderAmount;
  const orderingDisabled = !settings.deliveryEnabled && !settings.pickupEnabled;

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = t.checkout.errors.name;
    if (phone.replace(/\D/g, "").length < 9) e.phone = t.checkout.errors.phone;
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = t.checkout.errors.email;
    if (isDelivery) {
      if (zones.length > 0 && !zoneId) e.deliveryZoneId = t.checkout.errors.zone;
      if (address.trim().length < 3) e.deliveryAddress = t.checkout.errors.address;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    setSubmitError(null);
    if (!validate()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: name.trim(),
          customerPhone: phone.trim(),
          customerEmail: email.trim() || null,
          fulfillment,
          deliveryZoneId: isDelivery ? zoneId || null : null,
          deliveryAddress: isDelivery ? address.trim() : null,
          addressDetails: isDelivery ? addressDetails.trim() || null : null,
          landmark: isDelivery ? landmark.trim() || null : null,
          deliveryLat: isDelivery && coords ? coords.lat : null,
          deliveryLng: isDelivery && coords ? coords.lng : null,
          preferredTime: preferredTime.trim() || null,
          instructions: instructions.trim() || null,
          paymentMethod: "CASH_ON_DELIVERY",
          idempotencyKey: idemKey,
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            addOnIds: i.addOns.map((a) => a.id),
            quantity: i.quantity,
            instructions: i.instructions || null,
          })),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        if (data?.fieldErrors) setErrors((prev) => ({ ...prev, ...data.fieldErrors }));
        setSubmitError(data?.error || t.common.error);
        return;
      }
      const o = data.order;
      try {
        localStorage.setItem("sip_last_order", JSON.stringify({ reference: o.reference, phone: phone.trim() }));
      } catch {
        /* storage unavailable */
      }
      setSuccess({
        reference: o.reference,
        subtotal: o.subtotal,
        deliveryFee: o.deliveryFee,
        total: o.total,
        promisedAt: o.promisedAt ?? null,
        fulfillment: o.fulfillment === "PICKUP" ? "PICKUP" : "DELIVERY",
      });
      clear();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError(t.common.error);
    } finally {
      setSubmitting(false);
    }
  }

  async function copyReference() {
    if (!success) return;
    try {
      await navigator.clipboard.writeText(success.reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  }

  if (success) {
    return (
      <div className="wrap py-12 sm:py-20">
        <div className="mx-auto max-w-xl animate-fade-up rounded-3xl border border-line bg-white p-7 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-forest-800 text-gold-300">
            <CheckCircle2 size={30} />
          </div>
          <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-forest-950">
            {t.checkout.successTitle}
          </h1>
          <p className="mt-2 text-[15px] text-ink-soft">{t.checkout.successText}</p>

          <div className="mt-6 rounded-2xl border border-dashed border-gold-500/60 bg-gold-100/50 px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-700">{t.checkout.yourReference}</p>
            <div className="mt-1.5 flex items-center justify-center gap-3">
              <span className="font-mono text-3xl font-bold tracking-wider text-forest-950" data-testid="order-reference">
                {success.reference}
              </span>
              <button
                type="button"
                onClick={copyReference}
                aria-label="Copy reference"
                className="rounded-full border border-line bg-white p-2 text-ink-soft transition hover:border-forest-300 hover:text-forest-900"
              >
                {copied ? <Check size={15} className="text-forest-600" /> : <Copy size={15} />}
              </button>
            </div>
          </div>
          <p className="mt-3 text-sm text-ink-muted">{t.checkout.saveReference}</p>

          <dl className="mt-6 space-y-2 rounded-2xl bg-cream-100 p-4 text-left text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-soft">{t.common.subtotal}</dt>
              <dd className="font-semibold">{formatETB(success.subtotal, lang)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-soft">{t.common.deliveryFee}</dt>
              <dd className="font-semibold">
                {success.deliveryFee === 0 ? t.common.free : formatETB(success.deliveryFee, lang)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-base">
              <dt className="font-semibold text-forest-900">{t.common.total}</dt>
              <dd className="font-bold text-forest-900">{formatETB(success.total, lang)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-ink-muted">{t.checkout.downloadHint}</p>

          {success.promisedAt && (
            <p className="mx-auto mt-5 inline-flex items-center gap-2 rounded-full border border-forest-200 bg-forest-50 px-4 py-2 text-sm font-semibold text-forest-900">
              <Clock size={15} className="shrink-0 text-forest-700" />
              {success.fulfillment === "DELIVERY" ? t.checkout.etaLabel : t.checkout.etaPickupLabel}:{" "}
              {formatDate(success.promisedAt, lang, true)}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link href="/track" className="btn btn-primary btn-md">
              {t.checkout.trackOrder}
            </Link>
            <Link href="/menu" className="btn btn-soft btn-md">
              {t.checkout.orderAgain}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!hydrated) {
    return <div className="wrap py-16 text-center text-sm text-ink-muted">{t.common.loading}</div>;
  }

  if (items.length === 0) {
    return (
      <div className="wrap py-16 sm:py-24">
        <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-dashed border-line bg-cream-50 px-6 py-16 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-cream-200 text-forest-700">
            <ShoppingBag size={26} />
          </div>
          <p className="mt-4 font-display text-2xl font-semibold text-forest-950">{t.cart.empty}</p>
          <p className="mt-1.5 text-sm text-ink-muted">{t.checkout.emptyCart}</p>
          <Link href="/menu" className="btn btn-primary btn-md mt-6">
            {t.cart.browse}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap py-8 sm:py-12">
      <p className="eyebrow">{t.checkout.kicker}</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
        {t.checkout.title}
      </h1>

      {orderingDisabled && (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700">
          {t.checkout.deliveryUnavailable} {t.checkout.pickupUnavailable}
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-8 grid gap-8 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-6">
          {/* Contact */}
          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-forest-900">{t.checkout.contactTitle}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="co-name" className="label">{t.checkout.name}</label>
                <input
                  id="co-name"
                  name="name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.checkout.namePh}
                  className={cn("input", errors.name && "input-error")}
                  aria-invalid={!!errors.name}
                />
                {errors.name && <p className="err">{errors.name}</p>}
              </div>
              <div>
                <label htmlFor="co-phone" className="label">{t.checkout.phone}</label>
                <input
                  id="co-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t.checkout.phonePh}
                  className={cn("input", errors.phone && "input-error")}
                  aria-invalid={!!errors.phone}
                />
                {errors.phone && <p className="err">{errors.phone}</p>}
              </div>
              <div>
                <label htmlFor="co-email" className="label">
                  {t.checkout.email} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                </label>
                <input
                  id="co-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.checkout.emailPh}
                  className={cn("input", errors.email && "input-error")}
                  aria-invalid={!!errors.email}
                />
                {errors.email ? <p className="err">{errors.email}</p> : <p className="hint">{t.checkout.emailHint}</p>}
              </div>
            </div>
          </section>

          {/* Fulfilment */}
          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-forest-900">{t.checkout.fulfillmentTitle}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {settings.deliveryEnabled && (
                <button
                  type="button"
                  onClick={() => setFulfillment("DELIVERY")}
                  aria-pressed={isDelivery}
                  className={cn(
                    "flex items-start gap-3 rounded-2xl border p-4 text-left transition",
                    isDelivery ? "border-forest-800 bg-forest-50 ring-1 ring-forest-800" : "border-line bg-white hover:border-forest-300",
                  )}
                >
                  <Truck size={20} className={cn("mt-0.5 shrink-0", isDelivery ? "text-forest-800" : "text-ink-muted")} />
                  <span>
                    <span className="block font-semibold text-forest-900">{t.checkout.delivery}</span>
                    <span className="mt-0.5 block text-xs text-ink-muted">{t.checkout.deliveryHint}</span>
                  </span>
                </button>
              )}
              {settings.pickupEnabled && (
                <button
                  type="button"
                  onClick={() => setFulfillment("PICKUP")}
                  aria-pressed={!isDelivery}
                  className={cn(
                    "flex items-start gap-3 rounded-2xl border p-4 text-left transition",
                    !isDelivery ? "border-forest-800 bg-forest-50 ring-1 ring-forest-800" : "border-line bg-white hover:border-forest-300",
                  )}
                >
                  <Store size={20} className={cn("mt-0.5 shrink-0", !isDelivery ? "text-forest-800" : "text-ink-muted")} />
                  <span>
                    <span className="block font-semibold text-forest-900">{t.checkout.pickup}</span>
                    <span className="mt-0.5 block text-xs text-ink-muted">{t.checkout.pickupHint}</span>
                  </span>
                </button>
              )}
            </div>

            {isDelivery ? (
              <div className="mt-5 space-y-4">
                {zones.length > 0 && (
                  <div>
                    <label htmlFor="co-zone" className="label">{t.checkout.zone}</label>
                    <select
                      id="co-zone"
                      name="zone"
                      value={zoneId}
                      onChange={(e) => setZoneId(e.target.value)}
                      className={cn("input", errors.deliveryZoneId && "input-error")}
                      aria-invalid={!!errors.deliveryZoneId}
                    >
                      <option value="">{t.checkout.zonePlaceholder}</option>
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {lx(lang, z.name, z.nameAm)} — {formatETB(z.fee, lang)}
                        </option>
                      ))}
                    </select>
                    {errors.deliveryZoneId && <p className="err">{errors.deliveryZoneId}</p>}
                  </div>
                )}
                <div>
                  <label htmlFor="co-address" className="label">{t.checkout.address}</label>
                  <input
                    id="co-address"
                    name="address"
                    autoComplete="street-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={t.checkout.addressPh}
                    className={cn("input", errors.deliveryAddress && "input-error")}
                    aria-invalid={!!errors.deliveryAddress}
                  />
                  {errors.deliveryAddress && <p className="err">{errors.deliveryAddress}</p>}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="co-details" className="label">
                      {t.checkout.addressDetails} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                    </label>
                    <input
                      id="co-details"
                      value={addressDetails}
                      onChange={(e) => setAddressDetails(e.target.value)}
                      placeholder={t.checkout.addressDetailsPh}
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="co-landmark" className="label">
                      {t.checkout.landmark} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                    </label>
                    <input
                      id="co-landmark"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder={t.checkout.landmarkPh}
                      className="input"
                    />
                  </div>
                </div>
                <LocationPicker value={coords} onChange={setCoords} />
              </div>
            ) : (
              <div className="mt-5 flex items-start gap-3 rounded-2xl bg-cream-100 p-4 text-sm">
                <MapPin size={18} className="mt-0.5 shrink-0 text-gold-600" />
                <div>
                  <p className="font-medium text-forest-900">{t.checkout.pickupTitle}</p>
                  <p className="mt-1 text-ink-soft">{t.checkout.pickupNote}</p>
                  {(settings.address || settings.phone) && (
                    <p className="mt-2 text-ink-soft">
                      {settings.address && <span className="block font-medium text-forest-900">{settings.address}</span>}
                      {settings.phone && <span dir="ltr" className="block">{settings.phone}</span>}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-gold-500/50 bg-gold-100/40 px-4 py-3 text-sm">
              <Clock size={17} className="mt-0.5 shrink-0 text-gold-700" />
              <div>
                <p className="font-semibold text-forest-900">
                  {isDelivery ? t.checkout.etaLabel : t.checkout.etaPickupLabel}:{" "}
                  {fmt(t.checkout.etaValue, { min: etaMinutes })}
                  {etaTime && (
                    <span className="font-normal text-ink-soft">
                      {" "}
                      · {t.checkout.etaBy.replace("{time}", etaTime)}
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">{t.checkout.etaNote}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="co-time" className="label">
                  {isDelivery ? t.checkout.preferredTime : t.checkout.pickupTime}{" "}
                  <span className="font-normal text-ink-muted">({t.common.optional})</span>
                </label>
                <input
                  id="co-time"
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  placeholder={t.checkout.preferredTimePh}
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="co-instructions" className="label">
                  {t.checkout.instructions} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                </label>
                <input
                  id="co-instructions"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder={t.checkout.instructionsPh}
                  maxLength={500}
                  className="input"
                />
              </div>
            </div>
          </section>

          {/* Payment */}
          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-forest-900">{t.checkout.paymentTitle}</h2>
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-forest-800 bg-forest-50 p-4 ring-1 ring-forest-800">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-forest-800 bg-forest-800">
                <span className="h-2 w-2 rounded-full bg-cream-50" />
              </span>
              <Banknote size={20} className="mt-0.5 shrink-0 text-forest-800" />
              <div>
                <p className="font-semibold text-forest-900">{t.checkout.cod}</p>
                <p className="mt-0.5 text-sm text-ink-soft">{t.checkout.codHint}</p>
              </div>
            </div>
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-forest-900">{t.checkout.summaryTitle}</h2>
            <ul className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1 text-sm">
              {items.map((i) => (
                <li key={i.key} className="flex justify-between gap-3">
                  <span className="text-ink-soft">
                    <span className="font-medium text-ink">{i.quantity}×</span> {lx(lang, i.name, i.nameAm)}
                    {(i.variantName || i.addOns.length > 0) && (
                      <span className="block text-xs text-ink-muted">
                        {[i.variantName ? lx(lang, i.variantName, i.variantNameAm) : null, ...i.addOns.map((a) => lx(lang, a.name, a.nameAm))]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-medium text-ink">{formatETB(itemLineTotal(i), lang)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-soft">{t.common.subtotal}</dt>
                <dd className="font-semibold">{formatETB(subtotal, lang)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-soft">{t.common.deliveryFee}</dt>
                <dd className="font-semibold">
                  {!isDelivery ? formatETB(0, lang) : deliveryFee == null ? "—" : deliveryFee === 0 ? t.common.free : formatETB(deliveryFee, lang)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-base">
                <dt className="font-semibold text-forest-900">{t.common.total}</dt>
                <dd className="font-bold text-forest-900">{formatETB(total, lang)}</dd>
              </div>
            </dl>

            {belowMin && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                {t.checkout.minOrderNotMet} ({formatETB(settings.minOrderAmount, lang)})
              </p>
            )}
            {submitError && (
              <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || belowMin || orderingDisabled}
              className="btn btn-primary btn-lg mt-4 w-full"
            >
              {submitting && <Loader2 size={17} className="animate-spin" />}
              {submitting ? t.checkout.placing : t.checkout.placeOrder}
            </button>
            <p className="mt-3 text-center text-xs leading-relaxed text-ink-muted">{t.checkout.agreeNote}</p>
          </div>
        </aside>
      </form>
    </div>
  );
}

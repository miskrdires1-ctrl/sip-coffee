"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Clock, Loader2, MapPin, PackageSearch, ReceiptText, Bike } from "lucide-react";
import type { FulfillmentType, OrderStatus, PaymentStatus } from "@prisma/client";
import { useCart } from "@/components/cart/CartProvider";
import { OrderMap } from "@/components/map/OrderMap";
import { fmt, lx } from "@/lib/i18n";
import { formatETB } from "@/lib/money";
import {
  FULFILLMENT_LABELS,
  ORDER_STATUS_FLOW,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONE,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONE,
  label,
} from "@/lib/status";
import { cn, formatDate } from "@/lib/utils";

const POLL_MS = 15_000;

type TrackedOrder = {
  reference: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: string;
  fulfillment: FulfillmentType;
  customerName: string;
  preferredTime: string | null;
  instructions: string | null;
  deliveryAddress: string | null;
  addressDetails: string | null;
  landmark: string | null;
  deliveryLat: number | null;
  deliveryLng: number | null;
  promisedAt: string | null;
  zoneName: string | null;
  zoneNameAm: string | null;
  subtotal: number;
  deliveryFee: number;
  total: number;
  placedAt: string;
  confirmedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  items: {
    name: string;
    nameAm: string | null;
    variantName: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    addOns: { name: string; nameAm: string | null; price: number }[];
    instructions: string | null;
  }[];
  history: { status: OrderStatus; at: string; note: string | null }[];
};

type Recent = { reference: string; phone: string };

export function OrderTracker({ initialReference = "" }: { initialReference?: string }) {
  const { lang, t } = useCart();
  const [reference, setReference] = useState(initialReference);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [recent, setRecent] = useState<Recent | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [live, setLive] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());
  const credsRef = useRef<Recent | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("sip_last_order");
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<Recent>;
      if (parsed.reference && parsed.phone) {
        setRecent({ reference: parsed.reference, phone: parsed.phone });
        setReference((r) => r || parsed.reference!);
        setPhone((p) => p || parsed.phone!);
      }
    } catch {
      /* ignore corrupt storage */
    }
  }, []);

  // Live updates: poll the tracking endpoint while the order is still in progress.
  const activeRef = order?.reference ?? null;
  const activeStatus = order?.status ?? null;
  useEffect(() => {
    if (!activeRef || !activeStatus) {
      setLive(false);
      return;
    }
    if (activeStatus === "COMPLETED" || activeStatus === "CANCELLED") {
      setLive(false);
      return;
    }
    const creds = credsRef.current;
    if (!creds) return;
    setLive(true);
    let stopped = false;
    const id = setInterval(async () => {
      if (stopped) return;
      try {
        const res = await fetch("/api/orders/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(creds),
          cache: "no-store",
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok) {
          setOrder(data.order as TrackedOrder);
          setLastUpdated(Date.now());
        }
      } catch {
        /* keep the last known state and retry on the next tick */
      }
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [activeRef, activeStatus]);

  useEffect(() => {
    if (!order) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.reference]);

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    if (!reference.trim() || phone.replace(/\D/g, "").length < 9) {
      setError(t.track.notFound);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: reference.trim(), phone: phone.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setOrder(null);
        setError(res.status === 429 ? t.errors.rateLimited : data?.error || t.track.notFound);
        return;
      }
      const snapshot: Recent = { reference: data.order.reference, phone: phone.trim() };
      credsRef.current = snapshot;
      setOrder(data.order as TrackedOrder);
      setLastUpdated(Date.now());
      setRecent(snapshot);
      try {
        localStorage.setItem("sip_last_order", JSON.stringify(snapshot));
      } catch {
        /* storage unavailable */
      }
    } catch {
      setError(t.errors.generic);
    } finally {
      setLoading(false);
    }
  }

  function etaText(o: TrackedOrder): string | null {
    if (!o.promisedAt) return null;
    if (o.status === "COMPLETED") return t.track.etaDone;
    if (o.status === "CANCELLED") return null;
    const diff = new Date(o.promisedAt).getTime() - now;
    if (diff > 60_000) return fmt(t.track.etaCountdown, { min: Math.round(diff / 60_000) });
    if (diff > -5 * 60_000) return t.track.etaDueNow;
    return t.track.etaOverdue;
  }

  const steps = order
    ? ORDER_STATUS_FLOW.filter((s) => !(order.fulfillment === "PICKUP" && s === "OUT_FOR_DELIVERY"))
    : [];
  const currentIndex = order && order.status !== "CANCELLED" ? steps.indexOf(order.status) : -1;
  const stepEvent = (s: OrderStatus) => order?.history.find((h) => h.status === s) ?? null;
  const cancelledEvent = order?.status === "CANCELLED" ? [...order.history].reverse().find((h) => h.status === "CANCELLED") : null;
  const hasMap =
    order?.fulfillment === "DELIVERY" && order.deliveryLat != null && order.deliveryLng != null;
  const eta = order ? etaText(order) : null;

  return (
    <div className="bg-cream-50">
      <div className="wrap py-10 sm:py-14">
        <div className="mx-auto max-w-3xl">
          <p className="eyebrow">{t.track.kicker}</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
            {t.track.title}
          </h1>
          <p className="mt-2 max-w-xl text-[15px] text-ink-soft">{t.track.intro}</p>

          <form onSubmit={onSubmit} noValidate className="card mt-7 p-5 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <div>
                <label htmlFor="tr-ref" className="label">{t.track.reference}</label>
                <input
                  id="tr-ref"
                  value={reference}
                  onChange={(e) => setReference(e.target.value.toUpperCase())}
                  placeholder={t.track.referencePh}
                  className="input font-mono uppercase tracking-wide"
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="tr-phone" className="label">{t.track.phone}</label>
                <input
                  id="tr-phone"
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t.track.phonePh}
                  className="input"
                  autoComplete="tel"
                />
              </div>
              <button type="submit" disabled={loading} className="btn btn-primary btn-md sm:mb-0">
                {loading ? <Loader2 size={16} className="animate-spin" /> : <PackageSearch size={16} />}
                {loading ? t.track.tracking : t.track.track}
              </button>
            </div>
            {recent && (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                <span>{t.track.recent}:</span>
                <span className="rounded-full bg-cream-200 px-2.5 py-1 font-mono font-semibold text-forest-900">
                  {recent.reference}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setReference(recent.reference);
                    setPhone(recent.phone);
                  }}
                  className="font-semibold text-forest-800 underline decoration-gold-500 decoration-2 underline-offset-4 hover:text-forest-950"
                >
                  {t.track.useRecent}
                </button>
              </div>
            )}
          </form>

          {error && (
            <p role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </p>
          )}

          {order && (
            <div className="mt-6 space-y-5 animate-fade-up">
              {/* Header card */}
              <section className="card p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
                      {t.checkout.yourReference}
                    </p>
                    <p className="mt-0.5 font-mono text-2xl font-bold tracking-wider text-forest-950">{order.reference}</p>
                    <p className="mt-1 text-sm text-ink-soft">
                      {t.track.orderFor.replace("{name}", order.customerName)} ·{" "}
                      {t.track.placedAt.replace("{date}", formatDate(order.placedAt, lang, true))}
                    </p>
                  </div>
                  <span className={cn("badge border", ORDER_STATUS_TONE[order.status])}>
                    {label(ORDER_STATUS_LABELS[order.status], lang)}
                  </span>
                </div>

                {order.promisedAt && order.status !== "CANCELLED" && (
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-gold-500/50 bg-gold-100/40 px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Clock size={18} className="shrink-0 text-gold-700" />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gold-800">
                          {order.fulfillment === "DELIVERY" ? t.track.promised : t.track.promisedPickup}
                        </p>
                        <p className="font-semibold text-forest-950">
                          {formatDate(order.promisedAt, lang, true)}
                          {eta && <span className="ml-2 font-normal text-ink-soft">· {eta}</span>}
                        </p>
                      </div>
                    </div>
                    {live && (
                      <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-forest-800">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-forest-600 opacity-60" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-forest-700" />
                        </span>
                        {t.track.live}
                      </span>
                    )}
                  </div>
                )}
                {live && (
                  <p className="mt-1.5 text-right text-[11px] text-ink-muted">
                    {t.track.liveHint}
                    {lastUpdated ? ` · ${t.track.updatedAt.replace("{time}", formatDate(new Date(lastUpdated), lang, true))}` : ""}
                  </p>
                )}

                {order.status === "CANCELLED" && (
                  <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                    <p className="font-semibold">{t.track.cancelledNote}</p>
                    {(order.cancelReason || cancelledEvent?.note) && (
                      <p className="mt-1">
                        {t.track.cancelReason}: {order.cancelReason || cancelledEvent?.note}
                      </p>
                    )}
                  </div>
                )}

                {/* Timeline */}
                <ol className="mt-6 space-y-0">
                  {steps.map((s, idx) => {
                    const done = currentIndex >= 0 && idx < currentIndex;
                    const current = idx === currentIndex;
                    const ev = stepEvent(s);
                    return (
                      <li key={s} className="flex gap-3.5">
                        <div className="flex flex-col items-center">
                          <span
                            className={cn(
                              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold transition-colors duration-500",
                              done && "border-forest-800 bg-forest-800 text-cream-50",
                              current && "border-gold-500 bg-gold-100 text-gold-700 ring-4 ring-gold-100",
                              !done && !current && "border-line bg-white text-ink-muted",
                            )}
                          >
                            {done ? <Check size={14} /> : idx + 1}
                          </span>
                          {idx < steps.length - 1 && (
                            <span className={cn("w-0.5 flex-1 min-h-6 transition-colors duration-500", done ? "bg-forest-700" : "bg-line")} />
                          )}
                        </div>
                        <div className={cn("pb-5", idx === steps.length - 1 && "pb-0")}>
                          <p
                            className={cn(
                              "text-sm font-semibold leading-7",
                              current ? "text-forest-950" : done ? "text-forest-900" : "text-ink-muted",
                            )}
                          >
                            {label(ORDER_STATUS_LABELS[s], lang)}
                          </p>
                          {ev && <p className="-mt-1 text-xs text-ink-muted">{formatDate(ev.at, lang, true)}</p>}
                          {ev?.note && s !== "PENDING" && (
                            <p className="mt-0.5 rounded-lg bg-cream-100 px-2 py-1 text-xs text-ink-soft">{ev.note}</p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>

              {/* Details */}
              <section className="card p-5 sm:p-6">
                <div className="grid gap-4 text-sm sm:grid-cols-2">
                  <div className="flex items-start gap-2.5">
                    <ReceiptText size={17} className="mt-0.5 shrink-0 text-gold-600" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{t.track.payment}</p>
                      <span className={cn("badge mt-1 border", PAYMENT_STATUS_TONE[order.paymentStatus])}>
                        {label(PAYMENT_STATUS_LABELS[order.paymentStatus], lang)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Bike size={17} className="mt-0.5 shrink-0 text-gold-600" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{t.track.fulfillment}</p>
                      <p className="mt-0.5 font-medium text-forest-900">
                        {label(FULFILLMENT_LABELS[order.fulfillment], lang)}
                      </p>
                    </div>
                  </div>
                  {order.fulfillment === "DELIVERY" && (order.deliveryAddress || order.zoneName) && (
                    <div className="flex items-start gap-2.5 sm:col-span-2">
                      <MapPin size={17} className="mt-0.5 shrink-0 text-gold-600" />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          {t.track.deliveryAddress}
                        </p>
                        <p className="mt-0.5 font-medium text-forest-900">
                          {[order.deliveryAddress, order.addressDetails].filter(Boolean).join(", ")}
                          {order.zoneName && (
                            <span className="block text-xs font-normal text-ink-muted">
                              {lx(lang, order.zoneName, order.zoneNameAm ?? undefined)}
                              {order.landmark ? ` · ${order.landmark}` : ""}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  )}
                  {hasMap && order.deliveryLat != null && order.deliveryLng != null && (
                    <OrderMap
                      lat={order.deliveryLat}
                      lng={order.deliveryLng}
                      title={t.track.mapTitle}
                      directionsLabel={t.track.directions}
                      openLabel={t.track.openInMaps}
                      className="sm:col-span-2"
                    />
                  )}
                  {order.preferredTime && (
                    <div className="flex items-start gap-2.5">
                      <Clock size={17} className="mt-0.5 shrink-0 text-gold-600" />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          {t.track.preferredTime}
                        </p>
                        <p className="mt-0.5 font-medium text-forest-900">{order.preferredTime}</p>
                      </div>
                    </div>
                  )}
                  {order.instructions && (
                    <div className="sm:col-span-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                        {t.track.instructions}
                      </p>
                      <p className="mt-0.5 text-ink-soft">{order.instructions}</p>
                    </div>
                  )}
                </div>

                <div className="mt-5 border-t border-line pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{t.track.items}</p>
                  <ul className="mt-2.5 space-y-2.5 text-sm">
                    {order.items.map((i, idx) => (
                      <li key={idx} className="flex justify-between gap-3">
                        <span className="text-ink-soft">
                          <span className="font-semibold text-ink">{i.quantity}×</span> {lx(lang, i.name, i.nameAm ?? undefined)}
                          {(i.variantName || i.addOns.length > 0) && (
                            <span className="block text-xs text-ink-muted">
                              {[i.variantName, ...i.addOns.map((a) => lx(lang, a.name, a.nameAm ?? undefined))]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          )}
                          {i.instructions && <span className="block text-xs italic text-ink-muted">{i.instructions}</span>}
                        </span>
                        <span className="shrink-0 font-medium text-ink">{formatETB(i.lineTotal, lang)}</span>
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-ink-soft">{t.common.subtotal}</dt>
                      <dd className="font-medium">{formatETB(order.subtotal, lang)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-ink-soft">{t.common.deliveryFee}</dt>
                      <dd className="font-medium">
                        {order.deliveryFee === 0 ? t.common.free : formatETB(order.deliveryFee, lang)}
                      </dd>
                    </div>
                    <div className="flex justify-between pt-1 text-base">
                      <dt className="font-semibold text-forest-900">{t.common.total}</dt>
                      <dd className="font-bold text-forest-900">{formatETB(order.total, lang)}</dd>
                    </div>
                  </dl>
                </div>
              </section>

              <p className="text-center text-sm text-ink-muted">
                {t.track.needHelp}{" "}
                <Link href="/contact" className="font-semibold text-forest-800 underline decoration-gold-500 decoration-2 underline-offset-4">
                  {t.track.contact}
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

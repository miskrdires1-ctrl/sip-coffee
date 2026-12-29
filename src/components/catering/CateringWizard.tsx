"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Search,
  Store,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { lx } from "@/lib/i18n";
import { formatETB, round2 } from "@/lib/money";
import type { EventTypeDTO, PackageDTO, ServiceDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

export type WizardProduct = {
  id: string;
  name: string;
  nameAm: string | null;
  basePrice: number;
  image: string | null;
  categoryImage: string | null;
  categoryName: string;
  categoryNameAm: string | null;
  isAvailable: boolean;
};

type Props = {
  eventTypes: EventTypeDTO[];
  packages: PackageDTO[];
  services: ServiceDTO[];
  products: WizardProduct[];
  today: string;
  initialEventSlug?: string;
  initialPackageSlug?: string;
};

type SetupKey =
  | "tables"
  | "chairs"
  | "linens"
  | "servingEquipment"
  | "foodArrangement"
  | "beverageStation"
  | "cleanup";

const SETUP_KEYS: SetupKey[] = [
  "tables",
  "chairs",
  "linens",
  "servingEquipment",
  "foodArrangement",
  "beverageStation",
  "cleanup",
];

const EMPTY_SETUP: Record<SetupKey, boolean> = {
  tables: false,
  chairs: false,
  linens: false,
  servingEquipment: false,
  foodArrangement: false,
  beverageStation: false,
  cleanup: false,
};

function makeIdemKey(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `k-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function CateringWizard({ eventTypes, packages, services, products, today, initialEventSlug, initialPackageSlug }: Props) {
  const { lang, t } = useCart();
  const tb = t.cateringBook;

  const [step, setStep] = useState(1);

  // Step 1 — event
  const [eventTypeId, setEventTypeId] = useState(() => eventTypes.find((e) => e.slug === initialEventSlug)?.id ?? "");
  const [eventDate, setEventDate] = useState("");
  const [startTime, setStartTime] = useState("12:00");
  const [endTime, setEndTime] = useState("");
  const [guestCount, setGuestCount] = useState("");
  const [packageId, setPackageId] = useState(() => packages.find((p) => p.slug === initialPackageSlug)?.id ?? "");

  // Step 2 — menu
  const [items, setItems] = useState<Record<string, number>>({});
  const [itemSearch, setItemSearch] = useState("");

  // Step 3 — fulfilment
  const [fulfillment, setFulfillment] = useState<"DELIVERY" | "PICKUP" | "EVENT_SETUP">("DELIVERY");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [venueName, setVenueName] = useState("");
  const [location, setLocation] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const [setupArrivalTime, setSetupArrivalTime] = useState("");
  const [staffCount, setStaffCount] = useState("");
  const [tablesRequired, setTablesRequired] = useState("");
  const [setupReqs, setSetupReqs] = useState<Record<SetupKey, boolean>>(EMPTY_SETUP);
  const [selServices, setSelServices] = useState<Record<string, number>>({});

  // Step 4 — details
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [dietary, setDietary] = useState("");
  const [notes, setNotes] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<{ reference: string; estimate: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [idemKey] = useState(() => makeIdemKey());

  const guests = Math.max(0, Math.floor(Number(guestCount) || 0));
  const pkg = packages.find((p) => p.id === packageId) ?? null;
  const pkgIsCustom = pkg?.slug === "custom";
  const isEventSetup = fulfillment === "EVENT_SETUP";
  const isDelivery = fulfillment === "DELIVERY";
  const isPickup = fulfillment === "PICKUP";

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const suggestQty = Math.max(1, Math.ceil(guests / 10));

  const packageEstimate = pkg && pkg.price != null
    ? pkg.pricing === "PER_PERSON"
      ? round2(pkg.price * guests)
      : pkg.pricing === "FLAT"
        ? pkg.price
        : 0
    : 0;

  const selectedItems = Object.entries(items)
    .filter(([, q]) => q > 0)
    .map(([pid, qty]) => ({ product: productById.get(pid), qty }))
    .filter((x): x is { product: WizardProduct; qty: number } => Boolean(x.product));

  const itemsTotal = round2(selectedItems.reduce((s, x) => s + x.product.basePrice * x.qty, 0));

  const servicesTotal = round2(
    services.reduce((s, sv) => {
      const q = selServices[sv.id] ?? 0;
      if (q <= 0) return s;
      return s + (sv.unit === "PER_GUEST" ? sv.price * guests * q : sv.price * q);
    }, 0),
  );

  const estimateTotal = round2(packageEstimate + itemsTotal + servicesTotal);

  const filteredProducts = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      [p.name, p.nameAm ?? "", p.categoryName, p.categoryNameAm ?? ""].some((v) => v.toLowerCase().includes(q)),
    );
  }, [itemSearch, products]);

  const selectedEventType = eventTypes.find((e) => e.id === eventTypeId) ?? null;

  function setItemQty(pid: string, qty: number) {
    setItems((prev) => {
      const next = { ...prev };
      if (qty <= 0) delete next[pid];
      else next[pid] = Math.min(5000, qty);
      return next;
    });
  }

  function setServiceQty(id: string, qty: number) {
    setSelServices((prev) => ({ ...prev, [id]: Math.max(0, Math.min(10000, qty)) }));
  }

  function validateStep(s: number): boolean {
    const e: Record<string, string> = {};
    if (s === 1) {
      if (!eventTypeId) e.eventTypeId = tb.errors.eventType;
      if (!eventDate || eventDate < today) e.eventDate = tb.errors.date;
      if (!startTime) e.startTime = tb.errors.time;
      if (!Number.isFinite(guests) || guests < 1) e.guestCount = tb.errors.guests;
      if (!packageId) e.packageId = tb.errors.package;
      else if (pkg) {
        if (pkg.minGuests != null && guests > 0 && guests < pkg.minGuests) {
          e.guestCount = t.cateringTrack.guests.replace("{n}", `${pkg.minGuests}+`);
        } else if (pkg.maxGuests != null && guests > pkg.maxGuests) {
          e.guestCount = t.cateringTrack.guests.replace("{n}", `≤ ${pkg.maxGuests}`);
        }
      }
    }
    if (s === 2) {
      if (pkgIsCustom && selectedItems.length === 0) e.items = tb.errors.items;
    }
    if (s === 3) {
      if (isEventSetup && location.trim().length < 3) e.location = tb.errors.venue;
      if (isDelivery && deliveryAddress.trim().length < 3) e.deliveryAddress = tb.errors.deliveryAddress;
    }
    if (s === 4) {
      if (name.trim().length < 2) e.name = tb.errors.name;
      if (phone.replace(/\D/g, "").length < 9) e.phone = tb.errors.phone;
      if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = tb.errors.email;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function goNext() {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(4, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goBack() {
    setErrors({});
    setStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goTo(target: number) {
    if (target < step) {
      setErrors({});
      setStep(target);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    setSubmitError(null);
    if (!validateStep(4)) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/catering", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: name.trim(),
          customerPhone: phone.trim(),
          customerEmail: email.trim() || null,
          eventTypeId,
          eventDate,
          startTime,
          endTime: endTime || null,
          guestCount: guests,
          packageId,
          fulfillment,
          venueName: isPickup ? null : venueName.trim() || null,
          location: isEventSetup ? location.trim() : isDelivery ? deliveryAddress.trim() : null,
          deliveryAddress: isDelivery ? deliveryAddress.trim() : null,
          landmark: isPickup ? null : landmark.trim() || null,
          pickupDate: isPickup ? pickupDate || eventDate : null,
          pickupTime: isPickup ? pickupTime || null : null,
          setupArrivalTime: isEventSetup ? setupArrivalTime || null : null,
          staffCount: isEventSetup && staffCount !== "" ? Number(staffCount) : null,
          tablesRequired: isEventSetup && tablesRequired !== "" ? Number(tablesRequired) : null,
          setupRequirements: isEventSetup ? setupReqs : null,
          dietaryPreferences: dietary.trim() || null,
          specialInstructions: notes.trim() || null,
          additionalServices: services
            .filter((sv) => (selServices[sv.id] ?? 0) > 0)
            .map((sv) => ({ serviceId: sv.id, quantity: selServices[sv.id] })),
          idempotencyKey: idemKey,
          items: selectedItems.map((x) => ({ productId: x.product.id, quantity: x.qty })),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        if (data?.fieldErrors) setErrors((prev) => ({ ...prev, ...data.fieldErrors }));
        setSubmitError(
          res.status === 429 ? t.errors.rateLimited : data?.error || t.errors.generic,
        );
        return;
      }
      const r = data.request;
      try {
        localStorage.setItem("sip_last_catering", JSON.stringify({ reference: r.reference, phone: phone.trim() }));
      } catch {
        /* storage unavailable */
      }
      setSuccess({ reference: r.reference, estimate: Number(r.estimatedTotal ?? 0) });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError(t.errors.generic);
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
          <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-forest-950">{tb.successTitle}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{tb.successText}</p>
          <div className="mt-6 rounded-2xl border border-dashed border-gold-500/60 bg-gold-100/50 px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-700">{tb.yourReference}</p>
            <div className="mt-1.5 flex items-center justify-center gap-3">
              <span className="font-mono text-3xl font-bold tracking-wider text-forest-950" data-testid="catering-reference">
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
          <p className="mt-3 text-sm text-ink-muted">{tb.saveReference}</p>
          {success.estimate > 0 && (
            <p className="mt-4 text-sm text-ink-soft">
              {t.cateringTrack.estimate}: <span className="font-semibold text-forest-900">{formatETB(success.estimate, lang)}</span>
            </p>
          )}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link href={`/catering/track?ref=${encodeURIComponent(success.reference)}`} className="btn btn-primary btn-md">
              {tb.trackRequest}
            </Link>
            <Link href="/catering" className="btn btn-soft btn-md">
              {tb.backToCatering}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const stepLabels = [tb.s1, tb.s2, tb.s3, tb.s4];

  return (
    <div className="wrap py-8 sm:py-12">
      <div className="max-w-2xl">
        <p className="eyebrow">{tb.kicker}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">{tb.title}</h1>
        <p className="mt-2 text-[15px] text-ink-soft">{tb.intro}</p>
      </div>

      {/* Step indicator */}
      <ol className="no-scrollbar mt-7 flex items-center gap-1.5 overflow-x-auto pb-1 sm:gap-2">
        {stepLabels.map((labelText, i) => {
          const n = i + 1;
          const state = n === step ? "current" : n < step ? "done" : "todo";
          return (
            <li key={labelText} className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => goTo(n)}
                disabled={n >= step}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition",
                  state === "current" && "border-forest-800 bg-forest-800 text-cream-50",
                  state === "done" && "border-forest-200 bg-forest-50 text-forest-900 hover:border-forest-400",
                  state === "todo" && "border-line bg-white text-ink-muted",
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold",
                    state === "current" && "bg-gold-400 text-forest-950",
                    state === "done" && "bg-forest-800 text-cream-50",
                    state === "todo" && "bg-cream-200 text-ink-muted",
                  )}
                >
                  {state === "done" ? <Check size={12} /> : n}
                </span>
                {labelText}
              </button>
              {i < stepLabels.length - 1 && <span className="h-px w-4 bg-line sm:w-6" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>

      <form onSubmit={submit} noValidate className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <div className="space-y-6">
          {/* ── Step 1: Event ─────────────────────────────── */}
          {step === 1 && (
            <section className="space-y-6 animate-fade-up">
              <div className="card p-5 sm:p-6">
                <h2 className="font-display text-xl font-semibold text-forest-900">{tb.s1}</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="cw-event" className="label">{tb.eventType}</label>
                    <select
                      id="cw-event"
                      value={eventTypeId}
                      onChange={(e) => setEventTypeId(e.target.value)}
                      className={cn("input", errors.eventTypeId && "input-error")}
                    >
                      <option value="">{tb.eventTypePh}</option>
                      {eventTypes.map((e) => (
                        <option key={e.id} value={e.id}>{lx(lang, e.name, e.nameAm)}</option>
                      ))}
                    </select>
                    {errors.eventTypeId && <p className="err">{errors.eventTypeId}</p>}
                  </div>
                  <div>
                    <label htmlFor="cw-date" className="label">{tb.eventDate}</label>
                    <input
                      id="cw-date"
                      type="date"
                      min={today}
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className={cn("input", errors.eventDate && "input-error")}
                    />
                    {errors.eventDate && <p className="err">{errors.eventDate}</p>}
                  </div>
                  <div>
                    <label htmlFor="cw-guests" className="label">{tb.guests}</label>
                    <input
                      id="cw-guests"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={50000}
                      value={guestCount}
                      onChange={(e) => setGuestCount(e.target.value)}
                      placeholder="e.g. 80"
                      className={cn("input", errors.guestCount && "input-error")}
                    />
                    {errors.guestCount ? <p className="err">{errors.guestCount}</p> : <p className="hint">{tb.guestsHint}</p>}
                  </div>
                  <div>
                    <label htmlFor="cw-start" className="label">{tb.startTime}</label>
                    <input
                      id="cw-start"
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className={cn("input", errors.startTime && "input-error")}
                    />
                    {errors.startTime && <p className="err">{errors.startTime}</p>}
                  </div>
                  <div>
                    <label htmlFor="cw-end" className="label">
                      {tb.endTime} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                    </label>
                    <input
                      id="cw-end"
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="input"
                    />
                  </div>
                </div>
              </div>

              <div className="card p-5 sm:p-6">
                <h2 className="font-display text-xl font-semibold text-forest-900">{tb.packageTitle}</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {packages.map((p) => {
                    const active = packageId === p.id;
                    const priceLabel =
                      p.pricing === "PER_PERSON" && p.price != null
                        ? t.catering.packagePerPerson.replace("{price}", formatETB(p.price, lang))
                        : p.pricing === "FLAT" && p.price != null
                          ? t.catering.packageFlat.replace("{price}", formatETB(p.price, lang))
                          : t.catering.packageCustom;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPackageId(p.id)}
                        aria-pressed={active}
                        className={cn(
                          "relative rounded-2xl border p-4 text-left transition",
                          active
                            ? "border-forest-800 bg-forest-50 ring-1 ring-forest-800"
                            : "border-line bg-white hover:border-forest-300",
                        )}
                      >
                        {p.isFeatured && (
                          <span className="absolute right-3 top-3 rounded-full bg-gold-400 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-forest-950">
                            {t.catering.popular}
                          </span>
                        )}
                        <span className="block font-display text-lg font-semibold text-forest-950">
                          {lx(lang, p.name, p.nameAm)}
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-ink-soft">
                          {lx(lang, p.description, p.descriptionAm)}
                        </span>
                        <span className="mt-2 block text-sm font-semibold text-forest-800">{priceLabel}</span>
                        {(p.minGuests != null || p.maxGuests != null) && (
                          <span className="mt-0.5 block text-xs text-ink-muted">
                            {p.minGuests != null && p.maxGuests != null
                              ? t.cateringTrack.guests.replace("{n}", `${p.minGuests}–${p.maxGuests}`)
                              : p.minGuests != null
                                ? t.cateringTrack.guests.replace("{n}", `${p.minGuests}+`)
                                : t.cateringTrack.guests.replace("{n}", `≤ ${p.maxGuests}`)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {errors.packageId && <p className="err mt-2">{errors.packageId}</p>}
              </div>
            </section>
          )}

          {/* ── Step 2: Menu ──────────────────────────────── */}
          {step === 2 && (
            <section className="space-y-6 animate-fade-up">
              <div className="card p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-forest-900">{tb.itemsTitle}</h2>
                    <p className="mt-1 text-sm text-ink-soft">{tb.itemsSub}</p>
                  </div>
                  <span className="badge bg-forest-50 text-forest-800">{tb.itemsSelected.replace("{n}", String(selectedItems.length))}</span>
                </div>
                {pkg && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-cream-100 px-4 py-3 text-sm text-ink-soft">
                    <Info size={16} className="mt-0.5 shrink-0 text-gold-600" />
                    <span>
                      <span className="font-semibold text-forest-900">{lx(lang, pkg.name, pkg.nameAm)}:</span>{" "}
                      {pkgIsCustom ? tb.packageCustomNote : tb.packageIncluded}
                    </span>
                  </div>
                )}
                <div className="relative mt-4">
                  <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
                  <input
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder={tb.itemsSearch}
                    className="input pl-10"
                    aria-label={tb.itemsSearch}
                  />
                </div>
                {errors.items && (
                  <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{errors.items}</p>
                )}

                <ul className="mt-4 max-h-[30rem] space-y-2 overflow-y-auto pr-1">
                  {filteredProducts.map((p) => {
                    const qty = items[p.id] ?? 0;
                    return (
                      <li
                        key={p.id}
                        className={cn(
                          "flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition",
                          qty > 0 ? "border-forest-300 bg-forest-50/60" : "border-line-soft bg-white",
                          !p.isAvailable && "opacity-55",
                        )}
                      >
                        {(p.image ?? p.categoryImage) ? (
                          <img src={(p.image ?? p.categoryImage) as string} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                        ) : (
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cream-200 text-forest-700">
                            <UtensilsCrossed size={18} />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-forest-950">{lx(lang, p.name, p.nameAm)}</p>
                          <p className="truncate text-xs text-ink-muted">
                            {lx(lang, p.categoryName, p.categoryNameAm)} · {formatETB(p.basePrice, lang)}
                            {!p.isAvailable ? ` · ${t.common.soldOut}` : ""}
                          </p>
                        </div>
                        {qty > 0 ? (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setItemQty(p.id, qty - 1)}
                              aria-label={t.common.remove}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white text-forest-900 transition hover:border-forest-300"
                            >
                              <Minus size={14} />
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={5000}
                              value={qty}
                              onChange={(e) => setItemQty(p.id, Number(e.target.value) || 0)}
                              aria-label={t.common.quantity}
                              className="h-8 w-14 rounded-lg border border-line bg-white text-center text-sm font-semibold text-forest-950"
                            />
                            <button
                              type="button"
                              onClick={() => setItemQty(p.id, qty + 1)}
                              aria-label={t.cateringBook.itemsTitle}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white text-forest-900 transition hover:border-forest-300"
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex shrink-0 items-center gap-1.5">
                            {guests > 0 && (
                              <button
                                type="button"
                                disabled={!p.isAvailable}
                                onClick={() => setItemQty(p.id, suggestQty)}
                                className="rounded-full border border-line px-2.5 py-1 text-[11px] font-medium text-ink-soft transition hover:border-forest-300 hover:text-forest-900 disabled:opacity-50"
                                title={tb.perGuestQty.replace("{n}", String(suggestQty))}
                              >
                                {tb.perGuestQty.replace("{n}", String(suggestQty))}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={!p.isAvailable}
                              onClick={() => setItemQty(p.id, 1)}
                              aria-label={`${t.common.addToCart} — ${p.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-forest-800 text-cream-50 transition hover:bg-forest-700 disabled:opacity-40"
                            >
                              <Plus size={15} />
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                  {filteredProducts.length === 0 && (
                    <li className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink-muted">
                      {t.menuPage.noResults}
                    </li>
                  )}
                </ul>
              </div>
            </section>
          )}

          {/* ── Step 3: Fulfilment ────────────────────────── */}
          {step === 3 && (
            <section className="space-y-6 animate-fade-up">
              <div className="card p-5 sm:p-6">
                <h2 className="font-display text-xl font-semibold text-forest-900">{tb.fulfillmentTitle}</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {([
                    { key: "DELIVERY" as const, Icon: Truck, title: tb.fDelivery, hint: tb.fDeliveryHint },
                    { key: "PICKUP" as const, Icon: Store, title: tb.fPickup, hint: tb.fPickupHint },
                    { key: "EVENT_SETUP" as const, Icon: UtensilsCrossed, title: tb.fSetup, hint: tb.fSetupHint },
                  ]).map(({ key, Icon, title, hint }) => {
                    const active = fulfillment === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setFulfillment(key)}
                        aria-pressed={active}
                        className={cn(
                          "flex items-start gap-3 rounded-2xl border p-4 text-left transition",
                          active ? "border-forest-800 bg-forest-50 ring-1 ring-forest-800" : "border-line bg-white hover:border-forest-300",
                        )}
                      >
                        <Icon size={20} className={cn("mt-0.5 shrink-0", active ? "text-forest-800" : "text-ink-muted")} />
                        <span>
                          <span className="block text-sm font-semibold text-forest-900">{title}</span>
                          <span className="mt-0.5 block text-xs leading-snug text-ink-muted">{hint}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {isDelivery && (
                  <div className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="cw-addr" className="label">{tb.deliveryAddress}</label>
                      <input
                        id="cw-addr"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder={tb.deliveryAddressPh}
                        className={cn("input", errors.deliveryAddress && "input-error")}
                      />
                      {errors.deliveryAddress && <p className="err">{errors.deliveryAddress}</p>}
                    </div>
                    <div>
                      <label htmlFor="cw-landmark" className="label">
                        {tb.landmark} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                      </label>
                      <input id="cw-landmark" value={landmark} onChange={(e) => setLandmark(e.target.value)} className="input" />
                    </div>
                  </div>
                )}

                {isPickup && (
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="cw-pdate" className="label">{tb.pickupDate}</label>
                      <input
                        id="cw-pdate"
                        type="date"
                        min={today}
                        value={pickupDate || eventDate}
                        onChange={(e) => setPickupDate(e.target.value)}
                        className="input"
                      />
                    </div>
                    <div>
                      <label htmlFor="cw-ptime" className="label">
                        {tb.pickupTime} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                      </label>
                      <input id="cw-ptime" type="time" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} className="input" />
                    </div>
                  </div>
                )}

                {isEventSetup && (
                  <div className="mt-5 space-y-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="cw-venue" className="label">
                          {tb.venueName} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                        </label>
                        <input
                          id="cw-venue"
                          value={venueName}
                          onChange={(e) => setVenueName(e.target.value)}
                          placeholder={tb.venueNamePh}
                          className="input"
                        />
                      </div>
                      <div>
                        <label htmlFor="cw-loc" className="label">{tb.location}</label>
                        <input
                          id="cw-loc"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          placeholder={tb.locationPh}
                          className={cn("input", errors.location && "input-error")}
                        />
                        {errors.location && <p className="err">{errors.location}</p>}
                      </div>
                      <div>
                        <label htmlFor="cw-landmark2" className="label">
                          {tb.landmark} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                        </label>
                        <input id="cw-landmark2" value={landmark} onChange={(e) => setLandmark(e.target.value)} className="input" />
                      </div>
                      <div>
                        <label htmlFor="cw-arrival" className="label">
                          {tb.setupArrivalTime} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                        </label>
                        <input
                          id="cw-arrival"
                          type="time"
                          value={setupArrivalTime}
                          onChange={(e) => setSetupArrivalTime(e.target.value)}
                          className="input"
                        />
                      </div>
                      <div>
                        <label htmlFor="cw-staff" className="label">{tb.staffCount}</label>
                        <input
                          id="cw-staff"
                          type="number"
                          min={0}
                          max={500}
                          value={staffCount}
                          onChange={(e) => setStaffCount(e.target.value)}
                          className="input"
                        />
                        <p className="hint">{tb.staffCountHint}</p>
                      </div>
                      <div>
                        <label htmlFor="cw-tables" className="label">
                          {tb.tablesRequired} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                        </label>
                        <input
                          id="cw-tables"
                          type="number"
                          min={0}
                          max={2000}
                          value={tablesRequired}
                          onChange={(e) => setTablesRequired(e.target.value)}
                          className="input"
                        />
                      </div>
                    </div>
                    <fieldset>
                      <legend className="label">{tb.setupReqTitle}</legend>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {SETUP_KEYS.map((k) => (
                          <label
                            key={k}
                            className={cn(
                              "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition",
                              setupReqs[k] ? "border-forest-700 bg-forest-50 text-forest-950" : "border-line bg-white text-ink-soft hover:border-forest-300",
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={setupReqs[k]}
                              onChange={(e) => setSetupReqs((prev) => ({ ...prev, [k]: e.target.checked }))}
                              className="h-4 w-4 accent-forest-800"
                            />
                            {tb.setupReq[k]}
                          </label>
                        ))}
                      </div>
                      <p className="hint mt-2">{t.catering.packagesSub}</p>
                    </fieldset>
                  </div>
                )}
              </div>

              {services.length > 0 && (
                <div className="card p-5 sm:p-6">
                  <h2 className="font-display text-xl font-semibold text-forest-900">{tb.servicesTitle}</h2>
                  <p className="mt-1 text-sm text-ink-soft">{tb.servicesSub}</p>
                  <ul className="mt-4 space-y-2">
                    {services.map((sv) => {
                      const qty = selServices[sv.id] ?? 0;
                      const active = qty > 0;
                      const unitPrice = sv.unit === "PER_GUEST" ? round2(sv.price * guests * qty) : round2(sv.price * qty);
                      return (
                        <li
                          key={sv.id}
                          className={cn(
                            "rounded-2xl border px-3 py-3 transition",
                            active ? "border-forest-300 bg-forest-50/60" : "border-line-soft bg-white",
                          )}
                        >
                          <div className="flex items-start gap-3">
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={(e) => setServiceQty(sv.id, e.target.checked ? 1 : 0)}
                              className="mt-1 h-4 w-4 shrink-0 accent-forest-800"
                              aria-label={lx(lang, sv.name, sv.nameAm)}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-forest-950">{lx(lang, sv.name, sv.nameAm)}</p>
                              {(sv.description || sv.descriptionAm) && (
                                <p className="mt-0.5 text-xs leading-snug text-ink-muted">{lx(lang, sv.description, sv.descriptionAm)}</p>
                              )}
                              <p className="mt-1 text-xs font-medium text-forest-800">
                                {sv.price > 0 ? (
                                  <>
                                    {formatETB(sv.price, lang)}
                                    {sv.unit === "PER_GUEST" ? ` / ${t.common.perGuest}` : ""}
                                  </>
                                ) : (
                                  t.catering.packagePricingQuote
                                )}
                              </p>
                            </div>
                            {active && (
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setServiceQty(sv.id, qty - 1)}
                                  aria-label={t.common.remove}
                                  className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white text-forest-900"
                                >
                                  <Minus size={14} />
                                </button>
                                <span className="w-8 text-center text-sm font-semibold text-forest-950">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => setServiceQty(sv.id, qty + 1)}
                                  aria-label={sv.name}
                                  className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white text-forest-900"
                                >
                                  <Plus size={14} />
                                </button>
                              </div>
                            )}
                          </div>
                          {active && (
                            <p className="mt-2 pl-7 text-xs text-ink-muted">
                              {tb.serviceEstimate}: <span className="font-semibold text-forest-900">{formatETB(unitPrice, lang)}</span>
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* ── Step 4: Details & review ──────────────────── */}
          {step === 4 && (
            <section className="space-y-6 animate-fade-up">
              <div className="card p-5 sm:p-6">
                <h2 className="font-display text-xl font-semibold text-forest-900">{tb.detailsTitle}</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cw-name" className="label">{tb.name}</label>
                    <input
                      id="cw-name"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={tb.namePh}
                      className={cn("input", errors.name && "input-error")}
                    />
                    {errors.name && <p className="err">{errors.name}</p>}
                  </div>
                  <div>
                    <label htmlFor="cw-phone" className="label">{tb.phone}</label>
                    <input
                      id="cw-phone"
                      type="tel"
                      inputMode="tel"
                      dir="ltr"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={tb.phonePh}
                      className={cn("input", errors.phone && "input-error")}
                    />
                    {errors.phone && <p className="err">{errors.phone}</p>}
                  </div>
                  <div>
                    <label htmlFor="cw-email" className="label">
                      {tb.email} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                    </label>
                    <input
                      id="cw-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={tb.emailPh}
                      className={cn("input", errors.email && "input-error")}
                    />
                    {errors.email && <p className="err">{errors.email}</p>}
                  </div>
                  <div>
                    <label htmlFor="cw-diet" className="label">
                      {tb.dietary} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                    </label>
                    <input
                      id="cw-diet"
                      value={dietary}
                      onChange={(e) => setDietary(e.target.value)}
                      placeholder={tb.dietaryPh}
                      className="input"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="cw-notes" className="label">
                      {tb.notes} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                    </label>
                    <textarea
                      id="cw-notes"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={tb.notesPh}
                      className="input"
                      maxLength={800}
                    />
                  </div>
                </div>
              </div>

              <div className="card p-5 sm:p-6">
                <h2 className="font-display text-xl font-semibold text-forest-900">{tb.reviewTitle}</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
                    <dt className="font-semibold text-ink-muted">{tb.reviewEvent}</dt>
                    <dd className="text-right text-ink">
                      {selectedEventType ? lx(lang, selectedEventType.name, selectedEventType.nameAm) : "—"}
                      <span className="block text-xs text-ink-muted">
                        {eventDate} · {startTime}
                        {endTime ? `–${endTime}` : ""} · {t.cateringTrack.guests.replace("{n}", String(guests))}
                        {pkg ? ` · ${lx(lang, pkg.name, pkg.nameAm)}` : ""}
                      </span>
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
                    <dt className="font-semibold text-ink-muted">{tb.reviewMenu}</dt>
                    <dd className="text-right text-ink">
                      {selectedItems.length === 0 ? (
                        <span className="text-ink-muted">{tb.noItemsSelected}</span>
                      ) : (
                        <>
                          {selectedItems.reduce((s, x) => s + x.qty, 0)} ×{" "}
                          <span className="font-semibold">{formatETB(itemsTotal, lang)}</span>
                          <span className="mt-1 block text-xs text-ink-muted">
                            {selectedItems.map((x) => `${lx(lang, x.product.name, x.product.nameAm)} ×${x.qty}`).join(", ")}
                          </span>
                        </>
                      )}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
                    <dt className="font-semibold text-ink-muted">{tb.reviewFulfilment}</dt>
                    <dd className="text-right text-ink">
                      {isDelivery ? tb.fDelivery : isPickup ? tb.fPickup : tb.fSetup}
                      <span className="block text-xs text-ink-muted">
                        {isDelivery && [deliveryAddress, landmark].filter(Boolean).join(" · ")}
                        {isPickup && [pickupDate || eventDate, pickupTime].filter(Boolean).join(" · ")}
                        {isEventSetup &&
                          [
                            venueName,
                            location,
                            staffCount ? `${tb.staffCount}: ${staffCount}` : null,
                            tablesRequired ? `${tb.tablesRequired}: ${tablesRequired}` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                      </span>
                    </dd>
                  </div>
                  {servicesTotal > 0 && (
                    <div className="flex justify-between gap-4">
                      <dt className="font-semibold text-ink-muted">{t.cateringTrack.additionalServices}</dt>
                      <dd className="text-right text-ink">{formatETB(servicesTotal, lang)}</dd>
                    </div>
                  )}
                </dl>
                <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-gold-100/60 px-4 py-3 text-sm text-ink-soft">
                  <Info size={16} className="mt-0.5 shrink-0 text-gold-700" />
                  <span>{tb.estimateNote}</span>
                </div>
                {submitError && (
                  <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">
                    {submitError}
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Nav buttons */}
          <div className="flex items-center justify-between gap-3">
            {step > 1 ? (
              <button type="button" onClick={goBack} className="btn btn-outline btn-md">
                <ArrowLeft size={16} />
                {t.common.back}
              </button>
            ) : (
              <Link href="/catering" className="btn btn-ghost btn-md">
                <ArrowLeft size={16} />
                {tb.backToCatering}
              </Link>
            )}
            {step < 4 ? (
              <button type="button" onClick={goNext} className="btn btn-primary btn-md">
                {t.common.next}
                <ArrowRight size={16} />
              </button>
            ) : (
              <button type="submit" disabled={submitting} className="btn btn-gold btn-lg">
                {submitting && <Loader2 size={17} className="animate-spin" />}
                {submitting ? tb.submitting : tb.submit}
              </button>
            )}
          </div>
        </div>

        {/* Live estimate sidebar */}
        <aside className="card p-5 sm:p-6 lg:sticky lg:top-24">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-700">{tb.reviewEstimate}</p>
          <p className="mt-2 font-display text-3xl font-semibold text-forest-950">{formatETB(estimateTotal, lang)}</p>
          <ul className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
            <li className="flex items-center justify-between gap-2 text-ink-soft">
              <span className="flex items-center gap-1.5"><CalendarDays size={14} className="text-gold-600" />{tb.reviewEvent}</span>
              <span className="text-right font-medium text-ink">
                {selectedEventType ? lx(lang, selectedEventType.name, selectedEventType.nameAm) : "—"}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2 text-ink-soft">
              <span className="flex items-center gap-1.5"><Users size={14} className="text-gold-600" />{tb.guests}</span>
              <span className="font-medium text-ink">{guests > 0 ? t.cateringTrack.guests.replace("{n}", String(guests)) : "—"}</span>
            </li>
            <li className="flex items-center justify-between gap-2 text-ink-soft">
              <span className="flex items-center gap-1.5"><BadgeCheck size={14} className="text-gold-600" />{tb.packageTitle}</span>
              <span className="text-right font-medium text-ink">
                {pkg ? lx(lang, pkg.name, pkg.nameAm) : "—"}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2 text-ink-soft">
              <span className="flex items-center gap-1.5"><MapPin size={14} className="text-gold-600" />{tb.reviewFulfilment}</span>
              <span className="font-medium text-ink">
                {isDelivery ? tb.fDelivery : isPickup ? tb.fPickup : tb.fSetup}
              </span>
            </li>
          </ul>
          <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-soft">{t.cateringTrack.quoteSubtotal}</dt>
              <dd className="font-medium">{formatETB(round2(packageEstimate + itemsTotal), lang)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-soft">{t.cateringTrack.additionalServices}</dt>
              <dd className="font-medium">{formatETB(servicesTotal, lang)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-base">
              <dt className="font-semibold text-forest-900">{t.common.total}</dt>
              <dd className="font-bold text-forest-900">{formatETB(estimateTotal, lang)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-ink-muted">{tb.estimateNote}</p>
        </aside>
      </form>
    </div>
  );
}

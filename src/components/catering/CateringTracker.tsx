"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  BadgeCheck,
  Ban,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Info,
  Loader2,
  Minus,
  PackageSearch,
  Phone,
  Plus,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { lx, type Copy } from "@/lib/i18n";
import { formatETB } from "@/lib/money";
import {
  CATERING_FULFILLMENT_LABELS,
  CATERING_STATUS_LABELS,
  CATERING_STATUS_TONE,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONE,
  label,
} from "@/lib/status";
import { cn, formatDate } from "@/lib/utils";

type ServiceLine = {
  name: string;
  nameAm?: string | null;
  quantity: number;
  estimate?: number;
};

type Req = {
  reference: string;
  status: string;
  paymentStatus: string;
  customerName: string;
  eventTypeName: string;
  eventTypeNameAm: string | null;
  packageName: string;
  packageNameAm: string | null;
  eventDate: string;
  startTime: string;
  endTime: string | null;
  guestCount: number;
  fulfillment: "DELIVERY" | "PICKUP" | "EVENT_SETUP";
  venueName: string | null;
  location: string | null;
  deliveryAddress: string | null;
  landmark: string | null;
  pickupDate: string | null;
  pickupTime: string | null;
  setupArrivalTime: string | null;
  staffCount: number | null;
  tablesRequired: number | null;
  setupRequirements: Record<string, boolean> | null;
  dietaryPreferences: string | null;
  specialInstructions: string | null;
  additionalServices: ServiceLine[];
  items: { name: string; nameAm: string | null; categoryName: string; unitPrice: number; quantity: number; lineTotal: number }[];
  estimatedSubtotal: number | null;
  estimatedTotal: number | null;
  quotedSubtotal: number | null;
  quotedDeliveryFee: number;
  quotedSetupFee: number;
  quotedDiscount: number;
  quotedTotal: number | null;
  quoteNotes: string | null;
  quoteValidUntil: string | null;
  customerApprovedAt: string | null;
  customerApprovalNote: string | null;
  confirmedAt: string | null;
  completedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  history: { status: string; note: string | null; at: string }[];
  canRespond: boolean;
};

type Recent = { reference: string; phone: string };

const SETUP_LABEL_KEYS: Record<string, keyof Copy["cateringBook"]["setupReq"]> = {
  tables: "tables",
  chairs: "chairs",
  linens: "linens",
  servingEquipment: "servingEquipment",
  foodArrangement: "foodArrangement",
  beverageStation: "beverageStation",
  cleanup: "cleanup",
};

export function CateringTracker({ initialReference = "" }: { initialReference?: string }) {
  const { lang, t } = useCart();
  const tt = t.cateringTrack;

  const [reference, setReference] = useState(initialReference);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [req, setReq] = useState<Req | null>(null);
  const [recent, setRecent] = useState<Recent | null>(null);
  const [note, setNote] = useState("");
  const [deciding, setDeciding] = useState<"APPROVE" | "DECLINE" | null>(null);
  const [confirmDecline, setConfirmDecline] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [decisionDone, setDecisionDone] = useState<"APPROVE" | "DECLINE" | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("sip_last_catering");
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

  async function fetchRequest(ref: string, ph: string): Promise<Req | null> {
    const res = await fetch("/api/catering/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: ref.trim(), phone: ph.trim() }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      setReq(null);
      setError(res.status === 429 ? t.errors.rateLimited : data?.error || tt.notFound);
      return null;
    }
    setError(null);
    setReq(data.request as Req);
    const snapshot: Recent = { reference: data.request.reference, phone: ph.trim() };
    setRecent(snapshot);
    try {
      localStorage.setItem("sip_last_catering", JSON.stringify(snapshot));
    } catch {
      /* storage unavailable */
    }
    return data.request as Req;
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    setDecisionDone(null);
    setDecisionError(null);
    if (!reference.trim() || phone.replace(/\D/g, "").length < 9) {
      setError(tt.notFound);
      return;
    }
    setLoading(true);
    try {
      await fetchRequest(reference, phone);
    } catch {
      setError(t.errors.generic);
    } finally {
      setLoading(false);
    }
  }

  async function decide(decision: "APPROVE" | "DECLINE") {
    if (!req) return;
    setDeciding(decision);
    setDecisionError(null);
    try {
      const res = await fetch("/api/catering/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: req.reference, phone: phone.trim(), decision, note: note.trim() || null }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setDecisionError(res.status === 429 ? t.errors.rateLimited : data?.error || t.errors.generic);
        return;
      }
      setDecisionDone(decision);
      setConfirmDecline(false);
      setNote("");
      await fetchRequest(req.reference, phone);
    } catch {
      setDecisionError(t.errors.generic);
    } finally {
      setDeciding(null);
    }
  }

  const statusLabel = (s: string) =>
    label(CATERING_STATUS_LABELS[s as keyof typeof CATERING_STATUS_LABELS] ?? [s, s], lang);
  const statusTone = (s: string) =>
    CATERING_STATUS_TONE[s as keyof typeof CATERING_STATUS_TONE] ?? "bg-stone-100 text-stone-700 border-stone-200";

  const setupActive = req?.setupRequirements
    ? Object.entries(req.setupRequirements)
        .filter(([, v]) => v)
        .map(([k]) => (SETUP_LABEL_KEYS[k] ? t.cateringBook.setupReq[SETUP_LABEL_KEYS[k]] : k))
    : [];

  const showQuotePending =
    req && req.quotedTotal == null && ["REQUEST_RECEIVED", "UNDER_REVIEW", "QUOTATION_PREPARED"].includes(req.status);
  const showEstimate = req && req.estimatedTotal != null && req.quotedTotal == null;

  return (
    <div className="bg-cream-50">
      <div className="wrap py-10 sm:py-14">
        <div className="mx-auto max-w-3xl">
          <p className="eyebrow">{tt.kicker}</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">{tt.title}</h1>
          <p className="mt-2 max-w-xl text-[15px] text-ink-soft">{tt.intro}</p>

          <form onSubmit={onSubmit} noValidate className="card mt-7 p-5 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <div>
                <label htmlFor="ct-ref" className="label">{tt.reference}</label>
                <input
                  id="ct-ref"
                  value={reference}
                  onChange={(e) => setReference(e.target.value.toUpperCase())}
                  placeholder={tt.referencePh}
                  className="input font-mono uppercase tracking-wide"
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="ct-phone" className="label">{tt.phone}</label>
                <input
                  id="ct-phone"
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={tt.phonePh}
                  className="input"
                  autoComplete="tel"
                />
              </div>
              <button type="submit" disabled={loading} className="btn btn-primary btn-md">
                {loading ? <Loader2 size={16} className="animate-spin" /> : <PackageSearch size={16} />}
                {loading ? tt.tracking : tt.track}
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

          {req && (
            <div className="mt-6 space-y-5 animate-fade-up">
              {/* Header */}
              <section className="card p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">{tt.reference}</p>
                    <p className="mt-0.5 font-mono text-2xl font-bold tracking-wider text-forest-950">{req.reference}</p>
                    <p className="mt-1 text-sm text-ink-soft">
                      {tt.requestFor.replace("{name}", req.customerName)} ·{" "}
                      {tt.submitted.replace("{date}", formatDate(req.createdAt, lang, true))}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <span className={cn("badge border", statusTone(req.status))}>{statusLabel(req.status)}</span>
                    <span className={cn("badge border", PAYMENT_STATUS_TONE[req.paymentStatus as keyof typeof PAYMENT_STATUS_TONE] ?? "bg-stone-100 text-stone-700 border-stone-200")}>
                      {label(PAYMENT_STATUS_LABELS[req.paymentStatus as keyof typeof PAYMENT_STATUS_LABELS] ?? [req.paymentStatus, req.paymentStatus], lang)}
                    </span>
                  </div>
                </div>

                {req.status === "CONFIRMED" && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
                    <span>{tt.confirmedNote}</span>
                  </div>
                )}
                {req.status === "REJECTED" && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                    <Ban size={17} className="mt-0.5 shrink-0" />
                    <span>
                      {tt.declinedTitle}
                      {req.rejectionReason ? ` ${req.rejectionReason}` : ""}
                    </span>
                  </div>
                )}
                {req.status === "CANCELLED" && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-stone-200 bg-stone-100 px-4 py-3 text-sm text-stone-700">
                    <Ban size={17} className="mt-0.5 shrink-0" />
                    <span>{t.track.cancelledNote}</span>
                  </div>
                )}

                {/* Event summary */}
                <dl className="mt-5 grid gap-4 border-t border-line pt-4 text-sm sm:grid-cols-2">
                  <div className="flex items-start gap-2.5">
                    <CalendarDays size={17} className="mt-0.5 shrink-0 text-gold-600" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{tt.event}</p>
                      <p className="mt-0.5 font-medium text-forest-900">
                        {lx(lang, req.eventTypeName, req.eventTypeNameAm)} · {lx(lang, req.packageName, req.packageNameAm)}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {formatDate(req.eventDate, lang)} · {req.startTime}
                        {req.endTime ? `–${req.endTime}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Users size={17} className="mt-0.5 shrink-0 text-gold-600" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{tt.guests.replace("{n}", "").trim()}</p>
                      <p className="mt-0.5 font-medium text-forest-900">{tt.guests.replace("{n}", String(req.guestCount))}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 sm:col-span-2">
                    <UtensilsCrossed size={17} className="mt-0.5 shrink-0 text-gold-600" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{tt.fulfilment}</p>
                      <p className="mt-0.5 font-medium text-forest-900">{label(CATERING_FULFILLMENT_LABELS[req.fulfillment], lang)}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {req.fulfillment === "DELIVERY" && [req.deliveryAddress, req.landmark].filter(Boolean).join(" · ")}
                        {req.fulfillment === "PICKUP" &&
                          [req.pickupDate ? formatDate(req.pickupDate, lang) : null, req.pickupTime].filter(Boolean).join(" · ")}
                        {req.fulfillment === "EVENT_SETUP" &&
                          [
                            req.venueName,
                            req.location,
                            req.landmark,
                            req.setupArrivalTime ? `${t.cateringBook.setupArrivalTime}: ${req.setupArrivalTime}` : null,
                            req.staffCount != null ? `${t.cateringBook.staffCount}: ${req.staffCount}` : null,
                            req.tablesRequired != null ? `${t.cateringBook.tablesRequired}: ${req.tablesRequired}` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                      </p>
                      {setupActive.length > 0 && (
                        <p className="mt-1 text-xs text-ink-muted">
                          {tt.requirements}: {setupActive.join(", ")}
                        </p>
                      )}
                    </div>
                  </div>
                  {req.additionalServices.length > 0 && (
                    <div className="sm:col-span-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{tt.additionalServices}</p>
                      <p className="mt-0.5 text-ink-soft">
                        {req.additionalServices
                          .map((s) => `${lx(lang, s.name, s.nameAm ?? undefined)}${s.quantity > 1 ? ` ×${s.quantity}` : ""}`)
                          .join(" · ")}
                      </p>
                    </div>
                  )}
                  {(req.dietaryPreferences || req.specialInstructions) && (
                    <div className="sm:col-span-2 text-ink-soft">
                      {req.dietaryPreferences && (
                        <p>
                          <span className="font-semibold text-forest-900">{t.cateringBook.dietary}:</span> {req.dietaryPreferences}
                        </p>
                      )}
                      {req.specialInstructions && (
                        <p className="mt-1">
                          <span className="font-semibold text-forest-900">{t.cateringBook.notes}:</span> {req.specialInstructions}
                        </p>
                      )}
                    </div>
                  )}
                </dl>

                {req.items.length > 0 && (
                  <div className="mt-5 border-t border-line pt-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{tt.menu}</p>
                    <ul className="mt-2.5 space-y-2 text-sm">
                      {req.items.map((i, idx) => (
                        <li key={idx} className="flex justify-between gap-3">
                          <span className="text-ink-soft">
                            <span className="font-semibold text-ink">{i.quantity}×</span> {lx(lang, i.name, i.nameAm ?? undefined)}
                            <span className="block text-xs text-ink-muted">{i.categoryName}</span>
                          </span>
                          <span className="shrink-0 font-medium text-ink">{formatETB(i.lineTotal, lang)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {showEstimate && (
                  <div className="mt-5 rounded-2xl bg-cream-100 px-4 py-3">
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold text-forest-900">{tt.estimate}</span>
                      <span className="font-bold text-forest-900">{formatETB(req.estimatedTotal ?? 0, lang)}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">{tt.estimateNote}</p>
                  </div>
                )}
              </section>

              {/* Quotation */}
              {showQuotePending && (
                <section className="card flex items-start gap-3 p-5 sm:p-6">
                  <FileText size={20} className="mt-0.5 shrink-0 text-gold-600" />
                  <div>
                    <h2 className="font-display text-xl font-semibold text-forest-900">{tt.quoteTitle}</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{tt.quotePending}</p>
                  </div>
                </section>
              )}

              {req.quotedTotal != null && (
                <section className="card p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold text-forest-900">{tt.quoteTitle}</h2>
                    {req.canRespond && (
                      <span className="badge border bg-violet-100 text-violet-800 border-violet-200">{tt.quoteNotApproved}</span>
                    )}
                  </div>

                  <dl className="mt-4 space-y-2 text-sm">
                    {req.quotedSubtotal != null && (
                      <div className="flex justify-between">
                        <dt className="text-ink-soft">{tt.quoteSubtotal}</dt>
                        <dd className="font-medium">{formatETB(req.quotedSubtotal, lang)}</dd>
                      </div>
                    )}
                    {req.quotedDeliveryFee > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-ink-soft">{tt.quoteDelivery}</dt>
                        <dd className="font-medium">{formatETB(req.quotedDeliveryFee, lang)}</dd>
                      </div>
                    )}
                    {req.quotedSetupFee > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-ink-soft">{tt.quoteSetup}</dt>
                        <dd className="font-medium">{formatETB(req.quotedSetupFee, lang)}</dd>
                      </div>
                    )}
                    {req.quotedDiscount > 0 && (
                      <div className="flex justify-between text-forest-700">
                        <dt>{tt.quoteDiscount}</dt>
                        <dd className="font-medium">− {formatETB(req.quotedDiscount, lang)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-line pt-3 text-base">
                      <dt className="font-semibold text-forest-900">{tt.quoteTotal}</dt>
                      <dd className="font-bold text-forest-950">{formatETB(req.quotedTotal, lang)}</dd>
                    </div>
                  </dl>

                  {req.quoteNotes && (
                    <div className="mt-4 rounded-2xl bg-cream-100 px-4 py-3 text-sm">
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{tt.quoteNotes}</p>
                      <p className="mt-1 whitespace-pre-line text-ink-soft">{req.quoteNotes}</p>
                    </div>
                  )}
                  {req.quoteValidUntil && (
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-muted">
                      <Clock size={13} className="text-gold-600" />
                      {tt.validUntil.replace("{date}", formatDate(req.quoteValidUntil, lang, true))}
                    </p>
                  )}

                  {req.customerApprovedAt && (
                    <p className="mt-4 flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                      <BadgeCheck size={17} className="mt-0.5 shrink-0" />
                      <span>
                        {tt.quoteApproved.replace("{date}", formatDate(req.customerApprovedAt, lang, true))}
                        {req.customerApprovalNote && (
                          <span className="mt-0.5 block text-xs font-normal text-emerald-700">“{req.customerApprovalNote}”</span>
                        )}
                      </span>
                    </p>
                  )}

                  {decisionDone === "APPROVE" && !req.canRespond && (
                    <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                      <p className="font-semibold">{tt.approvedTitle}</p>
                      <p className="mt-0.5">{tt.approvedText}</p>
                    </div>
                  )}
                  {decisionDone === "DECLINE" && (
                    <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                      <p className="font-semibold">{tt.declinedTitle}</p>
                      <p className="mt-0.5">{tt.declinedText}</p>
                    </div>
                  )}

                  {req.canRespond && (
                    <div className="mt-5 border-t border-line pt-4">
                      <label htmlFor="ct-note" className="label">
                        {tt.approvalNote} <span className="font-normal text-ink-muted">({t.common.optional})</span>
                      </label>
                      <textarea
                        id="ct-note"
                        rows={2}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={tt.approvalNotePh}
                        maxLength={500}
                        className="input"
                      />
                      {decisionError && (
                        <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">
                          {decisionError}
                        </p>
                      )}
                      {!confirmDecline ? (
                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => decide("APPROVE")}
                            disabled={deciding !== null}
                            className="btn btn-primary btn-md"
                          >
                            {deciding === "APPROVE" ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                            {deciding === "APPROVE" ? tt.approving : tt.approve}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDecline(true)}
                            disabled={deciding !== null}
                            className="btn btn-outline btn-md"
                          >
                            <Minus size={16} />
                            {tt.decline}
                          </button>
                        </div>
                      ) : (
                        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                          <p className="text-sm text-amber-900">{tt.declinedText}</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => decide("DECLINE")}
                              disabled={deciding !== null}
                              className="btn btn-danger btn-sm"
                            >
                              {deciding === "DECLINE" && <Loader2 size={14} className="animate-spin" />}
                              {deciding === "DECLINE" ? tt.approving : tt.decline}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDecline(false)}
                              disabled={deciding !== null}
                              className="btn btn-ghost btn-sm"
                            >
                              {t.common.cancel}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* Timeline */}
              {req.history.length > 0 && (
                <section className="card p-5 sm:p-6">
                  <h2 className="font-display text-xl font-semibold text-forest-900">{tt.timeline}</h2>
                  <ol className="mt-4">
                    {req.history.map((h, idx) => {
                      const last = idx === req.history.length - 1;
                      return (
                        <li key={idx} className="flex gap-3.5">
                          <div className="flex flex-col items-center">
                            <span
                              className={cn(
                                "mt-1 h-3 w-3 shrink-0 rounded-full border-2",
                                last ? "border-gold-500 bg-gold-400 ring-4 ring-gold-100" : "border-forest-600 bg-forest-600",
                              )}
                            />
                            {!last && <span className="w-0.5 flex-1 min-h-5 bg-line" />}
                          </div>
                          <div className={cn("pb-4", last && "pb-0")}>
                            <p className={cn("text-sm font-semibold", last ? "text-forest-950" : "text-forest-900")}>
                              {statusLabel(h.status)}
                            </p>
                            <p className="text-xs text-ink-muted">{formatDate(h.at, lang, true)}</p>
                            {h.note && <p className="mt-1 text-sm text-ink-soft">{h.note}</p>}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                  <p className="mt-4 flex items-start gap-2 rounded-2xl bg-cream-100 px-4 py-3 text-xs leading-relaxed text-ink-muted">
                    <Info size={14} className="mt-0.5 shrink-0 text-gold-600" />
                    {tt.contractNote}
                  </p>
                </section>
              )}

              <p className="text-center text-sm text-ink-muted">
                {t.track.needHelp}{" "}
                <Link href="/contact" className="font-semibold text-forest-800 underline decoration-gold-500 decoration-2 underline-offset-4">
                  {t.track.contact}
                </Link>
                {" · "}
                <Link href="/catering" className="inline-flex items-center gap-1 font-semibold text-forest-800 underline decoration-gold-500 decoration-2 underline-offset-4">
                  <Phone size={13} />
                  {t.catering.ctaRequest}
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

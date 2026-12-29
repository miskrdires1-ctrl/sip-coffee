import { notFound } from "next/navigation";
import Link from "next/link";
import {
  CalendarClock,
  CalendarHeart,
  CheckSquare,
  Clock,
  Mail,
  MapPin,
  Phone,
  StickyNote,
  User,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { fmtDate, fmtDateTime, toDateInput } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import {
  CATERING_FULFILLMENT_LABELS,
  CATERING_STATUS_LABELS,
  CATERING_STATUS_TONE,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONE,
  label,
} from "@/lib/status";
import { PageHeader, StatusPill } from "@/components/admin/ui";
import { CateringPayment, CateringStatusActions, QuotationForm, StaffAssignments } from "@/components/admin/CateringAdmin";

export const dynamic = "force-dynamic";

const SETUP_KEYS: { key: string; label: string }[] = [
  { key: "tables", label: "Tables" },
  { key: "chairs", label: "Chairs" },
  { key: "linens", label: "Table linens" },
  { key: "servingEquipment", label: "Serving equipment" },
  { key: "foodArrangement", label: "Food arrangement & buffet styling" },
  { key: "beverageStation", label: "Beverage station" },
  { key: "cleanup", label: "Cleanup after the event" },
];

type ServiceLine = { name?: string; nameAm?: string; unit?: string; quantity?: number; price?: number; lineTotal?: number };

function parseServices(value: unknown): ServiceLine[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is ServiceLine => !!v && typeof v === "object");
}

function parseSetup(value: unknown): Record<string, boolean> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = Boolean(v);
  return out;
}

const PRE_CONFIRM: string[] = ["REQUEST_RECEIVED", "UNDER_REVIEW", "QUOTATION_PREPARED", "AWAITING_CUSTOMER_APPROVAL"];

export default async function AdminCateringDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageAccess("catering");
  const { id } = await params;

  const [request, users] = await Promise.all([
    prisma.cateringRequest.findUnique({
      where: { id },
      include: {
        items: { orderBy: { name: "asc" } },
        statusHistory: { orderBy: { createdAt: "asc" }, include: { user: { select: { name: true } } } },
        staffAssignments: { orderBy: { assignedAt: "asc" }, include: { user: { select: { name: true } } } },
        customer: { select: { id: true } },
      },
    }),
    prisma.user.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, role: { select: { name: true } } } }),
  ]);
  if (!request) notFound();

  const setup = parseSetup(request.setupRequirements);
  const setupChecked = SETUP_KEYS.filter((s) => setup[s.key]);
  const services = parseServices(request.additionalServices);
  const quotedTotal = request.quotedTotal != null ? Number(request.quotedTotal) : null;
  const quotedSubtotal = request.quotedSubtotal != null ? Number(request.quotedSubtotal) : null;
  const quotedDeliveryFee = Number(request.quotedDeliveryFee);
  const quotedSetupFee = Number(request.quotedSetupFee);
  const quotedDiscount = Number(request.quotedDiscount);
  const estimatedSubtotal = request.estimatedSubtotal != null ? Number(request.estimatedSubtotal) : null;
  const estimatedTotal = request.estimatedTotal != null ? Number(request.estimatedTotal) : null;
  const finalAmount = request.finalAmount != null ? Number(request.finalAmount) : null;
  const itemsTotal = request.items.reduce((s, it) => s + Number(it.lineTotal), 0);
  const editable = PRE_CONFIRM.includes(request.status);
  const awaiting = request.status === "AWAITING_CUSTOMER_APPROVAL";
  const expired = request.quoteValidUntil ? request.quoteValidUntil.getTime() < Date.now() : false;

  const initialSubtotal =
    request.quotedSubtotal != null ? Number(request.quotedSubtotal).toString() : request.estimatedSubtotal != null ? Number(request.estimatedSubtotal).toString() : "";

  return (
    <div>
      <PageHeader
        title={`Catering ${request.reference}`}
        subtitle={`${request.eventTypeName ?? "Event"} · ${fmtDate(request.eventDate)} · ${request.guestCount} guest${request.guestCount === 1 ? "" : "s"} · requested ${fmtDateTime(request.createdAt)}`}
        back={{ href: "/admin/catering", label: "Catering" }}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill label={label(CATERING_STATUS_LABELS[request.status], "en")} tone={CATERING_STATUS_TONE[request.status]} />
            <StatusPill label={label(PAYMENT_STATUS_LABELS[request.paymentStatus], "en")} tone={PAYMENT_STATUS_TONE[request.paymentStatus]} />
          </div>
        }
      />

      {request.status === "REJECTED" && (
        <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <strong>Rejected.</strong> {request.rejectionReason || "No reason recorded."}
        </div>
      )}
      {request.status === "CANCELLED" && (
        <div className="mb-5 rounded-2xl border border-stone-300 bg-stone-100 px-4 py-3 text-sm text-stone-800">
          <strong>Cancelled booking.</strong> The customer sees this booking as cancelled on the tracking page.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* Event details */}
          <section className="card p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-forest-950">Event details</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <dl className="space-y-3 text-sm">
                <div className="flex items-start gap-2.5">
                  <User size={16} className="mt-0.5 shrink-0 text-ink-muted" />
                  <div>
                    <dt className="text-xs text-ink-muted">Customer</dt>
                    <dd className="font-medium text-forest-950">
                      {request.customerId && request.customer ? (
                        <Link href={`/admin/customers/${request.customerId}`} className="hover:underline">
                          {request.customerName}
                        </Link>
                      ) : (
                        request.customerName
                      )}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone size={16} className="mt-0.5 shrink-0 text-ink-muted" />
                  <div>
                    <dt className="text-xs text-ink-muted">Phone</dt>
                    <dd>
                      <a href={`tel:${request.customerPhone}`} dir="ltr" className="font-medium text-forest-800 hover:underline">
                        {request.customerPhone}
                      </a>
                    </dd>
                  </div>
                </div>
                {request.customerEmail && (
                  <div className="flex items-start gap-2.5">
                    <Mail size={16} className="mt-0.5 shrink-0 text-ink-muted" />
                    <div>
                      <dt className="text-xs text-ink-muted">Email</dt>
                      <dd>
                        <a href={`mailto:${request.customerEmail}`} className="font-medium text-forest-800 hover:underline">
                          {request.customerEmail}
                        </a>
                      </dd>
                    </div>
                  </div>
                )}
              </dl>

              <dl className="space-y-3 text-sm">
                <div className="flex items-start gap-2.5">
                  <CalendarHeart size={16} className="mt-0.5 shrink-0 text-ink-muted" />
                  <div>
                    <dt className="text-xs text-ink-muted">Event</dt>
                    <dd className="font-medium text-forest-950">
                      {request.eventTypeName ?? "—"} · {request.packageName ?? "Custom package"}
                    </dd>
                    <dd className="text-ink-soft">
                      {fmtDate(request.eventDate)} · {request.startTime}
                      {request.endTime ? ` – ${request.endTime}` : ""}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Users size={16} className="mt-0.5 shrink-0 text-ink-muted" />
                  <div>
                    <dt className="text-xs text-ink-muted">Guests</dt>
                    <dd className="font-medium text-forest-950">{request.guestCount}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin size={16} className="mt-0.5 shrink-0 text-ink-muted" />
                  <div>
                    <dt className="text-xs text-ink-muted">Fulfilment</dt>
                    <dd className="font-medium text-forest-950">{label(CATERING_FULFILLMENT_LABELS[request.fulfillment], "en")}</dd>
                    {request.fulfillment === "PICKUP" ? (
                      <dd className="text-ink-soft">
                        Pickup {request.pickupDate ? fmtDate(request.pickupDate) : fmtDate(request.eventDate)}
                        {request.pickupTime ? ` at ${request.pickupTime}` : ""}
                      </dd>
                    ) : (
                      <dd className="text-ink-soft">
                        {request.venueName && <span className="block font-medium text-forest-900">{request.venueName}</span>}
                        {request.location || request.deliveryAddress || "—"}
                        {request.landmark && <span className="block text-xs text-ink-muted">Landmark: {request.landmark}</span>}
                      </dd>
                    )}
                  </div>
                </div>
              </dl>
            </div>

            {request.fulfillment === "EVENT_SETUP" && (
              <div className="mt-5 rounded-xl border border-line bg-cream-50/70 p-4">
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <CheckSquare size={14} />
                  Event setup requested
                </p>
                <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1.5 text-sm text-forest-950">
                  {request.setupArrivalTime && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={14} className="text-ink-muted" /> Arrival {request.setupArrivalTime}
                    </span>
                  )}
                  {request.staffCount != null && (
                    <span className="inline-flex items-center gap-1.5">
                      <Users size={14} className="text-ink-muted" /> {request.staffCount} staff requested
                    </span>
                  )}
                  {request.tablesRequired != null && (
                    <span>Tables: {request.tablesRequired}</span>
                  )}
                </div>
                {setupChecked.length > 0 ? (
                  <ul className="grid gap-1.5 text-sm text-ink-soft sm:grid-cols-2">
                    {setupChecked.map((s) => (
                      <li key={s.key} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-gold-500" aria-hidden="true" />
                        {s.label}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-ink-muted">No specific setup items were ticked.</p>
                )}
              </div>
            )}

            {(request.dietaryPreferences || request.specialInstructions) && (
              <div className="mt-4 space-y-2">
                {request.dietaryPreferences && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-950">
                    <span className="mb-0.5 block text-xs font-semibold uppercase tracking-wide text-amber-800">Dietary preferences</span>
                    {request.dietaryPreferences}
                  </p>
                )}
                {request.specialInstructions && (
                  <p className="rounded-xl border border-line bg-cream-50 px-3.5 py-2.5 text-sm text-ink-soft">
                    <span className="mb-0.5 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      <StickyNote size={12} /> Special instructions
                    </span>
                    {request.specialInstructions}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Items & services */}
          <section className="card overflow-hidden">
            <div className="border-b border-line-soft px-5 py-3.5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-forest-950">
                <UtensilsCrossed size={18} className="text-forest-600" />
                Requested menu &amp; services
              </h2>
            </div>
            {request.items.length === 0 && services.length === 0 ? (
              <p className="px-5 py-6 text-sm text-ink-muted">The customer did not pre-select menu items — build the menu from the package and their notes.</p>
            ) : (
              <>
                {request.items.length > 0 && (
                  <ul className="divide-y divide-line-soft">
                    {request.items.map((it) => (
                      <li key={it.id} className="flex items-start gap-3 px-5 py-3">
                        <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg bg-forest-50 px-1.5 text-xs font-bold text-forest-800">
                          {it.quantity}×
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-forest-950">{it.name}</p>
                          <p className="text-xs text-ink-muted">
                            {it.categoryName ? `${it.categoryName} · ` : ""}
                            {Number(it.unitPrice) > 0 ? `${formatMoney(it.unitPrice)} each` : "Price on quotation"}
                            {it.notes ? ` · ${it.notes}` : ""}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold text-forest-950">{Number(it.lineTotal) > 0 ? formatMoney(it.lineTotal) : "—"}</p>
                      </li>
                    ))}
                  </ul>
                )}
                {services.length > 0 && (
                  <div className="border-t border-line-soft px-5 py-3">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Additional services</p>
                    <ul className="space-y-1.5 text-sm">
                      {services.map((s, i) => (
                        <li key={i} className="flex items-start justify-between gap-3">
                          <span className="text-ink-soft">
                            {s.name ?? "Service"}
                            {s.quantity && s.quantity > 1 ? ` × ${s.quantity}` : ""}
                          </span>
                          <span className="shrink-0 font-medium text-forest-950">
                            {typeof s.lineTotal === "number" && s.lineTotal > 0 ? formatMoney(s.lineTotal) : "Included in quotation"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
            <div className="space-y-1.5 border-t border-line-soft bg-cream-50/60 px-5 py-4 text-sm">
              {request.items.length > 0 && (
                <div className="flex justify-between text-ink-soft">
                  <span>Menu items total</span>
                  <span>{formatMoney(itemsTotal)}</span>
                </div>
              )}
              {estimatedSubtotal != null && (
                <div className="flex justify-between text-ink-soft">
                  <span>Customer-facing estimate{estimatedTotal != null && estimatedTotal !== estimatedSubtotal ? " (with services)" : ""}</span>
                  <span>≈ {formatMoney(estimatedTotal ?? estimatedSubtotal)}</span>
                </div>
              )}
              {quotedTotal != null && (
                <div className="flex justify-between border-t border-line-soft pt-1.5 text-base font-semibold text-forest-950">
                  <span>Quoted total</span>
                  <span>{formatMoney(quotedTotal)}</span>
                </div>
              )}
              {quotedTotal == null && (estimatedTotal ?? estimatedSubtotal) == null && (
                <p className="text-xs text-ink-muted">No estimate was calculated — prepare a quotation below.</p>
              )}
            </div>
          </section>

          {/* Quotation */}
          {quotedTotal != null && (
            <section className="card p-5">
              <h2 className="mb-3 font-display text-lg font-semibold text-forest-950">Current quotation</h2>
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between text-ink-soft">
                  <dt>Subtotal</dt>
                  <dd>{formatMoney(quotedSubtotal ?? 0)}</dd>
                </div>
                {quotedDeliveryFee > 0 && (
                  <div className="flex justify-between text-ink-soft">
                    <dt>Delivery fee</dt>
                    <dd>{formatMoney(quotedDeliveryFee)}</dd>
                  </div>
                )}
                {quotedSetupFee > 0 && (
                  <div className="flex justify-between text-ink-soft">
                    <dt>Setup / service fee</dt>
                    <dd>{formatMoney(quotedSetupFee)}</dd>
                  </div>
                )}
                {quotedDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <dt>Discount</dt>
                    <dd>− {formatMoney(quotedDiscount)}</dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-line-soft pt-1.5 text-base font-semibold text-forest-950">
                  <dt>Total</dt>
                  <dd>{formatMoney(quotedTotal)}</dd>
                </div>
              </dl>
              {request.quoteNotes && <p className="mt-3 rounded-xl bg-cream-50 px-3.5 py-2.5 text-sm text-ink-soft">{request.quoteNotes}</p>}
              <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-ink-muted">
                {request.quoteValidUntil && (
                  <span className={expired && awaiting ? "font-semibold text-amber-700" : ""}>
                    Valid until {fmtDate(request.quoteValidUntil)}
                    {expired ? " (expired)" : ""}
                  </span>
                )}
                {request.customerApprovedAt && <span className="font-semibold text-emerald-700">Approved by customer {fmtDateTime(request.customerApprovedAt)}</span>}
                {request.customerApprovalNote && <span>Customer note: “{request.customerApprovalNote}”</span>}
              </div>
            </section>
          )}

          {/* Quotation form */}
          <QuotationForm
            requestId={request.id}
            editable={editable}
            status={request.status}
            quotedTotal={quotedTotal}
            initial={{
              subtotal: initialSubtotal,
              delivery: quotedDeliveryFee ? String(quotedDeliveryFee) : "0",
              setup: quotedSetupFee ? String(quotedSetupFee) : "0",
              discount: quotedDiscount ? String(quotedDiscount) : "0",
              notes: request.quoteNotes ?? "",
              validUntil: toDateInput(request.quoteValidUntil),
            }}
          />

          {/* Staff */}
          <StaffAssignments
            requestId={request.id}
            assignments={request.staffAssignments.map((a) => ({
              id: a.id,
              staffName: a.staffName,
              role: a.role,
              notes: a.notes,
              status: a.status,
              userId: a.userId,
              userName: a.user?.name ?? null,
            }))}
            users={users.map((u) => ({ id: u.id, name: u.name, roleName: u.role.name }))}
          />

          {/* History */}
          <section className="card p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-forest-950">Status history</h2>
            <ol className="space-y-0">
              {request.statusHistory.map((ev, i) => (
                <li key={ev.id} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < request.statusHistory.length - 1 && <span className="absolute left-[7px] top-4 h-full w-px bg-line" aria-hidden="true" />}
                  <span
                    className={`relative mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-2 border-white ring-1 ring-line ${
                      ev.status === "REJECTED" || ev.status === "CANCELLED" ? "bg-rose-500" : ev.status === "COMPLETED" || ev.status === "CONFIRMED" ? "bg-emerald-500" : "bg-forest-600"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-forest-950">
                      {label(CATERING_STATUS_LABELS[ev.status], "en")}
                      {ev.user && <span className="font-normal text-ink-muted"> · by {ev.user.name}</span>}
                    </p>
                    {ev.note && <p className="text-sm text-ink-soft">{ev.note}</p>}
                    <p className="text-xs text-ink-muted">{fmtDateTime(ev.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <CateringStatusActions
            requestId={request.id}
            status={request.status}
            fulfilment={request.fulfillment}
            customerApprovedAt={request.customerApprovedAt ? request.customerApprovedAt.toISOString() : null}
            customerName={request.customerName}
            quoteValidUntil={request.quoteValidUntil ? request.quoteValidUntil.toISOString() : null}
            quotedTotal={quotedTotal}
          />

          <CateringPayment
            requestId={request.id}
            paymentStatus={request.paymentStatus}
            finalAmount={finalAmount}
            quotedTotal={quotedTotal}
            paidAt={request.paidAt ? request.paidAt.toISOString() : null}
          />

          <section className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-forest-950">
              <CalendarClock size={18} className="text-forest-600" />
              Timeline
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Request received</dt>
                <dd className="text-right text-forest-950">{fmtDateTime(request.createdAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Event date</dt>
                <dd className="text-right text-forest-950">
                  {fmtDate(request.eventDate)} · {request.startTime}
                </dd>
              </div>
              {request.confirmedAt && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">Confirmed</dt>
                  <dd className="text-right text-forest-950">{fmtDateTime(request.confirmedAt)}</dd>
                </div>
              )}
              {request.completedAt && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">Completed</dt>
                  <dd className="text-right text-forest-950">{fmtDateTime(request.completedAt)}</dd>
                </div>
              )}
              {request.paidAt && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">Paid</dt>
                  <dd className="text-right text-forest-950">{fmtDateTime(request.paidAt)}</dd>
                </div>
              )}
            </dl>
            <p className="mt-3 border-t border-line-soft pt-3 text-xs text-ink-muted">
              Customer reference <span className="font-mono font-semibold text-forest-900">{request.reference}</span> — they track and approve quotations at <span className="font-mono">/catering/track</span>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

import { notFound } from "next/navigation";
import Link from "next/link";
import { Clock, Mail, MapPin, Phone, ReceiptText, StickyNote, User } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { fmtDateTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import {
  FULFILLMENT_LABELS,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONE,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONE,
  label,
} from "@/lib/status";
import { PageHeader, StatusPill } from "@/components/admin/ui";
import { OrderActions, type OrderChecklistEvent } from "@/components/admin/OrderActions";
import { OrderMap } from "@/components/map/OrderMap";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type StoredAddOn = { name?: string; price?: number };

function parseAddOns(value: unknown): StoredAddOn[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is StoredAddOn => !!v && typeof v === "object");
}

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageAccess("orders");
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: { orderBy: { createdAt: "asc" } },
      statusHistory: { orderBy: { createdAt: "asc" }, include: { user: { select: { name: true } } } },
      payment: { include: { recordedBy: { select: { name: true } } } },
      deliveryZone: { select: { name: true, fee: true } },
      customer: { select: { id: true, name: true } },
    },
  });
  if (!order) notFound();

  const isDelivery = order.fulfillment === "DELIVERY";
  const hasPin = isDelivery && order.deliveryLat != null && order.deliveryLng != null;
  const promiseDiffMin = order.promisedAt ? Math.round((order.promisedAt.getTime() - Date.now()) / 60000) : null;
  const active = order.status !== "COMPLETED" && order.status !== "CANCELLED";
  const late = active && promiseDiffMin != null && promiseDiffMin < 0;
  const checklistHistory: OrderChecklistEvent[] = order.statusHistory.map((ev) => ({
    status: ev.status,
    at: ev.createdAt.toISOString(),
    note: ev.note,
    userName: ev.user?.name ?? null,
  }));

  return (
    <div>
      <PageHeader
        title={`Order ${order.reference}`}
        subtitle={`Placed ${fmtDateTime(order.placedAt)} · ${label(FULFILLMENT_LABELS[order.fulfillment], "en")}`}
        back={{ href: "/admin/orders", label: "Orders" }}
        actions={
          <div className="flex items-center gap-2">
            <StatusPill label={label(ORDER_STATUS_LABELS[order.status], "en")} tone={ORDER_STATUS_TONE[order.status]} />
            <StatusPill label={label(PAYMENT_STATUS_LABELS[order.paymentStatus], "en")} tone={PAYMENT_STATUS_TONE[order.paymentStatus]} />
          </div>
        }
      />

      {order.status === "CANCELLED" && (
        <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <strong>Cancelled {fmtDateTime(order.cancelledAt)}.</strong> {order.cancelReason || "No reason recorded."}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* Items */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line-soft px-5 py-3.5">
              <h2 className="font-display text-lg font-semibold text-forest-950">Items</h2>
              <span className="text-sm text-ink-muted">{order.items.reduce((s, i) => s + i.quantity, 0)} item(s)</span>
            </div>
            <ul className="divide-y divide-line-soft">
              {order.items.map((it) => {
                const addOns = parseAddOns(it.addOns);
                return (
                  <li key={it.id} className="flex items-start gap-3 px-5 py-3.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-forest-50 text-sm font-bold text-forest-800">
                      {it.quantity}×
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-forest-950">
                        {it.productName}
                        {it.variantName && <span className="font-normal text-ink-soft"> · {it.variantName}</span>}
                      </p>
                      {addOns.length > 0 && (
                        <p className="text-xs text-ink-muted">
                          {addOns.map((a, i) => (
                            <span key={i}>
                              {i > 0 ? ", " : ""}
                              {a.name}
                              {typeof a.price === "number" && a.price > 0 ? ` (+${formatMoney(a.price)})` : ""}
                            </span>
                          ))}
                        </p>
                      )}
                      {it.instructions && (
                        <p className="mt-1 inline-flex items-start gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-900">
                          <StickyNote size={12} className="mt-0.5 shrink-0" />
                          {it.instructions}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-ink-muted">
                        {formatMoney(it.unitPrice)} each
                      </p>
                    </div>
                    <p className="shrink-0 font-semibold text-forest-950">{formatMoney(it.lineTotal)}</p>
                  </li>
                );
              })}
            </ul>
            <div className="space-y-1.5 border-t border-line-soft bg-cream-50/60 px-5 py-4 text-sm">
              <div className="flex justify-between text-ink-soft">
                <span>Subtotal</span>
                <span>{formatMoney(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-ink-soft">
                <span>Delivery fee</span>
                <span>{Number(order.deliveryFee) === 0 ? "Free" : formatMoney(order.deliveryFee)}</span>
              </div>
              <div className="flex justify-between border-t border-line-soft pt-1.5 text-base font-semibold text-forest-950">
                <span>Total</span>
                <span>{formatMoney(order.total)}</span>
              </div>
            </div>
          </section>

          {/* Customer & fulfilment */}
          <section className="card p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-forest-950">Customer &amp; {isDelivery ? "delivery" : "pickup"}</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-start gap-2.5">
                  <User size={16} className="mt-0.5 shrink-0 text-ink-muted" />
                  <div>
                    <dt className="text-xs text-ink-muted">Customer</dt>
                    <dd className="font-medium text-forest-950">
                      {order.customerId && order.customer ? (
                        <Link href={`/admin/customers/${order.customerId}`} className="hover:underline">
                          {order.customerName}
                        </Link>
                      ) : (
                        order.customerName
                      )}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone size={16} className="mt-0.5 shrink-0 text-ink-muted" />
                  <div>
                    <dt className="text-xs text-ink-muted">Phone</dt>
                    <dd>
                      <a href={`tel:${order.customerPhone}`} dir="ltr" className="font-medium text-forest-800 hover:underline">
                        {order.customerPhone}
                      </a>
                    </dd>
                  </div>
                </div>
                {order.customerEmail && (
                  <div className="flex items-start gap-2.5">
                    <Mail size={16} className="mt-0.5 shrink-0 text-ink-muted" />
                    <div>
                      <dt className="text-xs text-ink-muted">Email</dt>
                      <dd>
                        <a href={`mailto:${order.customerEmail}`} className="font-medium text-forest-800 hover:underline">
                          {order.customerEmail}
                        </a>
                      </dd>
                    </div>
                  </div>
                )}
              </dl>

              <dl className="space-y-2.5 text-sm">
                <div className="flex items-start gap-2.5">
                  <MapPin size={16} className="mt-0.5 shrink-0 text-ink-muted" />
                  <div>
                    <dt className="text-xs text-ink-muted">{isDelivery ? "Delivery address" : "Pickup"}</dt>
                    {isDelivery ? (
                      <dd className="text-forest-950">
                        {order.deliveryAddress || "—"}
                        {order.addressDetails && <span className="block text-ink-soft">{order.addressDetails}</span>}
                        {order.deliveryZone && <span className="block text-xs text-ink-muted">Zone: {order.deliveryZone.name}</span>}
                        {order.landmark && <span className="block text-xs text-ink-muted">Landmark: {order.landmark}</span>}
                      </dd>
                    ) : (
                      <dd className="text-ink-soft">Customer collects from the shop.</dd>
                    )}
                  </div>
                </div>
                {order.promisedAt && (
                  <div className="flex items-start gap-2.5">
                    <Clock size={16} className="mt-0.5 shrink-0 text-ink-muted" />
                    <div>
                      <dt className="text-xs text-ink-muted">{isDelivery ? "Promised delivery time" : "Promised ready time"}</dt>
                      <dd className="font-medium text-forest-950">
                        {fmtDateTime(order.promisedAt)}
                        {active && promiseDiffMin != null && (
                          <span
                            className={cn(
                              "ml-2 inline-block rounded-full px-2 py-0.5 text-xs font-semibold align-middle",
                              late ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800",
                            )}
                          >
                            {late ? `${Math.abs(promiseDiffMin)} min overdue` : promiseDiffMin < 1 ? "due now" : `in ${promiseDiffMin} min`}
                          </span>
                        )}
                        {order.status === "COMPLETED" && order.completedAt && (
                          <span
                            className={cn(
                              "ml-2 inline-block rounded-full px-2 py-0.5 text-xs font-semibold align-middle",
                              order.completedAt.getTime() <= order.promisedAt.getTime() + 5 * 60_000
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800",
                            )}
                          >
                            {order.completedAt.getTime() <= order.promisedAt.getTime() + 5 * 60_000
                              ? "on time"
                              : `${Math.max(1, Math.round((order.completedAt.getTime() - order.promisedAt.getTime()) / 60000))} min late`}
                          </span>
                        )}
                      </dd>
                    </div>
                  </div>
                )}
                {order.preferredTime && (
                  <div className="flex items-start gap-2.5">
                    <Clock size={16} className="mt-0.5 shrink-0 text-ink-muted" />
                    <div>
                      <dt className="text-xs text-ink-muted">Preferred time</dt>
                      <dd className="text-forest-950">{order.preferredTime}</dd>
                    </div>
                  </div>
                )}
              </dl>
            </div>
            {hasPin && order.deliveryLat != null && order.deliveryLng != null && (
              <OrderMap lat={order.deliveryLat} lng={order.deliveryLng} title="Pinned delivery location" className="mt-5" />
            )}
            {isDelivery && !hasPin && (
              <p className="mt-4 text-xs text-ink-muted">The customer did not drop a map pin with this order — use the address and landmark above.</p>
            )}
            {order.instructions && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-950">
                <p className="mb-0.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-800">
                  <StickyNote size={13} /> Customer instructions
                </p>
                {order.instructions}
              </div>
            )}
          </section>

          {/* History */}
          <section className="card p-5">
            <h2 className="mb-4 font-display text-lg font-semibold text-forest-950">Status history</h2>
            <ol className="space-y-0">
              {order.statusHistory.map((ev, i) => (
                <li key={ev.id} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < order.statusHistory.length - 1 && <span className="absolute left-[7px] top-4 h-full w-px bg-line" aria-hidden="true" />}
                  <span className={`relative mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-2 border-white ring-1 ring-line ${ev.status === "CANCELLED" ? "bg-rose-500" : ev.status === "COMPLETED" ? "bg-emerald-500" : "bg-forest-600"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-forest-950">
                      {label(ORDER_STATUS_LABELS[ev.status], "en")}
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
          <OrderActions
            orderId={order.id}
            status={order.status}
            fulfillment={order.fulfillment}
            paymentStatus={order.paymentStatus}
            promisedAt={order.promisedAt?.toISOString() ?? null}
            history={checklistHistory}
          />

          <section className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-forest-950">
              <ReceiptText size={18} className="text-forest-600" />
              Payment record
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Method</dt>
                <dd className="font-medium text-forest-950">Cash on delivery</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Status</dt>
                <dd>
                  <StatusPill label={label(PAYMENT_STATUS_LABELS[order.paymentStatus], "en")} tone={PAYMENT_STATUS_TONE[order.paymentStatus]} />
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">{order.paymentStatus === "PAID" ? "Amount paid" : order.paymentStatus === "REFUNDED" ? "Amount refunded" : "Amount due"}</dt>
                <dd className="font-semibold text-forest-950">{formatMoney(order.payment?.amount ?? order.total)}</dd>
              </div>
              {order.payment?.paidAt && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">Paid at</dt>
                  <dd className="text-forest-950">{fmtDateTime(order.payment.paidAt)}</dd>
                </div>
              )}
              {order.payment?.recordedBy && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">Recorded by</dt>
                  <dd className="text-forest-950">{order.payment.recordedBy.name}</dd>
                </div>
              )}
            </dl>
          </section>

          <p className="text-xs text-ink-muted">
            Customer reference: <span className="font-mono font-semibold text-forest-900">{order.reference}</span>. Customers can track this order at <span className="font-mono">/track</span> with their phone number.
          </p>
        </div>
      </div>
    </div>
  );
}

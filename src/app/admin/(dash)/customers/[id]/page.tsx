import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarHeart, Mail, MapPin, Phone, ShoppingBag } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { fmtDate, fmtDateTime } from "@/lib/dates";
import { CATERING_STATUS_LABELS, CATERING_STATUS_TONE, ORDER_STATUS_LABELS, ORDER_STATUS_TONE, PAYMENT_STATUS_LABELS, PAYMENT_STATUS_TONE, label } from "@/lib/status";
import { PageHeader, Stat, StatusPill } from "@/components/admin/ui";
import { CustomerNotes } from "@/components/admin/CustomerNotes";

export const dynamic = "force-dynamic";

export default async function AdminCustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageAccess("customers");
  const { id } = await params;

  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] },
      orders: { orderBy: { placedAt: "desc" }, take: 30 },
      cateringRequests: { orderBy: { createdAt: "desc" }, take: 30 },
    },
  });
  if (!customer) notFound();

  const [orderAgg, cateringAgg] = await Promise.all([
    prisma.order.aggregate({
      where: { customerId: id, status: { not: "CANCELLED" } },
      _sum: { total: true },
      _count: { _all: true },
    }),
    prisma.cateringRequest.aggregate({
      where: { customerId: id, status: { in: ["CONFIRMED", "PREPARING", "DISPATCHED", "EVENT_SETUP", "COMPLETED"] } },
      _sum: { quotedTotal: true },
      _count: { _all: true },
    }),
  ]);

  const totalSpent = Number(orderAgg._sum.total ?? 0);
  const cateringValue = Number(cateringAgg._sum.quotedTotal ?? 0);
  const now = new Date();
  const upcomingEvents = customer.cateringRequests.filter((r) => r.eventDate >= now && !["REJECTED", "CANCELLED", "COMPLETED"].includes(r.status)).length;

  return (
    <div>
      <PageHeader
        title={customer.name}
        subtitle={`Customer since ${fmtDate(customer.createdAt)} · ${customer.phone}`}
        back={{ href: "/admin/customers", label: "Customers" }}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total spent" value={formatMoney(totalSpent)} hint={`${orderAgg._count._all} order${orderAgg._count._all === 1 ? "" : "s"} (excl. cancelled)`} Icon={ShoppingBag} />
        <Stat label="Catering value" value={formatMoney(cateringValue)} hint={`${cateringAgg._count._all} confirmed or completed`} Icon={CalendarHeart} accent="gold" />
        <Stat label="Upcoming events" value={upcomingEvents} hint="Catering events still ahead" Icon={CalendarHeart} accent="emerald" />
        <Stat label="Orders placed" value={customer.orders.length >= 30 ? "30+" : customer.orders.length} hint="Most recent first" Icon={ShoppingBag} accent="sky" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line-soft px-4 py-3 sm:px-5">
              <h2 className="font-display text-base font-semibold text-forest-950">Orders</h2>
              <span className="text-xs text-ink-muted">{customer.orders.length} shown</span>
            </div>
            {customer.orders.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-ink-muted">No orders yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-cream-50 text-xs uppercase tracking-wide text-ink-muted">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold sm:px-5">Reference</th>
                      <th className="px-3 py-2.5 font-semibold">Placed</th>
                      <th className="px-3 py-2.5 font-semibold">Total</th>
                      <th className="px-3 py-2.5 font-semibold">Payment</th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {customer.orders.map((o) => (
                      <tr key={o.id} className="transition hover:bg-cream-50/60">
                        <td className="px-4 py-2.5 sm:px-5">
                          <Link href={`/admin/orders/${o.id}`} className="font-mono text-[13px] font-semibold text-forest-800 hover:underline">
                            {o.reference}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs text-ink-muted">{fmtDateTime(o.placedAt)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-forest-950">{formatMoney(o.total)}</td>
                        <td className="px-3 py-2.5">
                          <StatusPill label={label(PAYMENT_STATUS_LABELS[o.paymentStatus], "en")} tone={PAYMENT_STATUS_TONE[o.paymentStatus]} />
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusPill label={label(ORDER_STATUS_LABELS[o.status], "en")} tone={ORDER_STATUS_TONE[o.status]} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line-soft px-4 py-3 sm:px-5">
              <h2 className="font-display text-base font-semibold text-forest-950">Catering requests</h2>
              <span className="text-xs text-ink-muted">{customer.cateringRequests.length} shown</span>
            </div>
            {customer.cateringRequests.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-ink-muted">No catering requests yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-cream-50 text-xs uppercase tracking-wide text-ink-muted">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold sm:px-5">Reference</th>
                      <th className="px-3 py-2.5 font-semibold">Event date</th>
                      <th className="px-3 py-2.5 font-semibold">Guests</th>
                      <th className="px-3 py-2.5 font-semibold">Value</th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {customer.cateringRequests.map((r) => (
                      <tr key={r.id} className="transition hover:bg-cream-50/60">
                        <td className="px-4 py-2.5 sm:px-5">
                          <Link href={`/admin/catering/${r.id}`} className="font-mono text-[13px] font-semibold text-forest-800 hover:underline">
                            {r.reference}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs text-ink-muted">{fmtDate(r.eventDate)}</td>
                        <td className="px-3 py-2.5 text-ink-soft">{r.guestCount}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-forest-950">
                          {r.quotedTotal != null ? (
                            formatMoney(r.quotedTotal)
                          ) : r.estimatedTotal != null ? (
                            <span className="font-normal text-ink-muted">≈ {formatMoney(r.estimatedTotal)}</span>
                          ) : (
                            <span className="font-normal text-ink-muted">To be quoted</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusPill label={label(CATERING_STATUS_LABELS[r.status], "en")} tone={CATERING_STATUS_TONE[r.status]} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-3 font-display text-base font-semibold text-forest-950">Contact</h2>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2.5">
                <Phone size={15} className="shrink-0 text-forest-700" />
                <a href={`tel:${customer.phone}`} className="text-forest-900 hover:underline" dir="ltr">
                  {customer.phone}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail size={15} className="shrink-0 text-forest-700" />
                {customer.email ? (
                  <a href={`mailto:${customer.email}`} className="break-all text-forest-900 hover:underline">
                    {customer.email}
                  </a>
                ) : (
                  <span className="text-ink-muted">No email on file</span>
                )}
              </li>
            </ul>
          </section>

          <section className="card p-5">
            <CustomerNotes customerId={customer.id} notes={customer.notes ?? ""} />
          </section>

          <section className="card p-5">
            <h2 className="mb-3 font-display text-base font-semibold text-forest-950">Saved addresses</h2>
            {customer.addresses.length === 0 ? (
              <p className="text-sm text-ink-muted">No saved addresses.</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {customer.addresses.map((a) => (
                  <li key={a.id} className="flex gap-2.5">
                    <MapPin size={15} className="mt-0.5 shrink-0 text-forest-700" />
                    <div>
                      <p className="font-medium text-forest-950">
                        {a.label ?? "Address"} {a.isDefault && <span className="badge border border-forest-200 bg-forest-50 text-forest-800">Default</span>}
                      </p>
                      <p className="text-ink-soft">
                        {a.line1}
                        {a.line2 ? `, ${a.line2}` : ""}
                        {a.city ? `, ${a.city}` : ""}
                      </p>
                      {a.landmark && <p className="text-xs text-ink-muted">Near {a.landmark}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

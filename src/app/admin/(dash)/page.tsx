import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  CalendarHeart,
  CheckCircle2,
  Clock,
  Coffee,
  ReceiptText,
  Star,
  TrendingUp,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSION_LABELS, requirePageAccess } from "@/lib/auth";
import { profileGaps, getSettings } from "@/lib/settings";
import { addDays, addisStartOfDay, fmtDate, fmtDateTime, relativeTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import {
  CATERING_STATUS_LABELS,
  CATERING_STATUS_TONE,
  FULFILLMENT_LABELS,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONE,
  label,
} from "@/lib/status";
import type { CateringStatus, OrderStatus } from "@prisma/client";
import { Empty, PageHeader, Stat, StatusPill } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const GAP_LABELS: Record<string, string> = {
  settings: "restaurant settings",
  phone: "phone number",
  email: "email address",
  address: "street address",
  openingHours: "opening hours",
  mapUrl: "map link",
};

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Addis_Ababa", hour: "2-digit", hour12: false }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function AdminOverviewPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const session = await requirePageAccess("dashboard");
  const { denied } = await searchParams;
  const canOrders = hasPermission(session, "orders");
  const canCatering = hasPermission(session, "catering");
  const canReviews = hasPermission(session, "reviews");
  const canSettings = hasPermission(session, "settings");

  const dayStart = addisStartOfDay();
  const dayEnd = addDays(dayStart, 1);

  const [
    todayOrders,
    statusGroups,
    cateringGroups,
    awaitingConfirm,
    upcomingEvents,
    pendingReviews,
    customersCount,
    recentOrders,
    recentCatering,
    notifications,
    settings,
  ] = await Promise.all([
    prisma.order.findMany({ where: { placedAt: { gte: dayStart, lt: dayEnd } }, select: { total: true, status: true } }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.cateringRequest.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.cateringRequest.count({ where: { status: "AWAITING_CUSTOMER_APPROVAL", customerApprovedAt: { not: null } } }),
    prisma.cateringRequest.findMany({
      where: {
        eventDate: { gte: dayStart, lt: addDays(dayStart, 8) },
        status: { in: ["CONFIRMED", "PREPARING", "DISPATCHED", "EVENT_SETUP"] },
      },
      orderBy: { eventDate: "asc" },
      take: 5,
      select: { id: true, reference: true, customerName: true, eventDate: true, startTime: true, guestCount: true, eventTypeName: true, status: true },
    }),
    prisma.review.count({ where: { status: "PENDING" } }),
    prisma.customer.count(),
    canOrders
      ? prisma.order.findMany({
          take: 8,
          orderBy: { placedAt: "desc" },
          include: { _count: { select: { items: true } } },
        })
      : Promise.resolve([]),
    canCatering
      ? prisma.cateringRequest.findMany({
          take: 6,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            reference: true,
            customerName: true,
            eventTypeName: true,
            eventDate: true,
            guestCount: true,
            status: true,
            quotedTotal: true,
            estimatedTotal: true,
            createdAt: true,
          },
        })
      : Promise.resolve([]),
    prisma.notification.findMany({ take: 6, orderBy: { createdAt: "desc" } }),
    getSettings(),
  ]);

  const revenueToday = todayOrders.filter((o) => o.status !== "CANCELLED").reduce((s, o) => s + Number(o.total), 0);
  const activeOrderCount = todayOrders.filter((o) => o.status !== "CANCELLED" && o.status !== "COMPLETED").length;
  const orderCounts = new Map(statusGroups.map((g) => [g.status as OrderStatus, g._count._all]));
  const cateringCounts = new Map(cateringGroups.map((g) => [g.status as CateringStatus, g._count._all]));
  const pendingOrders = orderCounts.get("PENDING") ?? 0;
  const openOrders = ["PENDING", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY"].reduce((s, k) => s + (orderCounts.get(k as OrderStatus) ?? 0), 0);
  const cateringOpen = (cateringCounts.get("REQUEST_RECEIVED") ?? 0) + (cateringCounts.get("UNDER_REVIEW") ?? 0) + (cateringCounts.get("QUOTATION_PREPARED") ?? 0);
  const gaps = canSettings ? profileGaps(settings) : [];
  const unread = notifications.filter((n) => !n.isRead).length;
  const firstName = session.name.split(/\s+/)[0] ?? session.name;

  return (
    <div>
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        subtitle={`Here is what is happening at ${settings?.name ?? "Sip Coffee"} today · ${fmtDate(new Date())}`}
        actions={
          canOrders ? (
            <Link href="/admin/orders?status=PENDING" className="btn btn-primary btn-sm">
              <ReceiptText size={15} />
              {pendingOrders > 0 ? `${pendingOrders} order${pendingOrders === 1 ? "" : "s"} to confirm` : "View orders"}
            </Link>
          ) : undefined
        }
      />

      {denied && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <p>
            You do not have access to the <strong>{PERMISSION_LABELS[denied] ?? denied}</strong> section. Ask an administrator if you need it.
          </p>
        </div>
      )}

      {gaps.length > 0 && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-gold-300 bg-gold-100/60 px-4 py-3.5 text-sm text-forest-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-gold-700" />
            <p>
              <strong>Finish your public profile.</strong> Missing: {gaps.map((g) => GAP_LABELS[g] ?? g).join(", ")}. These appear on the website footer and contact page.
            </p>
          </div>
          <Link href="/admin/settings" className="btn btn-gold btn-sm shrink-0">
            Open settings
          </Link>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat
          label="Revenue today"
          value={formatMoney(revenueToday)}
          hint={`${todayOrders.filter((o) => o.status !== "CANCELLED").length} order${todayOrders.filter((o) => o.status !== "CANCELLED").length === 1 ? "" : "s"} · ${activeOrderCount} still open`}
          Icon={TrendingUp}
          accent="emerald"
          href={canOrders ? "/admin/orders" : undefined}
        />
        <Stat
          label="Orders to confirm"
          value={pendingOrders}
          hint={`${openOrders} order${openOrders === 1 ? "" : "s"} in progress`}
          Icon={Clock}
          accent="amber"
          href={canOrders ? "/admin/orders?status=PENDING" : undefined}
        />
        <Stat
          label="Awaiting booking confirmation"
          value={awaitingConfirm}
          hint={`${cateringOpen} catering request${cateringOpen === 1 ? "" : "s"} need a quotation`}
          Icon={CalendarHeart}
          accent="gold"
          href={canCatering ? "/admin/catering" : undefined}
        />
        <Stat
          label="Reviews to moderate"
          value={pendingReviews}
          hint={`${customersCount} customer${customersCount === 1 ? "" : "s"} on record`}
          Icon={Star}
          accent="sky"
          href={canReviews ? "/admin/reviews?status=PENDING" : undefined}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {/* Recent orders */}
        <section className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between border-b border-line-soft px-4 py-3.5 sm:px-5">
            <h2 className="font-display text-lg font-semibold text-forest-950">Recent orders</h2>
            {canOrders && (
              <Link href="/admin/orders" className="text-sm font-medium text-forest-700 hover:underline">
                View all
              </Link>
            )}
          </div>
          {!canOrders ? (
            <Empty Icon={ReceiptText} title="Orders are hidden" text="Your role does not include the orders permission." />
          ) : recentOrders.length === 0 ? (
            <Empty Icon={ReceiptText} title="No orders yet" text="New orders from the website will appear here the moment they are placed." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-cream-50 text-xs uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold sm:px-5">Order</th>
                    <th className="px-3 py-2.5 font-semibold">Customer</th>
                    <th className="px-3 py-2.5 font-semibold">Type</th>
                    <th className="px-3 py-2.5 font-semibold">Total</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold sm:px-5">Placed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {recentOrders.map((o) => (
                    <tr key={o.id} className="transition hover:bg-cream-50/60">
                      <td className="px-4 py-3 sm:px-5">
                        <Link href={`/admin/orders/${o.id}`} className="font-mono text-[13px] font-semibold text-forest-800 hover:underline">
                          {o.reference}
                        </Link>
                        <p className="text-xs text-ink-muted">{o._count.items} item{o._count.items === 1 ? "" : "s"}</p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-forest-950">{o.customerName}</p>
                        <p className="text-xs text-ink-muted" dir="ltr">{o.customerPhone}</p>
                      </td>
                      <td className="px-3 py-3 text-ink-soft">{label(FULFILLMENT_LABELS[o.fulfillment], "en")}</td>
                      <td className="px-3 py-3 font-semibold text-forest-950">{formatMoney(o.total)}</td>
                      <td className="px-3 py-3">
                        <StatusPill label={label(ORDER_STATUS_LABELS[o.status], "en")} tone={ORDER_STATUS_TONE[o.status]} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-muted sm:px-5" title={fmtDateTime(o.placedAt)}>
                        {relativeTime(o.placedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Side column */}
        <div className="space-y-6">
          {/* Upcoming events */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line-soft px-4 py-3.5">
              <h2 className="font-display text-lg font-semibold text-forest-950">Next 7 days · events</h2>
              {canCatering && (
                <Link href="/admin/catering" className="text-sm font-medium text-forest-700 hover:underline">
                  All
                </Link>
              )}
            </div>
            {!canCatering ? (
              <Empty Icon={CalendarHeart} title="Catering is hidden" text="Your role does not include the catering permission." />
            ) : upcomingEvents.length === 0 ? (
              <Empty Icon={CalendarHeart} title="No events scheduled" text="Confirmed catering events for the coming week will show up here." />
            ) : (
              <ul className="divide-y divide-line-soft">
                {upcomingEvents.map((e) => (
                  <li key={e.id}>
                    <Link href={`/admin/catering/${e.id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-cream-50/60">
                      <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-forest-50 text-forest-800">
                        <span className="text-[10px] font-semibold uppercase leading-none">{fmtDate(e.eventDate).split(" ")[1]}</span>
                        <span className="font-display text-lg font-semibold leading-tight">{fmtDate(e.eventDate).split(" ")[0]}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-forest-950">
                          {e.eventTypeName ?? "Catering"} · {e.guestCount} guests
                        </span>
                        <span className="block truncate text-xs text-ink-muted">
                          {e.customerName} · {e.startTime} · {e.reference}
                        </span>
                      </span>
                      <StatusPill label={label(CATERING_STATUS_LABELS[e.status], "en")} tone={CATERING_STATUS_TONE[e.status]} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Notifications */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line-soft px-4 py-3.5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-forest-950">
                Notifications
                {unread > 0 && <span className="badge bg-gold-400 text-forest-950">{unread} new</span>}
              </h2>
              <Link href="/admin/notifications" className="text-sm font-medium text-forest-700 hover:underline">
                View all
              </Link>
            </div>
            {notifications.length === 0 ? (
              <Empty Icon={Bell} title="All quiet" text="Order and catering alerts will appear here." />
            ) : (
              <ul className="divide-y divide-line-soft">
                {notifications.map((n) => (
                  <li key={n.id} className="flex items-start gap-3 px-4 py-3">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? "bg-line" : "bg-gold-500"}`} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm ${n.isRead ? "text-ink-soft" : "font-semibold text-forest-950"}`}>
                        {n.link ? (
                          <Link href={n.link} className="hover:underline">
                            {n.title}
                          </Link>
                        ) : (
                          n.title
                        )}
                      </p>
                      {n.body && <p className="line-clamp-2 text-xs text-ink-muted">{n.body}</p>}
                      <p className="mt-0.5 text-[11px] text-ink-muted">{relativeTime(n.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Recent catering requests */}
      {canCatering && recentCatering.length > 0 && (
        <section className="card mt-6 overflow-hidden">
          <div className="flex items-center justify-between border-b border-line-soft px-4 py-3.5 sm:px-5">
            <h2 className="font-display text-lg font-semibold text-forest-950">Latest catering requests</h2>
            <Link href="/admin/catering" className="text-sm font-medium text-forest-700 hover:underline">
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-cream-50 text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-2.5 font-semibold sm:px-5">Reference</th>
                  <th className="px-3 py-2.5 font-semibold">Customer</th>
                  <th className="px-3 py-2.5 font-semibold">Event</th>
                  <th className="px-3 py-2.5 font-semibold">Date</th>
                  <th className="px-3 py-2.5 font-semibold">Guests</th>
                  <th className="px-3 py-2.5 font-semibold">Value</th>
                  <th className="px-4 py-2.5 font-semibold sm:px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {recentCatering.map((r) => (
                  <tr key={r.id} className="transition hover:bg-cream-50/60">
                    <td className="px-4 py-3 sm:px-5">
                      <Link href={`/admin/catering/${r.id}`} className="font-mono text-[13px] font-semibold text-forest-800 hover:underline">
                        {r.reference}
                      </Link>
                    </td>
                    <td className="px-3 py-3 font-medium text-forest-950">{r.customerName}</td>
                    <td className="px-3 py-3 text-ink-soft">{r.eventTypeName ?? "—"}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-ink-soft">{fmtDate(r.eventDate)}</td>
                    <td className="px-3 py-3 text-ink-soft">{r.guestCount}</td>
                    <td className="px-3 py-3 font-semibold text-forest-950">
                      {r.quotedTotal != null ? formatMoney(r.quotedTotal) : r.estimatedTotal != null ? <span className="font-normal text-ink-muted">≈ {formatMoney(r.estimatedTotal)}</span> : "—"}
                    </td>
                    <td className="px-4 py-3 sm:px-5">
                      <StatusPill label={label(CATERING_STATUS_LABELS[r.status], "en")} tone={CATERING_STATUS_TONE[r.status]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Footer hint */}
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 size={14} className="text-emerald-600" /> All figures are live from the database.
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users size={14} /> {customersCount} customers
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Coffee size={14} /> {openOrders} open orders
        </span>
      </div>
    </div>
  );
}

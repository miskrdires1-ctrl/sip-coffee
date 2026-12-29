import Link from "next/link";
import type { OrderStatus, Prisma } from "@prisma/client";
import { Search, ShoppingBag } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { fmtDateTime, relativeTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import {
  FULFILLMENT_LABELS,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONE,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONE,
  label,
} from "@/lib/status";
import { cn } from "@/lib/utils";
import { Empty, PageHeader, StatusPill } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Orders · Admin" };

const PAGE_SIZE = 15;
const TABS: (OrderStatus | "ALL")[] = ["ALL", "PENDING", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  await requirePageAccess("orders");
  const sp = await searchParams;
  const status = TABS.includes((sp.status ?? "") as OrderStatus) ? (sp.status as OrderStatus) : "ALL";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.OrderWhereInput = {};
  if (status !== "ALL") where.status = status;
  if (q) {
    where.OR = [
      { reference: { contains: q, mode: "insensitive" } },
      { customerName: { contains: q, mode: "insensitive" } },
      { customerPhone: { contains: q } },
    ];
  }

  const [orders, total, groups] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { placedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { _count: { select: { items: true } } },
    }),
    prisma.order.count({ where }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const counts = new Map(groups.map((g) => [g.status, g._count._all]));
  const allCount = groups.reduce((s, g) => s + g._count._all, 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const href = (patch: Record<string, string | number | undefined>) => {
    const merged = { status, q, page: 1, ...patch };
    const p = new URLSearchParams();
    if (merged.status && merged.status !== "ALL") p.set("status", String(merged.status));
    if (merged.q) p.set("q", String(merged.q));
    if (merged.page && Number(merged.page) > 1) p.set("page", String(merged.page));
    const s = p.toString();
    return s ? `/admin/orders?${s}` : "/admin/orders";
  };

  return (
    <div>
      <PageHeader
        title="Orders"
        subtitle="Food orders placed from the website. Update the status as the kitchen and delivery progress."
        actions={
          <Link href="/admin/orders?status=PENDING" className={cn("btn btn-sm", (counts.get("PENDING") ?? 0) > 0 ? "btn-gold" : "btn-soft")}>
            {counts.get("PENDING") ?? 0} pending
          </Link>
        }
      />

      {/* Status tabs */}
      <div className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const count = t === "ALL" ? allCount : (counts.get(t) ?? 0);
          const active = status === t;
          return (
            <Link
              key={t}
              href={href({ status: t })}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
                active ? "border-forest-800 bg-forest-800 text-cream-50" : "border-line bg-white text-ink-soft hover:border-forest-300 hover:text-forest-900",
              )}
            >
              {t === "ALL" ? "All" : label(ORDER_STATUS_LABELS[t], "en")}
              <span className={cn("rounded-full px-1.5 text-xs font-bold", active ? "bg-white/15 text-cream-50" : "bg-cream-200 text-ink-soft")}>{count}</span>
            </Link>
          );
        })}
      </div>

      <form method="GET" className="mb-5 flex gap-2">
        {status !== "ALL" && <input type="hidden" name="status" value={status} />}
        <div className="relative min-w-0 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input name="q" defaultValue={q} placeholder="Search by reference, customer name or phone…" className="input pl-9" aria-label="Search orders" />
        </div>
        <button type="submit" className="btn btn-primary btn-md">
          Search
        </button>
        {q && (
          <Link href={href({ q: "" })} className="btn btn-soft btn-md">
            Clear
          </Link>
        )}
      </form>

      <div className="card overflow-hidden">
        {orders.length === 0 ? (
          <Empty
            Icon={ShoppingBag}
            title="No orders found"
            text={q || status !== "ALL" ? "Try a different filter or search term." : "Orders placed on the website will appear here instantly."}
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-cream-50 text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold sm:px-5">Reference</th>
                  <th className="px-3 py-3 font-semibold">Placed</th>
                  <th className="px-3 py-3 font-semibold">Customer</th>
                  <th className="px-3 py-3 font-semibold">Fulfilment</th>
                  <th className="px-3 py-3 font-semibold">Total</th>
                  <th className="px-3 py-3 font-semibold">Payment</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold sm:px-5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {orders.map((o) => (
                  <tr key={o.id} className="transition hover:bg-cream-50/60">
                    <td className="px-4 py-3 sm:px-5">
                      <Link href={`/admin/orders/${o.id}`} className="font-mono text-[13px] font-semibold text-forest-800 hover:underline">
                        {o.reference}
                      </Link>
                      <p className="text-xs text-ink-muted">{o._count.items} item{o._count.items === 1 ? "" : "s"}</p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-ink-muted" title={fmtDateTime(o.placedAt)}>
                      {relativeTime(o.placedAt)}
                      <br />
                      {fmtDateTime(o.placedAt)}
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-forest-950">{o.customerName}</p>
                      <p className="text-xs text-ink-muted" dir="ltr">{o.customerPhone}</p>
                    </td>
                    <td className="px-3 py-3 text-ink-soft">{label(FULFILLMENT_LABELS[o.fulfillment], "en")}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold text-forest-950">{formatMoney(o.total)}</td>
                    <td className="px-3 py-3">
                      <StatusPill label={label(PAYMENT_STATUS_LABELS[o.paymentStatus], "en")} tone={PAYMENT_STATUS_TONE[o.paymentStatus]} />
                    </td>
                    <td className="px-3 py-3">
                      <StatusPill label={label(ORDER_STATUS_LABELS[o.status], "en")} tone={ORDER_STATUS_TONE[o.status]} />
                    </td>
                    <td className="px-4 py-3 text-right sm:px-5">
                      <Link href={`/admin/orders/${o.id}`} className="btn btn-soft btn-sm">
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>

            {/* Phone card list */}
            <ul className="divide-y divide-line-soft md:hidden">
              {orders.map((o) => (
                <li key={o.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/admin/orders/${o.id}`} className="font-mono text-[13px] font-semibold text-forest-800 hover:underline">
                        {o.reference}
                      </Link>
                      <p className="text-xs text-ink-muted">
                        {o._count.items} item{o._count.items === 1 ? "" : "s"} · {label(FULFILLMENT_LABELS[o.fulfillment], "en")}
                      </p>
                    </div>
                    <StatusPill label={label(ORDER_STATUS_LABELS[o.status], "en")} tone={ORDER_STATUS_TONE[o.status]} />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Customer</dt>
                      <dd className="truncate font-medium text-forest-950">{o.customerName}</dd>
                      <dd className="text-xs text-ink-muted" dir="ltr">{o.customerPhone}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Placed</dt>
                      <dd className="font-medium text-forest-950">{fmtDateTime(o.placedAt)}</dd>
                      <dd className="text-xs text-ink-muted">{relativeTime(o.placedAt)}</dd>
                    </div>
                  </dl>
                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-line-soft pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-forest-950">{formatMoney(o.total)}</span>
                      <StatusPill label={label(PAYMENT_STATUS_LABELS[o.paymentStatus], "en")} tone={PAYMENT_STATUS_TONE[o.paymentStatus]} />
                    </div>
                    <Link href={`/admin/orders/${o.id}`} className="btn btn-primary btn-sm">
                      Open
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between text-sm">
          <p className="text-ink-muted">
            Page {page} of {totalPages} · {total} order{total === 1 ? "" : "s"}
          </p>
          <div className="flex items-center gap-2">
            {page > 1 ? (
              <Link href={href({ page: page - 1 })} className="btn btn-soft btn-sm">
                Previous
              </Link>
            ) : (
              <span className="btn btn-soft btn-sm pointer-events-none opacity-40">Previous</span>
            )}
            {page < totalPages ? (
              <Link href={href({ page: page + 1 })} className="btn btn-soft btn-sm">
                Next
              </Link>
            ) : (
              <span className="btn btn-soft btn-sm pointer-events-none opacity-40">Next</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

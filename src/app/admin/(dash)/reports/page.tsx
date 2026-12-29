import Link from "next/link";
import { CalendarRange, Coins, Download, FileSpreadsheet, Receipt, ShoppingBag, TrendingDown, TrendingUp, Users, Wallet } from "lucide-react";
import { requirePageAccess } from "@/lib/auth";
import { buildReport, growthPct, REPORT_PRESETS, resolveRange, type ReportPreset } from "@/lib/reports";
import { formatMoney } from "@/lib/money";
import { fmtDate, fmtDateTime } from "@/lib/dates";
import { CATERING_STATUS_LABELS, CATERING_STATUS_TONE, ORDER_STATUS_LABELS, ORDER_STATUS_TONE, PAYMENT_STATUS_LABELS, PAYMENT_STATUS_TONE, label } from "@/lib/status";
import { cn } from "@/lib/utils";
import { PageHeader, SectionTitle, Stat, StatusPill } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reports · Admin" };

function Delta({ current, prev, suffix = "%" }: { current: number; prev: number; suffix?: string }) {
  const pct = growthPct(current, prev);
  if (pct == null) {
    return <span className="inline-flex items-center gap-0.5 text-xs font-medium text-ink-muted">no previous data</span>;
  }
  if (pct === 0) return <span className="text-xs font-medium text-ink-muted">no change vs previous</span>;
  const up = pct > 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-semibold", up ? "text-emerald-700" : "text-rose-700")}>
      {up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
      {up ? "+" : ""}
      {pct}
      {suffix} vs previous
    </span>
  );
}

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  await requirePageAccess("reports");
  const sp = await searchParams;
  const range = resolveRange(sp);
  const data = await buildReport(range);
  const s = data.sales;

  const exportQs = (format: "csv" | "xlsx") => {
    const p = new URLSearchParams({ format, period: range.preset });
    if (range.preset === "custom") {
      p.set("from", range.fromYmd);
      p.set("to", range.toYmd);
    }
    return `/api/admin/reports/export?${p.toString()}`;
  };

  const maxDay = Math.max(1, ...data.daily.map((d) => d.revenue));
  const labelEvery = data.daily.length <= 14 ? 1 : data.daily.length <= 45 ? 4 : Math.ceil(data.daily.length / 12);
  const showValueLabels = data.daily.length <= 14;

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Sales, product performance, payments and catering at a glance. Figures use Addis Ababa time (EAT) and exclude cancelled orders unless stated."
        actions={
          <>
            <a href={exportQs("csv")} className="btn btn-soft btn-sm" download>
              <Download size={14} />
              Export CSV
            </a>
            <a href={exportQs("xlsx")} className="btn btn-primary btn-sm" download>
              <FileSpreadsheet size={14} />
              Export Excel
            </a>
          </>
        }
      />

      {/* Period picker */}
      <div className="card mb-5 flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {REPORT_PRESETS.map((p) => (
            <Link
              key={p.key}
              href={`/admin/reports?period=${p.key}`}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
                range.preset === p.key ? "border-forest-800 bg-forest-800 text-cream-50" : "border-line bg-white text-ink-soft hover:border-forest-300 hover:text-forest-900",
              )}
            >
              {p.label}
            </Link>
          ))}
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium",
              range.preset === "custom" ? "border-forest-800 bg-forest-800 text-cream-50" : "border-dashed border-line text-ink-muted",
            )}
          >
            <CalendarRange size={14} />
            Custom range
          </span>
        </div>
        <form method="GET" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="period" value="custom" />
          <div>
            <label className="label mb-1 text-xs" htmlFor="rep-from">
              From
            </label>
            <input id="rep-from" name="from" type="date" defaultValue={range.fromYmd} className="input py-1.5 text-sm" />
          </div>
          <div>
            <label className="label mb-1 text-xs" htmlFor="rep-to">
              To
            </label>
            <input id="rep-to" name="to" type="date" defaultValue={range.toYmd} className="input py-1.5 text-sm" />
          </div>
          <button type="submit" className="btn btn-soft btn-sm">
            Apply
          </button>
        </form>
      </div>

      <p className="mb-3 text-sm text-ink-muted">
        Showing <span className="font-semibold text-forest-900">{range.label}</span> · {range.days} day{range.days === 1 ? "" : "s"} · generated {fmtDateTime(data.generatedAt)}
      </p>

      {/* KPI cards */}
      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Net sales" value={formatMoney(s.revenue)} hint={undefined} Icon={Coins} accent="gold" />
        <Stat label="Orders" value={s.orders} hint={`${s.deliveryOrders} delivery · ${s.pickupOrders} pickup`} Icon={ShoppingBag} />
        <Stat label="Average order" value={formatMoney(s.avgOrder)} hint={`${s.itemsSold} item${s.itemsSold === 1 ? "" : "s"} sold`} Icon={Receipt} accent="sky" />
        <Stat label="Cash collected" value={formatMoney(s.paidValue)} hint={`${s.paidOrders} paid order${s.paidOrders === 1 ? "" : "s"}`} Icon={Wallet} accent="emerald" />
      </div>
      <div className="mb-6 flex flex-wrap gap-x-6 gap-y-1 px-1 text-xs text-ink-muted">
        <Delta current={s.revenue} prev={s.prev.revenue} />
        <span>
          Orders: <Delta current={s.orders} prev={s.prev.orders} />
        </span>
        <span>
          Avg order: <Delta current={s.avgOrder} prev={s.prev.avgOrder} />
        </span>
        <span>
          Previous period: {formatMoney(s.prev.revenue)} from {s.prev.orders} order{s.prev.orders === 1 ? "" : "s"}
        </span>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Outstanding (unpaid)</p>
          <p className="mt-2 font-display text-xl font-semibold text-amber-700">{formatMoney(s.unpaidValue)}</p>
          <p className="mt-0.5 text-xs text-ink-muted">Cash still to be collected on delivered/pending orders</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Cancelled orders</p>
          <p className="mt-2 font-display text-xl font-semibold text-rose-700">
            {s.cancelledOrders} <span className="text-sm font-normal text-ink-muted">· {formatMoney(s.cancelledValue)}</span>
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">Not included in net sales</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Refunded</p>
          <p className="mt-2 font-display text-xl font-semibold text-ink-soft">{formatMoney(s.refundedValue)}</p>
          <p className="mt-0.5 text-xs text-ink-muted">Marked refunded by staff</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Catering booked</p>
          <p className="mt-2 font-display text-xl font-semibold text-forest-950">{formatMoney(data.catering.bookedValue)}</p>
          <p className="mt-0.5 text-xs text-ink-muted">
            {data.catering.bookedCount} booking{data.catering.bookedCount === 1 ? "" : "s"} · {data.catering.guests} guest{data.catering.guests === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {/* Daily sales chart */}
      <section className="card mb-6 p-5">
        <SectionTitle
          action={
            <span className="text-xs text-ink-muted">
              Peak day {formatMoney(maxDay)}
            </span>
          }
        >
          Daily sales
        </SectionTitle>
        {s.orders === 0 && s.cancelledOrders === 0 ? (
          <p className="py-8 text-center text-sm text-ink-muted">No orders were placed in this period.</p>
        ) : (
          <>
            <div className="flex items-end gap-[3px] overflow-x-auto pb-1" style={{ height: 200 }} role="img" aria-label="Daily sales bar chart">
              {data.daily.map((d, i) => {
                const h = d.revenue > 0 ? Math.max(4, Math.round((d.revenue / maxDay) * 168)) : 2;
                const showLabel = i % labelEvery === 0 || i === data.daily.length - 1;
                return (
                  <div key={d.ymd} className="flex h-full min-w-[10px] flex-1 flex-col items-center justify-end gap-1" title={`${d.label}: ${d.orders} order${d.orders === 1 ? "" : "s"} · ${formatMoney(d.revenue)}`}>
                    {showValueLabels && d.revenue > 0 && <span className="text-[10px] font-medium text-ink-muted">{Math.round(d.revenue).toLocaleString("en-US")}</span>}
                    <div
                      className={cn("w-full max-w-[44px] rounded-t-md transition", d.revenue > 0 ? "bg-forest-700 hover:bg-forest-600" : "bg-cream-300")}
                      style={{ height: h }}
                    />
                    <span className={cn("whitespace-nowrap text-[10px] text-ink-muted", !showLabel && "invisible")}>{d.label}</span>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-ink-muted">Bars show net sales per day in ETB (hover for details). Empty days are shown in pale cream.</p>
          </>
        )}
      </section>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        {/* Top products */}
        <section className="card overflow-hidden">
          <div className="border-b border-line-soft px-5 py-3.5">
            <h2 className="font-display text-base font-semibold text-forest-950">Top products</h2>
            <p className="text-xs text-ink-muted">Ranked by revenue · excludes cancelled orders</p>
          </div>
          {data.topProducts.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-ink-muted">No product sales in this period.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-sm">
                <thead className="bg-cream-50 text-xs uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">#</th>
                    <th className="px-3 py-2.5 font-semibold">Product</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Orders</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {data.topProducts.map((p, i) => (
                    <tr key={p.name}>
                      <td className="px-5 py-2.5 text-xs font-semibold text-ink-muted">{i + 1}</td>
                      <td className="px-3 py-2.5 font-medium text-forest-950">{p.name}</td>
                      <td className="px-3 py-2.5 text-right text-ink-soft">{p.quantity}</td>
                      <td className="px-3 py-2.5 text-right text-ink-soft">{p.orders}</td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-right font-semibold text-forest-950">{formatMoney(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Category performance */}
        <section className="card overflow-hidden">
          <div className="border-b border-line-soft px-5 py-3.5">
            <h2 className="font-display text-base font-semibold text-forest-950">Category performance</h2>
            <p className="text-xs text-ink-muted">Share of net product sales</p>
          </div>
          {data.categories.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-ink-muted">No category sales in this period.</p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {data.categories.map((c) => (
                <li key={c.name} className="px-5 py-3">
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium text-forest-950">{c.name}</span>
                    <span className="whitespace-nowrap font-semibold text-forest-950">
                      {formatMoney(c.revenue)} <span className="ml-1 text-xs font-normal text-ink-muted">{c.share.toFixed(1)}%</span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-cream-200">
                    <div className="h-full rounded-full bg-forest-700" style={{ width: `${Math.max(2, c.share)}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">{c.quantity} item{c.quantity === 1 ? "" : "s"} sold</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Order status summary */}
        <section className="card overflow-hidden">
          <div className="border-b border-line-soft px-5 py-3.5">
            <h2 className="font-display text-base font-semibold text-forest-950">Order status summary</h2>
            <p className="text-xs text-ink-muted">Orders placed in this period</p>
          </div>
          {data.orderStatuses.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-ink-muted">No orders in this period.</p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {data.orderStatuses.map((b) => (
                <li key={b.key} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                  <StatusPill label={label(ORDER_STATUS_LABELS[b.key], "en")} tone={ORDER_STATUS_TONE[b.key]} />
                  <span className="flex items-center gap-4">
                    <span className="text-xs text-ink-muted">
                      {b.count} order{b.count === 1 ? "" : "s"}
                    </span>
                    <span className="w-28 text-right font-semibold text-forest-950">{formatMoney(b.value)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          {/* Payment status */}
          <section className="card overflow-hidden">
            <div className="border-b border-line-soft px-5 py-3.5">
              <h2 className="font-display text-base font-semibold text-forest-950">Payment status</h2>
              <p className="text-xs text-ink-muted">Excludes cancelled orders (cash on delivery)</p>
            </div>
            {data.paymentSplit.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-ink-muted">No payments in this period.</p>
            ) : (
              <ul className="divide-y divide-line-soft">
                {data.paymentSplit.map((b) => (
                  <li key={b.key} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                    <StatusPill label={label(PAYMENT_STATUS_LABELS[b.key], "en")} tone={PAYMENT_STATUS_TONE[b.key]} />
                    <span className="flex items-center gap-4">
                      <span className="text-xs text-ink-muted">
                        {b.count} order{b.count === 1 ? "" : "s"}
                      </span>
                      <span className="w-28 text-right font-semibold text-forest-950">{formatMoney(b.value)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Catering */}
          <section className="card overflow-hidden">
            <div className="border-b border-line-soft px-5 py-3.5">
              <h2 className="font-display text-base font-semibold text-forest-950">Catering bookings</h2>
              <p className="text-xs text-ink-muted">Requests received in this period</p>
            </div>
            <div className="grid grid-cols-3 gap-3 border-b border-line-soft p-4 text-center">
              <div>
                <p className="font-display text-xl font-semibold text-forest-950">{data.catering.requests}</p>
                <p className="text-xs text-ink-muted">Requests</p>
              </div>
              <div>
                <p className="font-display text-xl font-semibold text-forest-950">{formatMoney(data.catering.bookedValue)}</p>
                <p className="text-xs text-ink-muted">Booked value</p>
              </div>
              <div>
                <p className="font-display text-xl font-semibold text-forest-950">{formatMoney(data.catering.collectedValue)}</p>
                <p className="text-xs text-ink-muted">Collected</p>
              </div>
            </div>
            {data.catering.byStatus.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-ink-muted">No catering requests in this period.</p>
            ) : (
              <ul className="divide-y divide-line-soft">
                {data.catering.byStatus.map((b) => (
                  <li key={b.key} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                    <StatusPill label={label(CATERING_STATUS_LABELS[b.key], "en")} tone={CATERING_STATUS_TONE[b.key]} />
                    <span className="flex items-center gap-4">
                      <span className="text-xs text-ink-muted">{b.count}</span>
                      <span className="w-28 text-right font-semibold text-forest-950">{formatMoney(b.value)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="border-t border-line-soft px-5 py-3 text-xs text-ink-muted">
              <Users size={12} className="mr-1 inline" />
              {data.catering.upcomingNext30} confirmed event{data.catering.upcomingNext30 === 1 ? "" : "s"} coming up in the next 30 days · as of {fmtDate(data.generatedAt)}
            </p>
          </section>
        </div>
      </div>

      <p className="mt-6 text-xs text-ink-muted">
        Exports include all tables on this page: summary, daily sales, top products, categories, order and payment statuses, and catering. Custom ranges are limited to 366 days.
      </p>
    </div>
  );
}

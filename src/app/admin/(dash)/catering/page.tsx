import Link from "next/link";
import type { CateringStatus, Prisma } from "@prisma/client";
import { CalendarDays, CalendarHeart, ChevronLeft, ChevronRight, List, Search, Settings2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { addDays, addisDate, addisYmd, fmtDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import {
  CATERING_FULFILLMENT_LABELS,
  CATERING_STATUS_LABELS,
  CATERING_STATUS_TONE,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONE,
  label,
} from "@/lib/status";
import { cn } from "@/lib/utils";
import { Empty, PageHeader, StatusPill } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Catering · Admin" };

const PAGE_SIZE = 15;
const TABS: (CateringStatus | "ALL")[] = [
  "ALL",
  "REQUEST_RECEIVED",
  "UNDER_REVIEW",
  "QUOTATION_PREPARED",
  "AWAITING_CUSTOMER_APPROVAL",
  "CONFIRMED",
  "PREPARING",
  "DISPATCHED",
  "EVENT_SETUP",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
];

const DOT: Record<CateringStatus, string> = {
  REQUEST_RECEIVED: "bg-amber-500",
  UNDER_REVIEW: "bg-yellow-500",
  QUOTATION_PREPARED: "bg-sky-500",
  AWAITING_CUSTOMER_APPROVAL: "bg-violet-500",
  CONFIRMED: "bg-emerald-500",
  PREPARING: "bg-indigo-500",
  DISPATCHED: "bg-blue-500",
  EVENT_SETUP: "bg-teal-500",
  COMPLETED: "bg-emerald-600",
  REJECTED: "bg-rose-500",
  CANCELLED: "bg-stone-400",
};

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const total = y! * 12 + (m! - 1) + delta;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, "0")}`;
}

function weekdayIndex(d: Date): number {
  const short = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Addis_Ababa", weekday: "short" }).format(d);
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(short);
}

export default async function AdminCateringPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; status?: string; q?: string; page?: string; month?: string }>;
}) {
  await requirePageAccess("catering");
  const sp = await searchParams;
  const view = sp.view === "calendar" ? "calendar" : "list";
  const status = TABS.includes((sp.status ?? "") as CateringStatus) ? (sp.status as CateringStatus) : "ALL";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.max(1, Number(sp.page) || 1);
  const currentYm = addisYmd().slice(0, 7);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month ?? "") ? (sp.month as string) : currentYm;

  const groups = await prisma.cateringRequest.groupBy({ by: ["status"], _count: { _all: true } });
  const counts = new Map(groups.map((g) => [g.status, g._count._all]));
  const allCount = groups.reduce((s, g) => s + g._count._all, 0);

  const href = (patch: Record<string, string | number | undefined>) => {
    const merged = { view, status, q, page: 1, month, ...patch };
    const p = new URLSearchParams();
    if (merged.view === "calendar") p.set("view", "calendar");
    if (merged.view === "calendar" && merged.month && merged.month !== currentYm) p.set("month", String(merged.month));
    if (merged.status && merged.status !== "ALL") p.set("status", String(merged.status));
    if (merged.q) p.set("q", String(merged.q));
    if (merged.page && Number(merged.page) > 1) p.set("page", String(merged.page));
    const s = p.toString();
    return s ? `/admin/catering?${s}` : "/admin/catering";
  };

  return (
    <div>
      <PageHeader
        title="Catering"
        subtitle="Requests, quotations, confirmed events and on-site setup — all in one pipeline."
        actions={
          <>
            <Link href="/admin/catering/setup" className="btn btn-soft btn-sm">
              <Settings2 size={15} />
              Event setup
            </Link>
            <div className="inline-flex rounded-full border border-line bg-white p-1 text-sm">
              <Link
                href={href({ view: "list" })}
                className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition", view === "list" ? "bg-forest-800 text-cream-50" : "text-ink-soft hover:text-forest-900")}
              >
                <List size={14} />
                List
              </Link>
              <Link
                href={href({ view: "calendar", month })}
                className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition", view === "calendar" ? "bg-forest-800 text-cream-50" : "text-ink-soft hover:text-forest-900")}
              >
                <CalendarDays size={14} />
                Calendar
              </Link>
            </div>
          </>
        }
      />

      {view === "list" ? (
        <ListView
          status={status}
          q={q}
          page={page}
          counts={counts}
          allCount={allCount}
          href={href}
        />
      ) : (
        <CalendarView month={month} href={href} currentYm={currentYm} />
      )}
    </div>
  );
}

async function ListView({
  status,
  q,
  page,
  counts,
  allCount,
  href,
}: {
  status: CateringStatus | "ALL";
  q: string;
  page: number;
  counts: Map<CateringStatus, number>;
  allCount: number;
  href: (patch: Record<string, string | number | undefined>) => string;
}) {
  const where: Prisma.CateringRequestWhereInput = {};
  if (status !== "ALL") where.status = status;
  if (q) {
    where.OR = [
      { reference: { contains: q, mode: "insensitive" } },
      { customerName: { contains: q, mode: "insensitive" } },
      { customerPhone: { contains: q } },
      { eventTypeName: { contains: q, mode: "insensitive" } },
    ];
  }

  const [requests, total] = await Promise.all([
    prisma.cateringRequest.findMany({
      where,
      orderBy: [{ eventDate: "asc" }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        reference: true,
        customerName: true,
        customerPhone: true,
        eventTypeName: true,
        packageName: true,
        eventDate: true,
        startTime: true,
        guestCount: true,
        fulfillment: true,
        status: true,
        paymentStatus: true,
        quotedTotal: true,
        estimatedTotal: true,
        customerApprovedAt: true,
      },
    }),
    prisma.cateringRequest.count({ where }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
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
              {t !== "ALL" && <span className={cn("h-1.5 w-1.5 rounded-full", DOT[t])} aria-hidden="true" />}
              {t === "ALL" ? "All" : label(CATERING_STATUS_LABELS[t], "en")}
              <span className={cn("rounded-full px-1.5 text-xs font-bold", active ? "bg-white/15 text-cream-50" : "bg-cream-200 text-ink-soft")}>{count}</span>
            </Link>
          );
        })}
      </div>

      <form method="GET" className="mb-5 flex gap-2">
        {status !== "ALL" && <input type="hidden" name="status" value={status} />}
        <div className="relative min-w-0 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input name="q" defaultValue={q} placeholder="Search by reference, customer, phone or event type…" className="input pl-9" aria-label="Search catering requests" />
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
        {requests.length === 0 ? (
          <Empty
            Icon={CalendarHeart}
            title="No catering requests found"
            text={q || status !== "ALL" ? "Try a different filter or search term." : "New catering requests from the website will appear here."}
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[940px] text-left text-sm">
              <thead className="bg-cream-50 text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold sm:px-5">Reference</th>
                  <th className="px-3 py-3 font-semibold">Customer</th>
                  <th className="px-3 py-3 font-semibold">Event</th>
                  <th className="px-3 py-3 font-semibold">Date</th>
                  <th className="px-3 py-3 font-semibold">Guests</th>
                  <th className="px-3 py-3 font-semibold">Fulfilment</th>
                  <th className="px-3 py-3 font-semibold">Value</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold sm:px-5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {requests.map((r) => (
                  <tr key={r.id} className="transition hover:bg-cream-50/60">
                    <td className="px-4 py-3 sm:px-5">
                      <Link href={`/admin/catering/${r.id}`} className="font-mono text-[13px] font-semibold text-forest-800 hover:underline">
                        {r.reference}
                      </Link>
                      <p className="mt-0.5">
                        <StatusPill label={label(PAYMENT_STATUS_LABELS[r.paymentStatus], "en")} tone={PAYMENT_STATUS_TONE[r.paymentStatus]} className="text-[10px]" />
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-forest-950">{r.customerName}</p>
                      <p className="text-xs text-ink-muted" dir="ltr">{r.customerPhone}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-forest-950">{r.eventTypeName ?? "—"}</p>
                      <p className="text-xs text-ink-muted">{r.packageName ?? "—"}</p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink-soft">
                      {fmtDate(r.eventDate)}
                      <br />
                      <span className="text-xs text-ink-muted">{r.startTime}</span>
                    </td>
                    <td className="px-3 py-3 text-ink-soft">{r.guestCount}</td>
                    <td className="px-3 py-3 text-xs text-ink-soft">{label(CATERING_FULFILLMENT_LABELS[r.fulfillment], "en")}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold text-forest-950">
                      {r.quotedTotal != null ? formatMoney(r.quotedTotal) : r.estimatedTotal != null ? <span className="font-normal text-ink-muted">≈ {formatMoney(r.estimatedTotal)}</span> : "—"}
                    </td>
                    <td className="px-3 py-3">
                      <StatusPill label={label(CATERING_STATUS_LABELS[r.status], "en")} tone={CATERING_STATUS_TONE[r.status]} />
                      {r.status === "AWAITING_CUSTOMER_APPROVAL" && r.customerApprovedAt && (
                        <p className="mt-1 text-[11px] font-semibold text-emerald-700">Customer approved — confirm booking</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right sm:px-5">
                      <Link href={`/admin/catering/${r.id}`} className="btn btn-soft btn-sm">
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
              {requests.map((r) => (
                <li key={r.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/admin/catering/${r.id}`} className="font-mono text-[13px] font-semibold text-forest-800 hover:underline">
                        {r.reference}
                      </Link>
                      <p className="truncate text-sm font-medium text-forest-950">{r.customerName}</p>
                      <p className="text-xs text-ink-muted" dir="ltr">{r.customerPhone}</p>
                    </div>
                    <StatusPill label={label(CATERING_STATUS_LABELS[r.status], "en")} tone={CATERING_STATUS_TONE[r.status]} />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Event</dt>
                      <dd className="truncate text-forest-950">{r.eventTypeName ?? "—"}</dd>
                      <dd className="truncate text-xs text-ink-muted">{r.packageName ?? "—"}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Date</dt>
                      <dd className="text-forest-950">{fmtDate(r.eventDate)} · {r.startTime}</dd>
                      <dd className="text-xs text-ink-muted">{r.guestCount} guests · {label(CATERING_FULFILLMENT_LABELS[r.fulfillment], "en")}</dd>
                    </div>
                  </dl>
                  {r.status === "AWAITING_CUSTOMER_APPROVAL" && r.customerApprovedAt && (
                    <p className="mt-2 text-[11px] font-semibold text-emerald-700">Customer approved — confirm booking</p>
                  )}
                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-line-soft pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-forest-950">
                        {r.quotedTotal != null ? formatMoney(r.quotedTotal) : r.estimatedTotal != null ? <span className="font-normal text-ink-muted">≈ {formatMoney(r.estimatedTotal)}</span> : "—"}
                      </span>
                      <StatusPill label={label(PAYMENT_STATUS_LABELS[r.paymentStatus], "en")} tone={PAYMENT_STATUS_TONE[r.paymentStatus]} className="text-[10px]" />
                    </div>
                    <Link href={`/admin/catering/${r.id}`} className="btn btn-primary btn-sm">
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
            Page {page} of {totalPages} · {total} request{total === 1 ? "" : "s"}
          </p>
          <div className="flex items-center gap-2">
            {page > 1 ? (
              <Link href={href({ page: page - 1 })} className="btn btn-soft btn-sm">Previous</Link>
            ) : (
              <span className="btn btn-soft btn-sm pointer-events-none opacity-40">Previous</span>
            )}
            {page < totalPages ? (
              <Link href={href({ page: page + 1 })} className="btn btn-soft btn-sm">Next</Link>
            ) : (
              <span className="btn btn-soft btn-sm pointer-events-none opacity-40">Next</span>
            )}
          </div>
        </div>
      )}
    </>
  );
}

async function CalendarView({
  month,
  href,
  currentYm,
}: {
  month: string;
  href: (patch: Record<string, string | number | undefined>) => string;
  currentYm: string;
}) {
  const monthStart = addisDate(`${month}-01`);
  const nextMonthStart = addisDate(`${shiftMonth(month, 1)}-01`);
  const gridStart = addDays(monthStart, -weekdayIndex(monthStart));
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

  const events = await prisma.cateringRequest.findMany({
    where: { eventDate: { gte: monthStart, lt: nextMonthStart }, status: { notIn: ["REJECTED", "CANCELLED"] } },
    orderBy: [{ eventDate: "asc" }, { startTime: "asc" }],
    select: {
      id: true,
      reference: true,
      customerName: true,
      eventTypeName: true,
      eventDate: true,
      startTime: true,
      guestCount: true,
      status: true,
    },
  });
  const byDay = new Map<string, typeof events>();
  for (const e of events) {
    const key = addisYmd(e.eventDate);
    const list = byDay.get(key);
    if (list) list.push(e);
    else byDay.set(key, [e]);
  }

  const monthLabel = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${month}-15T00:00:00Z`));
  const todayKey = addisYmd();

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line-soft px-4 py-3">
        <Link href={href({ view: "calendar", month: shiftMonth(month, -1) })} className="btn btn-soft btn-sm" aria-label="Previous month">
          <ChevronLeft size={16} />
          <span className="hidden sm:inline">Previous</span>
        </Link>
        <div className="text-center">
          <h2 className="font-display text-xl font-semibold text-forest-950">{monthLabel}</h2>
          <p className="text-xs text-ink-muted">{events.length} event{events.length === 1 ? "" : "s"} this month</p>
        </div>
        <div className="flex items-center gap-2">
          {month !== currentYm && (
            <Link href={href({ view: "calendar", month: currentYm })} className="btn btn-soft btn-sm">
              Today
            </Link>
          )}
          <Link href={href({ view: "calendar", month: shiftMonth(month, 1) })} className="btn btn-soft btn-sm" aria-label="Next month">
            <span className="hidden sm:inline">Next</span>
            <ChevronRight size={16} />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-line-soft bg-cream-50 text-center text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((d) => {
          const key = addisYmd(d);
          const inMonth = key.startsWith(month);
          const dayEvents = byDay.get(key) ?? [];
          const isToday = key === todayKey;
          return (
            <div
              key={key}
              className={cn(
                "min-h-[92px] border-b border-r border-line-soft p-1.5 sm:min-h-[118px] sm:p-2 [&:nth-child(7n)]:border-r-0",
                !inMonth && "bg-cream-50/70",
              )}
            >
              <div className="mb-1 flex items-center justify-between">
                <span
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                    isToday ? "bg-forest-800 text-cream-50" : inMonth ? "text-forest-950" : "text-ink-muted/60",
                  )}
                >
                  {Number(key.slice(8, 10))}
                </span>
                {dayEvents.length > 0 && (
                  <span className="text-[10px] font-semibold text-ink-muted sm:hidden">{dayEvents.length}</span>
                )}
              </div>
              <div className="space-y-1">
                {dayEvents.slice(0, 3).map((e) => (
                  <Link
                    key={e.id}
                    href={`/admin/catering/${e.id}`}
                    title={`${e.reference} · ${e.customerName} · ${e.eventTypeName ?? "Catering"} · ${e.guestCount} guests`}
                    className="block rounded-md border border-line bg-white px-1.5 py-1 text-[10px] leading-tight shadow-sm transition hover:border-forest-300 hover:bg-forest-50 sm:text-[11px]"
                  >
                    <span className="flex items-center gap-1">
                      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", DOT[e.status])} aria-hidden="true" />
                      <span className="truncate font-semibold text-forest-950">{e.startTime}</span>
                      <span className="truncate text-ink-muted">{e.guestCount}p</span>
                    </span>
                    <span className="mt-0.5 hidden truncate text-ink-soft sm:block">{e.eventTypeName ?? e.reference}</span>
                  </Link>
                ))}
                {dayEvents.length > 3 && (
                  <p className="px-1 text-[10px] font-medium text-ink-muted">+{dayEvents.length - 3} more</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 bg-cream-50/60 px-4 py-3 text-[11px] text-ink-muted">
        {(["REQUEST_RECEIVED", "QUOTATION_PREPARED", "AWAITING_CUSTOMER_APPROVAL", "CONFIRMED", "PREPARING", "DISPATCHED", "EVENT_SETUP", "COMPLETED"] as CateringStatus[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", DOT[s])} aria-hidden="true" />
            {label(CATERING_STATUS_LABELS[s], "en")}
          </span>
        ))}
        <span className="ml-auto hidden sm:inline">Cancelled and rejected requests are hidden from the calendar.</span>
      </div>
    </div>
  );
}

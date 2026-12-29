import "server-only";
import type { CateringStatus, OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { addisDate, addisStartOfDay, addisStartOfWeek, addisYmd, ADDIS_TZ, fmtDate, fmtDateTime } from "./dates";
import { round2 } from "./money";
import { buildXlsx, type XlsxSheet } from "./xlsx";
import {
  CATERING_STATUS_FLOW,
  CATERING_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  label,
} from "./status";

export type ReportPreset = "today" | "week" | "month" | "30d" | "custom";

export const REPORT_PRESETS: { key: ReportPreset; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "30d", label: "Last 30 days" },
];

const MAX_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;

export type ReportRange = {
  preset: ReportPreset;
  fromYmd: string;
  toYmd: string;
  /** Inclusive start of the first Addis calendar day. */
  from: Date;
  /** Exclusive end (start of the day after `toYmd`). */
  to: Date;
  days: number;
  label: string;
  prevFrom: Date;
  prevTo: Date;
};

function isYmd(s: string | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(addisDate(s).getTime());
}

export function resolveRange(sp: { period?: string; from?: string; to?: string }): ReportRange {
  const now = new Date();
  const todayYmd = addisYmd(now);
  const requested = sp.period as ReportPreset | undefined;
  const preset: ReportPreset = requested === "week" || requested === "month" || requested === "30d" || requested === "custom" ? requested : "today";

  let fromYmd = todayYmd;
  let toYmd = todayYmd;

  if (preset === "week") {
    fromYmd = addisYmd(addisStartOfWeek(now));
  } else if (preset === "month") {
    fromYmd = `${todayYmd.slice(0, 7)}-01`;
  } else if (preset === "30d") {
    fromYmd = addisYmd(new Date(addisStartOfDay(now).getTime() - 29 * DAY_MS));
  } else if (preset === "custom") {
    if (isYmd(sp.from)) fromYmd = sp.from;
    if (isYmd(sp.to)) toYmd = sp.to;
    if (toYmd < fromYmd) [fromYmd, toYmd] = [toYmd, fromYmd];
    const span = Math.round((addisDate(toYmd).getTime() - addisDate(fromYmd).getTime()) / DAY_MS) + 1;
    if (span > MAX_DAYS) fromYmd = addisYmd(new Date(addisDate(toYmd).getTime() - (MAX_DAYS - 1) * DAY_MS));
  }

  const from = addisDate(fromYmd);
  const to = new Date(addisDate(toYmd).getTime() + DAY_MS);
  const days = Math.round((to.getTime() - from.getTime()) / DAY_MS);
  const prevTo = from;
  const prevFrom = new Date(from.getTime() - days * DAY_MS);

  const label = fromYmd === toYmd ? fmtDate(from) : `${fmtDate(from)} – ${fmtDate(new Date(to.getTime() - 1))}`;

  return { preset, fromYmd, toYmd, from, to, days, label, prevFrom, prevTo };
}

export type DailyPoint = { ymd: string; label: string; orders: number; revenue: number };
export type TopProduct = { name: string; quantity: number; revenue: number; orders: number };
export type CategoryPerf = { name: string; quantity: number; revenue: number; share: number };
export type Breakdown<T extends string> = { key: T; count: number; value: number };

export type ReportData = {
  range: ReportRange;
  generatedAt: Date;
  sales: {
    orders: number;
    revenue: number;
    itemsSold: number;
    avgOrder: number;
    deliveryOrders: number;
    pickupOrders: number;
    cancelledOrders: number;
    cancelledValue: number;
    paidValue: number;
    paidOrders: number;
    unpaidValue: number;
    refundedValue: number;
    prev: { orders: number; revenue: number; avgOrder: number };
  };
  daily: DailyPoint[];
  topProducts: TopProduct[];
  categories: CategoryPerf[];
  orderStatuses: Breakdown<OrderStatus>[];
  paymentSplit: Breakdown<PaymentStatus>[];
  catering: {
    requests: number;
    bookedCount: number;
    bookedValue: number;
    collectedValue: number;
    guests: number;
    byStatus: Breakdown<CateringStatus>[];
    upcomingNext30: number;
  };
};

const BOOKED_CATERING: CateringStatus[] = ["CONFIRMED", "PREPARING", "DISPATCHED", "EVENT_SETUP", "COMPLETED"];

function shortDay(ymd: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: ADDIS_TZ, day: "numeric", month: "short" }).format(addisDate(ymd));
}

function pctChange(current: number, prev: number): number | null {
  if (prev === 0) return current === 0 ? 0 : null;
  return round2(((current - prev) / prev) * 100);
}

export function growthPct(current: number, prev: number): number | null {
  return pctChange(current, prev);
}

export async function buildReport(range: ReportRange): Promise<ReportData> {
  const rangeWhere = { placedAt: { gte: range.from, lt: range.to } };
  const now = new Date();

  const [orders, items, prevAgg, cateringRows, upcomingNext30] = await Promise.all([
    prisma.order.findMany({
      where: rangeWhere,
      select: { id: true, placedAt: true, total: true, status: true, paymentStatus: true, fulfillment: true },
    }),
    prisma.orderItem.findMany({
      where: { order: { ...rangeWhere, status: { not: "CANCELLED" } } },
      select: {
        orderId: true,
        productId: true,
        productName: true,
        quantity: true,
        lineTotal: true,
        product: { select: { category: { select: { name: true } } } },
      },
    }),
    prisma.order.aggregate({
      where: { placedAt: { gte: range.prevFrom, lt: range.prevTo }, status: { not: "CANCELLED" } },
      _sum: { total: true },
      _count: { _all: true },
    }),
    prisma.cateringRequest.findMany({
      where: { createdAt: { gte: range.from, lt: range.to } },
      select: { status: true, guestCount: true, quotedTotal: true, finalAmount: true, paymentStatus: true },
    }),
    prisma.cateringRequest.count({
      where: {
        eventDate: { gte: now, lt: new Date(now.getTime() + 30 * DAY_MS) },
        status: { in: ["CONFIRMED", "PREPARING", "DISPATCHED", "EVENT_SETUP"] },
      },
    }),
  ]);

  // Daily buckets, pre-filled with every day in the range.
  const dayMap = new Map<string, DailyPoint>();
  const daily: DailyPoint[] = [];
  for (let t = range.from.getTime(); t < range.to.getTime(); t += DAY_MS) {
    const ymd = addisYmd(new Date(t));
    const point: DailyPoint = { ymd, label: shortDay(ymd), orders: 0, revenue: 0 };
    dayMap.set(ymd, point);
    daily.push(point);
  }

  let revenue = 0;
  let ordersCount = 0;
  let deliveryOrders = 0;
  let pickupOrders = 0;
  let cancelledOrders = 0;
  let cancelledValue = 0;
  let paidValue = 0;
  let paidOrders = 0;
  let unpaidValue = 0;
  let refundedValue = 0;
  const statusMap = new Map<OrderStatus, Breakdown<OrderStatus>>();
  const payMap = new Map<PaymentStatus, Breakdown<PaymentStatus>>();

  for (const o of orders) {
    const total = Number(o.total);
    const st = statusMap.get(o.status) ?? { key: o.status, count: 0, value: 0 };
    st.count += 1;
    st.value += total;
    statusMap.set(o.status, st);

    if (o.status === "CANCELLED") {
      cancelledOrders += 1;
      cancelledValue += total;
      continue;
    }

    ordersCount += 1;
    revenue += total;
    if (o.fulfillment === "DELIVERY") deliveryOrders += 1;
    else pickupOrders += 1;

    if (o.paymentStatus === "PAID") {
      paidValue += total;
      paidOrders += 1;
    } else if (o.paymentStatus === "REFUNDED") {
      refundedValue += total;
    } else {
      unpaidValue += total;
    }
    const ps = payMap.get(o.paymentStatus) ?? { key: o.paymentStatus, count: 0, value: 0 };
    ps.count += 1;
    ps.value += total;
    payMap.set(o.paymentStatus, ps);

    const point = dayMap.get(addisYmd(o.placedAt));
    if (point) {
      point.orders += 1;
      point.revenue += total;
    }
  }
  for (const p of daily) p.revenue = round2(p.revenue);

  // Top products & categories.
  const prodMap = new Map<string, { name: string; quantity: number; revenue: number; orders: Set<string> }>();
  const catMap = new Map<string, { quantity: number; revenue: number }>();
  let itemsSold = 0;
  for (const it of items) {
    const line = Number(it.lineTotal);
    itemsSold += it.quantity;
    const key = it.productId ?? `name:${it.productName}`;
    const p = prodMap.get(key) ?? { name: it.productName, quantity: 0, revenue: 0, orders: new Set<string>() };
    p.quantity += it.quantity;
    p.revenue += line;
    p.orders.add(it.orderId);
    prodMap.set(key, p);

    const catName = it.product?.category.name ?? "Uncategorised";
    const c = catMap.get(catName) ?? { quantity: 0, revenue: 0 };
    c.quantity += it.quantity;
    c.revenue += line;
    catMap.set(catName, c);
  }

  const topProducts: TopProduct[] = [...prodMap.values()]
    .map((p) => ({ name: p.name, quantity: p.quantity, revenue: round2(p.revenue), orders: p.orders.size }))
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
    .slice(0, 12);

  const catTotal = [...catMap.values()].reduce((s, c) => s + c.revenue, 0);
  const categories: CategoryPerf[] = [...catMap.entries()]
    .map(([name, c]) => ({ name, quantity: c.quantity, revenue: round2(c.revenue), share: catTotal > 0 ? round2((c.revenue / catTotal) * 100) : 0 }))
    .sort((a, b) => b.revenue - a.revenue);

  const orderStatuses: Breakdown<OrderStatus>[] = (Object.keys(ORDER_STATUS_LABELS) as OrderStatus[])
    .map((s) => {
      const found = statusMap.get(s);
      return { key: s, count: found?.count ?? 0, value: round2(found?.value ?? 0) };
    })
    .filter((b) => b.count > 0);

  const paymentSplit: Breakdown<PaymentStatus>[] = (Object.keys(PAYMENT_STATUS_LABELS) as PaymentStatus[])
    .map((s) => {
      const found = payMap.get(s);
      return { key: s, count: found?.count ?? 0, value: round2(found?.value ?? 0) };
    })
    .filter((b) => b.count > 0);

  // Catering.
  const catStatusMap = new Map<CateringStatus, Breakdown<CateringStatus>>();
  let bookedCount = 0;
  let bookedValue = 0;
  let collectedValue = 0;
  let guests = 0;
  for (const r of cateringRows) {
    const cs = catStatusMap.get(r.status) ?? { key: r.status, count: 0, value: 0 };
    cs.count += 1;
    cs.value += Number(r.quotedTotal ?? r.finalAmount ?? 0);
    catStatusMap.set(r.status, cs);
    if (BOOKED_CATERING.includes(r.status)) {
      bookedCount += 1;
      bookedValue += Number(r.quotedTotal ?? 0);
      guests += r.guestCount;
    }
    if (r.paymentStatus === "PAID") collectedValue += Number(r.finalAmount ?? r.quotedTotal ?? 0);
  }
  const allCateringStatuses: CateringStatus[] = [...CATERING_STATUS_FLOW, "REJECTED", "CANCELLED"];
  const byStatus: Breakdown<CateringStatus>[] = allCateringStatuses
    .map((s) => {
      const found = catStatusMap.get(s);
      return { key: s, count: found?.count ?? 0, value: round2(found?.value ?? 0) };
    })
    .filter((b) => b.count > 0);

  const prevRevenue = Number(prevAgg._sum.total ?? 0);
  const prevOrders = prevAgg._count._all;
  const avgOrder = ordersCount > 0 ? revenue / ordersCount : 0;
  const prevAvg = prevOrders > 0 ? prevRevenue / prevOrders : 0;

  return {
    range,
    generatedAt: now,
    sales: {
      orders: ordersCount,
      revenue: round2(revenue),
      itemsSold,
      avgOrder: round2(avgOrder),
      deliveryOrders,
      pickupOrders,
      cancelledOrders,
      cancelledValue: round2(cancelledValue),
      paidValue: round2(paidValue),
      paidOrders,
      unpaidValue: round2(unpaidValue),
      refundedValue: round2(refundedValue),
      prev: { orders: prevOrders, revenue: round2(prevRevenue), avgOrder: round2(prevAvg) },
    },
    daily,
    topProducts,
    categories,
    orderStatuses,
    paymentSplit,
    catering: {
      requests: cateringRows.length,
      bookedCount,
      bookedValue: round2(bookedValue),
      collectedValue: round2(collectedValue),
      guests,
      byStatus,
      upcomingNext30,
    },
  };
}

// ─────────────────────────── Exports ───────────────────────────

function csvCell(v: string | number | null | undefined): string {
  if (v == null) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

function csvRows(rows: (string | number | null | undefined)[][]): string {
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}

export function reportToCsv(d: ReportData): string {
  const s = d.sales;
  const sections: string[] = [];

  sections.push(csvRows([["Sip Coffee — sales report"], ["Period", d.range.label], ["Generated", fmtDateTime(d.generatedAt)]]));

  sections.push(
    csvRows([
      ["Sales summary", "Value"],
      ["Orders (excl. cancelled)", s.orders],
      ["Net sales (ETB)", s.revenue.toFixed(2)],
      ["Items sold", s.itemsSold],
      ["Average order value (ETB)", s.avgOrder.toFixed(2)],
      ["Delivery orders", s.deliveryOrders],
      ["Pickup orders", s.pickupOrders],
      ["Cancelled orders", s.cancelledOrders],
      ["Cancelled value (ETB)", s.cancelledValue.toFixed(2)],
      ["Cash collected (ETB)", s.paidValue.toFixed(2)],
      ["Outstanding unpaid (ETB)", s.unpaidValue.toFixed(2)],
      ["Refunded (ETB)", s.refundedValue.toFixed(2)],
      ["Previous period orders", s.prev.orders],
      ["Previous period net sales (ETB)", s.prev.revenue.toFixed(2)],
      ["Previous period average order (ETB)", s.prev.avgOrder.toFixed(2)],
    ]),
  );

  sections.push(
    csvRows([
      ["Daily sales"],
      ["Date", "Orders", "Revenue (ETB)"],
      ...d.daily.map((p) => [p.ymd, p.orders, p.revenue.toFixed(2)]),
    ]),
  );

  sections.push(
    csvRows([
      ["Top products"],
      ["Product", "Quantity sold", "Revenue (ETB)", "Orders"],
      ...(d.topProducts.length ? d.topProducts.map((p) => [p.name, p.quantity, p.revenue.toFixed(2), p.orders]) : [["No sales in this period", "", "", ""]]),
    ]),
  );

  sections.push(
    csvRows([
      ["Category performance"],
      ["Category", "Items sold", "Revenue (ETB)", "Share of sales (%)"],
      ...(d.categories.length ? d.categories.map((c) => [c.name, c.quantity, c.revenue.toFixed(2), c.share.toFixed(1)]) : [["No sales in this period", "", "", ""]]),
    ]),
  );

  sections.push(
    csvRows([
      ["Order status summary"],
      ["Status", "Orders", "Value (ETB)"],
      ...d.orderStatuses.map((b) => [label(ORDER_STATUS_LABELS[b.key], "en"), b.count, b.value.toFixed(2)]),
    ]),
  );

  sections.push(
    csvRows([
      ["Payment status summary"],
      ["Payment status", "Orders", "Value (ETB)"],
      ...d.paymentSplit.map((b) => [label(PAYMENT_STATUS_LABELS[b.key], "en"), b.count, b.value.toFixed(2)]),
    ]),
  );

  sections.push(
    csvRows([
      ["Catering"],
      ["Metric", "Value"],
      ["Requests received", d.catering.requests],
      ["Bookings confirmed", d.catering.bookedCount],
      ["Booked value (ETB)", d.catering.bookedValue.toFixed(2)],
      ["Payments collected (ETB)", d.catering.collectedValue.toFixed(2)],
      ["Guests booked", d.catering.guests],
      ["Upcoming events (next 30 days)", d.catering.upcomingNext30],
      ["", ""],
      ["Status", "Requests", "Value (ETB)"],
      ...d.catering.byStatus.map((b) => [label(CATERING_STATUS_LABELS[b.key], "en"), b.count, b.value.toFixed(2)]),
    ]),
  );

  return sections.join("\r\n\r\n") + "\r\n";
}

export function reportToXlsx(d: ReportData): Buffer {
  const s = d.sales;
  const sheets = [
    {
      name: "Summary",
      colWidths: [42, 22, 18, 16],
      rows: [
        ["Sip Coffee — sales report"],
        ["Period", d.range.label],
        ["Generated", fmtDateTime(d.generatedAt)],
        [],
        ["Sales summary", "Value", "Previous period", "Change (%)"],
        ["Orders (excl. cancelled)", s.orders, s.prev.orders, growthPct(s.orders, s.prev.orders)],
        ["Net sales (ETB)", s.revenue, s.prev.revenue, growthPct(s.revenue, s.prev.revenue)],
        ["Average order value (ETB)", s.avgOrder, s.prev.avgOrder, growthPct(s.avgOrder, s.prev.avgOrder)],
        ["Items sold", s.itemsSold],
        ["Delivery orders", s.deliveryOrders],
        ["Pickup orders", s.pickupOrders],
        ["Cancelled orders", s.cancelledOrders],
        ["Cancelled value (ETB)", s.cancelledValue],
        ["Cash collected (ETB)", s.paidValue],
        ["Outstanding unpaid (ETB)", s.unpaidValue],
        ["Refunded (ETB)", s.refundedValue],
        [],
        ["Catering"],
        ["Requests received", d.catering.requests],
        ["Bookings confirmed", d.catering.bookedCount],
        ["Booked value (ETB)", d.catering.bookedValue],
        ["Payments collected (ETB)", d.catering.collectedValue],
        ["Guests booked", d.catering.guests],
        ["Upcoming events (next 30 days)", d.catering.upcomingNext30],
      ] as (string | number | null | undefined)[][],
    },
    {
      name: "Daily sales",
      colWidths: [16, 12, 18],
      rows: [["Date", "Orders", "Revenue (ETB)"], ...d.daily.map((p) => [p.ymd, p.orders, p.revenue])] as (string | number)[][],
    },
    {
      name: "Top products",
      colWidths: [40, 16, 18, 12],
      rows: [
        ["Product", "Quantity sold", "Revenue (ETB)", "Orders"],
        ...(d.topProducts.length ? d.topProducts.map((p) => [p.name, p.quantity, p.revenue, p.orders]) : [["No sales in this period", "", "", ""]]),
      ] as (string | number)[][],
    },
    {
      name: "Categories",
      colWidths: [30, 14, 18, 18],
      rows: [
        ["Category", "Items sold", "Revenue (ETB)", "Share of sales (%)"],
        ...(d.categories.length ? d.categories.map((c) => [c.name, c.quantity, c.revenue, c.share]) : [["No sales in this period", "", "", ""]]),
      ] as (string | number)[][],
    },
    {
      name: "Order statuses",
      colWidths: [26, 12, 18],
      rows: [
        ["Status", "Orders", "Value (ETB)"],
        ...d.orderStatuses.map((b) => [label(ORDER_STATUS_LABELS[b.key], "en"), b.count, b.value]),
        [],
        ["Payment status", "Orders", "Value (ETB)"],
        ...d.paymentSplit.map((b) => [label(PAYMENT_STATUS_LABELS[b.key], "en"), b.count, b.value]),
      ] as (string | number)[][],
    },
    {
      name: "Catering",
      colWidths: [34, 14, 18],
      rows: [
        ["Status", "Requests", "Value (ETB)"],
        ...d.catering.byStatus.map((b) => [label(CATERING_STATUS_LABELS[b.key], "en"), b.count, b.value]),
        [],
        ["Guests booked (confirmed)", d.catering.guests],
        ["Upcoming events (next 30 days)", d.catering.upcomingNext30],
      ] as (string | number)[][],
    },
  ];

  return buildXlsx(sheets, { creator: "Sip Coffee Admin", title: `Sip Coffee report ${d.range.fromYmd} to ${d.range.toYmd}` });
}

export function reportFilename(d: ReportData, ext: "csv" | "xlsx"): string {
  return `sip-coffee-report_${d.range.fromYmd}_${d.range.toYmd}.${ext}`;
}

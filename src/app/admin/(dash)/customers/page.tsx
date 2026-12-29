import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Search, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { fmtDate } from "@/lib/dates";
import { normalizePhone } from "@/lib/utils";
import { Empty, PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Customers · Admin" };

const PAGE_SIZE = 20;

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requirePageAccess("customers");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.CustomerWhereInput = {};
  if (q) {
    const phoneQ = normalizePhone(q);
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      ...(phoneQ.length >= 3 ? [{ phone: { contains: phoneQ } }] : [{ phone: { contains: q } }]),
    ];
  }

  const [customers, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        _count: { select: { orders: true, cateringRequests: true } },
      },
    }),
    prisma.customer.count({ where }),
  ]);

  const ids = customers.map((c) => c.id);
  const [spentRows, eventRows] = await Promise.all([
    ids.length
      ? prisma.order.groupBy({
          by: ["customerId"],
          where: { customerId: { in: ids }, status: { not: "CANCELLED" } },
          _sum: { total: true },
        })
      : Promise.resolve([]),
    ids.length
      ? prisma.cateringRequest.groupBy({
          by: ["customerId"],
          where: { customerId: { in: ids }, eventDate: { gte: new Date() }, status: { notIn: ["REJECTED", "CANCELLED", "COMPLETED"] } },
          _count: { _all: true },
        })
      : Promise.resolve([]),
  ]);
  const spent = new Map(spentRows.map((r) => [r.customerId, Number(r._sum.total ?? 0)]));
  const upcoming = new Map(eventRows.map((r) => [r.customerId, r._count._all]));

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (patch: { q?: string; page?: number }) => {
    const merged = { q, page: 1, ...patch };
    const p = new URLSearchParams();
    if (merged.q) p.set("q", merged.q);
    if (merged.page && merged.page > 1) p.set("page", String(merged.page));
    const s = p.toString();
    return s ? `/admin/customers?${s}` : "/admin/customers";
  };

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle="People who have ordered or requested catering. Contact details are captured automatically at checkout and booking."
      />

      <form method="GET" className="mb-5 flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input name="q" defaultValue={q} placeholder="Search by name, phone or email…" className="input pl-9" aria-label="Search customers" />
        </div>
        <button type="submit" className="btn btn-primary btn-md">
          Search
        </button>
        {q && (
          <Link href="/admin/customers" className="btn btn-soft btn-md">
            Clear
          </Link>
        )}
      </form>

      <div className="card overflow-hidden">
        {customers.length === 0 ? (
          <Empty
            Icon={Users}
            title={q ? "No customers match your search" : "No customers yet"}
            text={q ? "Try a different name, phone number or email." : "Customers are created automatically when someone places an order, books catering or leaves feedback."}
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-cream-50 text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold sm:px-5">Customer</th>
                  <th className="px-3 py-3 font-semibold">Phone</th>
                  <th className="px-3 py-3 font-semibold">Email</th>
                  <th className="px-3 py-3 font-semibold">Orders</th>
                  <th className="px-3 py-3 font-semibold">Total spent</th>
                  <th className="px-3 py-3 font-semibold">Catering</th>
                  <th className="px-3 py-3 font-semibold">Since</th>
                  <th className="px-4 py-3 font-semibold sm:px-5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {customers.map((c) => (
                  <tr key={c.id} className="transition hover:bg-cream-50/60">
                    <td className="px-4 py-3 sm:px-5">
                      <Link href={`/admin/customers/${c.id}`} className="font-medium text-forest-950 hover:underline">
                        {c.name}
                      </Link>
                      {(upcoming.get(c.id) ?? 0) > 0 && (
                        <p className="text-xs text-forest-700">{upcoming.get(c.id)} upcoming catering event{upcoming.get(c.id) === 1 ? "" : "s"}</p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink-soft" dir="ltr">
                      {c.phone}
                    </td>
                    <td className="max-w-[220px] truncate px-3 py-3 text-ink-soft">{c.email ?? <span className="text-ink-muted">—</span>}</td>
                    <td className="px-3 py-3 text-ink-soft">{c._count.orders}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold text-forest-950">{formatMoney(spent.get(c.id) ?? 0)}</td>
                    <td className="px-3 py-3 text-ink-soft">{c._count.cateringRequests}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-ink-muted">{fmtDate(c.createdAt)}</td>
                    <td className="px-4 py-3 text-right sm:px-5">
                      <Link href={`/admin/customers/${c.id}`} className="btn btn-soft btn-sm">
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
              {customers.map((c) => (
                <li key={c.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/admin/customers/${c.id}`} className="font-medium text-forest-950 hover:underline">
                        {c.name}
                      </Link>
                      <p className="text-xs text-ink-muted" dir="ltr">{c.phone}</p>
                      {(upcoming.get(c.id) ?? 0) > 0 && (
                        <p className="text-xs text-forest-700">{upcoming.get(c.id)} upcoming catering event{upcoming.get(c.id) === 1 ? "" : "s"}</p>
                      )}
                    </div>
                    <Link href={`/admin/customers/${c.id}`} className="btn btn-primary btn-sm">
                      Open
                    </Link>
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-cream-50 px-3 py-2 text-center">
                    <div>
                      <dt className="text-[11px] text-ink-muted">Orders</dt>
                      <dd className="text-sm font-semibold text-forest-950">{c._count.orders}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-ink-muted">Total spent</dt>
                      <dd className="text-sm font-semibold text-forest-950">{formatMoney(spent.get(c.id) ?? 0)}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-ink-muted">Catering</dt>
                      <dd className="text-sm font-semibold text-forest-950">{c._count.cateringRequests}</dd>
                    </div>
                  </dl>
                  <p className="mt-2 truncate text-xs text-ink-muted">
                    Since {fmtDate(c.createdAt)}{c.email ? ` · ${c.email}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between text-sm">
          <p className="text-ink-muted">
            Page {page} of {totalPages} · {total} customer{total === 1 ? "" : "s"}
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

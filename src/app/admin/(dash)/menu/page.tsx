import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Layers, Plus, Search, SlidersHorizontal, Tag, UtensilsCrossed } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Empty, PageHeader } from "@/components/admin/ui";
import { ProductFlags } from "@/components/admin/ProductFlags";

export const dynamic = "force-dynamic";
export const metadata = { title: "Menu · Admin" };

const PAGE_SIZE = 20;

const FLAG_FILTERS = [
  { key: "", label: "All items" },
  { key: "unavailable", label: "Sold out" },
  { key: "featured", label: "Featured" },
  { key: "popular", label: "Popular" },
];

export default async function AdminMenuPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cat?: string; flag?: string; page?: string }>;
}) {
  await requirePageAccess("menu");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const cat = sp.cat ?? "";
  const flag = FLAG_FILTERS.some((f) => f.key === sp.flag) ? (sp.flag ?? "") : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.ProductWhereInput = {};
  if (cat) where.categoryId = cat;
  if (flag === "unavailable") where.isAvailable = false;
  if (flag === "featured") where.isFeatured = true;
  if (flag === "popular") where.isPopular = true;
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { nameAm: { contains: q } },
      { description: { contains: q, mode: "insensitive" } },
    ];
  }

  const [categories, products, total, soldOutCount] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, isActive: true, _count: { select: { products: true } } } }),
    prisma.product.findMany({
      where,
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { name: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        category: { select: { name: true, isActive: true } },
        _count: { select: { variants: true, addOns: true } },
      },
    }),
    prisma.product.count({ where }),
    prisma.product.count({ where: { isAvailable: false } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const href = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q, cat, flag, page: 1, ...patch };
    if (merged.q) p.set("q", String(merged.q));
    if (merged.cat) p.set("cat", String(merged.cat));
    if (merged.flag) p.set("flag", String(merged.flag));
    if (merged.page && Number(merged.page) > 1) p.set("page", String(merged.page));
    const s = p.toString();
    return s ? `/admin/menu?${s}` : "/admin/menu";
  };

  return (
    <div>
      <PageHeader
        title="Menu"
        subtitle={`${total} item${total === 1 ? "" : "s"} matching your filters${soldOutCount > 0 ? ` · ${soldOutCount} sold out` : ""}. Prices are in ETB.`}
        actions={
          <>
            <Link href="/admin/categories" className="btn btn-soft btn-sm">
              <Layers size={15} />
              Categories
            </Link>
            <Link href="/admin/addons" className="btn btn-soft btn-sm">
              <Tag size={15} />
              Add-ons
            </Link>
            <Link href="/admin/menu/new" className="btn btn-primary btn-sm">
              <Plus size={15} />
              Add product
            </Link>
          </>
        }
      />

      <div className="card mb-5 p-4">
        <form method="GET" className="grid gap-3 sm:grid-cols-[1fr_220px_170px_auto]">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input name="q" defaultValue={q} placeholder="Search products…" className="input pl-9" aria-label="Search products" />
          </div>
          <select name="cat" defaultValue={cat} className="input" aria-label="Filter by category">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c._count.products}){c.isActive ? "" : " · hidden"}
              </option>
            ))}
          </select>
          <select name="flag" defaultValue={flag} className="input" aria-label="Filter by status">
            {FLAG_FILTERS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary btn-md">
            <SlidersHorizontal size={15} />
            Apply
          </button>
        </form>
      </div>

      <div className="card overflow-hidden">
        {products.length === 0 ? (
          <Empty
            Icon={UtensilsCrossed}
            title="No products found"
            text={q || cat || flag ? "Try a different search or clear the filters." : "Add your first product to get started."}
            action={
              <Link href="/admin/menu/new" className="btn btn-primary btn-sm">
                <Plus size={15} />
                Add product
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-line-soft">
            {products.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className={cn("h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-line bg-cream-100", !p.isAvailable && "opacity-60 grayscale")}>
                    {p.image ? <img src={p.image} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full w-full items-center justify-center text-ink-muted"><UtensilsCrossed size={18} /></span>}
                  </div>
                  <div className="min-w-0">
                    <Link href={`/admin/menu/${p.id}`} className="block truncate font-semibold text-forest-950 hover:underline">
                      {p.name}
                    </Link>
                    <p className="truncate text-xs text-ink-muted">
                      {p.category.name} · {formatMoney(p.basePrice)}
                      {p._count.variants > 0 ? ` · ${p._count.variants} size${p._count.variants === 1 ? "" : "s"}` : ""}
                      {p._count.addOns > 0 ? ` · ${p._count.addOns} add-on${p._count.addOns === 1 ? "" : "s"}` : ""}
                      {!p.category.isActive ? " · category hidden" : ""}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <ProductFlags id={p.id} isAvailable={p.isAvailable} isFeatured={p.isFeatured} isPopular={p.isPopular} />
                  <Link href={`/admin/menu/${p.id}`} className="btn btn-soft btn-sm">
                    Edit
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between text-sm">
          <p className="text-ink-muted">
            Page {page} of {totalPages}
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

import Link from "next/link";
import type { Prisma, ReviewStatus } from "@prisma/client";
import { MessageSquareHeart, Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { fmtDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Empty, PageHeader } from "@/components/admin/ui";
import { ReviewItem, type AdminReviewRow } from "@/components/admin/ReviewItem";

export const dynamic = "force-dynamic";
export const metadata = { title: "Feedback · Admin" };

const PAGE_SIZE = 12;
const TABS: (ReviewStatus | "ALL")[] = ["APPROVED", "PENDING", "HIDDEN", "ALL"];
const TAB_LABELS: Record<ReviewStatus | "ALL", string> = {
  PENDING: "Pending",
  APPROVED: "Published",
  HIDDEN: "Hidden",
  ALL: "All",
};

export default async function AdminReviewsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await requirePageAccess("reviews");
  const sp = await searchParams;
  const raw = (sp.status ?? "") as ReviewStatus | "ALL";
  const status: ReviewStatus | "ALL" = TABS.includes(raw) ? raw : "APPROVED";
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.ReviewWhereInput = status === "ALL" ? {} : { status };

  const [reviews, total, groups, approvedAgg] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { moderatedBy: { select: { name: true } } },
    }),
    prisma.review.count({ where }),
    prisma.review.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.review.aggregate({ where: { status: "APPROVED" }, _avg: { rating: true } }),
  ]);

  const counts = new Map(groups.map((g) => [g.status, g._count._all]));
  const allCount = groups.reduce((s, g) => s + g._count._all, 0);
  const avg = approvedAgg._avg.rating;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const href = (patch: { status?: string; page?: number }) => {
    const merged = { status, page: 1, ...patch };
    const p = new URLSearchParams();
    if (merged.status && merged.status !== "APPROVED") p.set("status", merged.status);
    if (merged.page && Number(merged.page) > 1) p.set("page", String(merged.page));
    const s = p.toString();
    return s ? `/admin/reviews?${s}` : "/admin/reviews";
  };

  const rows: AdminReviewRow[] = reviews.map((r) => ({
    id: r.id,
    customerName: r.customerName,
    rating: r.rating,
    comment: r.comment,
    category: r.category ?? "other",
    status: r.status,
    isFeatured: r.isFeatured,
    adminNote: r.adminNote ?? "",
    createdAt: fmtDateTime(r.createdAt),
    moderatedAt: r.moderatedAt ? fmtDateTime(r.moderatedAt) : null,
    moderatorName: r.moderatedBy?.name ?? null,
  }));

  return (
    <div>
      <PageHeader
        title="Customer feedback"
        subtitle="Every review is published on the website the moment a customer submits it. Hide or delete anything inappropriate — hidden reviews disappear from the site immediately; featured reviews appear first."
        actions={
          avg != null ? (
            <span className="badge border border-gold-300 bg-gold-100 text-gold-700">
              Average published rating {avg.toFixed(1)} / 5
            </span>
          ) : undefined
        }
      />

      {(counts.get("APPROVED") ?? 0) === 0 && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          <Sparkles size={17} className="mt-0.5 shrink-0" />
          <p>
            <strong>No published reviews yet.</strong> Until the first real review arrives, the website shows a built-in starter set of guest reviews on the homepage and feedback page. Publishing or receiving any review replaces the starter set automatically.
          </p>
        </div>
      )}

      <div className="no-scrollbar mb-5 flex gap-1.5 overflow-x-auto pb-1">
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
              {TAB_LABELS[t]}
              <span className={cn("rounded-full px-1.5 text-xs font-bold", active ? "bg-white/15 text-cream-50" : t === "PENDING" && count > 0 ? "bg-amber-100 text-amber-800" : "bg-cream-200 text-ink-soft")}>{count}</span>
            </Link>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <Empty
            Icon={MessageSquareHeart}
            title={status === "APPROVED" ? "No reviews published yet" : status === "PENDING" ? "No feedback waiting for review" : "No reviews here"}
            text={
              status === "APPROVED"
                ? "New feedback submitted from the website is published here — and on the site — straight away."
                : status === "PENDING"
                  ? "Reviews only land here if one was reset to pending from the Published tab."
                  : "Try another tab to see reviews in other states."
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((r) => (
            <ReviewItem key={r.id} review={r} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between text-sm">
          <p className="text-ink-muted">
            Page {page} of {totalPages} · {total} review{total === 1 ? "" : "s"}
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

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Eye, EyeOff, Loader2, RotateCcw, Star, Trash2 } from "lucide-react";
import type { ReviewStatus } from "@prisma/client";
import { deleteReview, moderateReview, saveReviewNote, setReviewFeatured } from "@/app/admin/(dash)/reviews/actions";
import { cn } from "@/lib/utils";

export type AdminReviewRow = {
  id: string;
  customerName: string;
  rating: number;
  comment: string;
  category: string;
  status: ReviewStatus;
  isFeatured: boolean;
  adminNote: string;
  createdAt: string;
  moderatedAt: string | null;
  moderatorName: string | null;
};

const CATEGORY_LABELS: Record<string, string> = {
  food: "Food & drinks",
  service: "Service",
  delivery: "Delivery",
  catering: "Catering",
  other: "General",
};

const STATUS_CHIP: Record<ReviewStatus, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-800",
  APPROVED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  HIDDEN: "border-stone-300 bg-stone-100 text-stone-600",
};

const STATUS_TEXT: Record<ReviewStatus, string> = {
  PENDING: "Pending moderation",
  APPROVED: "Published",
  HIDDEN: "Hidden",
};

export function ReviewItem({ review }: { review: AdminReviewRow }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState(review.adminNote);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const noteDirty = note.trim() !== review.adminNote.trim();

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        after?.();
        router.refresh();
      } else setError(res.error ?? "Action failed.");
    });
  }

  return (
    <article className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-0.5 text-gold-500" aria-label={`${review.rating} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} size={15} fill={n <= review.rating ? "currentColor" : "none"} strokeWidth={1.8} />
              ))}
            </span>
            <span className="text-sm font-semibold text-forest-950">{review.rating}.0</span>
            <span className="badge border border-line bg-cream-50 text-ink-soft">{CATEGORY_LABELS[review.category] ?? review.category}</span>
            <span className={cn("badge border", STATUS_CHIP[review.status])}>{STATUS_TEXT[review.status]}</span>
            {review.isFeatured && <span className="badge border border-gold-300 bg-gold-100 text-gold-700">Featured</span>}
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            <span className="font-medium text-ink-soft">{review.customerName}</span> · {review.createdAt}
            {review.moderatedAt ? ` · ${review.status === "APPROVED" ? "Published" : "Moderated"} ${review.moderatedAt}${review.moderatorName ? ` by ${review.moderatorName}` : ""}` : ""}
          </p>
        </div>
      </div>

      <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink">{review.comment}</p>

      {error && (
        <p className="err mt-3 flex items-center gap-1.5" role="alert">
          <AlertCircle size={14} /> {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {review.status !== "APPROVED" && (
          <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => run(() => moderateReview({ id: review.id, status: "APPROVED" }))}>
            <Check size={14} />
            {review.status === "PENDING" ? "Approve & publish" : "Publish again"}
          </button>
        )}
        {review.status === "APPROVED" && (
          <button
            type="button"
            className={cn("btn btn-sm", review.isFeatured ? "btn-gold" : "btn-soft")}
            disabled={pending}
            onClick={() => run(() => setReviewFeatured({ id: review.id, value: !review.isFeatured }))}
          >
            <Star size={14} fill={review.isFeatured ? "currentColor" : "none"} />
            {review.isFeatured ? "Unfeature" : "Feature on homepage"}
          </button>
        )}
        {review.status !== "HIDDEN" && (
          <button type="button" className="btn btn-soft btn-sm" disabled={pending} onClick={() => run(() => moderateReview({ id: review.id, status: "HIDDEN" }))}>
            <EyeOff size={14} />
            Hide from website
          </button>
        )}
        {review.status !== "PENDING" && (
          <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => run(() => moderateReview({ id: review.id, status: "PENDING" }))}>
            <RotateCcw size={14} />
            Move to pending
          </button>
        )}
        {confirmDelete ? (
          <span className="inline-flex items-center gap-1">
            <button type="button" className="btn btn-danger btn-sm" disabled={pending} onClick={() => run(() => deleteReview(review.id), () => setConfirmDelete(false))}>
              {pending ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              Confirm delete
            </button>
            <button type="button" className="btn btn-soft btn-sm" disabled={pending} onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" className="btn btn-ghost btn-sm text-rose-700" disabled={pending} onClick={() => setConfirmDelete(true)}>
            <Trash2 size={14} />
            Delete
          </button>
        )}
      </div>

      <div className="mt-4 border-t border-line-soft pt-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            className="input py-1.5 text-sm"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Private staff note (not shown to customers)…"
            maxLength={500}
            aria-label="Private staff note"
          />
          <button
            type="button"
            className="btn btn-soft btn-sm shrink-0"
            disabled={pending || !noteDirty}
            onClick={() => run(() => saveReviewNote({ id: review.id, adminNote: note }))}
          >
            {pending ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />}
            Save note
          </button>
        </div>
      </div>
    </article>
  );
}

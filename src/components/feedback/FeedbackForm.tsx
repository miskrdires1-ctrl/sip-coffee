"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Send, Star } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { cn } from "@/lib/utils";

type Category = "food" | "service" | "delivery" | "catering" | "other";
const CATEGORIES: Category[] = ["food", "service", "delivery", "catering", "other"];

export function FeedbackForm() {
  const { t } = useCart();
  const router = useRouter();
  const tf = t.feedback;

  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("food");
  const [comment, setComment] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    setSubmitError(null);
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.customerName = tf.errors.name;
    if (rating < 1 || rating > 5) e.rating = tf.errors.rating;
    if (comment.trim().length < 10) e.comment = tf.errors.comment;
    if (!CATEGORIES.includes(category)) e.category = tf.errors.category;
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: name.trim(),
          rating,
          comment: comment.trim(),
          category,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        if (data?.fieldErrors) setErrors(data.fieldErrors);
        setSubmitError(res.status === 429 ? t.errors.rateLimited : data?.error || t.errors.generic);
        return;
      }
      setDone(true);
      router.refresh();
    } catch {
      setSubmitError(t.errors.generic);
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setRating(0);
    setName("");
    setCategory("food");
    setComment("");
    setErrors({});
    setSubmitError(null);
    setDone(false);
  }

  if (done) {
    return (
      <div className="card animate-fade-up p-7 text-center sm:p-9">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-forest-800 text-gold-300">
          <CheckCircle2 size={26} />
        </div>
        <h2 className="mt-4 font-display text-2xl font-semibold text-forest-950">{tf.successTitle}</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{tf.successText}</p>
        <button type="button" onClick={reset} className="btn btn-outline btn-md mt-5">
          {tf.another}
        </button>
      </div>
    );
  }

  const shown = hover || rating;

  return (
    <form onSubmit={onSubmit} noValidate className="card p-5 sm:p-7">
      <div>
        <p className="label" id="fb-rating-label">{tf.rating}</p>
        <div
          role="radiogroup"
          aria-labelledby="fb-rating-label"
          className="mt-1 flex items-center gap-1"
          onMouseLeave={() => setHover(0)}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={tf.ratingLabel.replace("{n}", String(n))}
              onClick={() => setRating(n)}
              onMouseEnter={() => setHover(n)}
              className="rounded-full p-1 transition hover:scale-110"
            >
              <Star
                size={30}
                className={cn(
                  "transition",
                  n <= shown ? "fill-gold-400 text-gold-400" : "fill-transparent text-line",
                )}
                strokeWidth={1.6}
              />
            </button>
          ))}
          <span className="ml-2 text-sm text-ink-muted">
            {rating > 0 ? tf.ratingLabel.replace("{n}", String(rating)) : ""}
          </span>
        </div>
        {errors.rating && <p className="err">{errors.rating}</p>}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="fb-name" className="label">{tf.name}</label>
          <input
            id="fb-name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={tf.namePh}
            maxLength={60}
            className={cn("input", errors.customerName && "input-error")}
          />
          {errors.customerName && <p className="err">{errors.customerName}</p>}
        </div>
        <div>
          <label htmlFor="fb-cat" className="label">{tf.category}</label>
          <select
            id="fb-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
            className={cn("input", errors.category && "input-error")}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{tf.categories[c]}</option>
            ))}
          </select>
          {errors.category && <p className="err">{errors.category}</p>}
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="fb-comment" className="label">{tf.comment}</label>
        <textarea
          id="fb-comment"
          rows={4}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={tf.commentPh}
          maxLength={1500}
          className={cn("input", errors.comment && "input-error")}
        />
        <div className="mt-1 flex items-center justify-between gap-2">
          {errors.comment ? <p className="err">{errors.comment}</p> : <span />}
          <span className="text-xs text-ink-muted">{comment.length}/1500</span>
        </div>
      </div>

      {submitError && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">
          {submitError}
        </p>
      )}

      <button type="submit" disabled={submitting} className="btn btn-primary btn-lg mt-5 w-full sm:w-auto">
        {submitting ? <Loader2 size={17} className="animate-spin" /> : <Send size={16} />}
        {submitting ? tf.submitting : tf.submit}
      </button>
    </form>
  );
}

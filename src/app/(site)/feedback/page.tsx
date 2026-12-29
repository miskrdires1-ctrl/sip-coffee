import type { Metadata } from "next";
import { ArrowRight, Sparkles } from "lucide-react";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { Reveal } from "@/components/site/Reveal";
import { Stars } from "@/components/site/Stars";
import { getReviewsForDisplay, reviewAverage } from "@/lib/reviews";
import { getLang } from "@/lib/lang-server";
import { fmt, getCopy } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Feedback",
  description: "Share your experience with Sip Coffee — food, service, delivery or catering.",
};

export const dynamic = "force-dynamic";

const CATEGORY_KEYS = ["food", "service", "delivery", "catering", "other"] as const;

export default async function FeedbackPage() {
  const lang = await getLang();
  const t = getCopy(lang);
  const tf = t.feedback;
  const { reviews, usingDefaults } = await getReviewsForDisplay(lang, 18);
  const avgRating = reviewAverage(reviews);
  const initialsOf = (name: string) =>
    name
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  return (
    <div className="bg-cream-50">
      <div className="wrap py-10 sm:py-14">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">{tf.kicker}</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-forest-950 sm:text-5xl">{tf.title}</h1>
          <p className="mt-3 text-[16px] text-ink-soft">{tf.intro}</p>
        </Reveal>

        <div className="mt-9 grid gap-8 lg:grid-cols-[1.05fr_1fr] lg:items-start">
          <div id="feedback-form" className="scroll-mt-24">
            <Reveal delay={80}>
              <FeedbackForm />
            </Reveal>
          </div>

          <section>
            <Reveal>
              <h2 className="font-display text-2xl font-semibold text-forest-950">{tf.reviewsTitle}</h2>
            </Reveal>

            {reviews.length > 0 && (
              <Reveal delay={60}>
                <div className="relative mt-3 flex flex-wrap items-center gap-3 overflow-hidden rounded-2xl border border-gold-300/70 bg-gradient-to-r from-cream-100 via-white to-cream-100 bg-[length:200%_100%] px-4 py-3 animate-shine">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-forest-800 font-display text-lg font-semibold text-gold-300 animate-ring-pulse">
                    {avgRating.toFixed(1)}
                  </span>
                  <div className="min-w-0">
                    <Stars rating={Math.round(avgRating)} size={16} />
                    <p className="mt-0.5 text-sm text-ink-soft">{fmt(tf.ratingSummary, { n: reviews.length })}</p>
                  </div>
                  <Sparkles size={18} className="ml-auto hidden shrink-0 animate-twinkle text-gold-500 sm:block" aria-hidden="true" />
                </div>
              </Reveal>
            )}

            <ul className="mt-4 space-y-4">
              {reviews.map((r, i) => (
                <Reveal
                  key={r.id}
                  as="li"
                  delay={(i % 6) * 60}
                  variant={i % 2 === 0 ? "right" : "up"}
                  className="group card relative overflow-hidden p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold-400/60 hover:shadow-md"
                >
                  <span
                    className="pointer-events-none absolute -right-8 -top-8 h-20 w-20 rounded-full bg-gold-300/25 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <Stars rating={r.rating} />
                    {r.category && (CATEGORY_KEYS as readonly string[]).includes(r.category) && (
                      <span className="badge bg-cream-200 text-forest-800">
                        {tf.categories[r.category as (typeof CATEGORY_KEYS)[number]]}
                      </span>
                    )}
                  </div>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-ink-soft">“{r.comment}”</p>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-line-soft pt-2.5 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest-800 text-[10px] font-bold text-gold-300">
                        {initialsOf(r.customerName)}
                      </span>
                      <span className="truncate font-semibold text-forest-900">{r.customerName}</span>
                    </span>
                    <span className="shrink-0 text-xs text-ink-muted">{formatDate(r.createdAt, lang)}</span>
                  </div>
                </Reveal>
              ))}
            </ul>

            {usingDefaults && (
              <Reveal delay={120}>
                <a
                  href="#feedback-form"
                  className="group relative mt-5 block overflow-hidden rounded-3xl border border-gold-300/70 bg-gradient-to-br from-gold-100 via-cream-50 to-cream-100 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-gold-400 hover:shadow-lg hover:shadow-gold-500/10"
                >
                  <Sparkles size={22} className="absolute right-5 top-5 animate-twinkle text-gold-500" aria-hidden="true" />
                  <Sparkles size={12} className="absolute right-12 top-12 animate-twinkle text-gold-400/80 [animation-delay:0.9s]" aria-hidden="true" />
                  <p className="pr-10 font-display text-lg font-semibold text-forest-950">{tf.reviewsFirst}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">{tf.reviewsFirstText}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800">
                    {t.home.writeReview}
                    <ArrowRight size={14} className="transition-transform duration-300 group-hover:translate-x-1" />
                  </span>
                </a>
              </Reveal>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

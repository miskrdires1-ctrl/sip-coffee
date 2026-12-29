import type { Metadata } from "next";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { Reveal } from "@/components/site/Reveal";
import { Stars } from "@/components/site/Stars";
import { getApprovedReviews } from "@/lib/catalog";
import { getLang } from "@/lib/lang-server";
import { getCopy } from "@/lib/i18n";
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
  const reviews = await getApprovedReviews(18);

  return (
    <div className="bg-cream-50">
      <div className="wrap py-10 sm:py-14">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">{tf.kicker}</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-forest-950 sm:text-5xl">{tf.title}</h1>
          <p className="mt-3 text-[16px] text-ink-soft">{tf.intro}</p>
        </Reveal>

        <div className="mt-9 grid gap-8 lg:grid-cols-[1.05fr_1fr] lg:items-start">
          <Reveal delay={80}>
            <FeedbackForm />
          </Reveal>

          <section>
            <Reveal>
              <h2 className="font-display text-2xl font-semibold text-forest-950">{tf.reviewsTitle}</h2>
            </Reveal>
            {reviews.length === 0 ? (
              <div className="mt-4 rounded-3xl border border-dashed border-line bg-white px-6 py-12 text-center">
                <Stars rating={5} size={18} />
                <p className="mt-3 text-[15px] text-ink-soft">{tf.reviewsEmpty}</p>
              </div>
            ) : (
              <ul className="mt-4 space-y-4">
                {reviews.map((r, i) => (
                  <Reveal key={r.id} as="li" delay={(i % 6) * 60} className="card p-5">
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
                      <span className="font-semibold text-forest-900">{r.customerName}</span>
                      <span className="text-xs text-ink-muted">{formatDate(r.createdAt, lang)}</span>
                    </div>
                  </Reveal>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

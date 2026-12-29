import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CalendarHeart,
  ChefHat,
  Clock,
  Coffee,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Truck,
} from "lucide-react";
import { FeaturedGrid } from "@/components/menu/FeaturedGrid";
import { Reveal } from "@/components/site/Reveal";
import { Stars } from "@/components/site/Stars";
import { getActiveOffers, getMenu } from "@/lib/catalog";
import { getReviewsForDisplay, reviewAverage } from "@/lib/reviews";
import { getLang } from "@/lib/lang-server";
import { fmt, getCopy, lx } from "@/lib/i18n";
import { getSettings, getContact, dayLabel } from "@/lib/settings";
import { formatDate } from "@/lib/utils";

export default async function HomePage() {
  const lang = await getLang();
  const t = getCopy(lang);
  const [settings, menu, offers, reviewData] = await Promise.all([
    getSettings(),
    getMenu(),
    getActiveOffers(),
    getReviewsForDisplay(lang, 6),
  ]);
  const reviews = reviewData.reviews;
  const usingDefaultReviews = reviewData.usingDefaults;

  const featured = menu.products.filter((p) => p.isFeatured);
  const featuredList = (
    featured.length >= 4
      ? featured
      : [...featured, ...menu.products.filter((p) => p.isPopular && !p.isFeatured)]
  ).slice(0, 8);

  const contact = getContact(settings);
  const hours = contact.hours;
  const directionsHref =
    contact.mapUrl ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([settings?.name ?? "Sip Coffee", contact.address, contact.city].filter(Boolean).join(" "))}`;
  const avgRating = reviewAverage(reviews);
  const categoryKeys = Object.keys(t.feedback.categories) as (keyof typeof t.feedback.categories)[];
  const initialsOf = (name: string) =>
    name
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  const values = [
    { Icon: Coffee, title: t.home.v1Title, text: t.home.v1Text },
    { Icon: ChefHat, title: t.home.v2Title, text: t.home.v2Text },
    { Icon: Truck, title: t.home.v3Title, text: t.home.v3Text },
    { Icon: CalendarHeart, title: t.home.v4Title, text: t.home.v4Text },
  ];

  const marqueeItems = [
    lx(lang, settings?.name ?? "Sip Coffee", settings?.nameAm ?? "ሲፕ ኮፊ"),
    t.common.tagline,
    t.home.heroNote1,
    t.home.heroNote2,
    t.home.heroNote3,
  ];

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden bg-forest-950 text-cream-50">
        {settings?.heroImage && (
          <img
            src={settings.heroImage}
            alt=""
            className="absolute inset-0 -z-10 h-full w-full animate-hero-zoom object-cover object-center opacity-45"
          />
        )}
        <div className="pointer-events-none absolute -right-20 top-10 -z-10 hidden h-64 w-64 animate-float rounded-full bg-gold-400/10 blur-3xl sm:block" aria-hidden="true" />
        <div className="pointer-events-none absolute left-[8%] top-[22%] -z-10 hidden h-40 w-40 animate-float-slow rounded-full bg-forest-500/25 blur-3xl lg:block" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 -z-10 hero-sheen" aria-hidden="true" />
        <span className="hero-steam bottom-[16%] left-[58%] hidden sm:block" style={{ animationDelay: "0s" }} aria-hidden="true" />
        <span className="hero-steam bottom-[22%] left-[66%] hidden h-40 w-24 sm:block" style={{ animationDelay: "1.9s" }} aria-hidden="true" />
        <span className="hero-steam bottom-[12%] left-[75%] hidden h-44 w-28 sm:block" style={{ animationDelay: "3.6s" }} aria-hidden="true" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-forest-950 via-forest-950/90 to-forest-900/40" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-forest-950/85 via-transparent to-forest-950/30" />
        <div className="wrap flex flex-col justify-center py-20 sm:py-28 lg:min-h-[620px] lg:py-32">
          <div className="max-w-2xl">
            <p className="eyebrow animate-fade-up text-gold-400">{t.home.heroKicker}</p>
            <h1 className="animate-fade-up mt-4 font-display text-[2.6rem] font-semibold leading-[1.05] tracking-tight text-cream-50 sm:text-6xl lg:text-[4.1rem]" style={{ animationDelay: "80ms" }}>
              {lx(lang, settings?.heroTitle || "Sip together, stay forever.", settings?.heroTitleAm)}
            </h1>
            <p className="animate-fade-up mt-5 max-w-xl text-base leading-relaxed text-cream-100/85 sm:text-lg" style={{ animationDelay: "160ms" }}>
              {lx(lang, settings?.heroSubtitle || t.footer.blurb, settings?.heroSubtitleAm)}
            </p>
            <div className="animate-fade-up mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: "240ms" }}>
              <Link href="/menu" className="btn btn-gold btn-lg">
                {t.home.ctaOrder}
                <ArrowRight size={17} />
              </Link>
              <Link href="/menu#categories" className="btn btn-outline-light btn-lg">
                {t.home.ctaMenu}
              </Link>
            </div>
            <ul className="animate-fade-up mt-9 flex flex-wrap gap-x-6 gap-y-2 text-sm text-cream-100/80" style={{ animationDelay: "320ms" }}>
              <li className="flex items-center gap-2">
                <Banknote size={15} className="text-gold-400" />
                {t.home.heroNote1}
              </li>
              <li className="flex items-center gap-2">
                <Truck size={15} className="text-gold-400" />
                {t.home.heroNote2}
              </li>
              <li className="flex items-center gap-2">
                <CalendarHeart size={15} className="text-gold-400" />
                {t.home.heroNote3}
              </li>
            </ul>
          </div>
        </div>
        <div className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 lg:block" aria-hidden="true">
          <span className="flex h-9 w-6 items-start justify-center rounded-full border border-cream-50/35 p-1.5">
            <span className="h-2 w-1 animate-bob rounded-full bg-gold-400" />
          </span>
        </div>
      </section>

      {/* ── Brand marquee ────────────────────────────────────── */}
      <section className="overflow-hidden border-b border-gold-500/50 bg-gold-400 py-3 text-forest-950" aria-hidden="true">
        <div className="marquee-mask flex w-max animate-marquee hover:[animation-play-state:paused]">
          {[0, 1].map((dup) => (
            <ul key={dup} className="flex shrink-0 items-center">
              {marqueeItems.map((item, i) => (
                <li key={i} className="flex items-center text-[12.5px] font-semibold uppercase tracking-[0.18em]">
                  <span className="px-5">{item}</span>
                  <span className="text-forest-800/60">✦</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </section>

      {/* ── Values ───────────────────────────────────────────── */}
      <section id="values" className="scroll-mt-20 border-b border-line bg-cream-50">
        <div className="wrap grid gap-4 py-12 sm:grid-cols-2 sm:py-14 lg:grid-cols-4">
          {values.map(({ Icon, title, text }, i) => (
            <Reveal key={title} delay={i * 90} className="h-full">
              <div className="group relative h-full overflow-hidden rounded-2xl border border-line/70 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/60 hover:shadow-lg hover:shadow-forest-950/5">
                <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gold-300/0 blur-2xl transition-colors duration-500 group-hover:bg-gold-300/40" aria-hidden="true" />
                <div className="relative flex h-11 w-11 items-center justify-center rounded-full bg-forest-800 text-gold-300 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                  <Icon size={20} />
                </div>
                <h3 className="relative mt-4 font-display text-lg font-semibold text-forest-900">{title}</h3>
                <p className="relative mt-1.5 text-sm leading-relaxed text-ink-soft">{text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Featured items ───────────────────────────────────── */}
      {featuredList.length > 0 && (
        <section className="bg-cream-100 py-16 sm:py-20">
          <div className="wrap">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <Reveal className="max-w-2xl">
                <p className="eyebrow">{t.home.featuredKicker}</p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
                  {t.home.featuredTitle}
                </h2>
                <p className="mt-2 text-[15px] text-ink-soft">{t.home.featuredSub}</p>
              </Reveal>
              <Link href="/menu" className="btn btn-outline btn-md">
                {t.common.viewAll}
                <ArrowRight size={15} />
              </Link>
            </div>
            <div className="mt-8">
              <FeaturedGrid products={featuredList} lang={lang} t={t} />
            </div>
          </div>
        </section>
      )}

      {/* ── Categories ───────────────────────────────────────── */}
      {menu.categories.length > 0 && (
        <section className="border-y border-line bg-cream-50 py-16 sm:py-20">
          <div className="wrap">
            <Reveal className="max-w-2xl">
              <p className="eyebrow">{t.home.categoriesKicker}</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
                {t.home.categoriesTitle}
              </h2>
              <p className="mt-2 text-[15px] text-ink-soft">{t.home.categoriesSub}</p>
            </Reveal>
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {menu.categories.map((c, i) => (
                <Reveal key={c.id} delay={(i % 8) * 60}>
                  <Link
                    href={`/menu#cat-${c.slug}`}
                    className="group relative block aspect-[4/3] overflow-hidden rounded-2xl bg-forest-900 shadow-sm ring-1 ring-transparent transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-forest-950/20 hover:ring-2 hover:ring-gold-400/70"
                  >
                    {c.image && (
                      <img
                        src={c.image}
                        alt={lx(lang, c.name, c.nameAm)}
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover opacity-90 transition-transform duration-700 group-hover:scale-110"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-forest-950/90 via-forest-950/25 to-transparent" />
                    <span className="absolute right-3 top-3 flex h-8 w-8 translate-x-1.5 items-center justify-center rounded-full bg-cream-50/15 text-cream-50 opacity-0 backdrop-blur-sm transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" aria-hidden="true">
                      <ArrowUpRight size={15} />
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-4">
                      <p className="font-display text-lg font-semibold leading-tight text-cream-50 sm:text-xl">
                        {lx(lang, c.name, c.nameAm)}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-gold-300">{c.productCount} {t.cart.items}</p>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Special offers (only when published) ─────────────── */}
      {offers.length > 0 && (
        <section className="bg-gold-100/60 py-16 sm:py-20">
          <div className="wrap">
            <Reveal>
              <p className="eyebrow">{t.home.offersKicker}</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
                {t.home.offersTitle}
              </h2>
            </Reveal>
            <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {offers.map((o, i) => (
                <Reveal key={o.id} delay={i * 80} className="h-full">
                  <div className="card h-full overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-forest-950/10">
                    {o.image && <img src={o.image} alt="" className="h-40 w-full object-cover" loading="lazy" />}
                    <div className="p-5">
                      {o.badge && <span className="badge bg-gold-400 text-forest-950">{o.badge}</span>}
                      <h3 className="mt-2 font-display text-xl font-semibold text-forest-900">
                        {lx(lang, o.title, o.titleAm)}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                        {lx(lang, o.description, o.descriptionAm)}
                      </p>
                      {o.endsAt && (
                        <p className="mt-3 text-xs text-ink-muted">
                          {t.cateringTrack.validUntil.replace("{date}", formatDate(o.endsAt, lang))}
                        </p>
                      )}
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Catering promo ───────────────────────────────────── */}
      {settings?.cateringEnabled !== false && (
        <section className="bg-forest-900 text-cream-50">
          <div className="wrap grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-2">
            <Reveal>
              <p className="eyebrow text-gold-400">{t.home.cateringKicker}</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-cream-50 sm:text-4xl">
                {t.home.cateringTitle}
              </h2>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-cream-100/80">
                {lx(lang, settings?.cateringIntro || t.catering.introFallback, settings?.cateringIntroAm)}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/catering" className="btn btn-gold btn-md">
                  {t.home.cateringCta}
                  <ArrowRight size={15} />
                </Link>
                <Link href="/catering/book" className="btn btn-outline-light btn-md">
                  {t.catering.ctaRequest}
                </Link>
              </div>
            </Reveal>
            <Reveal delay={140} variant="zoom" className="relative">
              <div className="absolute -inset-3 rounded-[2rem] border border-gold-500/25" aria-hidden="true" />
              <div className="absolute -bottom-7 -right-7 h-28 w-28 animate-spin-slow rounded-full border border-dashed border-gold-400/50" aria-hidden="true" />
              <img
                src={settings?.cateringImage || "/images/catering.jpg"}
                alt={t.nav.catering}
                className="relative aspect-[4/3] w-full rounded-3xl object-cover shadow-2xl shadow-forest-950/40"
                loading="lazy"
              />
            </Reveal>
          </div>
        </section>
      )}

      {/* ── Reviews ──────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-cream-100 py-16 sm:py-20">
        <span className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-gold-300/20 blur-3xl" aria-hidden="true" />
        <span className="pointer-events-none absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-forest-300/20 blur-3xl" aria-hidden="true" />
        <div className="wrap relative">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Reveal className="max-w-2xl">
              <p className="eyebrow">{t.home.reviewsKicker}</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
                {t.home.reviewsTitle}
              </h2>
              {reviews.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-2 rounded-full border border-gold-300 bg-white px-3 py-1.5 shadow-sm">
                    <span className="font-display text-lg font-semibold leading-none text-forest-950">{avgRating.toFixed(1)}</span>
                    <Stars rating={Math.round(avgRating)} size={15} />
                  </span>
                  <span className="text-sm text-ink-muted">{fmt(t.feedback.ratingSummary, { n: reviews.length })}</span>
                </div>
              )}
            </Reveal>
            <Link href="/feedback" className="btn btn-outline btn-md">
              {t.home.writeReview}
              <ArrowRight size={15} />
            </Link>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r, i) => (
              <Reveal
                key={r.id}
                as="figure"
                delay={(i % 6) * 70}
                variant={i % 3 === 1 ? "zoom" : "up"}
                className="group card relative flex flex-col overflow-hidden p-6 transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/60 hover:shadow-lg hover:shadow-forest-950/5"
              >
                <span
                  className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gold-300/25 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
                  aria-hidden="true"
                />
                <span
                  className="pointer-events-none absolute right-5 top-3 font-display text-5xl leading-none text-gold-400/30 transition-transform duration-500 group-hover:scale-110 group-hover:text-gold-400/60"
                  aria-hidden="true"
                >
                  ”
                </span>
                <div className="flex items-center justify-between gap-2">
                  <Stars rating={r.rating} />
                  {r.category && (categoryKeys as string[]).includes(r.category) && (
                    <span className="badge bg-cream-200 text-forest-800">
                      {t.feedback.categories[r.category as keyof typeof t.feedback.categories]}
                    </span>
                  )}
                </div>
                <blockquote className="mt-3 flex-1 text-[15px] leading-relaxed text-ink-soft">“{r.comment}”</blockquote>
                <figcaption className="mt-4 flex items-center gap-3 border-t border-line-soft pt-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest-800 text-xs font-bold text-gold-300 transition-transform duration-300 group-hover:scale-110">
                    {initialsOf(r.customerName)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-forest-900">{r.customerName}</span>
                    <span className="block text-xs text-ink-muted">{formatDate(r.createdAt, lang)}</span>
                  </span>
                </figcaption>
              </Reveal>
            ))}
          </div>
          {usingDefaultReviews && (
            <Reveal delay={160}>
              <p className="mt-7 flex items-center justify-center gap-2 text-center text-sm text-ink-muted">
                <Sparkles size={15} className="animate-twinkle text-gold-500" aria-hidden="true" />
                {t.home.reviewsDefaultNote}
              </p>
            </Reveal>
          )}
        </div>
      </section>

      {/* ── Restaurant info ──────────────────────────────────── */}
      <section className="border-t border-line bg-cream-50 py-16 sm:py-20">
        <div className="wrap grid gap-10 lg:grid-cols-[1.2fr_1fr]">
          <Reveal>
            <p className="eyebrow">{t.home.infoKicker}</p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
              {t.home.infoTitle}
            </h2>
            <ul className="mt-6 space-y-4 text-[15px] text-ink-soft">
              {contact.phone && (
                <li className="group flex items-start gap-3">
                  <Phone size={17} className="mt-0.5 shrink-0 text-gold-600 transition-transform duration-300 group-hover:scale-110" />
                  <a href={`tel:${contact.phone}`} dir="ltr" className="font-medium text-forest-900 hover:underline">
                    {contact.phone}
                  </a>
                </li>
              )}
              <li className="group flex items-start gap-3">
                <Mail size={17} className="mt-0.5 shrink-0 text-gold-600 transition-transform duration-300 group-hover:scale-110" />
                <a href={`mailto:${contact.email}`} className="font-medium text-forest-900 hover:underline">
                  {contact.email}
                </a>
              </li>
              <li className="group flex items-start gap-3">
                <MapPin size={17} className="mt-0.5 shrink-0 text-gold-600 transition-transform duration-300 group-hover:scale-110" />
                <span className="font-medium text-forest-900">
                  {lx(lang, contact.address, contact.addressAm)}
                  {contact.city ? `, ${lx(lang, contact.city, contact.cityAm)}` : ""}
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Clock size={17} className="mt-0.5 shrink-0 text-gold-600" />
                <div>
                  <p className="mb-1 font-medium text-forest-900">{t.footer.hours}</p>
                  <div className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-0.5 text-sm">
                    {hours.map((h) => (
                      <div key={h.day} className="contents">
                        <span className="text-ink-muted">{dayLabel(h.day, lang)}</span>
                        <span dir="ltr">{h.closed ? t.common.close : `${h.open} – ${h.close}`}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </li>
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href={directionsHref} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-md">
                <MapPin size={15} />
                {t.home.getDirections}
              </a>
              <Link href="/contact" className="btn btn-outline btn-md">
                {t.nav.contact}
              </Link>
            </div>
          </Reveal>

          <Reveal delay={120} variant="right" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-forest-800 to-forest-950 p-8 text-cream-50">
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 animate-float-slow rounded-full bg-gold-500/15 blur-2xl" aria-hidden="true" />
            <div className="pointer-events-none absolute -bottom-20 -left-10 h-52 w-52 animate-float rounded-full bg-forest-500/25 blur-3xl" />
            <img
              src={settings?.logoUrl || "/brand/logo-512.png"}
              alt=""
              className="relative h-24 w-24 rounded-full ring-2 ring-gold-500/40"
            />
            <p className="relative mt-5 font-display text-2xl font-semibold text-cream-50">
              {lx(lang, settings?.name ?? "Sip Coffee", settings?.nameAm ?? "ሲፕ ኮፊ")}
            </p>
            <p className="relative mt-1 text-sm text-gold-300">
              {lx(lang, settings?.tagline ?? t.common.tagline, settings?.taglineAm ?? t.common.tagline)}
            </p>
            <p className="relative mt-4 text-sm leading-relaxed text-cream-100/75">{t.footer.blurb}</p>
            <Link href="/menu" className="btn btn-gold btn-md relative mt-6">
              {t.home.viewMenu}
              <ArrowRight size={15} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ── Order CTA band ───────────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-r from-forest-900 via-forest-700 to-forest-900 bg-[length:200%_100%] text-cream-50 animate-gradient-pan">
        <div className="pointer-events-none absolute -left-10 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full bg-gold-400/10 blur-3xl" aria-hidden="true" />
        <Reveal className="wrap flex flex-col items-start justify-between gap-6 py-12 sm:flex-row sm:items-center sm:py-14">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{t.home.orderCtaTitle}</h2>
            <p className="mt-2 text-[15px] text-cream-100/80">{t.home.orderCtaText}</p>
          </div>
          <Link href="/menu" className="btn btn-gold btn-lg shrink-0">
            {t.home.ctaOrder}
            <ArrowRight size={17} />
          </Link>
        </Reveal>
      </section>
    </>
  );
}

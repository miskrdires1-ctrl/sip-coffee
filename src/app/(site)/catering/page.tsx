import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarHeart,
  ClipboardList,
  PartyPopper,
  ReceiptText,
  Store,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import { getCateringCatalog } from "@/lib/catalog";
import { Reveal } from "@/components/site/Reveal";
import { getLang } from "@/lib/lang-server";
import { getCopy, lx } from "@/lib/i18n";
import { formatETB } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Catering",
  description:
    "Full-service catering for weddings, meetings, birthdays and every celebration — request a personal quotation from Sip Coffee.",
};

export default async function CateringPage() {
  const lang = await getLang();
  const t = getCopy(lang);
  const [settings, catalog] = await Promise.all([getSettings(), getCateringCatalog()]);

  const steps = [
    { Icon: ClipboardList, title: t.catering.p1Title, text: t.catering.p1Text },
    { Icon: ReceiptText, title: t.catering.p2Title, text: t.catering.p2Text },
    { Icon: BadgeCheck, title: t.catering.p3Title, text: t.catering.p3Text },
    { Icon: PartyPopper, title: t.catering.p4Title, text: t.catering.p4Text },
  ];

  const fulfilment = [
    { Icon: Truck, title: t.catering.f1Title, text: t.catering.f1Text },
    { Icon: Store, title: t.catering.f2Title, text: t.catering.f2Text },
    { Icon: UtensilsCrossed, title: t.catering.f3Title, text: t.catering.f3Text },
  ];

  function priceLabel(p: (typeof catalog.packages)[number]): string {
    if (p.pricing === "PER_PERSON" && p.price != null) {
      return t.catering.packagePerPerson.replace("{price}", formatETB(p.price, lang));
    }
    if (p.pricing === "FLAT" && p.price != null) {
      return t.catering.packageFlat.replace("{price}", formatETB(p.price, lang));
    }
    return t.catering.packageCustom;
  }

  function guestRange(p: (typeof catalog.packages)[number]): string | null {
    if (p.minGuests != null && p.maxGuests != null) {
      return t.cateringTrack.guests.replace("{n}", `${p.minGuests}–${p.maxGuests}`);
    }
    if (p.minGuests != null) return t.cateringTrack.guests.replace("{n}", `${p.minGuests}+`);
    if (p.maxGuests != null) return t.cateringTrack.guests.replace("{n}", `≤ ${p.maxGuests}`);
    return null;
  }

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden bg-forest-950 text-cream-50">
        <img
          src={settings?.cateringImage || "/images/catering.jpg"}
          alt=""
          className="absolute inset-0 -z-10 h-full w-full animate-hero-zoom object-cover object-center opacity-40"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-forest-950 via-forest-950/90 to-forest-900/40" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-forest-950/85 via-transparent to-forest-950/30" />
        <div className="wrap py-20 sm:py-28 lg:py-32">
          <div className="max-w-2xl">
            <p className="eyebrow animate-fade-up text-gold-400">{t.catering.kicker}</p>
            <h1 className="animate-fade-up mt-4 font-display text-[2.4rem] font-semibold leading-[1.07] tracking-tight text-cream-50 sm:text-5xl lg:text-[3.6rem]" style={{ animationDelay: "80ms" }}>
              {t.catering.title}
            </h1>
            <p className="animate-fade-up mt-5 max-w-xl text-base leading-relaxed text-cream-100/85 sm:text-lg" style={{ animationDelay: "160ms" }}>
              {lx(lang, settings?.cateringIntro || t.catering.introFallback, settings?.cateringIntroAm)}
            </p>
            <div className="animate-fade-up mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: "240ms" }}>
              <Link href="/catering/book" className="btn btn-gold btn-lg">
                {t.catering.ctaRequest}
                <ArrowRight size={17} />
              </Link>
              <Link href="/catering/track" className="btn btn-outline-light btn-lg">
                {t.cateringTrack.title}
              </Link>
            </div>
            <p className="animate-fade-up mt-6 max-w-lg text-xs leading-relaxed text-cream-100/70" style={{ animationDelay: "300ms" }}>{t.catering.footerNote}</p>
          </div>
        </div>
      </section>

      {/* ── Event types ──────────────────────────────────────── */}
      {catalog.eventTypes.length > 0 && (
        <section className="bg-cream-100 py-16 sm:py-20">
          <div className="wrap">
            <Reveal className="max-w-2xl">
              <p className="eyebrow">{t.catering.eventTypesKicker}</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
                {t.catering.eventTypesTitle}
              </h2>
              <p className="mt-2 text-[15px] text-ink-soft">{t.catering.eventTypesSub}</p>
            </Reveal>
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {catalog.eventTypes.map((e, i) => (
                <Reveal key={e.id} delay={(i % 8) * 60}>
                  <Link
                    href={`/catering/book?event=${e.slug}`}
                    className="group relative flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-2xl bg-forest-900 transition-shadow duration-300 hover:shadow-xl hover:shadow-forest-950/20"
                  >
                  {e.image ? (
                    <img
                      src={e.image}
                      alt={lx(lang, e.name, e.nameAm)}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <CalendarHeart
                      size={44}
                      className="absolute right-4 top-4 text-gold-400/50"
                      aria-hidden="true"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-forest-950/95 via-forest-950/40 to-transparent" />
                  <div className="relative p-4">
                    <p className="font-display text-lg font-semibold leading-tight text-cream-50">
                      {lx(lang, e.name, e.nameAm)}
                    </p>
                    {(e.description || e.descriptionAm) && (
                      <p className="mt-1 line-clamp-2 text-xs leading-snug text-cream-100/75">
                        {lx(lang, e.description, e.descriptionAm)}
                      </p>
                    )}
                  </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Packages ─────────────────────────────────────────── */}
      {catalog.packages.length > 0 && (
        <section className="border-y border-line bg-cream-50 py-16 sm:py-20">
          <div className="wrap">
            <Reveal className="max-w-2xl">
              <p className="eyebrow">{t.catering.packagesKicker}</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
                {t.catering.packagesTitle}
              </h2>
              <p className="mt-2 text-[15px] text-ink-soft">{t.catering.packagesSub}</p>
            </Reveal>
            <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              {catalog.packages.map((p, i) => {
                const features = lang === "am" && p.featuresAm.length > 0 ? p.featuresAm : p.features;
                const range = guestRange(p);
                return (
                  <Reveal
                    key={p.id}
                    as="article"
                    delay={(i % 4) * 80}
                    className={cn(
                      "relative flex flex-col rounded-3xl border bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-forest-950/10",
                      p.isFeatured
                        ? "border-gold-500 shadow-lg shadow-gold-500/10 ring-1 ring-gold-500"
                        : "border-line shadow-sm",
                    )}
                  >
                    {p.isFeatured && (
                      <span className="absolute -top-3 left-6 rounded-full bg-gold-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-forest-950">
                        {t.catering.popular}
                      </span>
                    )}
                    <h3 className="font-display text-xl font-semibold text-forest-950">
                      {lx(lang, p.name, p.nameAm)}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">{lx(lang, p.description, p.descriptionAm)}</p>

                    <div className="mt-4 rounded-2xl bg-cream-100 px-4 py-3">
                      <p className="font-display text-lg font-semibold text-forest-900">{priceLabel(p)}</p>
                      {range && <p className="mt-0.5 text-xs text-ink-muted">{range}</p>}
                    </div>

                    {features.length > 0 && (
                      <div className="mt-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-700">
                          {t.catering.included}
                        </p>
                        <ul className="mt-2 space-y-1.5 text-sm text-ink-soft">
                          {features.map((f, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <BadgeCheck size={15} className="mt-0.5 shrink-0 text-forest-700" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {p.items.length > 0 && (
                      <ul className="mt-3 space-y-1 text-xs text-ink-muted">
                        {p.items.map((it, idx) => (
                          <li key={idx}>
                            {it.quantity > 1 ? `${it.quantity}× ` : ""}
                            {lx(lang, it.name, it.nameAm)}
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-auto pt-5">
                      <Link
                        href={`/catering/book?package=${p.slug}`}
                        className={cn("btn btn-md w-full", p.isFeatured ? "btn-gold" : "btn-primary")}
                      >
                        {t.catering.ctaRequest}
                        <ArrowRight size={15} />
                      </Link>
                    </div>
                  </Reveal>
                );
              })}
            </div>
            <div className="mt-6 text-center">
              <Link
                href="/catering/book"
                className="text-sm font-semibold text-forest-800 underline decoration-gold-500 decoration-2 underline-offset-4 hover:text-forest-950"
              >
                {t.catering.ctaCustom}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ── How it works ─────────────────────────────────────── */}
      <section className="bg-cream-100 py-16 sm:py-20">
        <div className="wrap">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">{t.catering.processKicker}</p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
              {t.catering.processTitle}
            </h2>
          </Reveal>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(({ Icon, title, text }, idx) => (
              <Reveal key={title} as="li" delay={idx * 80} className="relative rounded-2xl border border-line/70 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/60 hover:shadow-lg hover:shadow-forest-950/5">
                <span className="absolute right-5 top-5 font-display text-4xl font-semibold text-cream-300" aria-hidden="true">
                  {idx + 1}
                </span>
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-forest-800 text-gold-300">
                  <Icon size={20} />
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-forest-900">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Fulfilment ───────────────────────────────────────── */}
      <section className="border-t border-line bg-cream-50 py-16 sm:py-20">
        <div className="wrap">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">{t.catering.fulfillmentKicker}</p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
              {t.catering.fulfillmentTitle}
            </h2>
          </Reveal>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {fulfilment.map(({ Icon, title, text }, i) => (
              <Reveal key={title} delay={i * 90} className="h-full">
                <div className="card h-full p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-forest-950/5">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gold-100 text-gold-700">
                    <Icon size={20} />
                  </div>
                  <h3 className="mt-4 font-display text-xl font-semibold text-forest-900">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA band ─────────────────────────────────────────── */}
      <section className="bg-gradient-to-r from-forest-900 via-forest-800 to-forest-700 text-cream-50">
        <Reveal className="wrap flex flex-col items-start justify-between gap-6 py-12 sm:flex-row sm:items-center sm:py-14">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{t.catering.ctaBandTitle}</h2>
            <p className="mt-2 text-[15px] text-cream-100/80">{t.catering.ctaBandText}</p>
            <p className="mt-3 text-xs text-cream-100/60">{t.catering.footerNote}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href="/catering/book" className="btn btn-gold btn-lg">
              {t.catering.ctaRequest}
              <ArrowRight size={17} />
            </Link>
            <Link href="/catering/track" className="btn btn-outline-light btn-lg">
              {t.cateringTrack.title}
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}

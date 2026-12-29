import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Coffee, HeartHandshake, Users } from "lucide-react";
import { getLang } from "@/lib/lang-server";
import { getCopy, lx } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";
import { Reveal } from "@/components/site/Reveal";

export const metadata: Metadata = {
  title: "About",
  description: "The story behind Sip Coffee — coffee, kitchen and full-service catering.",
};

export default async function AboutPage() {
  const lang = await getLang();
  const t = getCopy(lang);
  const settings = await getSettings();

  const values = [
    { Icon: Coffee, title: t.about.v1Title, text: t.about.v1Text },
    { Icon: Users, title: t.about.v2Title, text: t.about.v2Text },
    { Icon: HeartHandshake, title: t.about.v3Title, text: t.about.v3Text },
  ];

  return (
    <>
      <section className="bg-cream-50 py-14 sm:py-20">
        <div className="wrap grid items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
          <Reveal>
            <p className="eyebrow">{t.about.kicker}</p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-forest-950 sm:text-5xl">
              {lx(lang, settings?.aboutTitle || t.about.title, settings?.aboutTitleAm)}
            </h1>
            <p className="mt-5 text-[16px] leading-relaxed text-ink-soft">
              {lx(lang, settings?.aboutText || t.footer.blurb, settings?.aboutTextAm)}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/menu" className="btn btn-primary btn-md">
                {t.about.ctaMenu}
                <ArrowRight size={16} />
              </Link>
              <Link href="/catering" className="btn btn-outline btn-md">
                {t.about.ctaCatering}
              </Link>
            </div>
          </Reveal>
          <Reveal delay={140} className="relative">
            <div className="absolute -inset-3 rounded-[2rem] border border-gold-500/30" aria-hidden="true" />
            <img
              src={settings?.aboutImage || "/images/about.jpg"}
              alt={lx(lang, settings?.name ?? "Sip Coffee", settings?.nameAm ?? "ሲፕ ኮፊ")}
              className="relative aspect-[4/3] w-full rounded-3xl object-cover shadow-xl shadow-forest-950/15"
            />
            <div className="absolute -bottom-5 left-5 flex items-center gap-3 rounded-2xl bg-forest-900 px-4 py-3 text-cream-50 shadow-lg">
              <img
                src={settings?.logoUrl || "/brand/logo-192.png"}
                alt=""
                className="h-10 w-10 rounded-full ring-2 ring-gold-500/40"
              />
              <div>
                <p className="font-display text-sm font-semibold leading-tight">
                  {lx(lang, settings?.name ?? "Sip Coffee", settings?.nameAm ?? "ሲፕ ኮፊ")}
                </p>
                <p className="text-[11px] tracking-wide text-gold-300">
                  {lx(lang, settings?.tagline ?? t.common.tagline, settings?.taglineAm ?? t.common.tagline)}
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-y border-line bg-cream-100 py-16 sm:py-20">
        <div className="wrap">
          <Reveal>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
              {t.about.valuesTitle}
            </h2>
          </Reveal>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {values.map(({ Icon, title, text }, i) => (
              <Reveal key={title} delay={i * 100} className="h-full">
                <div className="card h-full p-6 transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/60 hover:shadow-lg hover:shadow-forest-950/5">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-forest-800 text-gold-300">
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

      <section className="bg-gradient-to-r from-forest-900 via-forest-800 to-forest-700 text-cream-50">
        <Reveal className="wrap flex flex-col items-start justify-between gap-6 py-12 sm:flex-row sm:items-center sm:py-14">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{t.home.orderCtaTitle}</h2>
            <p className="mt-2 text-[15px] text-cream-100/80">{t.home.orderCtaText}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href="/menu" className="btn btn-gold btn-lg">
              {t.home.ctaOrder}
              <ArrowRight size={17} />
            </Link>
            <Link href="/catering/book" className="btn btn-outline-light btn-lg">
              {t.catering.ctaRequest}
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}

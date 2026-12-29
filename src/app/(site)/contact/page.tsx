import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarHeart,
  Clock,
  Mail,
  MapPin,
  MessageSquareHeart,
  PartyPopper,
  Phone,
  Truck,
} from "lucide-react";
import { getLang } from "@/lib/lang-server";
import { getCopy, lx } from "@/lib/i18n";
import { dayLabel, getContact, getSettings } from "@/lib/settings";
import { ADDIS_TZ } from "@/lib/dates";
import { Reveal } from "@/components/site/Reveal";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Sip Coffee — phone, email, address, opening hours and directions.",
};

export default async function ContactPage() {
  const lang = await getLang();
  const t = getCopy(lang);
  const settings = await getSettings();
  const contact = getContact(settings);
  const isAm = lang === "am";
  const todayName = new Intl.DateTimeFormat("en-US", { timeZone: ADDIS_TZ, weekday: "long" }).format(new Date()).toLowerCase();

  const callbackHref = `mailto:${contact.email}?subject=${encodeURIComponent(isAm ? "የመልስ ጥሪ ጥያቄ" : "Call-back request")}`;
  const mapsQuery = [settings?.name ?? "Sip Coffee", contact.address, contact.city].filter(Boolean).join(" ");
  const directionsHref = contact.mapUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`;
  const addressText = `${lx(lang, contact.address, contact.addressAm)}${contact.city ? `, ${lx(lang, contact.city, contact.cityAm)}` : ""}`;

  const items = [
    {
      Icon: Phone,
      label: t.contact.phone,
      value: contact.phone || t.contact.phoneDefault,
      href: contact.phone ? `tel:${contact.phone}` : callbackHref,
      ltr: Boolean(contact.phone),
      soft: !contact.phone,
    },
    {
      Icon: Mail,
      label: t.contact.email,
      value: contact.email,
      href: `mailto:${contact.email}`,
      ltr: true,
      soft: false,
    },
    {
      Icon: MapPin,
      label: t.contact.address,
      value: addressText,
      href: directionsHref,
      ltr: false,
      soft: false,
    },
  ];

  const quick = [
    { Icon: BadgeCheck, text: t.home.heroNote1 },
    { Icon: Truck, text: t.home.heroNote2 },
    { Icon: PartyPopper, text: t.home.heroNote3 },
  ];

  return (
    <div className="bg-cream-50">
      <section className="wrap py-12 sm:py-16">
        <Reveal>
          <p className="eyebrow">{t.contact.kicker}</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-forest-950 sm:text-5xl">
            {t.contact.title}
          </h1>
          <p className="mt-3 max-w-xl text-[16px] text-ink-soft">{t.contact.intro}</p>
        </Reveal>

        <Reveal delay={100}>
          <div className="mt-7 flex flex-wrap gap-2.5">
            {quick.map(({ Icon, text }) => (
              <span
                key={text}
                className="group inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-forest-900 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-gold-400 hover:shadow-md"
              >
                <Icon size={16} className="text-gold-600 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" />
                {text}
              </span>
            ))}
          </div>
        </Reveal>

        <div className="mt-9 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
          <div className="space-y-4">
            {items.map(({ Icon, label, value, href, ltr, soft }, i) => (
              <Reveal key={label} delay={i * 90} variant="left">
                <div className="group card relative flex items-start gap-4 overflow-hidden p-5 transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/60 hover:shadow-lg hover:shadow-forest-950/5">
                  <span
                    className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-gold-400/15 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest-800 text-gold-300 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                    <Icon size={19} />
                  </div>
                  <div className="relative min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">{label}</p>
                    <a
                      href={href}
                      {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      dir={ltr ? "ltr" : undefined}
                      className={cn(
                        "mt-1 block break-words hover:underline",
                        soft ? "text-[15px] leading-relaxed text-ink-soft" : "text-[16px] font-medium text-forest-900",
                      )}
                    >
                      {value}
                    </a>
                  </div>
                </div>
              </Reveal>
            ))}

            <Reveal delay={280} variant="left">
              <div className="group card p-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest-800 text-gold-300 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                    <Clock size={19} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">{t.contact.hours}</p>
                    <div className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
                      {contact.hours.map((h) => {
                        const today = h.day.toLowerCase() === todayName;
                        return (
                          <div key={h.day} className="contents">
                            <span className={cn("flex items-center gap-1.5", today ? "font-semibold text-forest-900" : "text-ink-muted")}>
                              {dayLabel(h.day, lang)}
                              {today && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-gold-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gold-700">
                                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold-500" aria-hidden="true" />
                                  {t.contact.today}
                                </span>
                              )}
                            </span>
                            <span className={cn("font-medium", today ? "text-forest-950" : "text-forest-900")} dir="ltr">
                              {h.closed ? t.common.close : `${h.open} – ${h.close}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>

            <Reveal delay={340} variant="left">
              <a href={directionsHref} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-md">
                <MapPin size={16} />
                {t.contact.directions}
                <ArrowRight size={15} />
              </a>
            </Reveal>
          </div>

          <Reveal delay={140} variant="right" className="space-y-4">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-forest-800 via-forest-700 to-forest-950 bg-[length:200%_200%] p-7 text-cream-50 animate-gradient-pan">
              <span className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 animate-float-slow rounded-full bg-gold-500/20 blur-2xl" aria-hidden="true" />
              <span className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 animate-float rounded-full bg-forest-400/25 blur-3xl" aria-hidden="true" />
              <div className="relative flex h-11 w-11 items-center justify-center rounded-full bg-gold-400 text-forest-950">
                <MessageSquareHeart size={20} />
              </div>
              <h2 className="relative mt-4 font-display text-2xl font-semibold">{t.contact.feedbackCta}</h2>
              <p className="relative mt-2 text-sm leading-relaxed text-cream-100/80">{t.contact.feedbackCtaText}</p>
              <Link href="/feedback" className="btn btn-gold btn-md relative mt-5">
                {t.feedback.submit}
                <ArrowRight size={15} />
              </Link>
            </div>
            <div className="card relative overflow-hidden p-7 transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/60 hover:shadow-lg hover:shadow-forest-950/5">
              <span className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gold-300/25 blur-2xl" aria-hidden="true" />
              <div className="relative flex h-11 w-11 items-center justify-center rounded-full bg-gold-100 text-gold-700">
                <CalendarHeart size={20} />
              </div>
              <h2 className="relative mt-4 font-display text-2xl font-semibold text-forest-950">{t.contact.cateringCta}</h2>
              <p className="relative mt-2 text-sm leading-relaxed text-ink-soft">{t.contact.cateringCtaText}</p>
              <Link href="/catering/book" className="btn btn-primary btn-md relative mt-5">
                {t.catering.ctaRequest}
                <ArrowRight size={15} />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}

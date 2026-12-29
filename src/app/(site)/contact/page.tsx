import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarHeart, Clock, Mail, MapPin, MessageSquareHeart, Phone } from "lucide-react";
import { getLang } from "@/lib/lang-server";
import { getCopy, lx } from "@/lib/i18n";
import { dayLabel, getSettings, parseHours } from "@/lib/settings";
import { Reveal } from "@/components/site/Reveal";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Sip Coffee — phone, email, address, opening hours and directions.",
};

export default async function ContactPage() {
  const lang = await getLang();
  const t = getCopy(lang);
  const settings = await getSettings();
  const hours = parseHours(settings?.openingHours);

  const items = [
    {
      Icon: Phone,
      label: t.contact.phone,
      value: settings?.phone || "",
      href: settings?.phone ? `tel:${settings.phone}` : undefined,
      ltr: true,
    },
    {
      Icon: Mail,
      label: t.contact.email,
      value: settings?.email || "",
      href: settings?.email ? `mailto:${settings.email}` : undefined,
      ltr: true,
    },
    {
      Icon: MapPin,
      label: t.contact.address,
      value: settings?.address
        ? `${lx(lang, settings.address, settings.addressAm)}${settings.city ? `, ${settings.city}` : ""}`
        : "",
      href: undefined,
      ltr: false,
    },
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

        <div className="mt-9 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
          <Reveal className="space-y-4">
            {items.map(({ Icon, label, value, href, ltr }) => (
              <div key={label} className="card flex items-start gap-4 p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold-400/60 hover:shadow-md">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest-800 text-gold-300">
                  <Icon size={19} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">{label}</p>
                  {value ? (
                    href ? (
                      <a
                        href={href}
                        dir={ltr ? "ltr" : undefined}
                        className="mt-1 block break-words text-[16px] font-medium text-forest-900 hover:underline"
                      >
                        {value}
                      </a>
                    ) : (
                      <p className="mt-1 text-[16px] font-medium text-forest-900">{value}</p>
                    )
                  ) : (
                    <p className="mt-1 text-[15px] text-ink-muted">{t.contact.notSet}</p>
                  )}
                </div>
              </div>
            ))}

            <div className="card flex items-start gap-4 p-5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest-800 text-gold-300">
                <Clock size={19} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">{t.contact.hours}</p>
                {hours.length > 0 ? (
                  <div className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
                    {hours.map((h) => (
                      <div key={h.day} className="contents">
                        <span className="text-ink-muted">{dayLabel(h.day, lang)}</span>
                        <span className="font-medium text-forest-900" dir="ltr">
                          {h.closed ? t.common.close : `${h.open} – ${h.close}`}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-[15px] text-ink-muted">{t.contact.notSet}</p>
                )}
              </div>
            </div>

            {settings?.mapUrl && (
              <a href={settings.mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-md">
                <MapPin size={16} />
                {t.contact.directions}
              </a>
            )}
          </Reveal>

          <Reveal delay={120} className="space-y-4">
            <div className="rounded-3xl bg-gradient-to-br from-forest-800 to-forest-950 p-7 text-cream-50">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gold-400 text-forest-950">
                <MessageSquareHeart size={20} />
              </div>
              <h2 className="mt-4 font-display text-2xl font-semibold">{t.contact.feedbackCta}</h2>
              <p className="mt-2 text-sm leading-relaxed text-cream-100/80">{t.contact.feedbackCtaText}</p>
              <Link href="/feedback" className="btn btn-gold btn-md mt-5">
                {t.feedback.submit}
                <ArrowRight size={15} />
              </Link>
            </div>
            <div className="card p-7">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gold-100 text-gold-700">
                <CalendarHeart size={20} />
              </div>
              <h2 className="mt-4 font-display text-2xl font-semibold text-forest-950">{t.contact.cateringCta}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t.contact.cateringCtaText}</p>
              <Link href="/catering/book" className="btn btn-primary btn-md mt-5">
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

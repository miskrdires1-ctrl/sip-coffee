import Link from "next/link";
import type { ComponentType } from "react";
import type { RestaurantSettings } from "@prisma/client";
import { Clock, Mail, MapPin, Music2, Phone, Send } from "lucide-react";
import { getCopy, lx, type Lang } from "@/lib/i18n";
import { dayLabel, parseHours } from "@/lib/settings";

type IconProps = { size?: number };

function FacebookIcon({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function InstagramIcon({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="0.6" fill="currentColor" />
    </svg>
  );
}

function XIcon({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231zm-1.161 17.52h1.833L7.084 4.126H5.117l11.966 15.644z" />
    </svg>
  );
}

export function Footer({ settings, lang }: { settings: RestaurantSettings | null; lang: Lang }) {
  const t = getCopy(lang);
  const year = new Date().getFullYear();
  const hours = parseHours(settings?.openingHours);
  const socialItems: { href: string | null | undefined; label: string; Icon: ComponentType<IconProps> }[] = [
    { href: settings?.facebook, label: "Facebook", Icon: FacebookIcon },
    { href: settings?.instagram, label: "Instagram", Icon: InstagramIcon },
    { href: settings?.telegram, label: "Telegram", Icon: Send },
    { href: settings?.tiktok, label: "TikTok", Icon: Music2 },
    { href: settings?.twitter, label: "X", Icon: XIcon },
  ];
  const socials = socialItems.filter(
    (s): s is { href: string; label: string; Icon: ComponentType<IconProps> } => !!s.href?.trim(),
  );

  return (
    <footer className="bg-forest-950 text-cream-200/75">
      <div className="wrap grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.3fr]">
        <div>
          <Link href="/" className="flex items-center gap-3">
            <span className="h-12 w-12 overflow-hidden rounded-full ring-1 ring-gold-500/50">
              <img src={settings?.logoUrl || "/brand/logo-512.png"} alt="" className="h-full w-full object-cover" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-xl font-semibold text-cream-50">
                {lx(lang, settings?.name ?? t.common.brand, settings?.nameAm ?? t.common.brand)}
              </span>
              <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-400">
                {lx(lang, settings?.tagline ?? t.common.tagline, settings?.taglineAm ?? t.common.tagline)}
              </span>
            </span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed">{t.footer.blurb}</p>
          {socials.length > 0 && (
            <div className="mt-5 flex items-center gap-2">
              {socials.map(({ href, label, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-cream-50/15 text-cream-100/80 transition hover:border-gold-400 hover:text-gold-300"
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-400">{t.footer.explore}</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/" className="transition hover:text-cream-50">{t.nav.home}</Link></li>
            <li><Link href="/menu" className="transition hover:text-cream-50">{t.nav.menu}</Link></li>
            <li><Link href="/catering" className="transition hover:text-cream-50">{t.nav.catering}</Link></li>
            <li><Link href="/about" className="transition hover:text-cream-50">{t.nav.about}</Link></li>
            <li><Link href="/feedback" className="transition hover:text-cream-50">{t.nav.feedback}</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-400">{t.footer.order}</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/menu" className="transition hover:text-cream-50">{t.nav.orderNow}</Link></li>
            <li><Link href="/track" className="transition hover:text-cream-50">{t.nav.trackOrder}</Link></li>
            <li><Link href="/catering/book" className="transition hover:text-cream-50">{t.catering.ctaRequest}</Link></li>
            <li><Link href="/catering/track" className="transition hover:text-cream-50">{t.cateringTrack.track}</Link></li>
            <li><Link href="/contact" className="transition hover:text-cream-50">{t.nav.contact}</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-400">{t.footer.contact}</h3>
          <ul className="mt-4 space-y-3 text-sm">
            {settings?.phone && (
              <li className="flex items-start gap-2.5">
                <Phone size={15} className="mt-0.5 shrink-0 text-gold-400" />
                <a href={`tel:${settings.phone}`} dir="ltr" className="transition hover:text-cream-50">{settings.phone}</a>
              </li>
            )}
            {settings?.email && (
              <li className="flex items-start gap-2.5">
                <Mail size={15} className="mt-0.5 shrink-0 text-gold-400" />
                <a href={`mailto:${settings.email}`} className="break-all transition hover:text-cream-50">{settings.email}</a>
              </li>
            )}
            {settings?.address && (
              <li className="flex items-start gap-2.5">
                <MapPin size={15} className="mt-0.5 shrink-0 text-gold-400" />
                <span>{lx(lang, settings.address, settings.addressAm)}{settings.city ? `, ${settings.city}` : ""}</span>
              </li>
            )}
            <li className="flex items-start gap-2.5">
              <Clock size={15} className="mt-0.5 shrink-0 text-gold-400" />
              {hours.length > 0 ? (
                <span className="space-y-0.5">
                  {hours.map((h) => (
                    <span key={h.day} className="block">
                      {dayLabel(h.day, lang)}: {h.closed ? t.common.close : `${h.open} – ${h.close}`}
                    </span>
                  ))}
                </span>
              ) : (
                <span>{t.footer.hoursNotSet}</span>
              )}
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-cream-50/10">
        <div className="wrap flex flex-col items-center justify-between gap-3 py-5 text-xs text-cream-200/55 sm:flex-row">
          <p>© {year} {lx(lang, settings?.name ?? "Sip Coffee", settings?.nameAm ?? "ሲፕ ኮፊ")}. {t.footer.rights}</p>
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline">{t.footer.poweredBy}</span>
            <Link href="/admin/login" className="transition hover:text-cream-50">{t.footer.admin}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

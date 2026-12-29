"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Globe, Menu, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { lx, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Props = {
  lang: Lang;
  logoUrl: string;
  brandName: string;
  brandNameAm: string;
};

export function Header({ lang, logoUrl, brandName, brandNameAm }: Props) {
  const pathname = usePathname() || "/";
  const { count, openDrawer, t } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const links = [
    { href: "/", label: t.nav.home },
    { href: "/menu", label: t.nav.menu },
    { href: "/catering", label: t.nav.catering },
    { href: "/about", label: t.nav.about },
    { href: "/contact", label: t.nav.contact },
    { href: "/feedback", label: t.nav.feedback },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  const switchHref = `/api/lang?to=${lang === "en" ? "am" : "en"}&next=${encodeURIComponent(pathname)}`;

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b border-cream-50/10 bg-forest-900/95 text-cream-50 backdrop-blur-md transition-shadow",
        scrolled && "shadow-lg shadow-forest-950/30",
      )}
    >
      <div className="wrap flex h-[68px] items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label={lx(lang, brandName, brandNameAm)}>
          <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full ring-1 ring-gold-500/50">
            <img src={logoUrl} alt="" className="h-full w-full object-cover" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-[19px] font-semibold tracking-tight text-cream-50">
              {lx(lang, brandName, brandNameAm)}
            </span>
            <span className="mt-1 hidden text-[9px] font-semibold uppercase tracking-[0.22em] text-gold-400 sm:block">
              {t.common.tagline}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "group relative rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                isActive(l.href) ? "text-gold-300" : "text-cream-100/80 hover:text-cream-50",
              )}
            >
              {l.label}
              <span
                className={cn(
                  "absolute inset-x-3.5 -bottom-[1px] h-[2px] origin-left rounded-full transition-transform duration-300 ease-out",
                  isActive(l.href)
                    ? "scale-x-100 bg-gold-400"
                    : "scale-x-0 bg-gold-400/60 group-hover:scale-x-100",
                )}
              />
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <a
            href={switchHref}
            aria-label={t.nav.switchToLabel}
            className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-cream-100/85 transition hover:bg-cream-50/10 hover:text-cream-50 sm:inline-flex"
          >
            <Globe size={15} className="text-gold-400" />
            {t.nav.switchTo}
          </a>

          <button
            type="button"
            onClick={openDrawer}
            aria-label={t.common.cart}
            className="relative rounded-full p-2.5 text-cream-50 transition hover:bg-cream-50/10"
          >
            <ShoppingBag size={20} />
            {count > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-400 px-1 text-[11px] font-bold text-forest-950">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </button>

          <Link href="/menu" className="btn btn-gold btn-sm ml-1 hidden md:inline-flex">
            {t.nav.orderNow}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={mobileOpen}
            className="rounded-full p-2.5 text-cream-50 transition hover:bg-cream-50/10 lg:hidden"
          >
            {mobileOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="absolute inset-x-0 top-full border-t border-cream-50/10 bg-forest-900 shadow-2xl animate-slide-down lg:hidden">
          <nav className="wrap flex flex-col py-3" aria-label="Mobile">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "rounded-xl px-3 py-3 text-[15px] font-medium transition-colors",
                  isActive(l.href) ? "bg-cream-50/10 text-gold-300" : "text-cream-100/85 hover:bg-cream-50/5 hover:text-cream-50",
                )}
              >
                {l.label}
              </Link>
            ))}
            <div className="mt-3 flex items-center gap-2 border-t border-cream-50/10 pt-4">
              <a href={switchHref} className="btn btn-outline-light btn-md flex-1">
                <Globe size={15} />
                {t.nav.switchTo}
              </a>
              <Link href="/menu" onClick={() => setMobileOpen(false)} className="btn btn-gold btn-md flex-1">
                {t.nav.orderNow}
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

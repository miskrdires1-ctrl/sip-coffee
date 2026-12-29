"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BarChart3,
  BadgePercent,
  Bell,
  CalendarHeart,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/admin/(dash)/actions";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; perm: string; Icon: typeof LayoutDashboard; exact?: boolean };

const NAV: NavItem[] = [
  { href: "/admin", label: "Overview", perm: "dashboard", Icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Orders", perm: "orders", Icon: ShoppingBag },
  { href: "/admin/catering", label: "Catering", perm: "catering", Icon: CalendarHeart },
  { href: "/admin/menu", label: "Menu", perm: "menu", Icon: UtensilsCrossed },
  { href: "/admin/customers", label: "Customers", perm: "customers", Icon: Users },
  { href: "/admin/reviews", label: "Reviews", perm: "reviews", Icon: Star },
  { href: "/admin/offers", label: "Offers", perm: "reviews", Icon: BadgePercent },
  { href: "/admin/reports", label: "Reports", perm: "reports", Icon: BarChart3 },
  { href: "/admin/qr", label: "QR menu", perm: "menu", Icon: QrCode },
  { href: "/admin/settings", label: "Settings", perm: "settings", Icon: Settings },
  { href: "/admin/users", label: "Staff", perm: "users", Icon: ShieldCheck },
];

export type AdminShellSession = {
  name: string;
  email: string;
  roleName: string;
  permissions: string[];
};

export function AdminShell({ session, unread, children }: { session: AdminShellSession; unread: number; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const can = (perm: string) => session.permissions.includes("*") || session.permissions.includes(perm);
  const items = NAV.filter((n) => can(n.perm));
  const initials = session.name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");

  const sidebar = (
    <div className="flex h-full flex-col bg-forest-950 text-cream-100/80">
      <div className="flex items-center gap-3 px-5 py-5">
        <span className="h-10 w-10 overflow-hidden rounded-full ring-1 ring-gold-500/50">
          <img src="/brand/logo-192.png" alt="" className="h-full w-full object-cover" />
        </span>
        <div className="leading-tight">
          <p className="font-display text-lg font-semibold text-cream-50">Sip Coffee</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-400">Admin console</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="ml-auto rounded-lg p-1.5 text-cream-100/70 hover:bg-white/10 lg:hidden"
          aria-label="Close navigation"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {items.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                active ? "bg-forest-800 text-cream-50 shadow-inner" : "text-cream-100/70 hover:bg-white/5 hover:text-cream-50",
              )}
            >
              <item.Icon size={17} className={active ? "text-gold-400" : ""} />
              {item.label}
              {item.href === "/admin/orders" && unread > 0 && (
                <span className="ml-auto h-2 w-2 rounded-full bg-gold-400" aria-hidden="true" />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-cream-50/10 px-3 py-4">
        <div className="flex items-center gap-3 rounded-xl px-2 py-1.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-400 text-xs font-bold text-forest-950">
            {initials || "SC"}
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold text-cream-50">{session.name}</p>
            <p className="truncate text-xs text-cream-100/60">{session.roleName}</p>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <Link
            href="/"
            target="_blank"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-cream-100/70 transition hover:bg-white/5 hover:text-cream-50"
          >
            <ExternalLink size={13} />
            View site
          </Link>
          <form action={logoutAction} className="flex-1">
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-cream-100/70 transition hover:bg-white/5 hover:text-cream-50"
            >
              <LogOut size={13} />
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[#f6f5f1] text-ink print:bg-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block print:hidden">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden">
          <div className="absolute inset-0 bg-forest-950/50" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">{sidebar}</div>
        </div>
      )}

      <div className="lg:pl-64 print:!pl-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6 print:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-lg border border-line p-2 text-ink-soft lg:hidden"
            aria-label="Open navigation"
          >
            <Menu size={18} />
          </button>
          <Link href="/admin" className="font-display text-lg font-semibold text-forest-950">
            Dashboard
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/admin/notifications"
              className="relative rounded-lg border border-line bg-white p-2 text-ink-soft transition hover:border-forest-300 hover:text-forest-900"
              aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
            >
              <Bell size={17} />
              {unread > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-500 px-1 text-[10px] font-bold text-forest-950">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </Link>
            <span className="hidden text-sm text-ink-muted sm:inline">
              {session.name} · <span className="font-medium text-forest-900">{session.roleName}</span>
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 print:!max-w-none print:!px-0 print:!py-0">{children}</main>
      </div>
    </div>
  );
}

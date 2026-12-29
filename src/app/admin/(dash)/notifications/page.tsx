import Link from "next/link";
import { Bell, CalendarHeart, Check, CheckCheck, ShoppingBag } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { fmtDateTime, relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Empty, PageHeader } from "@/components/admin/ui";
import { markAllReadAction, markReadAction, openNotificationAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifications · Admin" };

const TYPE_ICONS: Record<string, typeof Bell> = {
  ORDER: ShoppingBag,
  CATERING: CalendarHeart,
};

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  await requirePageAccess();
  const { filter } = await searchParams;
  const unreadOnly = filter === "unread";

  const [notifications, unread] = await Promise.all([
    prisma.notification.findMany({
      where: unreadOnly ? { isRead: false } : undefined,
      orderBy: { createdAt: "desc" },
      take: 80,
    }),
    prisma.notification.count({ where: { isRead: false } }),
  ]);

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle="New orders, catering requests and customer quotation responses land here."
        actions={
          unread > 0 ? (
            <form action={markAllReadAction}>
              <button type="submit" className="btn btn-soft btn-sm">
                <CheckCheck size={15} />
                Mark all as read
              </button>
            </form>
          ) : undefined
        }
      />

      <div className="mb-5 inline-flex rounded-full border border-line bg-white p-1 text-sm">
        <Link
          href="/admin/notifications"
          className={cn("rounded-full px-4 py-1.5 font-medium transition", !unreadOnly ? "bg-forest-800 text-cream-50" : "text-ink-soft hover:text-forest-900")}
        >
          All
        </Link>
        <Link
          href="/admin/notifications?filter=unread"
          className={cn("rounded-full px-4 py-1.5 font-medium transition", unreadOnly ? "bg-forest-800 text-cream-50" : "text-ink-soft hover:text-forest-900")}
        >
          Unread {unread > 0 && <span className="ml-1 rounded-full bg-gold-400 px-1.5 text-xs font-bold text-forest-950">{unread}</span>}
        </Link>
      </div>

      <div className="card overflow-hidden">
        {notifications.length === 0 ? (
          <Empty
            Icon={Bell}
            title={unreadOnly ? "You are all caught up" : "No notifications yet"}
            text="When a customer places an order or sends a catering request, you will see it here."
          />
        ) : (
          <ul className="divide-y divide-line-soft">
            {notifications.map((n) => {
              const Icon = TYPE_ICONS[n.type] ?? Bell;
              return (
                <li key={n.id} className={cn("flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:px-5", !n.isRead && "bg-gold-100/30")}>
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      n.isRead ? "bg-cream-200 text-ink-soft" : "bg-forest-800 text-gold-300",
                    )}
                  >
                    <Icon size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={cn("text-sm", n.isRead ? "text-ink-soft" : "font-semibold text-forest-950")}>{n.title}</p>
                      {!n.isRead && <span className="badge bg-gold-400 text-forest-950">New</span>}
                    </div>
                    {n.body && <p className="mt-0.5 text-sm text-ink-soft">{n.body}</p>}
                    <p className="mt-1 text-xs text-ink-muted" title={fmtDateTime(n.createdAt)}>
                      {relativeTime(n.createdAt)} · {fmtDateTime(n.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {n.link && n.link.startsWith("/") && (
                      <form action={openNotificationAction}>
                        <input type="hidden" name="id" value={n.id} />
                        <button type="submit" className="btn btn-primary btn-sm">
                          Open
                        </button>
                      </form>
                    )}
                    {!n.isRead && (
                      <form action={markReadAction}>
                        <input type="hidden" name="id" value={n.id} />
                        <button type="submit" className="btn btn-soft btn-sm" title="Mark as read">
                          <Check size={15} />
                          <span className="sm:sr-only">Mark read</span>
                        </button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

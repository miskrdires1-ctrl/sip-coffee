import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const unread = await prisma.notification.count({ where: { isRead: false } });
  return (
    <AdminShell
      session={{
        name: session.name,
        email: session.email,
        roleName: session.roleName,
        permissions: session.permissions,
      }}
      unread={unread}
    >
      {children}
    </AdminShell>
  );
}

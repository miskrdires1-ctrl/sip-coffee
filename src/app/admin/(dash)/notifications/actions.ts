"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";

export async function markReadAction(formData: FormData): Promise<void> {
  await requirePermission();
  const id = String(formData.get("id") ?? "");
  if (id) await prisma.notification.updateMany({ where: { id }, data: { isRead: true } });
  revalidatePath("/admin/notifications");
  revalidatePath("/admin", "layout");
}

export async function markAllReadAction(): Promise<void> {
  await requirePermission();
  await prisma.notification.updateMany({ where: { isRead: false }, data: { isRead: true } });
  revalidatePath("/admin/notifications");
  revalidatePath("/admin", "layout");
}

export async function openNotificationAction(formData: FormData): Promise<void> {
  await requirePermission();
  const id = String(formData.get("id") ?? "");
  const n = await prisma.notification.findUnique({ where: { id } });
  if (!n) redirect("/admin/notifications");
  if (!n.isRead) await prisma.notification.update({ where: { id }, data: { isRead: true } });
  revalidatePath("/admin", "layout");
  if (n.link && n.link.startsWith("/")) redirect(n.link);
  redirect("/admin/notifications");
}

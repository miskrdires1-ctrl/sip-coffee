"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { actionError, audit } from "@/lib/admin";
import { hashPassword } from "@/lib/password";

export type StaffActionResult = { ok: true; id?: string } | { ok: false; error: string };

function revalidateStaff() {
  revalidatePath("/admin/users");
}

export async function createStaff(input: { name: string; email: string; password: string; roleId: string }): Promise<StaffActionResult> {
  try {
    const session = await requirePermission("users");
    const parsed = z
      .object({
        name: z.string().trim().min(2, "Full name is required").max(80),
        email: z.string().trim().toLowerCase().email("Enter a valid email address").max(120),
        password: z.string().min(8, "Password must be at least 8 characters").max(200),
        roleId: z.string().min(1, "Choose a role"),
      })
      .safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid staff details." };
    const d = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email: d.email }, select: { id: true } });
    if (existing) return { ok: false, error: "An account with this email already exists." };
    const role = await prisma.role.findUnique({ where: { id: d.roleId }, select: { id: true, name: true } });
    if (!role) return { ok: false, error: "Selected role no longer exists." };
    const created = await prisma.user.create({
      data: { name: d.name, email: d.email, passwordHash: await hashPassword(d.password), roleId: role.id, isActive: true },
      select: { id: true },
    });
    await audit(session.userId, "USER_CREATE", "User", created.id, { email: d.email, role: role.name });
    revalidateStaff();
    return { ok: true, id: created.id };
  } catch (e) {
    return actionError(e);
  }
}

export async function updateStaffRole(input: { userId: string; roleId: string }): Promise<StaffActionResult> {
  try {
    const session = await requirePermission("users");
    const parsed = z.object({ userId: z.string().min(1), roleId: z.string().min(1) }).safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid request." };
    const { userId, roleId } = parsed.data;
    const role = await prisma.role.findUnique({ where: { id: roleId }, select: { id: true, name: true, permissions: true } });
    if (!role) return { ok: false, error: "Selected role no longer exists." };
    if (userId === session.userId) {
      const keepsUsers = role.permissions.includes("*") || role.permissions.includes("users");
      if (!keepsUsers) return { ok: false, error: "You cannot change your own role to one without staff-account access — ask another administrator." };
    }
    const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: { select: { name: true } } } });
    if (!target) return { ok: false, error: "Staff member not found." };
    await prisma.user.update({ where: { id: userId }, data: { roleId: role.id } });
    await audit(session.userId, "USER_ROLE_UPDATE", "User", userId, { from: target.role.name, to: role.name });
    revalidateStaff();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function setStaffActive(input: { userId: string; active: boolean }): Promise<StaffActionResult> {
  try {
    const session = await requirePermission("users");
    const parsed = z.object({ userId: z.string().min(1), active: z.boolean() }).safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid request." };
    const { userId, active } = parsed.data;
    if (userId === session.userId && !active) return { ok: false, error: "You cannot deactivate your own account." };
    const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true } });
    if (!target) return { ok: false, error: "Staff member not found." };
    await prisma.user.update({ where: { id: userId }, data: { isActive: active } });
    if (!active) await prisma.session.deleteMany({ where: { userId } });
    await audit(session.userId, active ? "USER_ACTIVATE" : "USER_DEACTIVATE", "User", userId, { email: target.email });
    revalidateStaff();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function resetStaffPassword(input: { userId: string; password: string }): Promise<StaffActionResult> {
  try {
    const session = await requirePermission("users");
    const parsed = z
      .object({
        userId: z.string().min(1),
        password: z.string().min(8, "Password must be at least 8 characters").max(200),
      })
      .safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid request." };
    const { userId, password } = parsed.data;
    const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true } });
    if (!target) return { ok: false, error: "Staff member not found." };
    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password) } }),
      prisma.session.deleteMany({ where: { userId, ...(userId === session.userId ? { NOT: { id: session.sessionId } } : {}) } }),
    ]);
    await audit(session.userId, "USER_PASSWORD_RESET", "User", userId, { email: target.email });
    revalidateStaff();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

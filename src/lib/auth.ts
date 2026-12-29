import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "./prisma";

export const ADMIN_COOKIE = "sip_admin";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type AdminSession = {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
  roleName: string;
  permissions: string[];
};

const enc = new TextEncoder();

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createSession(userId: string): Promise<void> {
  const token = randomToken();
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null;
  const userAgent = h.get("user-agent")?.slice(0, 250) ?? null;
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await prisma.session.create({
    data: { id: await hashToken(token), userId, expiresAt, ip, userAgent },
  });
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { id: await hashToken(token) },
    include: { user: { include: { role: true } } },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now() || !session.user.isActive) {
    await prisma.session.deleteMany({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return {
    sessionId: session.id,
    userId: session.userId,
    email: session.user.email,
    name: session.user.name,
    roleName: session.user.role.name,
    permissions: session.user.role.permissions,
  };
});

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { id: await hashToken(token) } });
  }
  jar.delete(ADMIN_COOKIE);
}

export function hasPermission(session: AdminSession | null, perm?: string): boolean {
  if (!session) return false;
  if (!perm) return true;
  return session.permissions.includes("*") || session.permissions.includes(perm);
}

export const PERMISSION_HOME: Record<string, string> = {
  dashboard: "/admin",
  menu: "/admin/menu",
  orders: "/admin/orders",
  catering: "/admin/catering",
  customers: "/admin/customers",
  reviews: "/admin/reviews",
  reports: "/admin/reports",
  settings: "/admin/settings",
  users: "/admin/users",
};

export const PERMISSION_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  menu: "Menu",
  orders: "Orders",
  catering: "Catering",
  customers: "Customers",
  reviews: "Reviews & offers",
  reports: "Reports",
  settings: "Settings",
  users: "Staff accounts",
};

export async function requirePageAccess(perm?: string): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  if (perm && !hasPermission(session, perm)) redirect("/admin?denied=" + encodeURIComponent(perm));
  return session;
}

export async function requirePermission(perm?: string): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) throw new Error("UNAUTHORIZED");
  if (perm && !hasPermission(session, perm)) throw new Error("FORBIDDEN");
  return session;
}

"use server";

import { redirect } from "next/navigation";
import { audit } from "@/lib/admin";
import { createSession } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { rateLimit, requestIp } from "@/lib/rate-limit";

export type LoginState = { error?: string; email?: string };

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const ip = await requestIp();
  const rl = await rateLimit(`admin-login:${ip}`, 5, 900);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!rl.ok) {
    return {
      email,
      error: `Too many sign-in attempts. Please wait ${Math.max(1, Math.ceil(rl.retryAfterSec / 60))} minute(s) and try again.`,
    };
  }
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { email, error: "Enter your email and password." };

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive || !(await verifyPassword(password, user.passwordHash))) {
    await audit(user?.id ?? null, "LOGIN_FAILED", "User", user?.id ?? null, { email });
    return { email, error: "Invalid email or password." };
  }

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user.id);
  await audit(user.id, "LOGIN", "User", user.id);
  redirect("/admin");
}

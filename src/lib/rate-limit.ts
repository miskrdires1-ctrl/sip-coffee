import "server-only";
import { headers as nextHeaders } from "next/headers";
import { prisma } from "./prisma";

export type RateLimitResult = { ok: boolean; remaining: number; retryAfterSec: number };

export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  const retryAfterSec = Math.max(1, Math.ceil((windowStart.getTime() + windowMs - Date.now()) / 1000));
  try {
    const row = await prisma.rateLimit.upsert({
      where: { key_windowStart: { key, windowStart } },
      create: { key, windowStart, count: 1 },
      update: { count: { increment: 1 } },
      select: { count: true },
    });
    if (Math.random() < 0.05) {
      prisma.rateLimit
        .deleteMany({ where: { windowStart: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } })
        .catch(() => {});
    }
    return { ok: row.count <= limit, remaining: Math.max(0, limit - row.count), retryAfterSec };
  } catch {
    return { ok: true, remaining: limit, retryAfterSec: 0 };
  }
}

export function ipFromHeaders(h: Headers): string {
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return h.get("x-real-ip") ?? "unknown";
}

export function clientIp(req: Request): string {
  return ipFromHeaders(req.headers);
}

/** Client IP inside server actions / server components. */
export async function requestIp(): Promise<string> {
  return ipFromHeaders(await nextHeaders());
}

export function tooManyResponse(retryAfterSec: number, message = "Too many requests. Please try again later."): Response {
  return Response.json(
    { ok: false, error: message },
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
  );
}

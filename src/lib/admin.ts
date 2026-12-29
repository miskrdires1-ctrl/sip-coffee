import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { requestIp } from "./rate-limit";

export async function audit(
  userId: string | null,
  action: string,
  entity: string,
  entityId?: string | null,
  details?: unknown,
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        entity,
        entityId: entityId ?? null,
        details: details === undefined ? undefined : (details as Prisma.InputJsonValue),
        ip: await requestIp(),
      },
    });
  } catch (e) {
    console.error("[audit] failed", e);
  }
}

/** Wraps a server action so thrown auth errors map to a readable message instead of a crash. */
export function actionError(e: unknown): { ok: false; error: string } {
  const msg = e instanceof Error ? e.message : "";
  if (msg === "UNAUTHORIZED") return { ok: false, error: "Your session has expired. Please sign in again." };
  if (msg === "FORBIDDEN") return { ok: false, error: "You do not have permission to do that." };
  if (msg === "UNSUPPORTED_IMAGE") return { ok: false, error: "Unsupported image type. Use JPG, PNG, WebP or GIF." };
  if (msg === "IMAGE_TOO_LARGE") return { ok: false, error: "Image is too large (maximum 8 MB)." };
  console.error("[admin action] failed", e);
  return { ok: false, error: "Something went wrong. Please try again." };
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { actionError, audit } from "@/lib/admin";

export type ReviewActionResult = { ok: true; status?: ReviewStatus } | { ok: false; error: string };

function revalidateReviews() {
  for (const p of ["/admin/reviews", "/admin", "/feedback", "/"]) revalidatePath(p);
}

const moderateSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["PENDING", "APPROVED", "HIDDEN"]),
});

export type ModerateReviewInput = z.input<typeof moderateSchema>;

export async function moderateReview(input: ModerateReviewInput): Promise<ReviewActionResult> {
  try {
    const session = await requirePermission("reviews");
    const parsed = moderateSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid moderation request." };
    const { id, status } = parsed.data;
    const existing = await prisma.review.findUnique({ where: { id }, select: { id: true, isFeatured: true } });
    if (!existing) return { ok: false, error: "Review not found." };
    await prisma.review.update({
      where: { id },
      data: {
        status,
        moderatedAt: new Date(),
        moderatedById: session.userId,
        ...(status !== "APPROVED" ? { isFeatured: false } : {}),
      },
    });
    await audit(session.userId, status === "APPROVED" ? "REVIEW_APPROVE" : status === "HIDDEN" ? "REVIEW_HIDE" : "REVIEW_RESET", "Review", id, { status });
    revalidateReviews();
    return { ok: true, status };
  } catch (e) {
    return actionError(e);
  }
}

const featureSchema = z.object({ id: z.string().min(1), value: z.boolean() });

export type FeatureReviewInput = z.input<typeof featureSchema>;

export async function setReviewFeatured(input: FeatureReviewInput): Promise<ReviewActionResult> {
  try {
    const session = await requirePermission("reviews");
    const parsed = featureSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid request." };
    const { id, value } = parsed.data;
    const existing = await prisma.review.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!existing) return { ok: false, error: "Review not found." };
    if (value && existing.status !== "APPROVED") return { ok: false, error: "Only published reviews can be featured." };
    await prisma.review.update({ where: { id }, data: { isFeatured: value } });
    await audit(session.userId, value ? "REVIEW_FEATURE" : "REVIEW_UNFEATURE", "Review", id);
    revalidateReviews();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

const noteSchema = z.object({ id: z.string().min(1), adminNote: z.string().trim().max(500).default("") });

export type ReviewNoteInput = z.input<typeof noteSchema>;

export async function saveReviewNote(input: ReviewNoteInput): Promise<ReviewActionResult> {
  try {
    const session = await requirePermission("reviews");
    const parsed = noteSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Note is too long." };
    const { id, adminNote } = parsed.data;
    const existing = await prisma.review.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return { ok: false, error: "Review not found." };
    await prisma.review.update({ where: { id }, data: { adminNote: adminNote || null } });
    await audit(session.userId, "REVIEW_NOTE", "Review", id);
    revalidateReviews();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteReview(id: string): Promise<ReviewActionResult> {
  try {
    const session = await requirePermission("reviews");
    if (!id) return { ok: false, error: "Missing review." };
    const existing = await prisma.review.findUnique({ where: { id }, select: { id: true, customerName: true, rating: true } });
    if (!existing) return { ok: false, error: "Review not found." };
    await prisma.review.delete({ where: { id } });
    await audit(session.userId, "REVIEW_DELETE", "Review", id, { customerName: existing.customerName, rating: existing.rating });
    revalidateReviews();
    return { ok: true };
  } catch (e) {
    return actionError(e);
  }
}

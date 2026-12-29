import { prisma } from "@/lib/prisma";
import { reviewSchema } from "@/lib/validation";
import { rateLimit, clientIp, tooManyResponse } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = await rateLimit(`review-ip:${ip}`, 5, 600);
  if (!rl.ok) return tooManyResponse(rl.retryAfterSec, "Too many reviews submitted. Please wait a few minutes and try again.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return Response.json({ ok: false, code: "VALIDATION", error: "Please check the highlighted fields.", fieldErrors }, { status: 400 });
  }
  const data = parsed.data;

  // Feedback is published the moment it is submitted; the admin can still hide or delete it later.
  await prisma.$transaction([
    prisma.review.create({
      data: {
        customerName: data.customerName,
        rating: data.rating,
        comment: data.comment,
        category: data.category,
        status: "APPROVED",
      },
    }),
    prisma.notification.create({
      data: {
        type: "REVIEW",
        title: `New review published from ${data.customerName} (${data.rating}/5)`,
        body: data.comment.slice(0, 160),
        link: "/admin/reviews",
      },
    }),
  ]);

  return Response.json({ ok: true }, { status: 201 });
}

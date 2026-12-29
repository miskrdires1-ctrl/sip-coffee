import { prisma } from "@/lib/prisma";
import { cateringDecisionSchema } from "@/lib/validation";
import { rateLimit, clientIp, tooManyResponse } from "@/lib/rate-limit";
import { phonesMatch } from "@/lib/utils";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = await rateLimit(`approve-catering:${ip}`, 15, 600);
  if (!rl.ok) return tooManyResponse(rl.retryAfterSec);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }
  const parsed = cateringDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ ok: false, error: "Please check your details and try again." }, { status: 400 });
  }
  const { reference, phone, decision, note } = parsed.data;

  const request = await prisma.cateringRequest.findUnique({ where: { reference: reference.toUpperCase() } });
  if (!request || !phonesMatch(request.customerPhone, phone)) {
    return Response.json({ ok: false, error: "No catering request found for that reference and phone number." }, { status: 404 });
  }
  if (request.status !== "AWAITING_CUSTOMER_APPROVAL" || request.customerApprovedAt) {
    return Response.json(
      { ok: false, code: "NOT_AWAITABLE", error: "This quotation is not awaiting your response right now. Please check the current status." },
      { status: 409 },
    );
  }
  if (request.quoteValidUntil && request.quoteValidUntil.getTime() < Date.now()) {
    return Response.json(
      { ok: false, code: "EXPIRED", error: "This quotation has expired. Please contact us to receive an updated quotation." },
      { status: 409 },
    );
  }

  if (decision === "APPROVE") {
    await prisma.$transaction([
      prisma.cateringRequest.update({
        where: { id: request.id },
        data: { customerApprovedAt: new Date(), customerApprovalNote: note },
      }),
      prisma.cateringStatusEvent.create({
        data: {
          requestId: request.id,
          status: "AWAITING_CUSTOMER_APPROVAL",
          note: note ? `Customer approved the quotation: ${note}` : "Customer approved the quotation (awaiting staff confirmation)",
        },
      }),
      prisma.notification.create({
        data: {
          type: "CATERING",
          title: `Quotation approved · ${request.reference}`,
          body: `${request.customerName} approved the quotation. Confirm the booking to finalise.`,
          link: `/admin/catering/${request.id}`,
        },
      }),
    ]);
    return Response.json({ ok: true, decision: "APPROVE" });
  }

  // DECLINE → send back to review so staff can revise the quotation
  await prisma.$transaction([
    prisma.cateringRequest.update({
      where: { id: request.id },
      data: { customerApprovedAt: null, customerApprovalNote: note, status: "UNDER_REVIEW" },
    }),
    prisma.cateringStatusEvent.create({
      data: {
        requestId: request.id,
        status: "UNDER_REVIEW",
        note: note ? `Customer declined the quotation: ${note}` : "Customer declined the quotation — revision requested",
      },
    }),
    prisma.notification.create({
      data: {
        type: "CATERING",
        title: `Quotation declined · ${request.reference}`,
        body: `${request.customerName} declined the quotation${note ? `: ${note}` : ""}. Please revise and send a new quotation.`,
        link: `/admin/catering/${request.id}`,
      },
    }),
  ]);
  return Response.json({ ok: true, decision: "DECLINE" });
}

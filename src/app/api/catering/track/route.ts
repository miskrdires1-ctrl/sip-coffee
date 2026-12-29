import { prisma } from "@/lib/prisma";
import { trackCateringSchema } from "@/lib/validation";
import { rateLimit, clientIp, tooManyResponse } from "@/lib/rate-limit";
import { phonesMatch } from "@/lib/utils";

export const runtime = "nodejs";

const NOT_FOUND = "No catering request found for that reference and phone number.";

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = await rateLimit(`track-catering:${ip}`, 30, 600);
  if (!rl.ok) return tooManyResponse(rl.retryAfterSec);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }
  const parsed = trackCateringSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ ok: false, error: "Please enter your request reference and phone number." }, { status: 400 });
  }

  const reference = parsed.data.reference.toUpperCase();
  const request = await prisma.cateringRequest.findUnique({
    where: { reference },
    include: {
      items: true,
      statusHistory: { orderBy: { createdAt: "asc" } },
      eventType: { select: { name: true, nameAm: true } },
      package: { select: { name: true, nameAm: true } },
    },
  });

  if (!request || !phonesMatch(request.customerPhone, parsed.data.phone)) {
    return Response.json({ ok: false, error: NOT_FOUND }, { status: 404 });
  }

  return Response.json({
    ok: true,
    request: {
      reference: request.reference,
      status: request.status,
      paymentStatus: request.paymentStatus,
      customerName: request.customerName,
      eventTypeName: request.eventType?.name ?? request.eventTypeName,
      eventTypeNameAm: request.eventType?.nameAm ?? null,
      packageName: request.package?.name ?? request.packageName,
      packageNameAm: request.package?.nameAm ?? null,
      eventDate: request.eventDate.toISOString(),
      startTime: request.startTime,
      endTime: request.endTime,
      guestCount: request.guestCount,
      fulfillment: request.fulfillment,
      venueName: request.venueName,
      location: request.location,
      deliveryAddress: request.deliveryAddress,
      landmark: request.landmark,
      pickupDate: request.pickupDate?.toISOString() ?? null,
      pickupTime: request.pickupTime,
      setupArrivalTime: request.setupArrivalTime,
      staffCount: request.staffCount,
      tablesRequired: request.tablesRequired,
      setupRequirements: request.setupRequirements,
      dietaryPreferences: request.dietaryPreferences,
      specialInstructions: request.specialInstructions,
      additionalServices: Array.isArray(request.additionalServices) ? request.additionalServices : [],
      items: request.items.map((i) => ({
        name: i.name,
        nameAm: i.nameAm,
        categoryName: i.categoryName,
        unitPrice: Number(i.unitPrice),
        quantity: i.quantity,
        lineTotal: Number(i.lineTotal),
        notes: i.notes,
      })),
      estimatedSubtotal: request.estimatedSubtotal != null ? Number(request.estimatedSubtotal) : null,
      estimatedTotal: request.estimatedTotal != null ? Number(request.estimatedTotal) : null,
      quotedSubtotal: request.quotedSubtotal != null ? Number(request.quotedSubtotal) : null,
      quotedDeliveryFee: Number(request.quotedDeliveryFee),
      quotedSetupFee: Number(request.quotedSetupFee),
      quotedDiscount: Number(request.quotedDiscount),
      quotedTotal: request.quotedTotal != null ? Number(request.quotedTotal) : null,
      quoteNotes: request.quoteNotes,
      quoteValidUntil: request.quoteValidUntil?.toISOString() ?? null,
      customerApprovedAt: request.customerApprovedAt?.toISOString() ?? null,
      customerApprovalNote: request.customerApprovalNote,
      confirmedAt: request.confirmedAt?.toISOString() ?? null,
      completedAt: request.completedAt?.toISOString() ?? null,
      rejectionReason: request.rejectionReason,
      createdAt: request.createdAt.toISOString(),
      history: request.statusHistory.map((h) => ({ status: h.status, note: h.note, at: h.createdAt.toISOString() })),
      canRespond: request.status === "AWAITING_CUSTOMER_APPROVAL" && !request.customerApprovedAt,
    },
  });
}

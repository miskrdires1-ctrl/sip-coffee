import { prisma } from "@/lib/prisma";
import { trackOrderSchema } from "@/lib/validation";
import { rateLimit, clientIp, tooManyResponse } from "@/lib/rate-limit";
import { phonesMatch } from "@/lib/utils";

export const runtime = "nodejs";

const NOT_FOUND = "No order found for that reference and phone number. Please check and try again.";

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = await rateLimit(`track-order:${ip}`, 30, 600);
  if (!rl.ok) return tooManyResponse(rl.retryAfterSec);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }
  const parsed = trackOrderSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ ok: false, error: "Please enter your order reference and phone number." }, { status: 400 });
  }

  const reference = parsed.data.reference.toUpperCase();
  const order = await prisma.order.findUnique({
    where: { reference },
    include: {
      items: true,
      statusHistory: { orderBy: { createdAt: "asc" } },
      deliveryZone: { select: { name: true, nameAm: true } },
    },
  });

  if (!order || !phonesMatch(order.customerPhone, parsed.data.phone)) {
    return Response.json({ ok: false, error: NOT_FOUND }, { status: 404 });
  }

  return Response.json({
    ok: true,
    order: {
      reference: order.reference,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      fulfillment: order.fulfillment,
      customerName: order.customerName,
      preferredTime: order.preferredTime,
      instructions: order.instructions,
      deliveryAddress: order.deliveryAddress,
      addressDetails: order.addressDetails,
      landmark: order.landmark,
      deliveryLat: order.deliveryLat,
      deliveryLng: order.deliveryLng,
      promisedAt: order.promisedAt?.toISOString() ?? null,
      zoneName: order.deliveryZone?.name ?? null,
      zoneNameAm: order.deliveryZone?.nameAm ?? null,
      subtotal: Number(order.subtotal),
      deliveryFee: Number(order.deliveryFee),
      total: Number(order.total),
      placedAt: order.placedAt.toISOString(),
      confirmedAt: order.confirmedAt?.toISOString() ?? null,
      completedAt: order.completedAt?.toISOString() ?? null,
      cancelledAt: order.cancelledAt?.toISOString() ?? null,
      cancelReason: order.cancelReason,
      items: order.items.map((i) => ({
        name: i.productName,
        nameAm: i.productNameAm,
        variantName: i.variantName,
        quantity: i.quantity,
        unitPrice: Number(i.unitPrice),
        lineTotal: Number(i.lineTotal),
        addOns: Array.isArray(i.addOns)
          ? (i.addOns as { name?: string; nameAm?: string; price?: number }[]).map((a) => ({
              name: a.name ?? "",
              nameAm: a.nameAm ?? null,
              price: Number(a.price ?? 0),
            }))
          : [],
        instructions: i.instructions,
      })),
      history: order.statusHistory.map((h) => ({ status: h.status, at: h.createdAt.toISOString(), note: h.note })),
    },
  });
}

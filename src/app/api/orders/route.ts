import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { orderSchema } from "@/lib/validation";
import { rateLimit, clientIp, tooManyResponse } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { estimateEtaMinutes } from "@/lib/eta";
import { normalizePhone, randomRef } from "@/lib/utils";
import { round2 } from "@/lib/money";

export const runtime = "nodejs";

type PricedItem = {
  productId: string;
  productName: string;
  productNameAm: string;
  variantId: string | null;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
  addOns: { id: string; name: string; nameAm: string; price: number }[];
  instructions: string | null;
  lineTotal: number;
};

function publicOrder(o: {
  reference: string;
  subtotal: Prisma.Decimal;
  deliveryFee: Prisma.Decimal;
  total: Prisma.Decimal;
  status: string;
  paymentStatus: string;
  fulfillment: string;
  placedAt: Date;
  promisedAt: Date | null;
}) {
  return {
    reference: o.reference,
    subtotal: Number(o.subtotal),
    deliveryFee: Number(o.deliveryFee),
    total: Number(o.total),
    status: o.status,
    paymentStatus: o.paymentStatus,
    fulfillment: o.fulfillment,
    placedAt: o.placedAt.toISOString(),
    promisedAt: o.promisedAt?.toISOString() ?? null,
  };
}

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = await rateLimit(`order-ip:${ip}`, 12, 600);
  if (!rl.ok) return tooManyResponse(rl.retryAfterSec, "Too many order attempts. Please wait a few minutes and try again.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }

  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return Response.json({ ok: false, code: "VALIDATION", error: "Please check the highlighted fields.", fieldErrors }, { status: 400 });
  }
  const data = parsed.data;
  const phoneNorm = normalizePhone(data.customerPhone);

  const phoneRl = await rateLimit(`order-phone:${phoneNorm}`, 8, 600);
  if (!phoneRl.ok) return tooManyResponse(phoneRl.retryAfterSec, "Too many order attempts for this phone number. Please wait a few minutes and try again.");

  const existing = await prisma.order.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
  if (existing) {
    return Response.json({ ok: true, duplicate: true, order: publicOrder(existing) });
  }

  const settings = await getSettings();
  const deliveryEnabled = settings ? settings.deliveryEnabled : true;
  const pickupEnabled = settings ? settings.pickupEnabled : true;
  if (data.fulfillment === "DELIVERY" && !deliveryEnabled) {
    return Response.json({ ok: false, code: "DELIVERY_UNAVAILABLE", error: "Delivery is currently unavailable. Please choose pickup." }, { status: 422 });
  }
  if (data.fulfillment === "PICKUP" && !pickupEnabled) {
    return Response.json({ ok: false, code: "PICKUP_UNAVAILABLE", error: "Pickup is currently unavailable. Please choose delivery." }, { status: 422 });
  }

  // Delivery area & fee (delivery fee is always computed server-side)
  let deliveryZoneId: string | null = null;
  let deliveryFee = 0;
  let zoneEtaMinutes: number | null = null;
  if (data.fulfillment === "DELIVERY") {
    if (!data.deliveryAddress || data.deliveryAddress.length < 3) {
      return Response.json({ ok: false, code: "VALIDATION", error: "Please enter your delivery address.", fieldErrors: { deliveryAddress: "Please enter your delivery address." } }, { status: 400 });
    }
    const zones = await prisma.deliveryZone.findMany({ where: { isActive: true } });
    if (zones.length > 0) {
      if (!data.deliveryZoneId) {
        return Response.json({ ok: false, code: "VALIDATION", error: "Please select your delivery area.", fieldErrors: { deliveryZoneId: "Please select your delivery area." } }, { status: 400 });
      }
      const zone = zones.find((z) => z.id === data.deliveryZoneId);
      if (!zone) {
        return Response.json({ ok: false, code: "VALIDATION", error: "The selected delivery area is not available.", fieldErrors: { deliveryZoneId: "Please select your delivery area." } }, { status: 400 });
      }
      deliveryZoneId = zone.id;
      deliveryFee = Number(zone.fee);
      zoneEtaMinutes = zone.etaMinutes;
    } else {
      deliveryFee = Number(settings?.deliveryFee ?? 0);
    }
  }

  // Promised time = average kitchen prep + the zone's typical delivery time (pickup: prep only)
  const etaMinutes = estimateEtaMinutes({
    prepMinutes: settings?.prepMinutes ?? 25,
    fulfillment: data.fulfillment,
    zoneEtaMinutes,
  });
  const promisedAt = new Date(Date.now() + etaMinutes * 60_000);

  // Price every line from the database — never trust client prices
  const ids = [...new Set(data.items.map((i) => i.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: ids }, category: { isActive: true } },
    include: {
      variants: true,
      addOns: { include: { addOn: true } },
    },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  const priced: PricedItem[] = [];
  const unavailable: string[] = [];

  for (const item of data.items) {
    const p = byId.get(item.productId);
    if (!p || !p.isAvailable) {
      if (p) unavailable.push(p.name);
      continue;
    }
    let variant: (typeof p.variants)[number] | null = null;
    if (p.variants.length > 0) {
      if (item.variantId) {
        variant = p.variants.find((v) => v.id === item.variantId && v.isAvailable) ?? null;
        if (!variant) {
          unavailable.push(p.name);
          continue;
        }
      } else {
        variant = p.variants.find((v) => v.isDefault && v.isAvailable) ?? p.variants.find((v) => v.isAvailable) ?? null;
        if (!variant) {
          unavailable.push(p.name);
          continue;
        }
      }
    }
    const allowedAddOns = new Map(
      p.addOns.filter((a) => a.addOn.isActive).map((a) => [a.addOn.id, a.addOn] as const),
    );
    const addOns: PricedItem["addOns"] = [];
    for (const addOnId of item.addOnIds ?? []) {
      const a = allowedAddOns.get(addOnId);
      if (!a) {
        return Response.json({ ok: false, code: "INVALID_ADDON", error: `One of the selected add-ons is not available for ${p.name}.` }, { status: 400 });
      }
      addOns.push({ id: a.id, name: a.name, nameAm: a.nameAm, price: Number(a.price) });
    }
    const unitPrice = round2(Number(p.basePrice) + (variant ? Number(variant.priceDelta) : 0));
    const addOnSum = addOns.reduce((s, a) => s + a.price, 0);
    const lineTotal = round2((unitPrice + addOnSum) * item.quantity);
    priced.push({
      productId: p.id,
      productName: p.name,
      productNameAm: p.nameAm,
      variantId: variant?.id ?? null,
      variantName: variant?.name ?? null,
      unitPrice,
      quantity: item.quantity,
      addOns,
      instructions: item.instructions ?? null,
      lineTotal,
    });
  }

  if (unavailable.length > 0) {
    return Response.json(
      { ok: false, code: "ITEM_UNAVAILABLE", error: `Some items are no longer available: ${unavailable.join(", ")}`, items: unavailable },
      { status: 422 },
    );
  }
  if (priced.length === 0) {
    return Response.json({ ok: false, code: "VALIDATION", error: "Your cart is empty." }, { status: 400 });
  }

  const subtotal = round2(priced.reduce((s, i) => s + i.lineTotal, 0));
  const minOrder = Number(settings?.minOrderAmount ?? 0);
  if (minOrder > 0 && subtotal < minOrder) {
    return Response.json(
      { ok: false, code: "MIN_ORDER", error: `The minimum order amount is ${minOrder.toFixed(2)} ETB (before delivery).` },
      { status: 422 },
    );
  }
  if (data.fulfillment === "DELIVERY") {
    const threshold = settings?.freeDeliveryThreshold != null ? Number(settings.freeDeliveryThreshold) : null;
    if (threshold != null && threshold > 0 && subtotal >= threshold) deliveryFee = 0;
  }
  deliveryFee = round2(deliveryFee);
  const total = round2(subtotal + deliveryFee);

  const isDelivery = data.fulfillment === "DELIVERY";

  for (let attempt = 0; attempt < 5; attempt++) {
    const reference = `SP-${randomRef(6)}`;
    try {
      const order = await prisma.$transaction(async (tx) => {
        const existingCustomer = await tx.customer.findFirst({ where: { phone: phoneNorm } });
        const customer = existingCustomer
          ? await tx.customer.update({
              where: { id: existingCustomer.id },
              data: { name: data.customerName, email: data.customerEmail ?? existingCustomer.email },
            })
          : await tx.customer.create({
              data: { name: data.customerName, phone: phoneNorm, email: data.customerEmail },
            });

        const created = await tx.order.create({
          data: {
            reference,
            customerId: customer.id,
            customerName: data.customerName,
            customerPhone: phoneNorm,
            customerEmail: data.customerEmail,
            fulfillment: data.fulfillment,
            deliveryZoneId,
            deliveryAddress: isDelivery ? data.deliveryAddress : null,
            addressDetails: isDelivery ? data.addressDetails : null,
            landmark: isDelivery ? data.landmark : null,
            deliveryLat: isDelivery && data.deliveryLat != null ? data.deliveryLat : null,
            deliveryLng: isDelivery && data.deliveryLng != null ? data.deliveryLng : null,
            promisedAt,
            preferredTime: data.preferredTime,
            instructions: data.instructions,
            subtotal,
            deliveryFee,
            total,
            status: "PENDING",
            paymentMethod: "CASH_ON_DELIVERY",
            paymentStatus: "UNPAID",
            idempotencyKey: data.idempotencyKey,
            items: {
              create: priced.map((i) => ({
                productId: i.productId,
                productName: i.productName,
                productNameAm: i.productNameAm,
                variantId: i.variantId,
                variantName: i.variantName,
                unitPrice: i.unitPrice,
                quantity: i.quantity,
                addOns: i.addOns,
                instructions: i.instructions,
                lineTotal: i.lineTotal,
              })),
            },
            payment: { create: { method: "CASH_ON_DELIVERY", status: "UNPAID", amount: total } },
            statusHistory: { create: { status: "PENDING", note: "Order placed by customer" } },
          },
        });

        await tx.notification.create({
          data: {
            type: "ORDER",
            title: `New order ${reference}`,
            body: `${data.customerName} · ${priced.reduce((s, i) => s + i.quantity, 0)} item(s) · ${total.toFixed(2)} ETB · ${data.fulfillment === "DELIVERY" ? "Delivery" : "Pickup"} · promised ${etaMinutes} min`,
            link: `/admin/orders/${created.id}`,
          },
        });
        return created;
      }, { timeout: 20000, maxWait: 15000 });
      return Response.json({ ok: true, order: publicOrder(order) }, { status: 201 });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        const target = String(e.meta?.target ?? "");
        if (target.includes("idempotencyKey")) {
          const ex = await prisma.order.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
          if (ex) return Response.json({ ok: true, duplicate: true, order: publicOrder(ex) });
        }
        if (target.includes("reference")) continue;
      }
      console.error("[orders] create failed", e);
      return Response.json({ ok: false, error: "We could not place your order right now. Please try again." }, { status: 500 });
    }
  }
  return Response.json({ ok: false, error: "We could not place your order right now. Please try again." }, { status: 500 });
}

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cateringSchema } from "@/lib/validation";
import { rateLimit, clientIp, tooManyResponse } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { normalizePhone, randomRef } from "@/lib/utils";
import { round2 } from "@/lib/money";

export const runtime = "nodejs";

function todayInAddis(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = await rateLimit(`catering-ip:${ip}`, 10, 600);
  if (!rl.ok) return tooManyResponse(rl.retryAfterSec, "Too many requests. Please wait a few minutes and try again.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }
  const parsed = cateringSchema.safeParse(body);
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

  const phoneRl = await rateLimit(`catering-phone:${phoneNorm}`, 6, 600);
  if (!phoneRl.ok) return tooManyResponse(phoneRl.retryAfterSec, "Too many requests for this phone number. Please wait a few minutes and try again.");

  const existing = await prisma.cateringRequest.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
  if (existing) {
    return Response.json({ ok: true, duplicate: true, request: { reference: existing.reference, estimatedSubtotal: existing.estimatedSubtotal != null ? Number(existing.estimatedSubtotal) : null, estimatedTotal: existing.estimatedTotal != null ? Number(existing.estimatedTotal) : null, status: existing.status } });
  }

  const settings = await getSettings();
  if (settings && settings.cateringEnabled === false) {
    return Response.json({ ok: false, error: "Catering requests are currently closed. Please contact us directly." }, { status: 422 });
  }

  // Event date must be today (EAT) or later
  if (data.eventDate < todayInAddis()) {
    return Response.json({ ok: false, code: "VALIDATION", error: "The event date must be today or later.", fieldErrors: { eventDate: "Please choose a date today or later." } }, { status: 400 });
  }

  const eventType = await prisma.eventType.findFirst({ where: { id: data.eventTypeId, isActive: true } });
  if (!eventType) {
    return Response.json({ ok: false, code: "VALIDATION", error: "Please choose the type of event.", fieldErrors: { eventTypeId: "Please choose the type of event." } }, { status: 400 });
  }

  const pkg = await prisma.cateringPackage.findFirst({ where: { id: data.packageId, isActive: true } });
  if (!pkg) {
    return Response.json({ ok: false, code: "VALIDATION", error: "Please choose a package.", fieldErrors: { packageId: "Please choose a package." } }, { status: 400 });
  }
  if (pkg.minGuests != null && data.guestCount < pkg.minGuests) {
    return Response.json({ ok: false, code: "VALIDATION", error: `The ${pkg.name} package is for at least ${pkg.minGuests} guests.`, fieldErrors: { guestCount: `Minimum ${pkg.minGuests} guests for this package.` } }, { status: 400 });
  }
  if (pkg.maxGuests != null && data.guestCount > pkg.maxGuests) {
    return Response.json({ ok: false, code: "VALIDATION", error: `The ${pkg.name} package is for up to ${pkg.maxGuests} guests.`, fieldErrors: { guestCount: `Maximum ${pkg.maxGuests} guests for this package.` } }, { status: 400 });
  }

  // Fulfilment-specific requirements
  if (data.fulfillment === "EVENT_SETUP" && (!data.location || data.location.length < 3)) {
    return Response.json({ ok: false, code: "VALIDATION", error: "Please tell us where the event will take place.", fieldErrors: { location: "Please tell us where the event will take place." } }, { status: 400 });
  }
  if (data.fulfillment === "DELIVERY" && (!data.deliveryAddress || data.deliveryAddress.length < 3)) {
    return Response.json({ ok: false, code: "VALIDATION", error: "Please enter the delivery address.", fieldErrors: { deliveryAddress: "Please enter the delivery address." } }, { status: 400 });
  }

  // Menu items — priced from the database
  const ids = [...new Set(data.items.map((i) => i.productId))];
  const products = ids.length
    ? await prisma.product.findMany({ where: { id: { in: ids } }, include: { category: { select: { name: true } } } })
    : [];
  const byId = new Map(products.map((p) => [p.id, p]));
  const pricedItems: { productId: string; name: string; nameAm: string; categoryName: string; unitPrice: number; quantity: number; lineTotal: number; notes: string | null }[] = [];
  for (const item of data.items) {
    const p = byId.get(item.productId);
    if (!p) {
      return Response.json({ ok: false, code: "VALIDATION", error: "One of the selected menu items is no longer available. Please refresh and try again." }, { status: 400 });
    }
    const unitPrice = round2(Number(p.basePrice));
    pricedItems.push({
      productId: p.id,
      name: p.name,
      nameAm: p.nameAm,
      categoryName: p.category.name,
      unitPrice,
      quantity: item.quantity,
      lineTotal: round2(unitPrice * item.quantity),
      notes: item.notes ?? null,
    });
  }

  // Additional services — priced from the database
  const serviceIds = [...new Set(data.additionalServices.map((s) => s.serviceId))];
  const services = serviceIds.length
    ? await prisma.cateringService.findMany({ where: { id: { in: serviceIds }, isActive: true } })
    : [];
  const svcById = new Map(services.map((s) => [s.id, s]));
  const pricedServices: { serviceId: string; name: string; nameAm: string; price: number; unit: string; quantity: number; estimate: number }[] = [];
  for (const sel of data.additionalServices) {
    const s = svcById.get(sel.serviceId);
    if (!s) {
      return Response.json({ ok: false, code: "VALIDATION", error: "One of the selected services is no longer available." }, { status: 400 });
    }
    const price = round2(Number(s.price));
    const estimate = s.unit === "PER_GUEST" ? round2(price * data.guestCount * sel.quantity) : round2(price * sel.quantity);
    pricedServices.push({ serviceId: s.id, name: s.name, nameAm: s.nameAm, price, unit: s.unit, quantity: sel.quantity, estimate });
  }

  // Package estimate
  let packageEstimate = 0;
  if (pkg.pricing === "PER_PERSON" && pkg.price != null) packageEstimate = round2(Number(pkg.price) * data.guestCount);
  else if (pkg.pricing === "FLAT" && pkg.price != null) packageEstimate = round2(Number(pkg.price));

  const itemsTotal = pricedItems.reduce((s, i) => s + i.lineTotal, 0);
  const servicesTotal = pricedServices.reduce((s, i) => s + i.estimate, 0);
  const estimatedSubtotal = round2(packageEstimate + itemsTotal + servicesTotal);
  const estimatedTotal = estimatedSubtotal;

  const isEventSetup = data.fulfillment === "EVENT_SETUP";
  const isDelivery = data.fulfillment === "DELIVERY";
  const isPickup = data.fulfillment === "PICKUP";

  const eventDate = new Date(`${data.eventDate}T00:00:00.000Z`);
  const pickupDate = data.pickupDate && /^\d{4}-\d{2}-\d{2}$/.test(data.pickupDate) ? new Date(`${data.pickupDate}T00:00:00.000Z`) : null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const reference = `CT-${randomRef(6)}`;
    try {
      const created = await prisma.$transaction(async (tx) => {
        const existingCustomer = await tx.customer.findFirst({ where: { phone: phoneNorm } });
        const customer = existingCustomer
          ? await tx.customer.update({
              where: { id: existingCustomer.id },
              data: { name: data.customerName, email: data.customerEmail ?? existingCustomer.email },
            })
          : await tx.customer.create({ data: { name: data.customerName, phone: phoneNorm, email: data.customerEmail } });

        const request = await tx.cateringRequest.create({
          data: {
            reference,
            customerId: customer.id,
            customerName: data.customerName,
            customerPhone: phoneNorm,
            customerEmail: data.customerEmail,
            eventTypeId: eventType.id,
            eventTypeName: eventType.name,
            eventDate,
            startTime: data.startTime,
            endTime: data.endTime ?? null,
            guestCount: data.guestCount,
            packageId: pkg.id,
            packageName: pkg.name,
            fulfillment: data.fulfillment,
            venueName: isPickup ? null : data.venueName,
            location: isEventSetup ? data.location : isDelivery ? data.deliveryAddress : null,
            deliveryAddress: isDelivery ? data.deliveryAddress : null,
            landmark: isEventSetup || isDelivery ? data.landmark : null,
            pickupDate: isPickup ? pickupDate : null,
            pickupTime: isPickup ? data.pickupTime : null,
            setupArrivalTime: isEventSetup ? data.setupArrivalTime : null,
            staffCount: isEventSetup ? data.staffCount ?? null : null,
            tablesRequired: isEventSetup ? data.tablesRequired ?? null : null,
            setupRequirements: isEventSetup ? data.setupRequirements ?? undefined : undefined,
            dietaryPreferences: data.dietaryPreferences,
            specialInstructions: data.specialInstructions,
            additionalServices: pricedServices.length ? pricedServices : undefined,
            estimatedSubtotal,
            estimatedTotal,
            status: "REQUEST_RECEIVED",
            paymentStatus: "UNPAID",
            idempotencyKey: data.idempotencyKey,
            items: {
              create: pricedItems.map((i) => ({
                productId: i.productId,
                name: i.name,
                nameAm: i.nameAm,
                categoryName: i.categoryName,
                unitPrice: i.unitPrice,
                quantity: i.quantity,
                lineTotal: i.lineTotal,
                notes: i.notes,
              })),
            },
            statusHistory: { create: { status: "REQUEST_RECEIVED", note: "Catering request submitted by customer" } },
          },
        });

        await tx.notification.create({
          data: {
            type: "CATERING",
            title: `New catering request ${reference}`,
            body: `${data.customerName} · ${eventType.name} · ${data.eventDate} · ${data.guestCount} guests · ${pkg.name}`,
            link: `/admin/catering/${request.id}`,
          },
        });
        return request;
      }, { timeout: 20000, maxWait: 15000 });
      return Response.json(
        {
          ok: true,
          request: {
            reference: created.reference,
            estimatedSubtotal: Number(created.estimatedSubtotal ?? 0),
            estimatedTotal: Number(created.estimatedTotal ?? 0),
            status: created.status,
          },
        },
        { status: 201 },
      );
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        const target = String(e.meta?.target ?? "");
        if (target.includes("idempotencyKey")) {
          const ex = await prisma.cateringRequest.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
          if (ex) {
            return Response.json({ ok: true, duplicate: true, request: { reference: ex.reference, estimatedTotal: ex.estimatedTotal != null ? Number(ex.estimatedTotal) : null, status: ex.status } });
          }
        }
        if (target.includes("reference")) continue;
      }
      console.error("[catering] create failed", e);
      return Response.json({ ok: false, error: "We could not submit your request right now. Please try again." }, { status: 500 });
    }
  }
  return Response.json({ ok: false, error: "We could not submit your request right now. Please try again." }, { status: 500 });
}

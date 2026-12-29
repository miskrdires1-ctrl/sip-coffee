# Sip Coffee — website, online ordering, catering & admin platform

A complete, production-ready web platform for **Sip Coffee** (coffee · kitchen · catering):

- **Public website** in English and Amharic with the Sip Coffee brand (forest green / cream / gold, circular emblem logo), with subtle motion — scroll-reveal cards, hero zoom, staggered text and hover lifts.
- **Online ordering** — menu with search and category filters, product detail with sizes and add-ons, cart, cash-on-delivery checkout for delivery or pickup, **promised arrival time** computed from kitchen prep time + delivery-zone ETA, and an optional **map pin** for the delivery location.
- **In-café QR menu** (`/cafe`) — a fast, view-only menu meant for guests scanning a QR code at the table. No cart, no ordering buttons: a guest browses categories, searches, opens a product to see sizes/options/add-on prices and asks at the counter.
- **Catering** — landing page, multi-step booking wizard, quotation workflow with customer approval, and tracking.
- **Customer feedback** — every submitted review is **published immediately** on `/feedback` and the homepage; admins can still hide, move to pending, feature or delete anything inappropriate.
- **Admin dashboard** (`/admin`) with role-based access for menu, orders, catering, customers, reviews, offers, reports (CSV + Excel), settings and staff accounts.
  - **Order checklist** — each order detail page ticks through the status pipeline step by step (`Confirm → Start preparing → Mark as ready → Out for delivery → Completed`), records an optional note per step and the cash payment, and lets staff adjust the promised time.
  - **Live customer tracking** — `/track` shows the same checklist timeline with staff notes, the promised arrival / ready time with a countdown, the pinned delivery location on a map (directions links for the rider) and refreshes by itself every 15 seconds while the order is in progress.
  - **Printable QR poster** — `/admin/qr` renders a table-ready poster with the QR code that opens `/cafe`; it always reflects the current menu and can be printed straight from the browser.

Tagline: *Sip together, stay forever.*

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, server components, server actions) |
| Language | TypeScript 5 (strict) |
| Database | PostgreSQL (Neon serverless; any Postgres 14+ works) via Prisma 6 with `engineType = "client"` + `@prisma/adapter-neon` (works on Node.js and Workers) |
| Hosting | Cloudflare Workers via `@opennextjs/cloudflare` + `wrangler` |
| Styling | Tailwind CSS 4, custom brand tokens and keyframe animations in `src/app/globals.css` |
| Fonts | Fraunces (display), Inter (UI), Noto Sans Ethiopic (Amharic) via `next/font` |
| Icons | lucide-react |
| Maps | Leaflet 1.9 + OpenStreetMap tiles (no API key), loaded client-side only |
| QR codes | `qrcode` core + SVG renderer via deep imports (Workers-safe) |
| Validation | zod |
| Images | Browser-side canvas resize (`ImageUpload.tsx`); static brand art in `public/brand`; uploads stored in Postgres |
| Spreadsheets | dependency-free `.xlsx` writer in `src/lib/xlsx.ts` |

---

## Quick start

Requirements: Node.js 20+ and a PostgreSQL database (e.g. a free Neon project).

```bash
npm install
cp .env.example .env        # then fill in the values (see below)
npm run db:generate         # generate the Prisma client
npm run setup               # apply migrations (prisma migrate deploy) + seed the catalogue
npm run dev                 # http://localhost:3000
```

`npm run db:seed` is idempotent — it upserts the 14 menu categories, 176 products, add-ons, roles, catering event types/packages/services and the first administrator. Re-running it never duplicates rows.

To run the production build locally:

```bash
npm run build
npm run start               # honours PORT, e.g. PORT=3100 npm run start
```

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Pooled Postgres connection used by the app at runtime (on Neon the host contains `-pooler`). On Cloudflare Workers this is a **secret**, not a plain var. |
| `DIRECT_URL` | yes (local) | Direct (non-pooled) connection used by `prisma migrate deploy`. Not needed at runtime on Workers. |
| `ADMIN_EMAIL` | no | Email of the first administrator created by the seed. Defaults to `admin@sipcoffee.et`. |
| `ADMIN_PASSWORD` | on first seed | Password for the first administrator (8+ characters). Required only when that account does not exist yet. |
| `NEXT_PUBLIC_SITE_URL` | recommended | Public origin of the site; used as Next.js `metadataBase` for canonical/Open Graph URLs and for the QR code on `/admin/qr`. Set it **before building / deploying**. |

There is no signing secret: admin sessions are random 256-bit tokens stored **hashed (SHA-256) in the `Session` table** and sent as an `httpOnly`, `SameSite=Lax`, `Secure`-in-production cookie with a 7-day expiry. Signing out or deactivating a user revokes the session server-side immediately.

Secret values live only in `.env` (git-ignored) and in your hosting provider's environment settings (`wrangler secret put …` on Cloudflare).

---

## npm scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | `prisma generate` + Next.js production build |
| `npm run start` | Serve the production build (`PORT` env var supported) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run db:migrate` | Apply pending migrations (`prisma migrate deploy`) |
| `npm run db:seed` | Seed roles, admin, catalogue, catering setup (idempotent) |
| `npm run setup` | `db:migrate` + `db:seed` — one-shot database bootstrap |
| `npm run build:cf` | Build the Cloudflare Workers bundle (`opennextjs-cloudflare build` → `.open-next/`) |
| `npm run preview:cf` | Build and preview the Workers bundle locally |
| `npm run deploy:cf` | Build and deploy to Cloudflare Workers |
| `npm run cf-typegen` | Regenerate `cloudflare-env.d.ts` from `wrangler.jsonc` |

---

## Admin access & roles

- Sign in at **`/admin/login`** (every `/admin/*` page redirects there when signed out).
- The first administrator is created by `npm run db:seed` from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`. No credentials are hard-coded; the seed refuses to create the admin without an 8+ character `ADMIN_PASSWORD`.
- Passwords are stored as salted **PBKDF2-SHA256** hashes (100 000 iterations, the Workers WebCrypto maximum) using WebCrypto (`src/lib/password.ts`), so they work on both Node.js and Cloudflare Workers.
- Sign-in is throttled to 5 attempts per 15 minutes per IP; the login error is deliberately generic.
- Additional staff accounts are managed in **Admin → Staff accounts** (create, change role, reset password, deactivate/reactivate). Deactivating a user ends their sessions.
- Role permissions (stored on the `Role` table, enforced by `requirePermission` on every action and page):

| Role | Permissions |
| --- | --- |
| `ADMIN` | dashboard, menu, orders, catering, customers, reviews, reports, settings, users |
| `MANAGER` | dashboard, menu, orders, catering, customers, reviews, reports |
| `STAFF` | dashboard, orders, catering |

### Admin modules

| Page | What it does |
| --- | --- |
| `/admin` | Dashboard: revenue today (non-cancelled orders), orders to confirm, bookings awaiting confirmation, reviews to moderate, recent orders, next-7-days events, alerts and latest catering requests |
| `/admin/menu` | Products list (search, availability, popular/featured), create/edit products with variants, add-ons, image upload |
| `/admin/categories`, `/admin/addons` | Menu taxonomy: categories (with image upload) and add-on catalog |
| `/admin/orders` | Filterable order list. The detail page shows the pinned delivery location on a map, the promised time with late/on-time status, and the **order checklist**: tick the next step (with an optional note that the customer sees on `/track`), cancel with a reason, adjust the promised time, record the cash payment |
| `/admin/catering` | Requests list + calendar view; detail page drives the quotation and fulfilment pipeline, staff assignment, payment |
| `/admin/catering/setup` | Catering catalogue: event types, packages (per-person / flat pricing), services |
| `/admin/customers` | Customers with order history, catering history and internal notes |
| `/admin/reviews` | Customer feedback: every review is published the moment it is submitted; hide from website, move to pending, feature on the homepage, add an internal note, or delete |
| `/admin/offers` | Homepage special offers (create, edit, show/hide, delete) |
| `/admin/reports` | Sales report with period presets and previous-period comparison: daily trend, top products, category performance, order-status and payment breakdowns, catering; export **CSV** or **Excel (.xlsx)** |
| `/admin/settings` | Restaurant profile (EN/AM), contact details, map link, opening hours, **average prep time**, delivery fee / **delivery zones with per-zone fee and delivery time (ETA minutes)**, free-delivery threshold, minimum order, social links, homepage/about/catering copy and images |
| `/admin/qr` | Printable café QR poster: large QR code that opens `/cafe`, brand name in English and Amharic, and a one-click Print button (prints only the poster). Warns while the site address is still `localhost` |
| `/admin/users` | Staff accounts and roles |

---

## How ordering works

1. **Cart** is client-side (`CartProvider`, localStorage) and only carries ids, names and display prices.
2. **Checkout** shows a live **estimated delivery time** — the kitchen's average prep time plus the selected delivery zone's ETA (or the default 45 minutes when no zones are configured; pickup orders only wait for prep). The customer can also drop a **map pin** (or use "Use my location") for the exact delivery spot.
3. Checkout posts the cart plus customer details to `POST /api/orders`. The server:
   - validates input with zod and rate-limits by IP (12 / 10 min) and by phone (8 / 10 min);
   - **recomputes every price from the database** (product base price, variant delta, add-on prices, delivery zone fee, free-delivery threshold, minimum order) — client-sent totals are never trusted;
   - computes and stores `promisedAt` (now + prep + zone ETA) and the optional `deliveryLat` / `deliveryLng` pin;
   - honours an `idempotencyKey` so a double-submit or retry returns the same order instead of creating a duplicate;
   - creates the order with a human-friendly reference **`SP-XXXXXX`**, a status event, and an admin notification in one transaction.
4. **Payment** is cash on delivery (`CASH_ON_DELIVERY`) only — no card data is ever collected. Staff mark the cash as paid from the order checklist.
5. **Order checklist & status pipeline:** `PENDING → CONFIRMED → PREPARING → READY → OUT_FOR_DELIVERY → COMPLETED`, or `CANCELLED` (with reason). Pickup orders skip the delivery step and complete when the customer collects. Each tick in the admin checklist records an `OrderStatusEvent` (status, staff member, optional note) and an `AuditLog` entry; staff can update the promised time at any point if the kitchen is running late.
6. **Live tracking:** `/track` looks up an order by reference **and** phone number (`POST /api/orders/track`) and shows the same timeline the admin ticks — step timestamps, cancelled/delivered state, the promised time with a live countdown, payment status, the delivery pin on a map with "Get directions" / "Open in Google Maps" links, and the last-updated time. While the order is in progress the page polls every 15 seconds and updates itself without a reload; it stops once the order is completed or cancelled.

### In-café QR menu

- `/cafe` is a standalone, view-only menu (no cart provider, no add-to-cart buttons). Guests can search, filter by category, and tap an item to see its sizes/options and add-on prices with a "Ask at the counter to order" note. Prices and availability are read live from the same catalogue the admin edits.
- `/admin/qr` renders a print-ready poster containing a QR code for `${NEXT_PUBLIC_SITE_URL}/cafe`. If `NEXT_PUBLIC_SITE_URL` still points at localhost the page shows a "Before you print for real" warning instead of a ready-to-print badge. Printing uses the browser's print dialog and hides the admin chrome.

### Catering workflow

- `/catering/book` posts to `POST /api/catering` (rate-limited per IP and phone) and creates a request with reference **`CT-XXXXXX`** in status `REQUEST_RECEIVED`.
- Staff move it through: `REQUEST_RECEIVED → UNDER_REVIEW → QUOTATION_PREPARED → AWAITING_CUSTOMER_APPROVAL → CONFIRMED → PREPARING → DISPATCHED → EVENT_SETUP → COMPLETED`, or `REJECTED` / `CANCELLED`.
- A request is **never auto-confirmed**. It starts as `REQUEST_RECEIVED`; sending a quotation sets `AWAITING_CUSTOMER_APPROVAL`. When the customer approves, the request stays in `AWAITING_CUSTOMER_APPROVAL` (flagged with `customerApprovedAt` plus an admin alert) until a staff member confirms the booking. A customer decline returns it to `UNDER_REVIEW` for revision.
- Customers track at `/catering/track` with reference + phone and can approve or decline the quotation from there (`POST /api/catering/approve`); expired quotations are refused.
- Three fulfilment options — Delivery, Pickup, Event delivery & setup (`EVENT_SETUP`) — and three package pricing modes (per person, flat, custom quote) are stored on the request.

### Reviews

`POST /api/reviews` (5 / 10 min per IP) stores feedback as `APPROVED` (published) immediately — the success message tells the customer it is live, the `/feedback` “What guests say” list refreshes in place, and the review also appears on the homepage. Admins can still hide, move back to pending, feature or delete any review; hidden reviews disappear from the site on the next request.

---

## Rate limits

Stored in the `RateLimit` table (sliding fixed window, stale rows pruned opportunistically):

| Action | Limit |
| --- | --- |
| Admin sign-in | 5 / 15 min per IP |
| Create order | 12 / 10 min per IP, 8 / 10 min per phone |
| Track order | 30 / 10 min per IP |
| Create catering request | 10 / 10 min per IP, 6 / 10 min per phone |
| Approve catering quotation | 15 / 10 min per IP |
| Track catering | 30 / 10 min per IP |
| Submit review | 5 / 10 min per IP |

---

## Images & media

- **Brand assets** (generated from the supplied circular Sip Coffee logo): `public/brand/` — `logo-192/256/512/1024.png`, `logo.png`, `favicon.ico`, `apple-touch-icon.png`, `og-image.jpg`. Source originals stay in `vibe_images/` (not deployed).
- **Category / hero / about / catering images**: `public/images/` — JPEGs compressed once at build time (≈1.7 MB total; the source PNGs were ≈31 MB).
- **Admin uploads** (product photos, category images, settings images): the browser resizes the picture to ≤1600 px JPEG on a canvas (no native `sharp` needed — it cannot run on Workers), then sends it to the upload helper, which accepts JPEG/PNG/WebP/GIF/AVIF up to 8 MB, verifies the magic bytes, and stores the bytes in the **`MediaAsset` table in Postgres**. They are served by `GET /api/media/[id]` with `Cache-Control: immutable`. Because media lives in the database, it is included in database backups automatically — but very image-heavy catalogs will grow the database (Neon free tier storage is 0.5 GB).

---

## Reliability notes

- **Neon cold starts** — idle Neon computes suspend; the first connection can fail with `P1001/P1002/P1017`. `src/lib/prisma.ts` wraps every Prisma operation with two short retries (600 ms, 1200 ms) for those transient codes so the first visitor after a pause does not see an error.
- **Interactive transactions** — multi-step writes use `prisma.$transaction(async (tx) => …, { timeout: 20000, maxWait: 15000 })` (`src/app/api/orders/route.ts`, `src/app/api/catering/route.ts`, and the admin payment/catering actions) to tolerate a cold connection.
- **Per-request Prisma client** — on Workers a client is created per request (React `cache()`), never shared between requests; the same code path runs on Node.js locally.
- **All pages are dynamic** (`force-dynamic`), so the build never needs a live database.
- **Animations degrade gracefully** — scroll-reveal only hides content when scripting is enabled (CSS `@media (scripting: enabled)`), and both CSS and `Reveal.tsx` honour `prefers-reduced-motion`.
- The dashboard intentionally surfaces **one reconciling number per label** (e.g. today's order count and today's revenue are derived from the same rows shown in the lists).

---

## Project structure

```
prisma/
  schema.prisma          # 31 models: roles/users/sessions, catalog, orders, catering, reviews, offers, settings, media, audit, rate limits
  seed.ts                # idempotent catalogue + roles + admin seed
  migrations/            # prisma migrate history
public/
  brand/                 # logo set, favicons, OG image
  images/                # category, hero, about, catering imagery
src/
  app/
    (site)/              # public pages: /, /menu, /menu/[slug], /cart, /checkout, /track, /catering, /catering/book, /catering/track, /feedback, /about, /contact
    cafe/                # /cafe — in-café view-only QR menu (no cart)
    admin/login/         # sign-in
    admin/(dash)/        # protected dashboard pages (incl. /admin/qr poster)
    api/                 # orders, orders/track, catering, catering/approve, catering/track, reviews, lang, media/[id], admin/reports/export
  components/            # site shell, menu, cart, checkout, catering wizard, trackers, cafe menu, maps (Leaflet), Reveal, admin UI
  lib/                   # prisma, auth, password, rate-limit, upload, settings, catalog, eta, reports, xlsx, i18n, money, status, validation
  types/                 # ambient types (qrcode deep imports, …)
wrangler.jsonc           # Cloudflare Workers config (OpenNext output, nodejs_compat, assets)
open-next.config.ts      # OpenNext Cloudflare adapter config
```

Localisation: every public string exists in English and Amharic (`src/lib/i18n.ts`); the chosen language is stored in a one-year cookie by the `/api/lang?to=am&next=…` switch link (this also works on `/cafe`). Admin-entered content has Amharic fields that fall back to English when left empty.

---

## Deployment

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for the step-by-step production runbook (Neon database setup/migrations, Cloudflare Workers deployment with OpenNext, secrets, environment variables, first-run checklist, backups and security notes).

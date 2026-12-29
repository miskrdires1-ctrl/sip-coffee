# Deployment runbook — Sip Coffee

This runbook takes the project from a fresh clone to a live, seeded, admin-ready site on **Cloudflare Workers** (built with `@opennextjs/cloudflare`) and **Neon Postgres**. The code is portable: the same build runs on any Node 20+ host with `npm run build && npm run start`, but everything below targets Cloudflare Workers — including the pieces that were made Workers-compatible:

- Prisma uses `engineType = "client"` + `@prisma/adapter-neon` (no native query engine binary on Workers) and a per-request client.
- Passwords use PBKDF2-SHA256 via WebCrypto (no `node:crypto` scrypt binding).
- Image uploads are resized in the browser and stored in Postgres (no native `sharp`).
- Maps are Leaflet + OpenStreetMap tiles (no API key); the QR poster uses `qrcode`'s core/SVG modules (no `fs`/`pngjs`).
- Routes that touch cookies/env are dynamic (`force-dynamic`); nothing needs a database at build time.

---

## 1. Database (Neon)

1. Create a Neon project (prefer a region close to your customers — e.g. `eu-central-1`) and copy both connection strings:
   - **pooled** (host contains `-pooler`) → `DATABASE_URL` (runtime traffic)
   - **direct** (no `-pooler`) → `DIRECT_URL` (migrations)
2. Put them in `.env` (see `.env.example`) and add the other values:
   ```env
   ADMIN_EMAIL="admin@sipcoffee.et"
   ADMIN_PASSWORD="<8+ character password — required only to create the first admin>"
   NEXT_PUBLIC_SITE_URL="https://sip-coffee.<your-subdomain>.workers.dev"
   ```
3. Apply schema and seed:
   ```bash
   npm install
   npm run db:migrate     # prisma migrate deploy — needs DIRECT_URL
   npm run db:seed        # roles, admin (from ADMIN_EMAIL/ADMIN_PASSWORD), 14 categories, 176 products, add-ons, catering setup
   ```
4. Confirm the seed summary prints `✓ 14 categories, 176 products` and `✓ Admin user created: …`.

Notes
- `prisma migrate` needs `DIRECT_URL`; the app needs `DATABASE_URL`. Both must be set locally. On Cloudflare only `DATABASE_URL` is needed at runtime.
- Never run `prisma migrate reset`, `prisma db push --force-reset`, or `TRUNCATE` against production.
- The seed is idempotent: re-running it updates catalogue content and roles without duplicating rows, and it never overwrites an existing admin's password or any data created from the UI.
- The `.neon` file links this folder to a Neon project for the Neon CLI; it is git-ignored and machine-specific.
- After pulling new migrations, run `npm run db:migrate` before deploying the new code.

---

## 2. Hosting (Cloudflare Workers)

`wrangler.jsonc` is already configured: worker name `sip-coffee`, entry `.open-next/worker.js`, `nodejs_compat` + `global_fetch_strictly_public` compatibility flags, static assets binding, and `WORKER_SELF_REFERENCE`.

### 2a. Authenticate Wrangler

Pick one:

```bash
npx wrangler login                # opens the Cloudflare dashboard in your browser (OAuth)
# or, for CI / non-interactive shells:
export CLOUDFLARE_API_TOKEN="<token with the 'Edit Cloudflare Workers' template>"
```

Check with `npx wrangler whoami` (prints the account e-mail and account id). If you see *"Not logged in. Your auth token has expired"*, run `npx wrangler login` again or set `CLOUDFLARE_API_TOKEN`.

### 2b. Runtime secrets on the Worker

`.env` is **not** uploaded with the code. Give the Worker its own secrets (piped from `.env` so they never appear on screen):

```bash
npx wrangler secret put DATABASE_URL < <(grep '^DATABASE_URL=' .env | cut -d= -f2- | tr -d '"')
```

Only `DATABASE_URL` is required at runtime on the Worker. `DIRECT_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `AUTH_SECRET` (if present) are only used locally for migrations/seeding. Repeat the command for any extra runtime secret you add later; list them with `npx wrangler secret list`.

### 2c. Site URL (before building)

`NEXT_PUBLIC_SITE_URL` is baked into the build (canonical/OG URLs, `metadataBase`) and is what the QR poster on `/admin/qr` encodes (`${NEXT_PUBLIC_SITE_URL}/cafe`). Set it **before** building:

- In `wrangler.jsonc` `vars` (runtime) **and**
- in the shell / `.env` when building (real environment variables win over `.env`):

```bash
export NEXT_PUBLIC_SITE_URL="https://sip-coffee.<your-subdomain>.workers.dev"
```

The workers.dev address is `https://<worker name>.<workers.dev subdomain>.workers.dev` — the first deploy prints it; then set `NEXT_PUBLIC_SITE_URL` to that URL and run step 2d again so metadata and the QR code point at the live address. If you attach a custom domain, change the variable to it and redeploy.

### 2d. Build & deploy

```bash
npm run deploy:cf          # opennextjs-cloudflare build && opennextjs-cloudflare deploy
```

- `npm run build:cf` alone builds the Worker bundle into `.open-next/` (worker + assets) without deploying.
- `npm run preview:cf` builds and serves the Worker locally with Wrangler (uses `.dev.vars` for local secrets if you create one — git-ignored).
- The first deploy on a fresh account may ask you to register a `workers.dev` subdomain once in the Cloudflare dashboard (Workers & Pages → your worker → Settings → Domains & Routes). That is a one-time account setting; there is no paid plan requirement for the Free plan allowances this app uses.
- Deployments are atomic; `npx wrangler deployments list` shows history and `npx wrangler rollback [id]` rolls back.

### Notes

- **Build does not need a live database** — every route is dynamic; Prisma only connects at request time.
- **No native modules** — do not reintroduce `sharp`, `bcrypt`, or anything using `fs`/`child_process` in server code; it will fail at deploy or runtime on Workers.
- **Size limits** — the Free plan allows 3 MiB compressed per Worker; `qrcode` is imported via `qrcode/lib/core/qrcode` + `qrcode/lib/renderer/svg-tag` precisely to avoid pulling Node-only renderers. If the bundle ever exceeds the limit, check imports before changing platforms.
- **Neon + Workers** — `@neondatabase/serverless` works over HTTPS/WebSocket from Workers; keep the `-pooler` host in `DATABASE_URL`. The app retries once/twice on Neon cold-start connection errors (`P1001/P1002/P1017`) and uses 20 s interactive transaction timeouts.
- **Logs** — `npx wrangler tail` streams live Worker logs; observability is enabled in `wrangler.jsonc`.
- **Windows build note** — `npm run build:cf` / `deploy:cf` / `preview:cf` first run `scripts/fix-opennext-win.mjs`. It patches OpenNext's traced-file copier so that, when Windows refuses to create symlinks (no Developer Mode / admin), it falls back to a recursive copy instead of failing with `EPERM: operation not permitted, symlink`. The patch is a no-op on Linux/macOS and on repeat runs.
- **Custom domain** — Cloudflare dashboard → Workers & Pages → `sip-coffee` → Settings → Domains & Routes → Add custom domain, then update `NEXT_PUBLIC_SITE_URL` and redeploy.

---

## 3. Post-deploy checklist

1. `https://<domain>/` loads with the Sip Coffee logo, hero image, featured items, categories and reviews (all images load — they are committed under `public/`), and the hero animates in.
2. `https://<domain>/admin` redirects to `/admin/login`; sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
3. **Rotate the admin password**: Admin → Staff accounts → reset password for your account.
4. **Admin → Settings** — the page lists every missing public detail at the top. The seed deliberately leaves real-world details blank so nothing is invented:
   - phone, alternate phone, email, address (EN + AM), city, Google Maps link
   - opening hours for all 7 days (seeded as *closed* until you set them)
   - **average prep time (minutes)** — added on top of the delivery-zone ETA to promise customers an arrival time
   - delivery fee, free-delivery threshold, minimum order, delivery/pickup/catering toggles, delivery notes
   - homepage, about and catering copy + images; social links
   - **Delivery zones** (same page) — each zone has a fee and an **ETA in minutes**; when at least one zone is active, delivery checkout asks the customer to pick one and the estimated delivery time updates immediately. With no zones, delivery promises prep time + 45 minutes.
5. **Admin → Catering → Setup** — check event types, packages (prices, min guests, per-person/flat/custom pricing), included items and services.
6. **Admin → Menu** — review prices, availability, "Popular"/"Featured" flags, product images; categories already ship with images.
7. **Admin → QR menu** (`/admin/qr`) — confirm it shows the green *"Ready to print"* badge (not the localhost warning), click **Print poster** and check the preview contains only the poster. `https://<domain>/cafe` opens the view-only menu with no cart or ordering buttons.
8. Place a real test delivery order through the website: the checkout shows the estimated delivery time, you can pick a zone (if configured) and drop a pin on the map; after placing, the success screen shows the promised arrival time and reference.
9. **Admin → Orders →** open the order: the pinned location is on the map, the promised time shows *in N min*; tick steps in the **order checklist** with a note, mark the cash as paid, and try updating the promised time. On `/track` (reference + phone) the timeline updates itself within ~15 seconds with the notes, the promised time and the paid state; once completed the live badge stops.
10. Submit feedback on `/feedback` → it appears on the page and the homepage immediately; under Admin → Reviews it is listed under **Published** (hide / delete / feature work as expected).
11. Submit a test catering request → quote it → approve from `/catering/track` → confirm (the request must not confirm itself).
12. Download a report in both CSV and Excel formats from Admin → Reports; open the `.xlsx` in Excel/Sheets.

---

## 4. Backups & recovery

- **Media lives in Postgres** (`MediaAsset` table), so a database backup includes every uploaded image.
- **Neon**: use point-in-time restore / branches from the Neon console (Free plan keeps a short history; paid plans longer).
- **Manual dump** (uses the direct connection):
  ```bash
  pg_dump "$DIRECT_URL" --format=custom --file=sip-coffee-$(date +%F).dump
  pg_restore --clean --if-exists --no-owner --dbname="$DIRECT_URL" sip-coffee-YYYY-MM-DD.dump
  ```
- Restore into a Neon branch first and point a preview deployment at it before touching production.
- **Worker rollback**: `npx wrangler deployments list` → `npx wrangler rollback <deployment-id>`.

---

## 5. Operations & security notes

- **Secrets**: only in `.env` locally, in the host's env settings, and as Worker secrets (`wrangler secret put`). Never commit `.env`, `.neon`, or connection strings. If a database password, admin password or API token is ever exposed, rotate it (Neon console for the DB role; Admin → Staff accounts for users; Cloudflare dashboard → My Profile → API Tokens → Roll/Revoke for tokens) and redeploy if Worker secrets changed.
- **Sessions**: random 256-bit tokens, stored as SHA-256 hashes in `Session`; cookie is `httpOnly`, `SameSite=Lax`, `Secure` in production, 7-day expiry. Sign-out, password reset and deactivation invalidate sessions server-side.
- **Passwords**: salted PBKDF2-SHA256 (100 000 iterations, the Workers WebCrypto maximum; `pbkdf2$…` format), min 8 characters on creation/reset.
- **Rate limiting** is in Postgres (`RateLimit` table); entries older than 24 h are pruned opportunistically. Limits are listed in the README.
- **Uploads**: `image/jpeg|png|webp|gif|avif` only, ≤ 8 MB, magic-byte sniffed, resized client-side before upload (no sharp on the server), served from `/api/media/[id]` with `nosniff` and immutable caching.
- **Audit trail**: every admin mutation and public order/catering/review action is written to `AuditLog` (actor, entity, details) and visible per record.
- **Cold starts**: the Prisma client retries transient Neon connection errors (P1001/P1002/P1017) twice; interactive transactions use `timeout: 20000, maxWait: 15000`.
- **Upgrades**: after pulling new migrations run `npm run db:migrate`, then `npm run deploy:cf` (the build regenerates the Prisma client and the OpenNext bundle).
- **Cron / background work**: none — live tracking is client polling (15 s) against `POST /api/orders/track`, so there is nothing to schedule on the Worker.

# Mutai Motors — Nakuru Car Dealership Website

Production deployment guide, backup & restore runbook, configuration reference, and pre-launch checklist for hosting Mutai Motors on Cloudflare's free plan (Cloudflare Workers + Workers Assets + D1 + R2 + Turnstile + Web Analytics + Resend).

---

## 1. Go-Live Commands (Cloudflare Free Plan)

Make sure Node.js 22+ is installed and dependencies are up to date:

```bash
npm install
npx wrangler login
```

### Step 1: Create the D1 database and R2 bucket

```bash
npx wrangler d1 create mutai-motors-db
npx wrangler r2 bucket create mutai-motors-media
```

Copy the `database_id` UUID printed by `wrangler d1 create mutai-motors-db` and paste it into `wrangler.jsonc` in place of `REPLACE_WITH_D1_DATABASE_ID`.

### Step 2: Run database migrations in production

```bash
npx wrangler d1 migrations apply mutai-motors-db --remote
```

### Step 3: Set production secrets

Never put secret keys in `wrangler.jsonc` or Git. Store them as encrypted Cloudflare Worker secrets:

```bash
# Resend API key (from resend.com -> API Keys)
npx wrangler secret put RESEND_API_KEY

# Cloudflare Turnstile secret key (from Cloudflare Dashboard -> Turnstile)
npx wrangler secret put TURNSTILE_SECRET_KEY

# Random 32-byte hex secret for signing admin session cookies
# Generate one first with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npx wrangler secret put SESSION_SECRET
```

### Step 4: Create the first owner account

Generate a one-time PBKDF2-hashed SQL insert, apply it to production D1, then delete the temporary SQL file immediately:

```bash
npx tsx scripts/create-owner.ts --sql ./create-owner.sql
npx wrangler d1 execute mutai-motors-db --remote --file=./create-owner.sql
rm ./create-owner.sql
```

*(Alternative: skip the script and open `https://your-domain/admin` once right after deploying — the one-time owner setup screen locks permanently as soon as the first owner account is created.)*

### Step 5: Build and deploy

Set public build-time keys (Turnstile site key and Cloudflare Web Analytics token) when building so they are compiled into the static bundle, then deploy the Worker + static assets + weekly cron trigger:

```bash
VITE_TURNSTILE_SITE_KEY="your-turnstile-site-key" \
VITE_CF_WEB_ANALYTICS_TOKEN="your-cf-web-analytics-token" \
npm run build

npx wrangler deploy
```

### Step 6: Attach the custom domain (once pointed to Cloudflare)

1. Add the dealer's domain (for example `mutaimotors.co.ke`) to your Cloudflare account and update the nameservers at the `.co.ke` registrar.
2. Wait until Cloudflare shows the zone as **Active**.
3. Either attach the domain in **Cloudflare Dashboard → Workers & Pages → mutai-motors → Settings → Domains & Routes → Add → Custom Domain** (`mutaimotors.co.ke` and `www.mutaimotors.co.ke`), **or** uncomment the `routes` block in `wrangler.jsonc` and re-run `npx wrangler deploy`.
4. Cloudflare automatically provisions TLS certificates and routes traffic directly to the Worker.

---

## 2. Weekly Backups & How to Restore

### How automatic backups work

- `wrangler.jsonc` configures a weekly Cron Trigger (`0 2 * * SUN` — every Sunday at **02:00 UTC / 05:00 EAT**).
- The `scheduled` handler in `src/worker.ts` exports `cars`, `car_images`, `enquiries`, `test_drives`, and `trade_ins` from D1 as a single JSON snapshot into the `backups/` folder inside the `mutai-motors-media` R2 bucket (`backups/mutai-backup-YYYY-MM-DD-HHmmss.json`).
- Passwords (`admin_users`) and login tokens (`sessions`) are excluded from backups for safety, and `/media/*` explicitly blocks access to `backups/`.
- Only the **last 8 backups** are retained; older snapshots are automatically deleted.
- Signed-in admins can download the newest snapshot any time from **`/admin` → Weekly showroom backup → Download latest backup** (or trigger a fresh snapshot immediately with **Back up now**).

### How to restore from a backup JSON file

1. Download the backup JSON file from `/admin` (or from Cloudflare Dashboard → R2 → `mutai-motors-media` → `backups/`).
2. Convert the JSON backup into a safe SQL restore file:

```bash
npx tsx scripts/restore-backup.ts ./mutai-backup-YYYY-MM-DD-HHmmss.json ./restore-backup.sql
```

3. Apply the restore file to production D1 and remove the temporary SQL file:

```bash
npx wrangler d1 execute mutai-motors-db --remote --file=./restore-backup.sql
rm ./restore-backup.sql
```

The restore script preserves `admin_users` and `sessions` so you remain able to sign in to `/admin` after restoring showroom stock and inbox data.

*(To test the cron backup locally in Wrangler dev: `npx wrangler dev --test-scheduled`, then `curl "http://localhost:8787/__scheduled?cron=0+2+*+*+0"`.)*

---

## 3. Where Each Setting Lives

| Setting | Location | Notes |
| --- | --- | --- |
| Dealership phone, WhatsApp number, email, showroom address, Nakuru coordinates, hours, social links, customer reviews | `src/config/site.config.ts` | Single source of truth for all public contact links, JSON-LD business schema, and WhatsApp pre-filled messages. |
| Worker name, D1 binding (`DB`), R2 binding (`MEDIA`), cron schedule, non-secret vars (`DEALER_EMAIL`, `RESEND_FROM_EMAIL`, `R2_PUBLIC_URL`), custom domain routes | `wrangler.jsonc` | Re-run `npx wrangler deploy` after any change. |
| Production secrets (`RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, `SESSION_SECRET`) | Cloudflare Worker Secrets (`npx wrangler secret put ...`) | Encrypted at rest in Cloudflare; never committed to Git. |
| Public build-time tokens (`VITE_TURNSTILE_SITE_KEY`, `VITE_CF_WEB_ANALYTICS_TOKEN`, optional `VITE_GOOGLE_MAPS_API_KEY`) | Environment variables passed to `npm run build` (or `.env` locally) | Embedded into client bundle during build. |
| Database schema & migrations | `src/db/schema.ts` and `drizzle/` | Generate new migrations with `npm run db:generate` and apply with `npm run db:migrate:remote`. |
| Local development overrides | `.env` (copied from `.env.example`) | Used only when running `npm run dev` locally. |

---

## 4. What to Do If Free Plan Limits Are Reached

Cloudflare's free plan easily handles a busy regional dealership website, but here are the thresholds to watch and the exact upgrade steps if traffic grows sharply:

| Service | Free Plan Limit | What Happens / What To Do |
| --- | --- | --- |
| **Cloudflare Workers** | 100,000 requests/day | Static files served via Workers Assets don't count unless matched by `run_worker_first`. If API/page traffic approaches 100k/day, upgrade to **Workers Paid ($5/month)** in Cloudflare Dashboard → Workers & Pages → Plans (gives 10M requests/month with zero code changes). |
| **Cloudflare D1** | 5M rows read/day, 100K rows written/day, 5 GB storage | Included in **Workers Paid ($5/month)**, which raises limits to 25B reads/month and 50M writes/month automatically. |
| **Cloudflare R2** | 10 GB storage, 10M reads (Class B)/month, 1M writes (Class A)/month, **zero egress fees** | Each car's 3 WebP sizes use ~300–500 KB total (~20,000 photos fit in 10 GB). If you exceed 10 GB, add a billing card to R2 pay-as-you-go ($0.015/GB/month) — egress stays $0. |
| **Resend (Email Alerts)** | 100 emails/day, 3,000 emails/month | More than enough for dealership enquiries and test drives. If enquiries spike, upgrade to Resend Pro ($20/month) — no code changes required. |
| **Cloudflare Turnstile & Web Analytics** | Unlimited on free plan | No paid upgrade needed. |

---

## 5. Pre-Launch Checklist

Complete every item below before sharing the live link with customers:

- [ ] **Replace placeholder contact details in `src/config/site.config.ts`**:
  - Update `phone`, `phoneDisplay`, `whatsapp`, `email`, showroom `address`, Nakuru `coordinates`, `openingHours`, `socialLinks`, and placeholder customer reviews/handovers.
  - Also update `DEALER_EMAIL` and `RESEND_FROM_EMAIL` in `wrangler.jsonc` (and verify the sending domain in Resend).
- [ ] **Remove sample cars**:
  - If you seeded sample cars during testing, remove them before going live:
    ```bash
    npx wrangler d1 execute mutai-motors-db --remote --file=./scripts/clear-sample-cars.sql
    ```
- [ ] **Add real showroom vehicles**:
  - Sign in at `/admin` and add real Mutai Motors cars with real photos (exterior, interior, dashboard/odometer, engine bay), accurate KSh prices, inspection ticks, and honest descriptions.
  - Confirm at least 3–6 cars are marked **Featured** so the home page looks full.
- [ ] **Test every public form end-to-end**:
  - Car page **Enquiry** form (`/cars/[slug]`)
  - **Contact** page form (`/contact`)
  - **Book a test drive** (`/test-drive` — confirm Sundays are blocked)
  - **Sell or trade in** (`/sell` — upload 2–3 real phone photos and confirm they appear in `/admin/enquiries`)
  - **Finance calculator** (`/finance` and on car pages — confirm the WhatsApp button opens with accurate figures)
  - Verify email notifications arrive in the dealer's inbox via Resend and every lead appears in `/admin/enquiries`.
- [ ] **Test `/admin` on a phone**:
  - Sign in on a mobile browser, add or edit a car using the phone camera roll, toggle **Reserved** / **Sold** / **Featured**, check the inbox call/WhatsApp links, and tap **Download latest backup** to verify the JSON file downloads cleanly.
- [ ] **Check the site on a slow connection**:
  - Open Chrome DevTools → Network → throttle to **Slow 4G / Fast 3G** on a 360px mobile viewport and test `/`, `/cars`, `/cars/[slug]`, and `/admin`. Confirm the hero loads quickly, car cards don't jump, and filters/forms stay responsive.
- [ ] **Verify SEO & indexing files**:
  - Visit `/sitemap.xml` (confirm real available cars are listed) and `/robots.txt` (confirm `/admin` is disallowed).

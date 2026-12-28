# The Innovation Express

Fast-track, institutional-email-verified research paper submission platform for all **15 journals** in **The Innovation** journal family (`src/lib/journals.ts`: *The Innovation*, *The Innovation Astronomy*, and 13 sister journals).

---

## Key Features & Architecture (Dual-Target: Docker Node + \$0 Cloudflare Workers)

- **Stack:** Next.js 15 (App Router, TypeScript), React 19, Tailwind CSS v3, Lucide Icons, Drizzle ORM + PostgreSQL
  - `DATABASE_DRIVER=pg` for local Homebrew PostgreSQL or Docker Compose
  - `DATABASE_DRIVER=neon` (`@neondatabase/serverless` HTTP driver) for **Cloudflare Workers + Neon**
- **Login-First Portal & Navigation:** `/` shows Sign In when logged out and a role-aware Portal Home when signed in. Signed-in navigation uses a retractable sidebar (`Home`, `My Submissions`, `Editorial Review`, `Admin Console`, `My Account`) paired with a role-badged top bar and `EN | 中文` toggle.
- **Bilingual EN / 简体中文:**
  - Curated EN/ZH UI dictionary (`src/lib/i18n/translations.ts`, 100% key parity verified by `tests/i18n.test.ts`).
  - On-demand EN ↔ 中文 translation for titles, abstracts, pitches, and editorial notes via `POST /api/translate` (authenticated, rate-limited to 30 requests / 10 minutes; uses free MyMemory API by default, or DeepL when `DEEPL_API_KEY` is configured).
- **3-Tier Institutional Email Verification** (113 pre-seeded rules):
  - **Green (`ALLOW`):** Pre-approved academic TLDs (`.edu`, `.edu.cn`, `.ac.cn`, `.ac.uk`, etc.) and major observatories, CAS institutes, and universities (`nao.cas.cn`, `pmo.ac.cn`, `eso.org`, `nasa.gov`, `cern.ch`, `ox.ac.uk`, `mit.edu`, etc.).
  - **Amber (`PENDING_REVIEW`):** Unknown non-free domains can verify OTP and request 1-click editorial approval from `/editor`.
  - **Red (`BLOCK`):** Personal webmail (`gmail`, `qq`, `163`, `outlook`, etc.) and disposable domains are blocked **before spending any email quota**.
- **Submission Lifecycle & Editorial Review:**
  - `DRAFT -> SUBMITTED -> [SCREENING] -> IN_TRIAGE ("Under Review") -> FAST_TRACKED | TRANSFER | STANDARD_TRACK | DECLINED` (`src/lib/submissions/state.ts`).
  - The `/editor` queue defaults to **Active / Under Review** so growing archives stay out of the way.
  - Both `EDITOR` and `ADMIN` can **Purge File** (reclaims storage while keeping metadata and review history) or **Delete** (removes both the stored manuscript and DB record).
- **My Account & Session Management (`/account`):** Profile details editing, display language preference, password change (automatically revokes other logged-in sessions), and active device/session revocation.
- **Search, Server-Side Pagination, Actor-Resolved Audit Logs & Housekeeping (`/admin`):**
  - Server-side search (`q`), filtering, and pagination across submissions, institutional domains, users, and audit logs (with responsive CSS-layered toolbars in `src/app/globals.css`).
  - Audit logs `LEFT JOIN` `users` so both the Admin Console **Actor** column and CSV export (`GET /api/admin/audit-logs?format=csv`) show `actor_name`, `actor_email`, and `actor_role` alongside `actor_id`, plus search by actor name/email.
  - Storage usage meter and one-click bulk housekeeping (`POST /api/admin/housekeeping`): `PRUNE_EXPIRED_AUTH`, `PURGE_OLD_FILES` (resolved submissions older than 30 days, batch of 50), and `PRUNE_OLD_AUDIT_LOGS` (>90 days).
- **Stage-2 Screening Seam:** `src/lib/screening.ts` reserves the `SUBMITTED -> SCREENING -> IN_TRIAGE` hook for future automated plausibility checks and Innovation Dashboard AI/ethics screening.

---

## Pages & Access Matrix

| Route | Access | Purpose |
|---|---|---|
| `/` | Public / Signed in | Sign In screen when logged out; role-aware Portal Home when signed in |
| `/login` | Public | Dedicated sign-in page (redirects to `/` if already signed in) |
| `/register` | Public | Institutional email check, 6-digit OTP verification, and account creation (supports Amber domain requests) |
| `/reset-password` | Public | OTP-based password reset (revokes all previous sessions) |
| `/dashboard` | Authenticated | Author's submissions list with server-side search, status filter, and pagination |
| `/submit` | Approved Author / Editor / Admin | Create draft or submit a Fast-Track pitch with PDF/DOCX upload |
| `/submissions/[id]` | Owner / Editor / Admin | Submission details, editorial notes, translation toggle, and private manuscript download |
| `/editor` | `EDITOR`, `ADMIN` | Editorial Review Queue (Active default, journal/status/search filters, Purge File, Delete) and Pending Domain Requests |
| `/admin` | `ADMIN` | Daily email quota bar, Storage & Data Housekeeping, Domain rules, Users & RBAC roles, and Actor-resolved Audit Logs + CSV export |
| `/account` | Authenticated | Account overview, language preference, profile details, password change, and active session management |

---

## Security & Guardrails

- **Password hashing:** `node:crypto` `scrypt` with zero native C++ bindings (compatible with both Node/Docker and Cloudflare Workers `nodejs_compat`).
- **Sessions:** Opaque SHA-256-hashed session tokens stored in PostgreSQL `sessions` and delivered as `HttpOnly` cookies (`Secure` in production).
- **Atomic quotas & rate limits:** Single-statement atomic SQL for daily outbound email quota (`email_quota_daily`), OTP attempt caps, per-email cooldown (`60s`), per-email hourly cap (`5/hr`), and per-IP cap (`10/hr`).
- **RBAC & anti-IDOR:** Every API route enforces server-side role (`AUTHOR`/`EDITOR`/`ADMIN`) and resource-ownership checks.
- **Private manuscript storage:** Pluggable `local` (25 MB), `cloudflare-kv` (15 MB cap, 1 GB free tier), or `s3` (25 MB pre-signed PUT/GET URLs) with magic-byte validation (`%PDF-` / DOCX `PK\x03\x04`). Downloads are authenticated and audited.
- **HTTP & export hardening:** CSP and HSTS headers in `next.config.ts`, CSV formula-injection escaping in `src/lib/csv.ts`, and optional Cloudflare Turnstile (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`) on `/register` and `/reset-password`.

---

## Free-Tier Limits & Scaling Ceilings

All current production services run on **\$0 no-card free tiers** with hard caps (no surprise billing):

| Component | Free-Tier Limit | Practical Behavior at Limit |
|---|---|---|
| **Cloudflare Workers** | 100,000 requests/day, 128 MB RAM/request, 10 ms CPU/request | Requests return Cloudflare `429` until `00:00 UTC` reset |
| **Cloudflare Workers KV** (`MANUSCRIPTS_KV`) | 1 GB total (~100–200 papers), 15 MB app cap/file, 1,000 writes/day | First ceiling likely hit — use **Purge File** / housekeeping or upgrade to R2/S3 |
| **Neon PostgreSQL** (Singapore `ap-southeast-1`) | 500 MB DB storage, ~190 active compute hrs/month, auto-suspends after ~5 min idle | ~0.5–1s cold wake; pauses if monthly active compute hrs are exhausted |
| **Brevo** (OTP & reset emails) | 300 emails/day (app hard-caps at `EMAIL_DAILY_QUOTA=250`/day) | App stops cleanly before hitting Brevo's limit; verify journal DNS (SPF/DKIM/DMARC) for best `.edu` deliverability |

Moving to larger storage (`STORAGE_PROVIDER=s3` for Cloudflare R2/S3/B2), a verified company sending domain, or self-hosted Docker requires **configuration/env changes only** — no code rewrite.

---

## Project Structure

```text
innovation-express/
├── public/assets/               # Transparent logo-mark.png, favicon-32/64.png, apple-touch-icon.png
├── src/
│   ├── app/
│   │   ├── account/             # My Account & Settings
│   │   ├── admin/               # Admin Console (quota, housekeeping, domains, users, audit logs)
│   │   ├── dashboard/           # Author submissions dashboard
│   │   ├── editor/              # Editorial Review Queue & Pending Domain Requests
│   │   ├── login/               # Dedicated sign-in page
│   │   ├── register/            # Institutional OTP registration
│   │   ├── reset-password/      # OTP password reset
│   │   ├── submissions/[id]/    # Submission detail & private download
│   │   ├── submit/              # New Fast-Track submission form
│   │   ├── api/                 # account/, admin/, auth/, domains/, editor/, health/, submissions/, translate/
│   │   ├── globals.css          # Tailwind base/utilities + @layer components styles
│   │   ├── icon.png             # App icon
│   │   ├── apple-icon.png       # Apple touch icon
│   │   ├── layout.tsx           # Root layout, metadata icons, AppShell + I18nProvider
│   │   └── page.tsx             # LoginForm (signed out) / PortalHome (signed in)
│   ├── components/              # AppShell, Footer, I18nProvider, LoginForm, PaginationBar,
│   │                            # PortalHome, TranslateButton, TurnstileWidget
│   ├── db/                      # schema.ts (9 tables), index.ts (pg/neon), seed.ts, create-admin.ts
│   └── lib/                     # auth/, domains/, email/, i18n/, security/, storage/, submissions/,
│                                # audit.ts, csv.ts, journals.ts, pagination.ts, screening.ts, utils.ts
├── tests/                       # 7 Vitest suites (36 tests)
├── wrangler.jsonc               # Cloudflare Workers + KV config
├── open-next.config.ts          # OpenNext Cloudflare adapter config
├── docker-compose.yml           # Local Postgres 16 + Mailpit + App
├── Dockerfile
└── .env.example                 # Environment variable template
```

**Database tables (`src/db/schema.ts`):** `users`, `sessions`, `email_otps`, `institution_domains`, `domain_requests`, `email_quota_daily`, `rate_limits`, `submissions`, `audit_logs`.

---

## Quick Start 1: Local Mac (Homebrew PostgreSQL)

1. Install dependencies & create env file:
   ```bash
   npm install
   cp .env.example .env.local
   ```
2. Start PostgreSQL and create the database:
   ```bash
   brew services start postgresql@14
   createdb innovation_express
   ```
3. Configure `.env.local` (set `DATABASE_URL=postgresql://<your-mac-user>@localhost:5432/innovation_express` and optionally `SEED_DEMO_USERS=true`). Both `drizzle.config.ts` and `src/db/seed.ts` load `.env.local` before `.env`.
4. Push schema & seed institutional domains:
   ```bash
   npm run db:push
   npm run db:seed
   ```
5. Start the dev server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000). With `EMAIL_PROVIDER=console`, 6-digit OTP codes print directly to the terminal.

---

## Quick Start 2: Docker Compose (Postgres + Mailpit + App)

Includes **Mailpit** local SMTP inbox at [http://localhost:8025](http://localhost:8025) so you can inspect real OTP emails in a browser.

```bash
docker compose up --build
```

Push schema and seed against the running container DB:
```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/innovation_express npm run db:push
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/innovation_express SEED_DEMO_USERS=true npm run db:seed
```

Demo accounts (created only when `SEED_DEMO_USERS=true` — **never enable in production**):
- **Admin:** `admin@the-innovation.org` / `ChangeMeAdmin!2026`
- **Editor:** `editor@the-innovation.org` / `ChangeMeEditor!2026`
- **Author:** `author@nao.cas.cn` / `ChangeMeAuthor!2026`

---

## Production Deployment (\$0, Zero-Card Stack: Cloudflare Workers + KV + Neon + Brevo)

### Initial Setup
1. **Neon PostgreSQL** (Singapore `ap-southeast-1`, 500 MB free, no card):
   ```bash
   DATABASE_URL="<DIRECT_NEON_URL>" npm run db:push -- --force
   DATABASE_URL="<DIRECT_NEON_URL>" SEED_DEMO_USERS=false npm run db:seed
   ```
   Create your real Admin account:
   ```bash
   DATABASE_URL="<DIRECT_NEON_URL>" \
   ADMIN_EMAIL="you@institution.edu" \
   ADMIN_PASSWORD="StrongPassword!2026" \
   ADMIN_NAME="Your Name" \
   ADMIN_ROLE="ADMIN" \
   npm run admin:create
   ```
2. **Cloudflare Workers KV** (1 GB free, no card, 15 MB max/file):
   ```bash
   npx wrangler login
   npx wrangler kv namespace create MANUSCRIPTS_KV
   ```
   Paste the returned `id` into `wrangler.jsonc` under `kv_namespaces[0].id`.
3. **Brevo** (300 emails/day free, no card) or **Resend** (100/day):
   - Create an API key (`BREVO_API_KEY` or `RESEND_API_KEY`).
   - For university deliverability (`.edu`, `.edu.cn`, `.ac.cn`), verify your journal domain's SPF/DKIM/DMARC DNS records.
4. **Upload secrets & deploy:**
   ```bash
   npx wrangler secret put DATABASE_URL          # Neon POOLED (-pooler) URL
   npx wrangler secret put BREVO_API_KEY         # (or RESEND_API_KEY)
   npx wrangler secret put AUTH_PEPPER           # output of `openssl rand -hex 32`
   # Optional:
   # npx wrangler secret put TURNSTILE_SECRET_KEY
   # npx wrangler secret put DEEPL_API_KEY
   npm run deploy:cf
   ```

### Day-to-Day Redeploy
After making code changes:
```bash
npm run typecheck && npm test && npm run deploy:cf
```
Hard-refresh the browser (`Cmd + Shift + R` on macOS) if CSS or static assets changed.

### Optional Upgrade to R2 / S3 Storage
When billing is available for Cloudflare R2 (10 GB free), AWS S3, or Backblaze B2:
1. Create a private bucket with CORS allowing `PUT` from your production domain.
2. Change `STORAGE_PROVIDER` to `"s3"` in `wrangler.jsonc`.
3. Add `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY` via `npx wrangler secret put`.
4. Redeploy with `npm run deploy:cf` (no code rewrite needed).

---

## Offboarding & Ownership Handover Checklist

Before handing over the deployment to a permanent team account:

- **Email sender (`wrangler.jsonc`):** Update `vars.EMAIL_FROM` from the temporary intern address (`thisisadison@gmail.com`) to a verified journal sender (e.g. `noreply@the-innovation.org`) after configuring SPF/DKIM/DMARC DNS records in Brevo or Resend.
- **Brevo / Resend API keys:** Rotate/revoke any API key created under a personal account and upload the company key via `npx wrangler secret put BREVO_API_KEY`.
- **Cloudflare account & KV:** Transfer ownership (with 2FA enabled) or create a company `MANUSCRIPTS_KV` namespace and update `kv_namespaces[0].id` in `wrangler.jsonc`. Re-upload Worker secrets (`DATABASE_URL`, `BREVO_API_KEY`, `AUTH_PEPPER`, optional `TURNSTILE_SECRET_KEY` / `DEEPL_API_KEY`). Run `npx wrangler logout` on the departing developer's laptop.
- **Neon PostgreSQL:** Transfer the Neon project to the company account (or provision a new one, run `db:push` + `SEED_DEMO_USERS=false npm run db:seed` against the direct URL, and update the pooled `DATABASE_URL` Worker secret).
- **Admin access & GitHub:** Promote a permanent colleague to `ADMIN` in `/admin` (or via `npm run admin:create`), remove temporary test accounts if no longer needed, and transfer the GitHub repository to the organization account.
- **Secrets hygiene:** Keep `.env.local` and `.dev.vars` untracked; never commit real keys into `.env.example` or `wrangler.jsonc`.

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js dev server (Turbopack) |
| `npm run lint` | Run ESLint (`next lint`) |
| `npm run typecheck` | Run TypeScript check (`tsc --noEmit`) |
| `npm test` | Run Vitest suite (7 suites, 36 tests) |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run build` | Production Node/Docker build |
| `npm run start` | Start production Next.js server |
| `npm run build:cf` | Build OpenNext Cloudflare Workers bundle (`.open-next/worker.js`) |
| `npm run deploy:cf` | Build and deploy to Cloudflare Workers |
| `npm run db:generate` | Generate Drizzle SQL migrations |
| `npm run db:push` | Push Drizzle schema to PostgreSQL |
| `npm run db:seed` | Idempotently seed 113 institutional domains (+ optional demo users) |
| `npm run db:studio` | Open Drizzle Studio database browser |
| `npm run admin:create` | Safely create/update a production `ADMIN` or `EDITOR` account |

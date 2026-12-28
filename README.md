# The Innovation Express

Fast-track, institutional-email-verified research paper submission platform for **The Innovation** journal family (*The Innovation*, *The Innovation Astronomy*, and sister journals).

## Architecture (Dual-Target: Docker Node + $0 Cloudflare Workers)

- **Framework:** Next.js 15 (App Router, TypeScript), React 19, Tailwind CSS v3
- **Bilingual EN / 简体中文:** Curated UI dictionary (`src/lib/i18n/translations.ts`) with top-bar `EN | 中文` toggle, plus on-demand EN ↔ 中文 translation for titles, abstracts, pitches, and editorial notes via `POST /api/translate` (uses free MyMemory API by default, or DeepL if `DEEPL_API_KEY` is set)
- **Database:** PostgreSQL via **Drizzle ORM**
  - `DATABASE_DRIVER=pg` for local Homebrew PostgreSQL / Docker Compose
  - `DATABASE_DRIVER=neon` (`@neondatabase/serverless` HTTP driver) for **Cloudflare Workers + Neon**
- **Auth, Account & Sessions:** `node:crypto` `scrypt` password hashing (zero native C++ addons) + opaque SHA-256-hashed session cookies stored in Postgres `sessions`, plus **`/account`** (profile editing, language preference, password change, and active session revocation across other devices)
- **RBAC:** Server-side `AUTHOR`, `EDITOR`, `ADMIN` guards on every API route
- **3-Tier Institutional Email Verification:**
  - **Green (`ALLOW`):** Pre-seeded academic TLDs (`.edu`, `.edu.cn`, `.ac.cn`, `.ac.uk`, etc.) + major observatories/CAS/universities (`nao.cas.cn`, `pmo.ac.cn`, `eso.org`, `nasa.gov`, `cern.ch`, `ox.ac.uk`, `mit.edu`, etc.)
  - **Amber (`PENDING_REVIEW`):** Unknown non-free domains can verify OTP and request 1-click editorial approval
  - **Red (`BLOCK`):** Personal webmail (`gmail`, `qq`, `163`, `outlook`, etc.) and disposable domains are blocked **before spending any email quota**
- **Email Quota Guard & Security:** Atomic Postgres daily counter (`email_quota_daily`), per-email cooldown (`60s`), per-email hourly cap (`5/hr`), per-IP cap (`10/hr`), CSP/HSTS headers, and Cloudflare Turnstile widget support
- **Private Manuscript Storage & Housekeeping:** Pluggable `local` (25 MB max), `cloudflare-kv` (1 GB free, 15 MB max), or `s3` (Cloudflare R2 / AWS S3 / Backblaze B2, 25 MB max) — magic-byte verified PDF/DOCX, plus **`ADMIN` + `EDITOR`-only Purge File & Delete** controls with full audit logging
- **Stage-2 Hook:** `src/lib/screening.ts` reserves the `SUBMITTED -> SCREENING -> IN_TRIAGE` seam for future automated plausibility checks ("no turning oil into water") and Innovation Dashboard AI/Ethics integration

---

## Quick Start 1: Local Mac (Homebrew PostgreSQL)

1. Install & configure env:
   ```bash
   npm install
   cp .env.example .env.local
   ```
2. Start PostgreSQL and create database:
   ```bash
   brew services start postgresql@14
   createdb innovation_express
   ```
3. Set `DATABASE_URL` in `.env.local` (e.g. `postgresql://$(whoami)@localhost:5432/innovation_express`) and optionally enable demo users:
   ```env
   SEED_DEMO_USERS=true
   ```
4. Push schema & seed institutional domains:
   ```bash
   npm run db:push
   npm run db:seed
   ```
5. Run the app:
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

Demo accounts (only created when `SEED_DEMO_USERS=true`):
- **Admin:** `admin@the-innovation.org` / `ChangeMeAdmin!2026`
- **Editor:** `editor@the-innovation.org` / `ChangeMeEditor!2026`
- **Author:** `author@nao.cas.cn` / `ChangeMeAuthor!2026`

---

## Production Deployment ($0, Zero-Card Stack: Cloudflare Workers + KV + Neon + Brevo)

No credit card required anywhere.

1. **Neon PostgreSQL (Free Tier — 500 MB, auto-wakes in <1s, no card):**
   - Create a project in Singapore (`ap-southeast-1`).
   - Push schema & seed domains using the **direct** URL (no demo users in prod):
     ```bash
     DATABASE_URL="<DIRECT_NEON_URL>" npm run db:push -- --force
     DATABASE_URL="<DIRECT_NEON_URL>" SEED_DEMO_USERS=false npm run db:seed
     ```
   - Create your real Admin account:
     ```bash
     DATABASE_URL="<DIRECT_NEON_URL>" \
     ADMIN_EMAIL="you@institution.edu" \
     ADMIN_PASSWORD="StrongPassword!2026" \
     ADMIN_NAME="Your Name" \
     ADMIN_ROLE="ADMIN" \
     npm run admin:create
     ```
2. **Cloudflare Workers KV (Free Tier — 1 GB, no card, 15 MB max/file):**
   ```bash
   npx wrangler login
   npx wrangler kv namespace create MANUSCRIPTS_KV
   ```
   Paste the returned `id` into `wrangler.jsonc` under `kv_namespaces[0].id`.
3. **Brevo (Free Tier — 300 emails/day, no card) or Resend (100/day):**
   - Grab an API key (`BREVO_API_KEY` or `RESEND_API_KEY`). For university deliverability (`.edu`, `.edu.cn`, `.ac.cn`), verify your journal domain's SPF/DKIM/DMARC DNS records.
4. **Upload Secrets & Deploy to Cloudflare Workers:**
   ```bash
   npx wrangler secret put DATABASE_URL    # Neon POOLED (-pooler) URL
   npx wrangler secret put BREVO_API_KEY   # (or RESEND_API_KEY)
   npx wrangler secret put AUTH_PEPPER     # output of `openssl rand -hex 32`
   npm run deploy:cf
   ```

*(Later, if IT provides a card for Cloudflare R2 10 GB storage, switch `STORAGE_PROVIDER` to `"s3"` in `wrangler.jsonc` and add the `S3_*` secrets — zero code changes required.)*

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js dev server |
| `npm run typecheck` | Run TypeScript check (`tsc --noEmit`) |
| `npm test` | Run automated Vitest suite (31 tests) |
| `npm run build` | Production Node/Docker standalone build |
| `npm run build:cf` | OpenNext Cloudflare Workers build |
| `npm run deploy:cf` | Build and deploy to Cloudflare Workers |
| `npm run db:push` | Push Drizzle schema to PostgreSQL |
| `npm run db:seed` | Idempotently seed domains (+ optional demo users) |
| `npm run admin:create` | Safely create/update a production `ADMIN` or `EDITOR` account |

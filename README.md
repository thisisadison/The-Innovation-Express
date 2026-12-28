# The Innovation Express

Fast-track, institutional-email-verified research paper submission portal for all 15 journals in *The Innovation* journal
family (*The Innovation*, *The Innovation Astronomy*, and 13 sister journals). Authors with a verified university,
observatory, or institute email pitch manuscripts directly to editors, and the same Next.js 15 app runs on Cloudflare
Workers + Neon + KV at \$0/month or in Docker with Node and PostgreSQL.

## Architecture

![The Innovation Express architecture](docs/architecture.svg)

The red path is the fast-track flow: researchers verify their institutional domain and email, submit a manuscript pitch
with a magic-byte-checked file, and editors route it from the review queue. To change the diagram, edit
`docs/render_architecture_diagram.py` and run `python docs/render_architecture_diagram.py`.

- **Dual-target runtime.** One Next.js 15 codebase runs locally or in Docker (`DATABASE_DRIVER=pg`,
  `STORAGE_PROVIDER=local`) and on Cloudflare Workers (`DATABASE_DRIVER=neon`, `STORAGE_PROVIDER=cloudflare-kv` or `s3`).
  Switching hosting or storage is a config change rather than a code rewrite.
- **3-tier institutional email verification.** 113 pre-seeded rules sort emails before any verification code is sent:
  **Green (`ALLOW`)** for academic TLDs (`.edu`, `.edu.cn`, `.ac.uk`, `.ac.cn`), CAS institutes, observatories, and
  major universities; **Amber (`PENDING_REVIEW`)** for unlisted non-free domains that verify OTP and request 1-click
  editorial approval; **Red (`BLOCK`)** for personal webmail (`gmail`, `qq`, `163`, `outlook`, etc.) and disposable
  domains, rejected before spending email quota.
- **Login-first portal & bilingual UI.** `/` opens on Sign In when logged out and a role-aware Portal Home with a
  retractable sidebar when signed in (`Home`, `My Submissions`, `Editorial Review`, `Admin Console`, `My Account`). The
  top-bar `EN | 中文` toggle switches the curated UI dictionary (`src/lib/i18n/translations.ts`), and
  `POST /api/translate` translates submission titles, abstracts, pitches, and editorial notes on demand (uses free
  MyMemory by default, or DeepL if `DEEPL_API_KEY` is set; rate-limited to 30 requests / 10 minutes).
- **Confidential manuscripts & quota guard.** Uploaded `.pdf` and `.docx` files are magic-byte verified, stored
  privately, and served only through authenticated, audited downloads. Atomic SQL counters enforce the daily email cap
  (`250`/day), OTP attempt limits, per-email cooldown (`60s`), per-email hourly cap (`5/hr`), and per-IP cap (`10/hr`).
- **Search, pagination, actor audit logs & housekeeping.** Server-side search and pagination keep `/dashboard`,
  `/editor`, and `/admin` fast as records grow. Audit logs `LEFT JOIN` `users` so the Admin Console and CSV export
  (`?format=csv`) show actor name, email, and role alongside `actor_id`. `/admin` adds a storage usage meter and
  one-click housekeeping (`PRUNE_EXPIRED_AUTH`, `PURGE_OLD_FILES`, `PRUNE_OLD_AUDIT_LOGS`), while `/editor` defaults to
  Active submissions and lets editors and admins **Purge File** or **Delete**.
- **Stage-2 hook.** `src/lib/screening.ts` reserves the `SUBMITTED -> SCREENING -> IN_TRIAGE` seam for future
  automated plausibility checks and integration with
  [The Innovation Dashboard](https://github.com/thisisadison/The-Innovation-Project).

## Project structure

```text
innovation-express/
├── docs/
│   ├── architecture.svg             # System diagram shown above (light/dark aware)
│   └── render_architecture_diagram.py
├── public/assets/                   # Transparent logo-mark.png, favicons, apple-touch-icon.png
├── src/
│   ├── app/
│   │   ├── account/                 # My Account & Settings
│   │   ├── admin/                   # Admin Console (quota, housekeeping, domains, users, audit logs)
│   │   ├── dashboard/               # Author submissions list
│   │   ├── editor/                  # Editorial Review Queue & Pending Domain Requests
│   │   ├── login/                   # Dedicated sign-in page
│   │   ├── register/                # Institutional OTP registration
│   │   ├── reset-password/          # OTP password reset
│   │   ├── submissions/[id]/        # Submission detail & private download
│   │   ├── submit/                  # New Fast-Track submission form
│   │   ├── api/                     # account/, admin/, auth/, domains/, editor/, health/, submissions/, translate/
│   │   ├── globals.css              # Tailwind base/utilities + @layer components styles
│   │   ├── layout.tsx               # Root layout, icons, AppShell + I18nProvider
│   │   └── page.tsx                 # LoginForm (signed out) / PortalHome (signed in)
│   ├── components/                  # AppShell, Footer, I18nProvider, LoginForm, PaginationBar,
│   │                                # PortalHome, TranslateButton, TurnstileWidget
│   ├── db/                          # schema.ts (9 tables), index.ts (pg/neon), seed.ts, create-admin.ts
│   └── lib/                         # auth/, domains/, email/, i18n/, security/, storage/, submissions/,
│                                    # audit.ts, csv.ts, journals.ts, pagination.ts, screening.ts, utils.ts
├── tests/                           # 7 Vitest suites (36 tests)
├── wrangler.jsonc                   # Cloudflare Workers + KV config
├── open-next.config.ts              # OpenNext Cloudflare adapter config
├── docker-compose.yml               # Local Postgres 16 + Mailpit + app
├── Dockerfile
└── .env.example                     # Environment variable template
```

Database tables in `src/db/schema.ts`: `users`, `sessions`, `email_otps`, `institution_domains`, `domain_requests`,
`email_quota_daily`, `rate_limits`, `submissions`, and `audit_logs`.

## Setup (once)

You need [Node.js 22+](https://nodejs.org/), [Git](https://git-scm.com/downloads), and either PostgreSQL 14+ (for
local runs) or Docker Desktop. Production runs on Cloudflare Workers, Neon, and Brevo with no credit card required.

**1. Get the code**

```bash
git clone https://github.com/thisisadison/The-Innovation-Express.git
cd The-Innovation-Express
```

**2. Install packages**

```bash
npm install
```

**3. Settings**

```bash
cp .env.example .env.local          # Windows: copy .env.example .env.local
```

Set `DATABASE_URL` in `.env.local` (for example `postgresql://<your-user>@localhost:5432/innovation_express`). Both
`drizzle.config.ts` and `src/db/seed.ts` load `.env.local` before `.env`. Leave `EMAIL_PROVIDER=console` for local dev
so 6-digit OTP codes print directly in your terminal.

**4. Database & seed**

macOS (Homebrew PostgreSQL):

```bash
brew services start postgresql@14
createdb innovation_express
npm run db:push
npm run db:seed
```

To also create local demo accounts, add `SEED_DEMO_USERS=true` to `.env.local` before running `npm run db:seed`. Never
enable `SEED_DEMO_USERS` in production.

## Run the portal

**Local development**

```bash
npm run dev
```

Open <http://localhost:3000>. With `EMAIL_PROVIDER=console`, verification and password-reset codes print in the server
terminal.

**Docker Compose (Postgres + Mailpit + app)**

Includes **Mailpit** at <http://localhost:8025> so you can inspect real OTP emails in a browser:

```bash
docker compose up --build
```

Push the schema and seed against the running container database:

```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/innovation_express npm run db:push
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/innovation_express SEED_DEMO_USERS=true npm run db:seed
```

Demo accounts (only created when `SEED_DEMO_USERS=true`):

- **Admin:** `admin@the-innovation.org` / `ChangeMeAdmin!2026`
- **Editor:** `editor@the-innovation.org` / `ChangeMeEditor!2026`
- **Author:** `author@nao.cas.cn` / `ChangeMeAuthor!2026`

**Production (\$0, zero-card stack: Cloudflare Workers + KV + Neon + Brevo)**

1. **Neon PostgreSQL** (Singapore `ap-southeast-1`, 500 MB free, no card): push the schema and seed domains with the
   **direct** URL, then create your real Admin account:

   ```bash
   DATABASE_URL="<DIRECT_NEON_URL>" npm run db:push -- --force
   DATABASE_URL="<DIRECT_NEON_URL>" SEED_DEMO_USERS=false npm run db:seed
   DATABASE_URL="<DIRECT_NEON_URL>" \
     ADMIN_EMAIL="you@institution.edu" \
     ADMIN_PASSWORD="StrongPassword!2026" \
     ADMIN_NAME="Your Name" \
     ADMIN_ROLE="ADMIN" \
     npm run admin:create
   ```

2. **Cloudflare Workers KV** (1 GB free, no card, 15 MB app cap per file):

   ```bash
   npx wrangler login
   npx wrangler kv namespace create MANUSCRIPTS_KV
   ```

   Paste the returned `id` into `wrangler.jsonc` under `kv_namespaces[0].id`.

3. **Brevo** (300 emails/day free, no card) or **Resend** (100/day): create an API key (`BREVO_API_KEY` or
   `RESEND_API_KEY`). For reliable delivery to university inboxes (`.edu`, `.edu.cn`, `.ac.cn`), verify your journal
   domain's SPF, DKIM, and DMARC DNS records.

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

When billing is available later for Cloudflare R2 (10 GB free), AWS S3, or Backblaze B2, set `STORAGE_PROVIDER` to `"s3"`
in `wrangler.jsonc`, add `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY` as
secrets, and run `npm run deploy:cf` — no code changes needed.

## Roles & pages

| Page | Who can open it | What it does |
|---|---|---|
| `/` | Everyone | Sign In when logged out; role-aware Portal Home when signed in |
| `/login` | Everyone | Dedicated sign-in page (redirects to `/` if signed in) |
| `/register` | Everyone | Institutional email check, 6-digit OTP verification, and Amber domain request |
| `/reset-password` | Everyone | OTP password reset (signs out all previous sessions) |
| `/dashboard` | Signed-in users | Author's submissions with search, status filter, and pagination |
| `/submit` | Approved Author, Editor, Admin | Create draft or submit a Fast-Track pitch with PDF/DOCX upload |
| `/submissions/[id]` | Owner, Editor, Admin | Submission details, editorial notes, translation toggle, and private download |
| `/editor` | `EDITOR`, `ADMIN` | Editorial Review Queue (Active default), Purge File / Delete, and Pending Domain Requests |
| `/admin` | `ADMIN` | Daily email quota bar, housekeeping, domain rules, users & RBAC, actor-resolved audit logs & CSV |
| `/account` | Signed-in users | Profile details, language preference, password change, and active session revocation |

## Security, limits & housekeeping

- **Confidential manuscripts & access control.** Passwords use `node:crypto` `scrypt` (no native C++ addons) and
  sessions use opaque SHA-256-hashed `HttpOnly` cookies (`Secure` in production). Every API route enforces server-side
  RBAC and ownership checks, `next.config.ts` sets CSP and HSTS headers, CSV exports escape formula characters
  (`src/lib/csv.ts`), and Turnstile bot protection can be enabled with `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and
  `TURNSTILE_SECRET_KEY`.
- **Purge File vs Delete.** Both are available to `EDITOR` and `ADMIN` on `/editor`. **Purge File** deletes only the
  uploaded PDF/DOCX from storage to free space while keeping the submission record and review history. **Delete**
  permanently removes both the file and the database row.
- **Bulk housekeeping (`/admin`).** Shows live manuscript storage usage plus one-click cleanup for expired auth rows
  (`PRUNE_EXPIRED_AUTH`), PDFs on resolved submissions older than 30 days (`PURGE_OLD_FILES`, batch of 50), and audit
  logs older than 90 days (`PRUNE_OLD_AUDIT_LOGS` — export CSV first).

Free-tier scaling ceilings (all hard-capped at \$0 with no surprise charges):

| Component | Free-tier limit | What happens at the limit |
|---|---|---|
| Cloudflare Workers | 100,000 requests/day, 128 MB RAM, 10 ms CPU/request | Returns Cloudflare `429` until `00:00 UTC` reset |
| Workers KV (`MANUSCRIPTS_KV`) | 1 GB total (~100–200 papers), 15 MB app cap/file, 1,000 writes/day | First ceiling reached; purge resolved files or switch `STORAGE_PROVIDER=s3` |
| Neon PostgreSQL | 500 MB storage, ~190 active compute hrs/month, auto-suspends after ~5 min idle | ~0.5–1s cold wake; pauses if monthly active compute hrs run out |
| Brevo email | 300 emails/day (app hard-caps at `EMAIL_DAILY_QUOTA=250`/day) | App stops cleanly before Brevo rejects sends; verify journal DNS for `.edu` delivery |

## Handover & operations

- **Sender email & DNS (`wrangler.jsonc`).** Change `vars.EMAIL_FROM` from the temporary address
  (`thisisadison@gmail.com`) to a verified journal sender (e.g. `noreply@the-innovation.org`) after configuring SPF,
  DKIM, and DMARC records in Brevo or Resend.
- **API keys & accounts.** Rotate/revoke any Brevo or Resend key created on a personal account and replace it via
  `npx wrangler secret put BREVO_API_KEY`. Transfer the Cloudflare account, Neon project, and GitHub repo to company
  accounts with 2FA enabled (or re-bind a new `MANUSCRIPTS_KV` namespace and re-upload secrets). Run
  `npx wrangler logout` on the departing developer's laptop.
- **Admins & secrets hygiene.** Promote a permanent colleague to `ADMIN` in `/admin` (or with `npm run admin:create`)
  and remove temporary test accounts if no longer needed. Keep `.env.local` and `.dev.vars` untracked; never commit
  real keys into `.env.example` or `wrangler.jsonc`.

## Update & deploy

```bash
git pull
npm install
npm run typecheck && npm test && npm run deploy:cf
```

After deploying CSS or asset changes, hard-refresh the browser (`Cmd + Shift + R` on macOS, `Ctrl + Shift + R` on
Windows).

## If something goes wrong

| What you see | What to do |
|---|---|
| `DATABASE_URL is not configured` | Copy `.env.example` to `.env.local` and set `DATABASE_URL`. Both `drizzle.config.ts` and `seed.ts` read `.env.local` first. |
| `esbuild` error (`system error -88`) on macOS | Run `npm install` again — `package.json` pins `"overrides": { "esbuild": "^0.25.4" }` to fix older `drizzle-kit` binaries. |
| OTP email never arrives | Locally, check the server terminal (`EMAIL_PROVIDER=console`) or Mailpit (`http://localhost:8025`). In prod, check the quota bar in `/admin`, Spam folder, and sender DNS. |
| HTTP `503` on registration / reset | Daily email quota guard (`EMAIL_DAILY_QUOTA`, default `250`) was reached. Resets at `00:00 UTC`. |
| Upload rejected for size | Cloudflare KV mode caps uploads at **15 MB** (`local` and `s3` allow **25 MB**). Compress the PDF or switch to `s3`. |
| Search bars or filters look condensed | Hard-refresh (`Cmd + Shift + R`) to clear cached CSS after deploying the `@layer components` fix in `src/app/globals.css`. |
| First request after idle takes ~1s | Normal — Neon free tier auto-suspends after ~5 minutes idle and wakes quickly on the next query. |

## Running tests

```bash
npm test              # 7 Vitest suites (36 tests)
npm run typecheck     # TypeScript check (tsc --noEmit)
```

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
| `npm run admin:create` | Create or update a production `ADMIN` or `EDITOR` account |

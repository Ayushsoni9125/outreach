# Outreach

**Outreach** is a full-stack AI-powered cold emailing and professional networking platform tailored for the **Indian startup ecosystem**. Candidates sign in with Google, upload or author their professional profile, discover relevant Indian startups and founders ranked via deterministic explainable matching, generate evidence-backed cold emails, safely test delivery to their own inbox, and track outreach progress end-to-end.

---

## Key Features

- **Google OAuth & Protected Workspace:** Supabase Auth (`@supabase/ssr`) with Next.js middleware session refresh, Row Level Security (RLS) across all user tables, and zero custom password storage.
- **Guided Onboarding & Profile Management:** Multi-step onboarding wizard and full profile editor covering education, work experience, projects, technical & non-technical skills, interests, and startup preferences.
- **Private PDF Resume Upload & AI Review:** Uploads PDFs to a private Supabase Storage bucket (`resumes`), extracts text via `pdf-parse`, structures fields via the configured AI provider without hallucination, and lets users edit every field before merging without duplicates.
- **Verified Indian Startup & Founder Directory:** **60 genuine Indian startups** and **94 verified founders** (**92 exact publicly documented founder emails**) across SpaceTech, AI, Fintech, Biotech, Deeptech, Healthtech, EV/Mobility, Robotics, Climate Tech, Manufacturing, and SaaS—enforcing a strict inclusion rule where startups without a documented founder email are excluded.
- **Multi-Source Founder Email Discovery Engine (`src/research/`):** Modular scraping & OSINT pipeline with `robots.txt` compliance, domain-level rate limiting, HTML/PDF extraction, founder-context matching, generic-inbox exclusion, DNS/MX checks, staged review (`research_jobs`, `research_results`, `research_logs`), and 15-column CSV export (`npm run research:discover`, `npm run research:validate`, `npm run research:export`).
- **Deterministic 7-Dimension Matching Engine:** Ranks founders transparently by skills/tech stack overlap, industry alignment, role relevance, startup stage, city hub, prior companies, and alma mater overlap, surfacing exact evidence for every point.
- **Evidence-Backed Cold Email Studio:** Generates, regenerates, edits, autosaves, copies, and previews personalized cold emails with tone (`professional`, `warm`, `direct`) and length (`short`, `concise`, `detailed`) controls.
- **Strict Test-Only Resend Delivery:** Backend-enforced allowlist restricts all outbound test emails exclusively to `EMAIL_TEST_RECIPIENT`, logs every test event in `email_test_events`, and never marks a founder as contacted on a test send.
- **Outreach Tracker & Saved Founders:** Responsive tracker table with 9 lifecycle statuses, inline updates, notes, follow-up date reminders, chronological activity timelines, and real PostgreSQL analytics on `/dashboard`.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router), React 19, TypeScript |
| **Styling & Icons** | Tailwind CSS v4, Lucide React |
| **Database & ORM** | Supabase PostgreSQL, Drizzle ORM, Drizzle Kit |
| **Authentication & Storage** | Supabase Auth (Google OAuth), Supabase SSR, Private Storage Bucket |
| **AI Providers** | Ollama (`qwen2.5:3b` local) & Cloudflare Workers AI (`@cf/meta/llama-3.2-3b-instruct` production) |
| **Email Delivery** | Resend API (strict test-only sandbox) |
| **Validation & Testing** | Zod, Vitest, ESLint |

---

## Architecture Overview

```text
src/
  app/
    (auth)/login, callback        # Google OAuth flow & error handling
    dashboard/                    # Real-time DB metrics, top matches, next steps
    onboarding/                   # 4-step guided setup wizard
    profile/                      # Profile editor + private resume upload & review
    discover/                     # Search, filter, sort, paginate recommendations
    founders/[id]/                # Detailed founder & startup dossier + email studio
    saved/                        # Shortlisted founders & draft quick-launch
    emails/                       # Multi-draft studio, preview modal, test-send logs
    outreach/                     # Responsive tracker table, notes & activity log
    settings/                     # Security, AI provider & test-only policy status
    api/                          # Validated Route Handlers (profile, resume, recs, emails, outreach)
  lib/
    ai/                           # Ollama + Cloudflare providers, prompts, Zod schemas
    auth/                         # Session verification & user sync
    db/schema/                    # 15 normalized Drizzle tables & relations
    email/                        # Resend integration & EMAIL_TEST_RECIPIENT guard
    matching/                     # Deterministic 7-dimension scoring engine
    resume/                       # PDF buffer validation & text extraction
    seed/                         # Curated Indian startup & founder seed service
    supabase/                     # Browser, SSR server, middleware & private storage clients
  services/                       # Domain business logic (profile, discovery, drafts, outreach, dashboard)
scripts/
  migrate.ts                      # Drizzle migrations + PostgreSQL RLS policy runner
  rls.sql                         # Row Level Security policies for all tables
  seed.ts                         # Idempotent startup & founder seed CLI
docs/
  methodology.md                  # Full 9-section assignment methodology document
tests/                            # Vitest unit & integration test suites
```

---

## Screenshots

- **Landing & Workspace:** Editorial warm-surface UI (`/`, `/login`, `/dashboard`)
- **Profile & Resume Review:** Guided onboarding (`/onboarding`) and PDF extraction review (`/profile`)
- **Discovery & Founder Dossier:** Ranked recommendations (`/discover`) and detailed profile (`/founders/[id]`)
- **Cold Email Studio & Tracker:** Draft editor + preview modal (`/emails`) and responsive tracker (`/outreach`)

*(Run locally via `npm run dev` or deploy to Vercel to capture live screenshots from your active session.)*

---

## Installation & Setup

### 1. Prerequisites
- Node.js `>= 20`
- A Supabase project (PostgreSQL + Google OAuth enabled)
- Local Ollama (`ollama pull qwen2.5:3b`) for local AI, OR Cloudflare Workers AI gateway credentials
- A Resend API key and verified test recipient address

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables
Copy `.env.example` to `.env` and populate your real credentials (never commit `.env`):

```bash
cp .env.example .env
```

Required variables:
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Supabase anon/publishable key
- `SUPABASE_SECRET_KEY` — Supabase server-only secret key (never exposed to browser)
- `SUPABASE_STORAGE_BUCKET` — Private storage bucket name (default: `resumes`)
- `DATABASE_URL` — PostgreSQL pooled connection string
- `MIGRATION_DATABASE_URL` — PostgreSQL direct connection string for migrations
- `NEXT_PUBLIC_APP_URL` — Application base URL (`http://localhost:3000` locally)
- `AI_PROVIDER` — `ollama` (local) or `cloudflare` (production)
- `OLLAMA_URL` / `OLLAMA_MODEL` — e.g. `http://127.0.0.1:11434` and `qwen2.5:3b`
- `AI_GATEWAY_URL` / `AI_GATEWAY_SECRET` — Cloudflare Workers AI gateway endpoint and bearer secret
- `RESEND_API_KEY` — Server-only Resend API key
- `EMAIL_FROM` — Verified sender string
- `EMAIL_TEST_RECIPIENT` — **Only** allowed recipient inbox for test sends

### 4. Run database migrations & apply RLS policies
```bash
npm run db:migrate
```

### 5. Seed Indian startups & founders
```bash
npm run db:seed
```
This idempotently upserts 98 Indian startups, 117 founders, data source attributions, and email verification audit entries.

### 6. Start local development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Testing & Verification

```bash
# Unit & integration test suite (matching, email guard, validation, AI fallback, PDF parsing)
npm test

# TypeScript static typecheck
npm run typecheck

# ESLint check
npm run lint

# Production build check
npm run build
```

---

## Email Testing Restrictions & Security Notes

1. **Strict Test-Only Email Delivery:** `src/lib/email/resend.service.ts` enforces `assertTestRecipientAllowed()` on every send request. Any request specifying a recipient other than `EMAIL_TEST_RECIPIENT` is rejected with HTTP `403`, logged as `rejected` in `email_test_events`, and never forwarded to Resend.
2. **Test Sends vs. Real Outreach:** Sending a test email sets `outreach_logs.status` to `test_sent` (unless already marked manually as contacted/replied) and **never** marks a founder as contacted.
3. **Private Resume Storage & RLS:** Resumes are stored in a private Supabase Storage bucket (`public: false`) scoped under `${userId}/...`, accessible only via short-lived 60-second signed URLs after server-side ownership checks. All user tables enforce PostgreSQL Row Level Security (`auth.uid() = user_id`).
4. **Zero Password Storage:** Authentication is delegated entirely to Supabase Auth (Google OAuth); no password columns exist in application tables.

---

## Deployment (Vercel)

1. Push this repository to GitHub (`.env` is excluded via `.gitignore`).
2. Import the repository into **Vercel**.
3. Configure all environment variables from `.env.example` in Vercel Project Settings, setting:
   - `AI_PROVIDER=cloudflare`
   - `AI_GATEWAY_URL` & `AI_GATEWAY_SECRET` (server-side only)
   - `NEXT_PUBLIC_APP_URL=https://your-vercel-domain.vercel.app`
4. Add `https://your-vercel-domain.vercel.app/callback` to **Supabase Auth → URL Configuration → Redirect URLs**.
5. Ensure migrations (`npm run db:migrate`) and seed (`npm run db:seed`) have been executed against your production Supabase database.

---

## Methodology Document

See [docs/methodology.md](./docs/methodology.md) for the complete 9-section engineering, data sourcing, email discovery/verification pricing, matching, AI architecture, and cost breakdown.

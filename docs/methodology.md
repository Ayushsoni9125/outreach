# Outreach — Engineering & Product Methodology

> **Project:** Outreach (Proofr Founding Full-Stack Tech. Internship Assignment)  
> **Reference Workflow:** [mpped.com](https://mpped.com) — adapted for Indian startups & verified founder outreach  
> **Repository:** [github.com/AyushSoni9125/outreach](https://github.com/AyushSoni9125/outreach)

---

## 1. Approach

**Outreach** solves a concrete problem for students, engineers, and early-career builders targeting Indian startups: cold outreach fails when candidates either blast generic templates or spend hours manually researching startups without knowing where genuine background overlap exists—or whether a founder's email is real.

Using [mpped.com](https://mpped.com) as a product reference, I translated the minimal brief into a full-stack, database-backed application built around three core principles:

1. **Candidate grounding first:** Users sign in via Google OAuth (Supabase Auth), complete a 4-step onboarding wizard or upload a PDF resume (stored in a private Supabase Storage bucket), and review/edit every extracted education, experience, project, and skill item before saving.
2. **Explainable discovery before generation:** Instead of letting an LLM invent rankings, Outreach scores every startup and founder deterministically in TypeScript across seven weighted dimensions and surfaces exact, verifiable overlap reasons.
3. **Zero-fabrication data & safe outreach:** Only startups with at least one exact, publicly documented founder email are included in the production database. Cold emails are drafted strictly from verified profile + startup facts, and users review, edit, preview, and copy drafts to send directly to the founder (with no automated bulk sending or real-founder spamming from the app).

---

## 2. Data sourcing

### How I sourced the Indian startup database
Rather than scraping restricted directories or guessing company details, I built a modular, multi-source discovery and verification pipeline (`src/research/`) combining:

- **Government & Institutional Directories:** Ministry of Education / UGC *Bharat Innovates 2026* delegate directory (`ugc.gov.in`), NITI Aayog *Atal Innovation Mission (AIM)* publications (`aim.gov.in`), and *IN-SPACe* / *IIT & IIM* incubator ecosystems.
- **Official Startup Websites:** Live HTTP checks of `/`, `/about`, `/about-us`, `/team`, `/founders`, `/contact`, and `/press` (respecting `robots.txt` and domain-level rate limits).
- **Regulatory & Public Founder Disclosures:** IFC project disclosures (`disclosures.ifc.org`), FCC filings (`fcc.report`), Apple App Store developer listings, founder personal websites, and public founder interviews/posts.

### How I chose startups I would want to work at
I prioritized high-signal Indian technology startups with clear technical or category moats across **SpaceTech, AI & Developer Tools, Deeptech, Biotech, Healthtech, Fintech, EV & Mobility, Climate Tech, Robotics, Manufacturing, SaaS, and Consumer Tech** (including IIT/IISc spin-outs like Agnikul Cosmos, Bellatrix Aerospace, GalaxEye, Morphing Machines, and ImmunoACT alongside growth-stage category leaders like Pixxel, Emergent, Rapido, Ultrahuman, Navi, and Qure.ai).

### Strict inclusion rule & current dataset
- **Production database:** **60 verified Indian startups**, **94 founders**, and **92 exact publicly documented founder emails** stored across `startups`, `founders`, `founder_email_verifications`, and `research_sources` in Supabase PostgreSQL.
- **Zero-fallback exclusion:** Any startup without at least one eligible, publicly documented founder email (or with only generic inboxes like `info@`, `support@`, `contact@`, `hello@`) is **excluded** during validation (`npm run research:validate`) and database import (`npm run db:seed`).
- **Provenance:** Every startup, founder, and email stores `source_url`, `source_type`, `supporting_evidence`, `confidence` (`high` / `medium`), and `last_verified_at`, exported to a 15-column audit CSV (`data/research/indian-startups-export.csv`).

---

## 3. Email-finding method

### Multi-hop OSINT & verification workflow
Finding founder emails that are not sitting on a Crunchbase or `/about` page requires looking where founders leave verifiable public footprints and separating **publication evidence** from **mailbox deliverability**:

1. **Automated Extraction (`src/research/scraping/`):**
   - `html-parser.ts` extracts `mailto:` links, visible emails, metadata, and surrounding 240-character context windows.
   - `pdf-parser.ts` extracts structured text and surrounding lines from official government/event PDFs.
2. **Founder-Context Matching & Strict Classification (`src/research/email/`):**
   - `founder-matcher.ts` links an email to a specific founder using surrounding text context and rejects emails belonging to non-founder employees (e.g., Sales Heads, HR, Support).
   - `email-classifier.ts` classifies addresses into `founder_direct`, `founder_personal_public`, `company_founder_contact`, `historical`, `company_general`, or `unknown`. Generic prefixes (`info@`, `support@`, `contact@`, `hello@`, `careers@`, `sales@`) and personal `@gmail.com` addresses are **rejected** unless explicitly published by the founder as their business contact.
   - Historical domains (e.g., `myspinny.com` vs `spinny.com`, `pixxel.co.in` vs `pixxel.space`, `sliceit.com`) are preserved with `emailType: "historical"` and flagged `risky`.
   - In a live discovery run (`npm run research:discover`), the engine discovered **116 candidates**, searched **62 sources**, extracted **290 raw emails**, and **rejected 75** non-founder/generic/unmatched addresses.
3. **Technical Verification & Scaling Waterfall:**
   - **DNS / MX Check (`email-verifier.ts`):** Verifies domain MX records via `dns.resolveMx` (never treating MX validity as proof of a specific mailbox).
   - **At Scale (1,000+ founders):** For founders without public OSINT emails, the production waterfall pairs **domain pattern generation** (`first@`, `first.last@`) with **catch-all detection** and an **SMTP/mailbox verification API** (e.g., MillionVerifier, ZeroBounce, or Hunter), only keeping `deliverable` addresses on non-catch-all domains.

### Cost per 1,000 founders

| Tier / Method | What It Covers | Estimated Cost / 1,000 Founders |
| :--- | :--- | :---: |
| **Tier 1: Public OSINT (Current Pipeline)** | Govt/event PDFs, official sites, regulatory filings, GitHub/App Store, DNS MX checks | **~$0** (compute only) |
| **Tier 2: Bulk Mailbox Verification API** | Catch-all detection + SMTP deliverability checks (ZeroBounce / MillionVerifier / Hunter Verify) | **~$3 – $13** |
| **Tier 3: Blended Discovery + Verification Waterfall** | Search API + commercial email finder + verification credits for missing founders | **~$15 – $40** |

---

## 4. Matching and personalisation

### Deterministic 7-dimension scoring engine
Ranking runs deterministically in TypeScript (`src/lib/matching/matching.engine.ts`)—never an opaque LLM score—producing a 0–100 score and exact human-readable overlap reasons:

| Dimension | Max Weight | Evaluation Logic |
| :--- | :---: | :--- |
| **Skills & Tech Stack Overlap** | **30 pts** | Normalizes aliases (e.g., `ts` → `TypeScript`, `postgres` → `PostgreSQL`) across candidate skills, projects, and experiences against startup `techStack`. |
| **Industry & Interest Alignment** | **25 pts** | Matches `preferredIndustries` against startup `industry`/`subIndustry` (25 pts) or `interests` keywords against company descriptions (15 pts). |
| **Role Relevance** | **15 pts** | Aligns `preferredRoles` (engineering, AI/ML, product, founder's office) with founder function and startup technical profile. |
| **Startup Stage Preference** | **10 pts** | Matches candidate stage preferences against `fundingStage` (`Seed`, `Series A`, `Series B`, `Series C+`, `Bootstrapped`). |
| **Geographic Hub Preference** | **10 pts** | Matches `preferredLocations` against `headquarters` (including NCR cluster mapping for Delhi/Gurugram/Noida). |
| **Prior Company / Sector** | **5 pts** | Awards points only on verifiable shared prior employer or overlapping sector keywords in `relevantExperience`. |
| **Education / Alma Mater** | **5 pts** | Normalizes institution names (e.g., `IIT`, `NIT`, `BITS`) and scores only genuine institutional overlap. |

### Keeping cold emails true and personal
- **Grounded prompts (`src/lib/ai/prompts/cold-email.ts`):** Injects only verified candidate profile items, verified founder/startup fields, and the deterministic `matchReasons` array. System rules forbid inventing referrals, fake metrics, or unverified alumni ties.
- **User control:** Candidates choose `tone` (`professional`, `warm`, `direct`) and `length` (`short`, `concise`, `detailed`), inspect the **Verified Personalization Evidence** panel beside the editor, edit subject/body, preview in an accessible modal, and copy to send directly to the founder's verified email.

---

## 5. Tools and AI used

- **AI Coding & Research Agent:** **Antigravity** — used to architect the Next.js + Drizzle codebase, build the multi-source OSINT/PDF scraping engine, write validation/test suites, and iterate rapidly on UI/UX and performance.
- **Local Development AI:** **Ollama (`qwen2.5:3b`)** for zero-cost local inference during development.
- **Production Edge AI:** **Cloudflare Workers AI (`@cf/meta/llama-3.2-3b-instruct`)** via an authenticated gateway (`AI_GATEWAY_URL`, `AI_GATEWAY_SECRET`), abstracted behind `src/lib/ai/ai.service.ts`.
- **Resilience for Small 3B Models:** Added `repairTruncatedJson`, `normalizeAiResumePayload` (coercing string years, `null` arrays, and comma-separated skills), automatic 1-retry at `temperature: 0`, and a **section-aware deterministic resume parser fallback** (`buildDeterministicResumeFallback`) + deterministic cold-email fallback (`buildDeterministicEmailFallback`) so the app never breaks if an AI provider times out or returns malformed JSON.

---

## 6. Tech stack and architecture

| Layer | Technology | Why Chosen |
| :--- | :--- | :--- |
| **Frontend & SSR** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons | Fast Server Components, type-safe API routes, instant `loading.tsx` skeletons, responsive mobile-first UI. |
| **Database & ORM** | Supabase PostgreSQL + **Drizzle ORM** (`drizzle-kit`) | Type-safe SQL queries, 19 normalized tables (`startups`, `founders`, `founder_email_verifications`, `research_sources`, `research_jobs`, `research_results`, `research_logs`, plus user/outreach tables), UUIDs, indexes, and RLS (`scripts/rls.sql`). |
| **Auth & Storage** | Supabase Auth (Google OAuth + `@supabase/ssr`) + Private Storage (`resumes`) | Zero custom password handling, 60s signed PDF URLs, and React `cache()`-deduplicated session checks. |
| **Validation & Testing** | Zod, Vitest, ESLint, GitHub Actions CI | Strict input/schema validation and automated unit/integration testing (`6` test files, `24/24` tests). |
| **Hosting & Telemetry** | Vercel + Vercel Web Analytics (`@vercel/analytics`) | Zero-config Next.js deployment, automatic GitHub CI/CD, and lightweight privacy-friendly analytics. |

---

## 7. Costs

### Current MVP / Prototype Cost
- **Vercel (Hobby):** $0/month
- **Supabase (Free tier — 500 MB DB, 50k MAUs, 1 GB storage):** $0/month
- **Cloudflare Workers AI (Free tier) / Ollama (local):** $0/month
- **OSINT & Public Directory Scraping (`src/research/`):** $0/month
- **Total MVP Run Cost:** **$0 / month**

### Projected Cost at Scale (1,000+ Active Users / 1,000+ New Founders/Month)
- **Supabase Pro ($25/mo)** + **Vercel Pro ($20/mo)** + **Cloudflare Workers Paid ($5/mo)** = **~$50/month** infrastructure baseline.
- **Email verification & enrichment:** **~$15–$40 per 1,000 newly enriched founders** (blended catch-all + SMTP verification API + fallback search credits).

---

## 8. Limitations and trade-offs

1. **Catch-all mail servers (~25–35% of startups):** Catch-all domains accept any SMTP `RCPT TO`, so mailbox-level verification cannot confirm deliverability without an actual send or secondary signal. We separate publication status (`directory_listed`, `founder_published`, `official_website`) from `mailbox_verified` to remain honest.
2. **Scanned image-only PDFs:** `pdf-parse` handles text-based PDFs cleanly (and rejects corrupted files), but image-only scanned resumes without an OCR layer require manual profile entry.
3. **Deterministic vs. semantic matching:** TypeScript keyword + alias matching is instant ($0) and 100% explainable, though it does not perform deep semantic similarity on synonymous phrasing without shared keywords.
4. **No automated outbound sending to founders:** By assignment policy, the app does not email founders automatically—users copy their reviewed draft and send from their own inbox, then track status (`planned_outreach`, `contacted_manually`, `replied`, etc.) in `/outreach`.

---

## 9. Beyond the product (brownie points)

If I were shaping **Outreach / Proofr** as a founder/product owner beyond this assignment:

1. **Signal-Driven Trigger Engine:** Continuously monitor hiring pages, new funding announcements, and Product Hunt/GitHub launches across Indian startups so candidates reach out at the exact moment a team needs help—not cold in a vacuum.
2. **Proof-of-Work Matching (GitHub + Live Demos over Resumes):** Rank candidates by verified shipped artifacts (PRs, architecture writeups, live demos) mapped directly to a startup's tech stack, and embed a concise 1-click "Proof Card" into each outreach draft.
3. **Hybrid `pgvector` + Deterministic Ranking:** Combine the deterministic 7-dimension rubric with `pgvector` embeddings over founder podcasts, engineering blogs, and candidate projects while keeping every match reason auditable.
4. **Opt-In Founder Talent Channels & Warm-Intro Graph:** Partner with IIT/IIM incubators and seed funds so founders opt in with dedicated talent-intake addresses and get curated, high-signal intros instead of noisy cold inbox spam.
5. **Automated Freshness & Reply Loop:** Weekly cron jobs verifying startup HTTP health, domain MX/DMARC, and career page changes, paired with user-consented Gmail/IMAP thread tracking to automate follow-up reminders.

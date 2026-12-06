# Outreach — Engineering & Product Methodology

## 1. Approach

**Outreach** solves a concrete problem faced by students, engineers, and early-career builders targeting Indian startups: cold outreach fails when candidates either send generic mass templates or spend hours manually researching founders without understanding where genuine professional overlap exists.

Taking [mpped.com](https://mpped.com) as a workflow reference—profile intake, curated company/founder discovery, relevance explanation, tailored message drafting, and pipeline tracking—we translated the minimal brief into a complete, database-backed application with strict truthfulness and safety boundaries:

1. **Candidate grounding first:** Users authenticate via Google OAuth (Supabase Auth), upload a PDF resume (stored in a private Supabase Storage bucket), and review/edit AI-extracted fields before saving—or build their profile manually step-by-step.
2. **Explainable discovery before generation:** Rather than passing an entire startup directory to an LLM, Outreach scores every curated Indian startup and founder deterministically in TypeScript across seven weighted dimensions and surfaces exact, verifiable reasons why each match is relevant.
3. **Truthful drafting with hard send guardrails:** Cold emails are generated from verified profile facts and verified overlap evidence only, edited in a dedicated studio, and tested exclusively via Resend to the operator's own `EMAIL_TEST_RECIPIENT` inbox.

---

## 2. Data sourcing

### Selection criteria & curation methodology
The curated dataset targets high-intent Indian technology startups across major hubs (**Bengaluru, Mumbai, Gurugram, Delhi NCR, Noida, Hyderabad, Pune, and Chennai**) and key sectors (**Fintech, SaaS & Enterprise Software, AI & Developer Tools, E-commerce & D2C, Logistics & Supply Chain, Mobility & EV, Healthtech, Edtech, Agritech & Climate, B2B Marketplaces, Cybersecurity, and Gaming & Media**).

- **Current production dataset:** **60 verified Indian startups**, **94 founders**, and **92 exact publicly documented founder emails** stored in normalized `startups`, `founders`, `data_sources`, `research_sources`, and `founder_email_verifications` PostgreSQL tables (plus `research_jobs`, `research_results`, and `research_logs` for live discovery runs).
- **Strict inclusion rule:** A startup is imported into the production database **only** if at least one actual founder/co-founder has an exact, publicly documented professional email address backed by an accessible source URL. Startups with zero founder emails or only generic company inboxes (`info@`, `support@`, `contact@`, `hello@`) are excluded.
- **Permitted public sources:** Records are sourced from official company websites (`/about`, `/contact`, `/team`), Ministry of Education / UGC *Bharat Innovates 2026* (`ugc.gov.in`), NITI Aayog *AIM* directories (`aim.gov.in`), IFC/FCC regulatory disclosures, app store developer listings, and founder-published profiles/websites. Restricted platforms (such as automated LinkedIn scraping or paywalls) are deliberately avoided to respect website terms and `robots.txt` boundaries.
- **Freshness & attribution:** Every startup, founder, and email row stores `source_url`, `source_type`, `supporting_evidence`, `confidence` (`high`/`medium`), and `last_verified_at`.
- **Maintenance mechanism:** Live discovery runs via `npm run research:discover` (`src/research/pipeline/research-runner.ts`), validates via `npm run research:validate`, dry-runs via `npm run db:seed:dry`, imports idempotently via `npm run db:seed`, and exports a 15-column audit CSV via `npm run research:export`.

---

## 3. Email-finding method

### Ethical discovery & verification workflow
Outreach treats founder email discovery as an auditable verification pipeline rather than a guessing exercise:

1. **Multi-source OSINT & official directory inspection (`src/research/`):** Crawl official startup websites (`/about`, `/contact`, `/team`) respecting `robots.txt` and domain rate limits, and parse permitted government/institutional PDFs (such as *Bharat Innovates 2026* and *NITI Aayog AIM*) to extract exact founder names, designations, and published emails with surrounding text evidence.
2. **Founder-context matching & strict no-guessing policy:** Match each email to a specific founder using surrounding context, classify it (`founder_direct`, `founder_personal_public`, `company_founder_contact`, `historical`, `company_general`), and reject generic inboxes (`info@`, `support@`, `contact@`) or non-founder employees. Never construct `first@company.com` patterns.
3. **Publication vs. technical verification:** Separate publication evidence (`directory_listed`, `founder_published`, `official_website`, `historical`) from DNS/MX checks (`dns.resolveMx`). Never mark an address `mailbox_verified` without an independent verification API, and never treat MX validity as proof a mailbox exists.
4. **Result in this build:** Out of **94** verified founders across **60** accepted startups, **92** have exact publicly documented founder emails (`89` `founder_direct`, `3` `historical` flagged `risky`) and **2** co-founders without public emails remain `NULL` (`unknown`) without fabrication.

### Estimated cost per 1,000 founders (verified published pricing)
Based on published 2025/2026 pricing from established email discovery and verification providers:

- **Approach A — Dedicated verification over domain-discovered candidates (ZeroBounce):**
  - ZeroBounce Pay-As-You-Go starts at **$39 for 2,000 credits ($19.50 / 1,000 checks)** and drops to **$129 for 10,000 credits ($12.90 / 1,000 checks)**; ZeroBounce ONE subscriptions start at **$99/month for 10,000 credits (~$9.90 / 1,000)**.
- **Approach B — Combined discovery + verification (Hunter.io):**
  - Hunter.io charges **0.5 credits per verification** and **1 credit per email finder/domain search**. On the Starter plan ($49/month for 2,000 credits, or $34/month billed annually) or API Data Platform pay-as-you-go verification packs (**$11.00 / 1,000 verifications**), finding + verifying 1,000 founders (~1,500 credits total including 1 finder credit + 0.5 verify credit per founder) costs roughly **$25.50–$36.75 per 1,000 founders** on Starter/annualized tiers, or **~$11.00 per 1,000** when only verifying already-sourced addresses via API packs.
- **Total data pipeline cost per 1,000 founders (realistic blended estimate):**
  - Public website crawling & human QA curation (internal/open tooling) + ~1,000–1,500 verification/discovery credits: **~$11 to $37 per 1,000 founders** depending on how many addresses come directly from public pages vs. paid finder lookups.

---

## 4. Matching and personalisation

### Deterministic 7-dimension scoring model
Matching runs entirely in deterministic TypeScript (`src/lib/matching/matching.engine.ts`)—never an opaque LLM score—yielding an explainable 0–100 score and ordered evidence items:

| Dimension | Max Weight | Evaluation Logic |
| :--- | :---: | :--- |
| **Skills & Tech Stack Overlap** | 30 pts | Matches candidate technical/non-technical skills, project `techStack`, and experience `skillsUsed` (with alias normalization, e.g., `ts` → `TypeScript`, `postgres` → `PostgreSQL`) against startup `techStack` (1 match: 14, 2: 22, 3+: 30). |
| **Industry & Interest Alignment** | 25 pts | Matches `preferredIndustries` against startup `industry`/`subIndustry` (25 pts) or `interests` keywords against startup domain description (15 pts). |
| **Role Relevance** | 15 pts | Aligns `preferredRoles` (engineering, AI/ML, product, founder's office) with founder function and startup technical profile (12–15 pts). |
| **Startup Stage Preference** | 10 pts | Exact or tier-equivalent match against `fundingStage` (`Seed`, `Series A`, `Series B`, `Series C+`, `Bootstrapped`, `Growth / Unicorn`). |
| **Geographic / Hub Preference** | 10 pts | Matches `preferredLocations` against `headquarters` (including NCR cluster mapping for Delhi NCR/Gurugram/Noida; `Remote (India)` receives 4 pts). |
| **Previous Company / Sector** | 5 pts | Awards 5 pts only on verifiable shared prior employer, or 4 pts on overlapping sector keywords in `relevantExperience`. |
| **Education / Alma Mater** | 5 pts | Normalizes institutional names (e.g., `Indian Institute of Technology` → `iit`) and awards 5 pts only on genuine institutional overlap. |

### Keeping cold emails truthful
- Prompts (`src/lib/ai/prompts/cold-email.ts`) explicitly inject ONLY verified candidate profile items, verified startup/founder dossier fields, and the deterministic `matchReasons` array.
- System instructions forbid inventing referrals, fake metrics, unverified alumni ties, or hiring claims.
- Users inspect the exact `Verified Personalization Evidence` panel directly beside the editable subject and body, control `tone` (`professional`, `warm`, `direct`) and `length` (`short`, `concise`, `detailed`), and track edits via `revisionCount`.

---

## 5. Tools and AI used

- **Local Development AI:** **Ollama** running `qwen2.5:3b` (`OLLAMA_URL`, `OLLAMA_MODEL`) for fast offline-friendly resume structuring and draft generation during local development.
- **Production Edge AI:** **Cloudflare Workers AI** via an authenticated gateway (`proofr-ai-gateway`, `AI_GATEWAY_URL`, `AI_GATEWAY_SECRET`) running `@cf/meta/llama-3.2-3b-instruct`.
- **Provider Abstraction:** `src/lib/ai/ai.service.ts` selects between `OllamaProvider` and `CloudflareGatewayProvider` purely via the `AI_PROVIDER` environment variable, enforcing timeouts, input truncation (`18,000` chars), JSON extraction, and Zod schema validation (`extractedResumeSchema`, `generatedEmailSchema`).
- **Graceful Degradation:** If the configured AI provider is offline or times out, non-AI routes remain 100% functional; resume upload preserves the PDF and offers manual entry, while email generation falls back to a clearly labeled deterministic grounded template (`deterministic_fallback`).

---

## 6. Tech stack and architecture

- **Frontend:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, Lucide icons, editorial design tokens (`#FAF9F6` canvas, `#14532D` forest accent, `Newsreader` + `Plus Jakarta Sans` + `JetBrains Mono`).
- **Backend & Validation:** Next.js Route Handlers (`src/app/api/**`), Server Components for authenticated data loading, Zod schemas (`src/lib/validation/`), and modular service layer (`src/services/`).
- **Database & ORM:** Supabase PostgreSQL with **Drizzle ORM** (`src/lib/db/schema/`), 19 normalized tables (including `research_sources`, `research_jobs`, `research_results`, `research_logs`), UUID primary keys, composite indexes, and committed SQL migrations (`drizzle/`).
- **Auth & Security:** Supabase Auth (Google OAuth + `@supabase/ssr` cookie sessions), `src/middleware.ts` route protection, PostgreSQL Row Level Security (`scripts/rls.sql`), private Supabase Storage bucket (`resumes`) with 60-second signed URLs, and server-side email test-recipient allowlisting (`assertTestRecipientAllowed`).
- **Email Delivery:** Resend API (`resend` SDK) wrapped in `src/lib/email/resend.service.ts` with mandatory backend `EMAIL_TEST_RECIPIENT` enforcement.

---

## 7. Costs

### Prototype & MVP operating cost (verified free tiers)
| Service | Tier | Published Limits | Monthly Cost |
| :--- | :--- | :--- | :---: |
| **Vercel** | Hobby | 100 GB bandwidth, Serverless Compute (non-commercial) | **$0** |
| **Supabase** | Free | 500 MB DB, 50k MAUs, 1 GB storage, 5 GB egress (pauses after 7d idle) | **$0** |
| **Cloudflare Workers AI** | Free | Daily free Neuron/request allowance on edge models | **$0** |
| **Ollama (Local Dev)** | Open Source | Local inference on developer machine (`qwen2.5:3b`) | **$0** |
| **Resend** | Free | 3,000 emails/month (100/day cap) | **$0** |
| **Total MVP Cost** | — | — | **$0 / month** |

### Scaling cost estimate (at 1,000+ active users)
- **Supabase Pro ($25/mo):** 8 GB DB, 100k MAUs, 100 GB storage, no auto-pausing.
- **Vercel Pro ($20/user/mo):** Commercial hosting, higher function limits, team collaboration.
- **Resend Pro ($20/mo):** 50,000 emails/month without the 100/day ceiling.
- **Cloudflare Workers Paid ($5/mo base + ~$0.011 / 1,000 Neurons):** Predictable pay-as-you-go edge inference.
- **Estimated production baseline:** **~$70/month** + usage-based email verification (~$11–$37 per 1,000 new founders enriched).

---

## 8. Limitations and trade-offs

1. **Test-only outbound email restriction:** By design and assignment policy, real founders are never emailed from the platform. Sending is locked to `EMAIL_TEST_RECIPIENT`, and test sends never transition `outreach_logs.status` to `contacted_manually`.
2. **Scanned image PDFs:** `pdf-parse` extracts embedded text streams cleanly and rejects corrupted/fake PDFs, but image-only scanned resumes without an OCR layer cannot be parsed automatically and guide the user to manual entry.
3. **Unknown founder personal emails:** Retaining `unknown` rather than guessing `first@domain.com` avoids high bounce rates and false claims, at the trade-off of requiring manual/verified enrichment before real-world sending.
4. **Deterministic vs. semantic matching:** TypeScript keyword + alias matching is instant, zero-cost, and 100% explainable, though it does not perform deep vector/semantic similarity on free-form prose descriptions (e.g., matching synonymous engineering concepts without shared keywords).
5. **Local vs. Production AI parity:** `qwen2.5:3b` (Ollama) and `@cf/meta/llama-3.2-3b-instruct` (Cloudflare) are compact 3B models—fast and inexpensive, though occasional JSON formatting quirks require strict Zod validation and retry/fallback handling.

---

## 9. Beyond the product (brownie points)

To evolve **Outreach** beyond the core assignment and beyond Mapped:

1. **Verified opt-in founder channels & warm intro paths:** Partner with Indian incubators/VCs (e.g., IIT incubation cells, YC/Peak XV portfolio talent boards) so startups opt in with verified talent-intake addresses and active hiring priorities.
2. **Hybrid semantic + deterministic matching:** Pair the deterministic 7-dimension rubric with `pgvector` embeddings over startup engineering blogs and candidate GitHub READMEs while preserving human-readable evidence snippets.
3. **Automated freshness & domain health checks:** Scheduled weekly background jobs checking HTTP status, career page links, and MX/SPF/DMARC validity to keep `last_verified_at` accurate and automatically flag stale startups.
4. **Portfolio proof-of-work attachments:** Allow candidates to attach live GitHub PRs or concise 1-page Loom/architecture briefs tailored to the startup's public tech stack.
5. **Reply sentiment & follow-up nudges:** Optional Gmail/IMAP read-only thread sync (user-consented) to surface reply notifications and suggest respectful 7-day follow-up timings inside the Outreach Tracker.

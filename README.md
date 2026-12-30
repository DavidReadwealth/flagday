# Flagday — Never pay for a contract you forgot you signed

AI-powered contract renewal & auto-renewal tracker for small B2B teams (5–50 people).
Upload a PDF; Flagday extracts the renewal date, notice-period deadline, auto-renewal
clause and contract value, then emails alerts **90 / 60 / 30 / 14 / 7 days** before the
notice deadline. The free, no-login [`/analyse`](/analyse) page is the acquisition engine.

**Stack (€0 fixed cost):** Next.js 14 (App Router, TypeScript, Tailwind, shadcn-style UI)
on Vercel free tier (region `fra1`) · Supabase free tier (Postgres + Auth + Storage, EU
Frankfurt) · Google Gemini 2.0 Flash free tier (default AI) with an OpenAI GPT-4o-mini
provider behind one env var · Resend free tier · Lemon Squeezy (fee-only payments) ·
GitHub Actions cron for alerts/digest/cleanup.

---

## Post-build manual setup (do this in order)

You need **no credit card** for any of these free tiers.

### 1. Google AI Studio — AI key (do first)

1. Go to <https://aistudio.google.com> and create an API key (free, instant).
2. Keep it for `GEMINI_API_KEY` in step 6.
3. Free tier: 1,500 requests/day, 15 RPM — far more than launch needs.

> After your first sale you can switch providers with **zero code change**:
> set `AI_PROVIDER=openai` and `OPENAI_API_KEY` in Vercel; the OpenAI provider
> (`lib/ai/providers/openai.ts`) uses GPT-4o-mini automatically.

### 2. Supabase — database, auth, storage

1. Create a project named **`flagday`**, region **Frankfurt (EU)**.
2. In **SQL Editor**, paste and run [`supabase/schema.sql`](supabase/schema.sql) in full.
   This creates all 9 tables, seeds `system_config` (30 founding seats), both required
   triggers (`handle_new_user`, `sync_contract_status`), the specified indexes,
   Row Level Security on every table, the private `contracts` storage bucket with
   per-user folder policies, and the atomic `increment_founding_seats()` function.
3. **Authentication → Providers → Email**: enable email/password sign-in.
   (For instant local testing you may disable “Confirm email”; keep it on in production.)
4. Copy from **Settings → API**: Project URL, `anon` key and `service_role` key.

### 3. Resend — transactional email

1. Create an account at <https://resend.com>, verify your sending domain
   (or use the shared `resend.dev` sender for testing).
2. Create an API key → `RESEND_API_KEY`.
3. Set `RESEND_FROM_EMAIL` to your verified sender, e.g. `alerts@flagday.vercel.app`
   (must be on a domain you verified in Resend).

### 4. Lemon Squeezy — payments (test mode first)

1. Create a store **Flagday** at <https://lemonsqueezy.com>.
2. Create four products/variants and copy each **variant ID**:

   | Product | Price | Type | Env var |
   |---|---|---|---|
   | Founding Member | €69 | one-time | `LEMON_SQUEEZY_VARIANT_FOUNDING` |
   | Solo | €19/mo | subscription | `LEMON_SQUEEZY_VARIANT_SOLO` |
   | Team | €39/mo | subscription | `LEMON_SQUEEZY_VARIANT_TEAM` |
   | Agency | €79/mo | subscription | `LEMON_SQUEEZY_VARIANT_AGENCY` |

3. **Settings → Webhooks → Add endpoint**:
   `https://YOUR-DOMAIN/api/webhooks/lemonsqueezy`
   Subscribe to: `order_created`, `subscription_created`,
   `subscription_updated`, `subscription_cancelled`, `subscription_payment_failed`.
   Copy the **webhook signing secret** → `LEMON_SQUEEZY_WEBHOOK_SECRET`.
4. Copy store ID → `LEMON_SQUEEZY_STORE_ID`, API key → `LEMON_SQUEEZY_API_KEY`.

**Founding seat logic (already built):** on `order_created` for the founding variant the
webhook verifies the HMAC signature, then calls the atomic
`increment_founding_seats()` RPC (the exact `UPDATE … WHERE value < max` claim, so
concurrent buyers cannot oversell seat 31). If the cap is reached it attempts a refund
via the Lemon Squeezy API and returns `409`. On success the buyer's profile becomes
`founding` (25 contracts / 50 extractions / 1 seat). Subscription events map variant →
plan/limits; cancellation downgrades to Free; payment failure sends a Resend alert.

### 5. GitHub — source + scheduled jobs

1. Create the repo and push:

   ```bash
   git remote add origin git@github.com:<you>/flagday.git
   git push -u origin main
   ```

2. Add repository secrets (**Settings → Secrets and variables → Actions**):
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`,
   `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_APP_URL` (used by the Python alert scripts),
   plus `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` (deploy workflow).

   Cron schedule: daily alerts `0 7 * * *` · weekly digest `0 8 * * 1` ·
   cleanup (90-day PDF deletion + 7-day `public_analyses` purge) `0 3 1 * *`.

### 6. Vercel — deploy

1. Import the repo at <https://vercel.com/new> (framework auto-detected as Next.js;
   region `fra1` is pinned in [`vercel.json`](vercel.json)).
2. Add **every** variable from [`.env.local.example`](.env.local.example):
   Supabase (3), `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, `OPENAI_API_KEY` (leave blank
   until you switch), Resend (2), Lemon Squeezy (7), `NEXT_PUBLIC_APP_URL` (your
   production URL), `CONTACT_EMAIL`, `COMPANY_NAME`.
3. Deploy, then confirm the production URL loads `/`, `/pricing`, `/analyse`.

### 7. Verify before going live (test mode)

- [ ] `/analyse`: upload a sample PDF → Gemini extraction returns; watermarked
      “Free preview” result + non-dismissible disclaimer banner shown.
- [ ] Honeypot: submit the form with the hidden `website` field filled (dev tools) →
      fake `200`, no AI call, nothing saved.
- [ ] Rate limit: analyse 4× from the same connection → `429` on the 4th with the
      sign-up CTA. (Note: limit keys on the IP hash, so test from one network.)
- [ ] File validation: >4MB PDF → `413`; non-PDF → `415`; <5KB → `400`.
- [ ] Signup without ticking the consent checkbox → submission blocked with an error.
- [ ] Signup with it ticked → a `profiles` row appears (trigger) and you land in
      `/dashboard`.
- [ ] `/dashboard/upload`: upload a PDF → contract saved with
      `file_scheduled_delete_at` ≈ +90 days; PDF visible in the private bucket.
- [ ] Lemon Squeezy **test-mode** checkout for Founding → webhook fires →
      `system_config.founding_member_seats_sold` increments and the profile plan
      flips to `founding` (test the reset by setting the counter back afterwards).
- [ ] `/terms`, `/privacy`, `/cookie-policy` render; footer links work.
- [ ] Actions tab → run **Daily renewal alerts** manually → green tick, and rows
      appear in `contract_alerts` / on `/dashboard/alerts` if any deadline is due.

---

## Local development

```bash
cp .env.local.example .env.local   # fill in your keys
npm install
npm run dev                        # http://localhost:3000
```

Scripts: `npm run dev` · `npm run build` · `npm start` · `npm run typecheck`.

Without `GEMINI_API_KEY`/`OPENAI_API_KEY`, extraction falls back to a deterministic
regex heuristic (`confidence: "low"`) so the UI can be exercised before keys exist.
**The fallback never runs when a real key is configured.** The Python scripts need
the Supabase service-role key + Resend key in the environment (see workflows) and use
only the Python standard library.

## Architecture notes

- **AI abstraction** — `lib/ai/extract.ts` is the single entry point. It reads
  `AI_PROVIDER` (`gemini` default | `openai`) and both providers implement
  `extractContractData(input: string | Buffer): Promise<ExtractionResult>` with the
  same validated schema (`lib/ai/types.ts`). Gemini receives the PDF buffer directly
  (multimodal, `response_mime_type: application/json`); OpenAI uses pdf-parse + text.
  Both prompts instruct: *“Focus on the first 15 pages only…”*.
- **`/analyse` abuse protection (in order)** — honeypot `website` field → fake 200;
  MIME/size validation (PDF, 5KB–4MB); SHA-256 IP-hash rate limit (3/24h, one indexed
  Supabase query); 15s AI timeout → 504 with nothing saved; then extraction.
  Persisted: only `{session_id, ip_hash, result}` — **never** PDF bytes, filename,
  identity or raw text (GDPR by architecture).
- **GDPR** — legal pages at `/terms`, `/privacy` (Art. 13), `/cookie-policy`;
  mandatory consent checkbox on signup; non-dismissible amber `DisclaimerBanner`
  under every extraction result and in every alert-email footer; 90-day PDF
  auto-delete and 7-day `public_analyses` purge via `scripts/run_cleanup.py`.
- **Security** — RLS on all tables (users see only their own rows; `system_config`
  is authenticated-read, no client writes — the public pricing counter is read
  server-side with the service role and passed as a prop). A DB trigger also blocks
  clients from escalating their own plan/limits; only billing webhooks (service
  role) can change plans. The webhook signature is HMAC-verified timing-safe.
- **Deviations worth knowing** — (1) the real npm package is named
  `@lemonsqueezy/lemonsqueezy.js` (the `-js` name 404s); checkout uses the REST API
  directly so SDK versions can't break upgrades. (2) shadcn/ui components are
  hand-authored to the same component API with a committed `components.json`
  (the interactive CLI would have blocked/clobbered the scaffold). (3) `public_analyses`
  per spec stores no raw text — including no `input_text` column.
  (4) Next.js is pinned to the patched 14.2.35 release. (5) `next.config.mjs` replaces `next.config.ts` — TypeScript config files are not supported by Next.js 14 (they arrived in Next 15); the config contents are identical JavaScript, and Tailwind/TypeScript configs remain `.ts`.

## Repository layout

```
app/            routes: /, /pricing, /terms, /privacy, /cookie-policy, /analyse,
                /auth/{login,signup,callback}, /dashboard/*, /api/*
components/     ui/ (shadcn-style) + DisclaimerBanner, ContractCard, UploadDropzone,
                ExtractionResult, AlertBadge, PricingTable, FoundingMemberBanner,
                NavBar, Sidebar, ContractActions, SetupNotice
lib/            ai/{extract,types,providers/{gemini,openai}} · supabase/{client,server,middleware}
                resend/alerts · lemonsqueezy/{checkout,webhook} · seats · utils
scripts/        run_daily_alerts.py · run_weekly_digest.py · run_cleanup.py
supabase/       schema.sql
.github/        workflows: deploy · daily-alerts · weekly-digest · cleanup
```

## Pricing tiers

| Plan | Price | Contracts | Extractions/mo | Seats |
|---|---|---|---|---|
| Free | €0 | 3 | 10 | 1 |
| Founding Member | €69 one-time (30 cap) | 25 | 50 | 1 |
| Solo | €19/mo | 25 | Unlimited | 1 |
| Team | €39/mo | Unlimited | Unlimited | 5 |
| Agency | €79/mo | Unlimited | Unlimited | Unlimited |

Flagday is an informational extraction/reminder tool, not a law firm. Always verify
critical dates against the original document and a qualified legal professional.

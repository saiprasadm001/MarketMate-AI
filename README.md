# MarketMate AI — Profit-Aware Marketing Studio & Coupon Ledger

> **Live Production App:** https://market-mate-ai-livid.vercel.app/  
> **GitHub Repository:** https://github.com/saiprasadm001/MarketMate-AI  
> Built from scratch for **PromptWars × Arise & Shine — Google AI Builders** using React 19, TypeScript, Vercel Serverless Functions, Gemini (`gemini-3.5-flash-lite`), Firebase Auth, and Cloud Firestore (all within free tiers).

MarketMate AI helps neighborhood cafés, bakeries, salons, local retail shops, and home-based sellers verify **whether a promotional offer actually makes money before launching it**, generate grounded local-language campaign copy and printable QR posters, log coupon redemptions at the counter without collecting customer PII, and improve the next campaign from recorded results.

---

## 1. Problem Statement & Alignment

### The Core Challenge for Small Local Merchants
Small neighborhood businesses typically run promotions on WhatsApp, Instagram, and storefront chalkboards without agency budgets, POS integrations, or complex CRMs. Generic AI copywriters can draft catchy discount captions in seconds, yet two structural failures remain:
1. **Unchecked discounting erodes unit margin:** A seller with a 30% gross margin who runs a "30% off" or steep flat discount can attract higher footfall while **losing money on every order**.
2. **Disconnected execution and follow-up:** Social posts, printable counter signs, coupon tracking, and post-campaign decisions live in separate places (or nowhere at all), leaving merchants guessing what actually drove profitable sales.

### MarketMate AI’s Closed-Loop Solution (4 Guided Steps)
MarketMate AI ties deterministic unit economics directly to AI-assisted campaign creation and redemption tracking across four workspace steps (plus an **Overview** dashboard and **About MarketMate** business view):

1. **Step 1 — Your Shop (`/shop`):** Configure shop name, category, neighborhood/area, currency (`INR`, `USD`, `EUR`, `GBP`), preferred content language, tone, optional slow hours, configurable minimum safe margin floor (default `20%`), and product catalogue with **selling price**, **unit cost**, and safe **Archive/Reactivate** controls (preventing accidental deletion of products referenced by campaigns).
2. **Step 2 — Find Buyers & Offers (`/buyers-offers`):** Review customer groups clearly labeled **`Suggested audience`** (for new products) vs **`Observed pattern`** (backed by redemption channel counts), generate **3 distinct campaign ideas** via Gemini with deterministic fallback, and test any percentage, flat, or bundle offer in **Profit Check (*"Safe to Discount?"*)** before committing.
3. **Step 3 — Create Campaign (`/campaigns`):** Generate or refine platform-tailored copy for WhatsApp, Instagram, and Storefront counter signs (strictly preserving the validated coupon code), customize copy, open a pre-filled WhatsApp share link (`wa.me`), preview and download a **1080×1350 PNG poster with a client-side QR code**, and save the campaign (`POST /api/campaigns` with server-side re-validation and active coupon-code uniqueness protection).
4. **Step 4 — Sales & Improve (`/sales-improve`):** Record coupon bills in seconds using mobile-friendly **Counter Mode** (order amount + channel only—zero customer phone numbers or PII), monitor KPIs tagged **`Recorded`**, **`Estimated`**, or **`Demo`**, and run the **Evidence-Based Optimizer** to launch a margin-safe **v2 campaign** with offer-matched V2 promotional copy and non-truncated V2 codes while preserving v1 history.

---

## 2. Key Differentiators & Data Provenance

- **Deterministic Profit Engine ([shared/domain/profitEngine.ts](shared/domain/profitEngine.ts)):** AI never computes prices, discounts, margins, or break-even counts. Shared pure TypeScript calculates unit contribution, net margin %, multi-item basket cost ratios, break-even order counts (`"Not possible with this offer"` when contribution ≤ 0), `Healthy` / `Tight margin` / `Loss-making` classifications, and safer alternatives. Unsafe AI proposals (`Loss-making`) are automatically replaced on the server with verified safer offers, and manual loss-making launches require an explicit merchant override reason.
- **Grounded Analytics ([shared/domain/analyticsEngine.ts](shared/domain/analyticsEngine.ts)):** Summarizes recorded redemptions, gross sales, discounts, promo spend, channel mix, estimated contribution before/after promo spend, and guarded ROI (explicitly showing `insufficient_data` or `no_spend` instead of fake metrics). Zero fabricated impressions, reach, opens, or clicks.
- **Honest Provenance Labels & Modes:**
  - **`DEMO DATA` (`Try Demo Shop`):** Pre-seeded *Saffron Crumb Bakehouse* (`INR`) workspace with 4 realistic products, sample campaigns, and coupon redemptions isolated per demo session (`X-MarketMate-Mode: demo` + `X-Demo-Session-Id`).
  - **`MY SHOP` (Firebase Account):** Authenticated Email/Password workspace backed by Cloud Firestore and strictly isolated per verified `uid` (`ownerUid`).
  - **`AI: Live Gemini` vs `AI: Built-in Fallback`:** Every AI output is tagged with `aiSource: 'live' | 'fallback'`, automatically falling back to deterministic product-grounded templates if Gemini is unavailable or rate-limited.

---

## 3. Technical Architecture & Stack

| Layer | Technologies & Modules | Responsibilities |
|---|---|---|
| **Frontend SPA** | React 19, TypeScript, Vite 6, React Router 7, Tailwind CSS v4, Lucide icons, `Darker Grotesque`, `qrcode` | Guided 4-step workflow, `React.lazy` code-split views, WCAG 2.2 AA components, derived analytics state (`useMemo`), Canvas 1080×1350 PNG/QR export, `wa.me` & clipboard handoffs |
| **Serverless API (`api/`)** | 11 Vercel Node.js ESM endpoints (`health`, `workspace`, `shop`, `products`, `evaluate-offer`, `suggestions`, `content`, `campaigns`, `redemptions`, `analytics`, `optimize`) | Fits within Vercel Hobby's 12-function free tier; Vite dev middleware mounts identical handlers locally |
| **Server Services (`server/`)** | [apiHelper.ts](server/apiHelper.ts), [auth.ts](server/auth.ts), [repository.ts](server/repository.ts), [geminiService.ts](server/geminiService.ts), [http.ts](server/http.ts), [rateLimit.ts](server/rateLimit.ts) | Auth/tenant verification, `Origin` + 64KB + IP/tenant sliding-window rate limits, Firestore/Demo repositories with targeted reads, structured Gemini gateway + TTL cache + deterministic fallback |
| **Shared Domain (`shared/`)** | [profitEngine.ts](shared/domain/profitEngine.ts), [analyticsEngine.ts](shared/domain/analyticsEngine.ts), [contentTemplates.ts](shared/domain/contentTemplates.ts), [constants.ts](shared/domain/constants.ts), [domain.ts](shared/schemas/domain.ts), [api.ts](shared/schemas/api.ts), [demoSeed.ts](shared/data/demoSeed.ts) | Single source of truth for Zod v4 validation, deterministic pricing/margin formulas, offer-matched V2 copy builders, analytics, and demo seed |
| **Cloud & AI** | `@google/genai` (`gemini-3.5-flash-lite` default + transient `503` retry to `gemini-3.5-flash`), Firebase Auth (`@firebase/auth`), Cloud Firestore (`firebase-admin`) | Server-only Gemini calls and per-tenant Cloud Firestore persistence on free tiers |

Further architecture notes and requirement mappings live in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/EVALUATION_MAP.md](docs/EVALUATION_MAP.md).

---

## 4. Security, Authentication, Isolation & Privacy

1. **Zero Client Secret Exposure:** `GEMINI_API_KEY`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` run exclusively inside server functions (`api/` / `server/`). Scanning all `13` built production JS chunks on `https://market-mate-ai-livid.vercel.app/` confirmed **0 leaked server secrets** (`VITE_FIREBASE_*` keys are public client config only).
2. **Firebase Token Verification & Multi-Tenant Isolation:** Protected endpoints require `Authorization: Bearer <Firebase ID Token>` verified via `firebase-admin` (`verifyIdToken(..., true)` with revocation checking) or explicit Demo Mode headers (`X-MarketMate-Mode: demo`). Unauthenticated requests return `401`. Every Firestore document carries `ownerUid`, `FirestoreRepository` queries/validates `ownerUid === this.uid` across products, campaigns, campaign status updates, and redemptions (cross-tenant access returns `404`), deleting products referenced by campaigns is blocked (`409 Conflict` with safe Archive support), duplicate active coupon codes are rejected (`409`), and [firestore.rules](firestore.rules) enforces owner-only access at the database layer.
3. **HTTP Hardening, Rate Limiting & Input Validation:**
   - [vercel.json](vercel.json) enforces `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, immutable 1-year caching on hashed `/assets/*` bundles only, and `Cache-Control: no-store` on `/api/*`.
   - Write requests check `Origin` against `ALLOWED_ORIGINS` (or matching `Host` on same-origin calls), rejecting untrusted browser origins with `403`.
   - [server/rateLimit.ts](server/rateLimit.ts) and [server/apiHelper.ts](server/apiHelper.ts) enforce tenant-aware limits (`auth:<uid>`) for signed-in merchants and **both trusted platform IP (`x-vercel-forwarded-for` / socket address—never trusting client-spoofed `x-forwarded-for`) and `demo:<sessionId>`** in Demo Mode (`429`), blocking quota bypass via rotating session headers.
   - All inputs validate against strict Zod v4 schemas (`SafeIdSchema` prevents path-character injection) with a `64 KB` payload limit (`413`).
4. **Prompt Injection Fencing & Zero-PII Ledger:** Untrusted shop/product text is serialized inside `<MERCHANT_DATA_JSON>`, `<CAMPAIGN_FACTS_JSON>`, and `<PERFORMANCE_DATA_JSON>` delimiters with `<`/`>` escaped and strict system rules prohibiting invented claims or discriminatory targeting. Counter Mode records bill totals and channels without storing customer names, phone numbers, or emails.
5. **Supply Chain:** `npm audit --omit=dev` reports **0 vulnerabilities**.

---

## 5. Efficiency & Resource Utilization

- **Code Splitting, Zod Decoupling & Immutable Caching:** All 6 main pages in [src/App.tsx](src/App.tsx) load lazily via `React.lazy` + `Suspense`, `@firebase/app`, `@firebase/auth`, and `qrcode` Canvas poster export load on demand via dynamic `import()`, and schema-free [constants.ts](shared/domain/constants.ts) removes runtime `zod` from the initial frontend bundle (`411.02 kB` / `126.66 kB` gzip → **`315.57 kB` / `99.89 kB` gzip**, `-23.2%` raw / `-21.1%` gzip). [vercel.json](vercel.json) sets 1-year `immutable` caching strictly on hashed `/assets/*` bundles while keeping HTML and `/api/*` uncached.
- **Targeted Firestore Reads:** [server/repository.ts](server/repository.ts) exposes targeted `getProfile()`, `getProduct(id)`, `getCampaign(id)`, `getCampaigns()`, `getRedemptions()`, and `getRedemptionsByCampaign(id)` methods used by [api/evaluate-offer.ts](api/evaluate-offer.ts) (1 read), [api/content.ts](api/content.ts) (2 reads), [api/optimize.ts](api/optimize.ts) (3 docs + campaign redemptions), [api/campaigns.ts](api/campaigns.ts) (targeted lookup), and [api/redemptions.ts](api/redemptions.ts) (eliminating duplicate full-workspace loads on counter sales).
- **Gemini Resource Lifecycle & Caching:** [server/geminiService.ts](server/geminiService.ts) reuses a cached `GoogleGenAI` client per API key, cancels timed-out upstream calls via `AbortController` (`16s`) while always clearing timers in `finally`, caches only `live` responses in a bounded tenant-scoped `Map` (`200` entries max, `5`-minute TTL) that prunes expired entries before active FIFO eviction, and short-circuits optimization when `redemptions.length === 0`.
- **Lightweight UI & Deterministic Previews:** Margin math runs locally via shared `profitEngine.ts` while typing (without hammering `/api/evaluate-offer` on every keystroke) and re-verifies server-side on save. Analytics derive cleanly via `useMemo` in [WorkspaceContext.tsx](src/context/WorkspaceContext.tsx) and render with minimal semantic CSS/SVG bars ([SimpleBars.tsx](src/components/charts/SimpleBars.tsx)).

---

## 6. Accessibility & Responsive Design

- **WCAG 2.2 AA Palette & Readable Typography:** High-contrast `#020202` text on `#FFFFFF`, `#F7F5F9`, `#C268ED` (purple), `#88D95D` (green), and `#F49738` (orange) surfaces, paired with `Darker Grotesque` (verified computed sizes at `1366×768`: `h1` `30px`, `h2` `24px`, `h3` `20px`, body `17px` at `25.5px` / `1.5` line-height, form labels `15px`).
- **Form Semantics, Keyboard Drawer & Live Route Updates:**
  - [Field.tsx](src/components/ui/Field.tsx) injects `id`, `aria-describedby` (linking hint + error IDs), `aria-invalid`, and `aria-required` directly onto actual `<input>`, `<select>`, and `<textarea>` controls.
  - [AppShell.tsx](src/components/layout/AppShell.tsx) implements skip-to-content links, semantic `<header>`, `<nav aria-label>`, `<main>`, route-change `document.title` updates + polite `aria-live` navigation announcements, `min-h-[46px]` touch targets, `3px` `:focus-visible` outlines, `prefers-reduced-motion` ([src/index.css](src/index.css)), and a mobile modal drawer (`role="dialog"`, `aria-modal="true"`) with `Tab`/`Shift+Tab` focus trapping, `Escape` dismissal, background scroll lock, and trigger focus restoration.
- **Verified Automated Scan Coverage:** `npm run test:a11y` ([tests/e2e/a11yAndResponsive.mjs](tests/e2e/a11yAndResponsive.mjs)) passes **35/35** `@axe-core/playwright` scans (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) across **`320×700`, `375×760`, `768×900`, `1024×768`, and `1366×768`** on onboarding + all 6 routes with **0 violations and 0 horizontal overflow**.

---

## 7. Testing Strategy & Verified Results

| Check | Command | Scope & Verified Result |
|---|---|---|
| **Continuous Integration** | [ci.yml](.github/workflows/ci.yml) | Runs `npm ci`, `typecheck`, `lint`, `vitest run`, `vite build`, and `npm audit --omit=dev` on pushes & PRs to `main` (Node 20 LTS) |
| **Static Types & Lint** | `npm run typecheck && npm run lint` | Strict `tsc` across app, node, and `api/tsconfig.json` + ESLint (`no-explicit-any: error`) — **PASS** (`0` errors, `0` warnings) |
| **Unit & Integration** | `npm run test` | Vitest (**`11` files, `63/63` tests passed**): `profitEngine` (13), `analyticsEngine` (7), `geminiService` mocked SDK/503/abort/cache (6), `auth` mocked Firebase Admin valid/expired/revoked/503 (5), `demoSeed` (3), `schemas` (3), `posterExport` (3), `health` (2), `apiRoutes` Demo IP+session rate limits & `409` integrity (9), `tenantIsolation` mocked Firestore products/campaigns/redemptions, Demo cross-instance isolation & read counts (3), `uiWorkflow` including V2 copy accuracy, Field ARIA & mobile Tab trap (9) |
| **A11y & Responsive** | `npm run test:a1y` | Playwright + `@axe-core/playwright` — **PASS** (`35/35` scans, `0` violations, `0` overflow) |
| **E2E & Production** | `npm run test:e2e` & live `https://market-mate-ai-livid.vercel.app/` checks | Full Chrome closed-loop workflow + PNG poster download (`rose25-poster.png`) + live Vercel 11-route API, live Gemini, signed-in `MY SHOP` Firestore Steps 1–4, cross-user isolation & cleanup — **PASS** |
| **Security Audit** | `npm audit --omit=dev` | **PASS** (`0` vulnerabilities) |

---

## 8. Business Model, Value & Competitor Comparison

- **Target Customers:** Neighborhood cafés, bakeries, cloud/tiffin kitchens, salons, boutiques, repair studios, and Instagram/WhatsApp home-based sellers.
- **Merchant Value:** Prevents margin-negative promotions before launch, turns product prices into ready-to-share local copy and printable counter QR posters, tracks coupon bills without POS hardware, and builds iterative v1→v2 learning loops.
- **Proposed Freemium Hypothesis *(Not Active Billing)*:** Starter Free (1 shop, core catalogue, Profit Check, counter ledger, starter/fallback AI) -> Growth (~₹299–₹499/mo India hypothesis for expanded catalogues, full v1→vN history, higher live AI quota) -> Multi-Outlet (branch-isolated reporting + counter-staff roles).

| Platform | Official Reference | Primary Strength | MarketMate AI’s Distinct Workflow |
|---|---|---|---|
| **Canva Magic Write** | [Canva Help Center](https://www.canva.com/help/using-magic-write/) | Visual design studio and AI text drafting | Ties copy directly to unit-cost margin checks and counter coupon tracking. |
| **Meta Business Suite** | [Meta Business Tools](https://www.facebook.com/business/tools/meta-business-suite) | Facebook/Instagram scheduling, unified inbox & social insights | Works without social account linking and measures walk-in/WhatsApp coupon sales against cost. |
| **Google Business Profile** | [Google Business Help](https://support.google.com/business) | Verified Maps/Search visibility, calls, directions & profile clicks | Checks offer profitability before launch and logs bill-level coupon revenue. |
| **HubSpot Marketing Analytics** | [HubSpot Analytics](https://www.hubspot.com/products/marketing/analytics) | Multi-channel CRM attribution & enterprise marketing analytics | Zero-CRM-overhead studio built for 1–5 person local shops. |

---

## 9. Setup & Deployment Instructions

### Local Development
```bash
npm install
cp .env.example .env.local   # Optional: leave blank for Demo Mode + deterministic fallback
npm run dev                  # Serves SPA + /api/* middleware at http://localhost:5173
```

### Environment Variables ([.env.example](.env.example))
All variables are optional for Demo Mode; configuring `GEMINI_*` and `FIREBASE_*` unlocks Live Gemini + `MY SHOP` Cloud Firestore persistence:

| Variable | Scope | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Server-only | Enables live Gemini copy, suggestions, and optimization (never prefix with `VITE_`). |
| `GEMINI_MODEL` | Server-only | Defaults to `gemini-3.5-flash-lite` (auto-retries `503` onto `gemini-3.5-flash`). |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Server-only | Firebase Admin service account for ID token verification and Firestore writes. |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Client public | Firebase Auth web SDK configuration for Sign In / Create Account. |
| `ALLOWED_ORIGINS` | Server-only | Comma-separated production origin allowlist (e.g., `https://market-mate-ai-livid.vercel.app`). |

### Vercel + Firebase Deployment (Free Tier)
1. In **Firebase Console** (Spark plan): enable **Authentication → Email/Password**, create **Cloud Firestore**, apply [firestore.rules](firestore.rules), and add your `*.vercel.app` domain under **Authentication → Settings → Authorized domains**.
2. Import into **Vercel** (Hobby plan, Vite preset, `npm run build` → `dist/`, [vercel.json](vercel.json) handles SPA rewrites + security headers + immutable `/assets/*` caching + `/api/*` routing) and configure the environment variables above for **Production**. *(Note: [package.json](package.json) pins `"overrides": { "jwks-rsa": "3.2.2" }` for Vercel Node ESM/CJS compatibility with `firebase-admin`.)*
3. Verify `GET https://<your-domain>/api/health` returns `200 OK` with expected capability flags.

---

## 10. Honest Limitations & Future Roadmap

- **Per-Instance Serverless Rate Limiting & AI Cache:** [server/rateLimit.ts](server/rateLimit.ts) and `aiCache` in [server/geminiService.ts](server/geminiService.ts) run in per-container memory so the project stays 100% free with zero Redis/KV billing. Signed-in **`MY SHOP`** workspaces persist durably in `workspaces/{uid}` Cloud Firestore across all instances, and Demo Mode sessions share state across Vercel serverless functions via an isolated `demoSessions/{sessionId}` Firestore collection (`24h` TTL, default-denied to client SDKs) with an in-memory fallback when unconfigured; global rate-limiting can be upgraded cleanly via Vercel WAF or Upstash Redis.
- **Unpaginated Shop Subcollections:** `FirestoreRepository.getWorkspace()` loads all `products`, `campaigns`, and `redemptions` on initial workspace load—fast for typical 1–50 SKU local shops, while targeted API operations (`evaluate-offer`, `content`, `optimize`, `redemptions`) read only needed documents. Cursor pagination would be added before scaling to thousands of historical redemptions per shop.
- **Localization & Billing:** Application UI chrome is English-only (while generated campaign copy respects merchant `preferredLanguage`), and proposed SaaS tiers remain a business-model hypothesis without active merchant billing.
- **Manual Social Sharing:** `wa.me`, clipboard copy, and PNG/QR downloads intentionally keep the merchant in control instead of auto-posting to external social accounts.
- **Roadmap:** Paginated redemption ledger, full UI localization (Hindi/Kannada/Tamil/Marathi), distributed rate-limiting (Upstash/Vercel WAF), and multi-branch staff roles.

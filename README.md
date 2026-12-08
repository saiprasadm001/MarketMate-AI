# MarketMate AI — Profit-Aware Marketing Studio & Coupon Ledger

> Built from scratch for **PromptWars × Arise & Shine — Google AI Builders**.  
> MarketMate AI helps neighborhood cafés, bakeries, salons, local retail shops, and home-based sellers decide **whether a promotional offer actually makes business sense**, create ready-to-share local-language content, track real coupon sales at the counter, and improve the next campaign using recorded results.

---

## 1. The Problem & Solution

### Problem
Small neighborhood businesses often cannot afford marketing agencies and lack time for complex CRMs. Worse, guessing discounts without checking product costs can attract customers while **silently losing money on every order**.

### MarketMate AI’s Closed-Loop Solution
MarketMate connects unit economics directly to marketing execution in four beginner-friendly steps:

1. **Your Shop (`/shop`)** — Store your shop profile, preferred content language, optional slow hours, margin safety floor, and product catalogue with selling prices and unit costs.
2. **Find Buyers & Offers (`/buyers-offers`)** — View explainable target customer groups (`Suggested audience` vs `Observed pattern`), generate 3 distinct campaign ideas, and run any percentage, flat, or bundle offer through the deterministic **Profit Check (*"Safe to Discount?"*)**.
3. **Create Campaign (`/campaigns`)** — Customize platform-ready WhatsApp, Instagram, and Storefront copy, preview and download a **1080×1350 PNG poster with an embedded client-side QR code**, open a pre-filled WhatsApp handoff (`wa.me`), and save the tracked coupon code.
4. **Sales & Improve (`/sales-improve`)** — Record coupon redemptions in seconds via mobile **Counter Mode** (no personal customer data collected), inspect provenance-labelled analytics (`Recorded`, `Estimated`, `Demo`), and run the **Evidence-Based Optimizer** to launch a safer/stronger **v2 campaign** while preserving v1 history.

---

## 2. Core Features & Data Modes

- **Deterministic Profit Engine ([shared/domain/profitEngine.ts](file:///c:/Users/ADI/Documents/MarketMate-AI/shared/domain/profitEngine.ts)):** AI never calculates financial arithmetic. Server and UI share exact calculations for percentage, flat, and itemized/un-itemized bundle offers, minimum basket rules, cost-ratio estimation disclosures, break-even order counts (`"Not possible with this offer"` when contribution ≤ 0), `Healthy` / `Tight margin` / `Loss-making` safety flags, and safer alternatives.
- **Grounded Analytics ([shared/domain/analyticsEngine.ts](file:///c:/Users/ADI/Documents/MarketMate-AI/shared/domain/analyticsEngine.ts)):** Tracks coupon redemptions, gross order revenue, total discounts, estimated product cost, estimated contribution before/after promo spend, average order value, channel split, and guarded ROI. Zero fabricated impressions, reach, opens, or clicks.
- **Data Provenance & Modes:**
  - **`DEMO DATA` (`Try Demo Shop`):** Pre-seeded *Saffron Crumb Bakehouse* workspace (`INR`) isolated in server-side demo sessions—clearly labeled and resettable anytime.
  - **`MY SHOP` (Authenticated Account):** Optional Firebase Authentication + Cloud Firestore workspace strictly isolated by verified `ownerUid`. When Firebase credentials are not configured, the UI honestly states cloud persistence is unavailable instead of faking cloud storage.
  - **`AI: Live Gemini` vs `AI: Built-in Fallback`:** Calls `@google/genai` strictly server-side with Zod validation, prompt data fencing, and a tenant-scoped TTL cache, automatically falling back to deterministic product-grounded templates when `GEMINI_API_KEY` is absent or unavailable.

---

## 3. Tech Stack & Architecture

- **Frontend:** React 19, TypeScript, Vite 6, React Router, Tailwind CSS v4, Lucide icons, `Darker Grotesque` typography, `qrcode` (client-side QR + Canvas PNG export).
- **Serverless API (`api/` + `server/`):** 11 Vercel-compatible Node.js serverless endpoints (`/api/health`, `/api/workspace`, `/api/shop`, `/api/products`, `/api/evaluate-offer`, `/api/suggestions`, `/api/content`, `/api/campaigns`, `/api/redemptions`, `/api/analytics`, `/api/optimize`), keeping within Vercel Hobby's 12-function free tier limit.
- **Validation & Domain:** Zod v4 schemas + shared TypeScript domain engines (`shared/`).
- **AI & Persistence:** `@google/genai` (server-only) + Firebase Auth (`@firebase/app`, `@firebase/auth`) + Cloud Firestore via `firebase-admin` (Spark free tier).
- **Testing & A11y:** Vitest (unit, API integration, Firestore tenant isolation, UI integration), Playwright + `@axe-core/playwright` (multi-viewport WCAG 2.2 AA & full E2E).

See [docs/ARCHITECTURE.md](file:///c:/Users/ADI/Documents/MarketMate-AI/docs/ARCHITECTURE.md) and [docs/EVALUATION_MAP.md](file:///c:/Users/ADI/Documents/MarketMate-AI/docs/EVALUATION_MAP.md) for full details.

---

## 4. Business Model, Value & Competitor Comparison

### Target Customers
- **Local food & beverage:** cafés, bakeries, tiffin kitchens, small restaurants, juice bars, cloud kitchens.
- **Independent retail & services:** salons, boutiques, florists, repair studios, neighborhood retailers.
- **Home-based micro-sellers:** home bakers, gift hampers, Instagram/WhatsApp-first makers.

### How Small Businesses Benefit
- Prevents margin-destroying discounts before launch using real unit-cost math.
- Drafts natural local-language WhatsApp, Instagram, and counter-sign copy in seconds.
- Tracks walk-in and chat coupon sales without expensive POS integrations.
- Turns small batches of recorded redemptions into actionable v2 improvements.

### Proposed Revenue Model *(Business-Model Hypothesis)*
> *Note: The tiers below represent a proposed freemium SaaS hypothesis for validation with local merchants—not validated market pricing. No real billing or payment integration is active in this prototype.*

- **Starter — Free:** 1 shop profile, core product catalogue, deterministic Profit Check, basic coupon ledger, and fallback/starter AI generations.
- **Growth — Proposed Paid Tier (e.g., illustrative ~₹299–₹499/month hypothesis for India):** Larger product catalogues, full v1→vN campaign history, higher live AI generation quotas, and expanded export tools.
- **Multi-Outlet — Proposed Paid Tier:** Multiple branches with strict tenant isolation, counter-staff roles, and cross-outlet reporting.

### Competitor Scope Comparison *(Non-Benchmark)*
> *Existing platforms solve valuable parts of digital marketing and are not one-to-one substitutes. This table compares scope based on official documentation, not performance benchmarks.*

| Platform | Official Reference | Primary Strength | MarketMate AI’s Distinct Workflow |
|---|---|---|---|
| **Canva Magic Write** | [Canva Help Center](https://www.canva.com/help/using-magic-write/) | Visual design studio and AI text drafting | Ties copy directly to unit-cost margin checks and counter coupon tracking. |
| **Meta Business Suite** | [Meta Business Tools](https://www.facebook.com/business/tools/meta-business-suite) | Facebook/Instagram scheduling, unified inbox & social insights | Works without social account linking and measures walk-in/WhatsApp coupon sales against cost. |
| **Google Business Profile** | [Google Business Help](https://support.google.com/business) | Verified Maps/Search visibility, calls, directions & profile clicks | Checks offer profitability before launch and logs bill-level coupon revenue. |
| **HubSpot Marketing Analytics** | [HubSpot Analytics](https://www.hubspot.com/products/marketing/analytics) | Multi-channel CRM attribution & enterprise marketing analytics | Zero-CRM-overhead studio built for 1–5 person local shops. |

### Staged Scalability Path
- **Stage 1 (Current Prototype):** Single-location shops, manual share handoffs (`wa.me`, copy, PNG/QR), counter coupon ledger.
- **Stage 2:** Expanded regional languages, category templates, and staff-only counter mode.
- **Stage 3:** Multi-outlet accounts with per-branch tenant isolation and consolidated reporting.
- **Stage 4:** Optional authorized integrations with POS, WhatsApp Business, or social APIs where merchant demand justifies them.

---

## 5. Local Setup & Verification Commands

### Prerequisites
- Node.js 20+ LTS (`node -v`, `npm -v`)
- Optional for live AI/Cloud: free-tier Gemini API key and Firebase Spark project (Demo Mode + deterministic fallback work with **zero credentials**)

### Installation & Local Run
```bash
npm install
cp .env.example .env.local   # Optional: leave blank for Demo Mode + fallback AI
npm run dev
```
Open `http://localhost:5173` and select **Try Demo Shop**.

### Verification Scripts
```bash
npm run typecheck   # Strict TypeScript check (app + server/tests)
npm run lint        # ESLint (no-explicit-any enforced)
npm run test        # Vitest unit, API integration, tenant isolation, & UI workflow suite
npm run build       # Production Vite bundle (dist/)
npm run test:a11y   # Chrome @axe-core/playwright WCAG 2.2 AA & 320/375/768/1280px responsive check
npm run test:e2e    # Chrome full closed-loop workflow + PNG download + reload persistence
```
*(Run `npm run test:a11y` and `npm run test:e2e` with `npm run dev` running on the matching `TEST_URL`, e.g., `TEST_URL=http://localhost:5173 npm run test:e2e`.)*

---

## 6. Environment Variables (`.env.example`)

All variables in [.env.example](file:///c:/Users/ADI/Documents/MarketMate-AI/.env.example) are optional for local demo evaluation:

| Variable | Scope | Required For | Notes |
|---|---|---|---|
| `GEMINI_API_KEY` | Server-only | Live Gemini AI responses | Never prefix with `VITE_`. Omit to use deterministic fallback. |
| `GEMINI_MODEL` | Server-only | Gemini model selection | Defaults to `gemini-3.5-flash-lite`. |
| `FIREBASE_PROJECT_ID` | Server-only | Authenticated Firestore persistence | Part of Firebase Admin service account. |
| `FIREBASE_CLIENT_EMAIL` | Server-only | Authenticated Firestore persistence | Service account client email. |
| `FIREBASE_PRIVATE_KEY` | Server-only | Authenticated Firestore persistence | Service account private key (`\n`-escaped in single-line env vars). |
| `VITE_FIREBASE_API_KEY` | Client public | Firebase Auth UI | Safe public web SDK config. |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client public | Firebase Auth UI | Safe public web SDK config. |
| `VITE_FIREBASE_PROJECT_ID` | Client public | Firebase Auth UI | Must match `FIREBASE_PROJECT_ID`. |
| `VITE_FIREBASE_APP_ID` | Client public | Firebase Auth UI | Safe public web SDK config. |
| `ALLOWED_ORIGINS` | Server-only | Cross-origin write allowlist | Comma-separated origins (e.g. `https://your-app.vercel.app`). Same-host requests are allowed automatically. |

---

## 7. Vercel Production Deployment & Firebase Setup Guide

### Step A: Configure Firebase (Optional for `MY SHOP` Cloud Accounts — Spark Free Tier)
1. Create a free Firebase project at [Firebase Console](https://console.firebase.google.com/) (keep on **Spark** free plan; no billing required).
2. Enable **Authentication → Sign-in method → Email/Password**.
3. Under **Authentication → Settings → Authorized domains**, add your production Vercel domain (`your-app.vercel.app` and any custom domain).
4. Create a **Cloud Firestore** database in production mode and deploy [firestore.rules](file:///c:/Users/ADI/Documents/MarketMate-AI/firestore.rules) for defense-in-depth owner-only access.
5. Register a Web App in Firebase Project Settings to get the `VITE_FIREBASE_*` values, and generate a Service Account private key under **Project Settings → Service Accounts** for `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`.

### Step B: Deploy to Vercel (Free Hobby Tier)
1. Import this repository into [Vercel](https://vercel.com/) (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
2. [vercel.json](file:///c:/Users/ADI/Documents/MarketMate-AI/vercel.json) automatically configures:
   - SPA fallback rewrites excluding `/api/*` (`/((?!api/).*)` → `/index.html`)
   - 11 serverless endpoints under `api/*.ts` (within Vercel Hobby’s 12-function limit)
   - Production CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `no-store` API caching
3. In **Vercel Project Settings → Environment Variables**, add:
   - `GEMINI_API_KEY` and `GEMINI_MODEL` (optional; for live AI)
   - `FIREBASE_*` and `VITE_FIREBASE_*` (optional; for real `MY SHOP` accounts)
   - `ALLOWED_ORIGINS=https://your-production-domain.vercel.app`
4. Deploy and run the post-deployment checklist below.

### Post-Deployment Verification Checklist
- [ ] `GET https://<your-app>/api/health` returns `200` with expected `capabilities` flags and zero leaked secrets.
- [ ] Direct browser refresh on sub-routes (e.g. `/shop`, `/buyers-offers`) serves `index.html` cleanly without 404.
- [ ] **Demo Mode** loads *Saffron Crumb Bakehouse*, creates a campaign, downloads PNG poster with QR code, logs a redemption, and generates v2.
- [ ] If Firebase is configured: register a test merchant, save a product, reload page to verify Firestore persistence, and verify `401` on unauthenticated `/api/workspace` requests.
- [ ] If Gemini is configured: verify `AI: Live Gemini` badge appears on `/buyers-offers` or `/campaigns`.

---

## 8. Evaluator Demonstration Script (3–5 Minutes)

1. Open the app and click **Try Demo Shop** (observe the persistent `DEMO DATA` badge on *Saffron Crumb Bakehouse*).
2. Open **Step 1: Your Shop** to inspect product selling prices, unit costs, and computed margins (note why *Berry Mascarpone Cheesecake Slice* has a tighter 29.5% margin).
3. Open **Step 2: Find Buyers & Offers**, review the customer group cards (`Observed pattern` vs `Suggested audience`), and click **Generate Ideas** to see 3 distinct margin-checked campaign options.
4. Scroll to **Profit Check (*"Safe to Discount?"*)**, select *Berry Mascarpone Cheesecake Slice*, pick **Flat Off** and enter `80` → observe the **`Loss-making`** alert and **`Not possible with this offer`** break-even warning. Click **Try this** on a safer alternative, then click **Use This Offer in Create Campaign**.
5. In **Step 3: Create Campaign**, customize the coupon code (e.g. `BERRYSAFE`), click **Generate Copy** (`AI: Live Gemini` or `AI: Built-in Fallback`), inspect the WhatsApp/Instagram/Storefront fields and live **QR code** (noting it encodes a pre-filled WhatsApp coupon message), optionally click **Download Poster (PNG + QR)**, and click **Save Campaign**.
6. In **Step 4: Sales & Improve**, log a coupon sale in **Record a Coupon Sale** (`Order total` + channel `WhatsApp`), and observe redemptions, gross sales, and estimated contribution update immediately with `Demo` / `Estimated` provenance badges.
7. Click **Refresh Insights** in **Evidence-Based Next Campaign**, inspect what data shows vs what cannot yet be proven, and click **Create v2** to create a new version without overwriting v1 history.
8. Open **About MarketMate** (`/about`) and [docs/EVALUATION_MAP.md](file:///c:/Users/ADI/Documents/MarketMate-AI/docs/EVALUATION_MAP.md) to review the business model, sourced competitor comparison, architecture, and test evidence.

---

## 9. Known Limitations (Honest Disclosure)

- **Unconfigured External Credentials in Local Verification:** `GEMINI_API_KEY` and Firebase Admin/Client project credentials were not configured during local verification, so live external Gemini API calls and live Cloud Firestore writes have not yet been executed against external cloud projects. All fallback AI paths, schema validations, and mocked `FirestoreRepository` tenant-isolation boundaries are verified by automated tests.
- **Serverless Rate-Limiting Scope:** [server/rateLimit.ts](file:///c:/Users/ADI/Documents/MarketMate-AI/server/rateLimit.ts) enforces sliding-window limits in memory per warm serverless instance (zero external paid services). In multi-instance production on Vercel, pair with Vercel WAF/Firewall or a free-tier distributed store (e.g., Upstash Redis) for global cross-container enforcement.
- **Manual Share Handoffs:** Copying captions, opening `wa.me`, or downloading a PNG/QR poster never claims automatic social publishing—the merchant remains in control of sending/posting.

# MarketMate AI — Architecture & Implementation Plan

> Fresh-build architecture for **MarketMate AI** — Profit-Aware Marketing Studio & Coupon Ledger for small local businesses.

---

## 1. System Overview & Deployment Topology

MarketMate AI uses a single-repository, serverless-friendly web architecture:

- **Frontend SPA (`src/`):** React + TypeScript + Vite + Tailwind CSS + Lucide icons. Static assets are built into `dist/` and served via CDN (e.g., Vercel).
- **Serverless API (`api/` + `server/`):** Node.js + TypeScript HTTP handlers (`api/*.ts`) deployed as serverless functions. During local development (`npm run dev`), a Vite middleware mounts the exact same `api/` handlers so local behavior matches serverless execution without a separate long-running Express server.
- **Shared Domain Logic (`shared/`):** Pure TypeScript modules (`profitEngine.ts`, `analyticsEngine.ts`, Zod schemas, demo seed dataset) imported by both frontend previews and server-side validation/persistence. No profit formula is duplicated.
- **AI Gateway (Server-only):** `@google/genai` runs exclusively inside server functions using `process.env.GEMINI_API_KEY` and `process.env.GEMINI_MODEL`. Every response is constrained to JSON and validated via Zod, with a deterministic non-AI fallback when credentials are missing, rate-limited, or invalid.
- **Persistence & Auth:**
  - **Authenticated Account Mode (`MY SHOP`):** Firebase Authentication + Cloud Firestore (Spark free tier) accessed through `firebase-admin` on the server after verifying the caller's Firebase ID token. Every document is scoped by `ownerUid`.
  - **Demo Mode (`DEMO DATA`):** Clearly labelled, pre-seeded neighborhood bakehouse dataset (*Saffron Crumb Bakehouse*), strictly isolated from authenticated user collections. When Firebase Admin credentials are not configured, real-account mode explicitly reports that cloud persistence is unavailable rather than faking cloud storage.

---

## 2. Responsibilities & Boundaries

| Layer | Directory | Responsibilities | Forbidden |
|---|---|---|---|
| **UI & Pages** | `src/` | Presentation, accessible forms, guided 4-step workflow, client-side PNG/QR poster export, `wa.me` / clipboard handoffs | API keys, raw Firestore admin queries, independent profit math |
| **API Client** | `src/services/` | Typed `fetch` wrappers, Firebase client auth token attachment, request deduplication | Direct Gemini calls, unvalidated response trust |
| **API Routes** | `api/` | HTTP method checks, security headers, rate limiting, auth verification, Zod input validation, safe error mapping | Inline business arithmetic, leaking stack traces or secrets |
| **Server Services** | `server/` | Firebase Admin auth/repository, Gemini prompt builder + TTL cache + deterministic fallback, rate limiter | Trusting client-supplied profit calculations |
| **Shared Domain** | `shared/` | Zod contracts, deterministic profit & break-even engine, analytics aggregator, demo seed data | Browser DOM APIs, server secrets, network calls |

---

## 3. Main Routes & Merchant Journey

The interface keeps a compact 4-step workflow visible across the shell:

1. **`/` (Overview):** Onboarding choice (`Try Demo Shop` vs `Create My Shop`), shop status, one recommended next action, active campaigns, grounded KPI summary, and quick `Record a Sale` action.
2. **`/shop` (Your Shop):** Business profile (name, category, area, currency, preferred language, tone, optional slow hours) and product/service catalogue with selling price, unit cost, and deterministic margin display. *(Requirement 1)*
3. **`/buyers-offers` (Find Buyers & Offers):** Explainable target customer groups (`Suggested audience` vs `Observed pattern`), 3 distinct campaign suggestions, and interactive deterministic **Profit Check** (`Healthy`, `Tight margin`, `Loss-making`, safer alternatives, break-even count). *(Requirements 3, 4, 5)*
4. **`/campaigns` (Create Campaign):** Guided campaign builder, editable platform-specific content (WhatsApp, Instagram, Storefront, poster headline/subline, last-day reminder), coupon code, `wa.me` handoff, clipboard copy, PNG poster + QR download, and campaign persistence. *(Requirement 2, 3, 5)*
5. **`/sales-improve` (Sales & Improve):** Fast mobile counter redemption logger, provenance-labelled analytics (`Recorded`, `Estimated`, `Demo`) with accessible tables + minimal SVG charts, and evidence-based **Campaign Optimizer** that proposes a profit-checked **v2 campaign** without overwriting v1 history. *(Requirements 6, 7)*
6. **`/about` (About MarketMate):** Target customers, proposed freemium revenue hypothesis, merchant benefits, fair source-linked competitor comparison, and 4-stage scalability path. *(Business Requirements 1–5)*

---

## 4. Data Entities & Relationships

All persisted Firestore documents include `schemaVersion: 1` and `ownerUid: string`:

- **`BusinessProfile`**: `id`, `ownerUid`, `name`, `category`, `description`, `area`, `currency`, `preferredLanguage`, `tone`, `slowHoursNote`, `marginFloorPct`, `updatedAt`.
- **`ProductItem`**: `id`, `ownerUid`, `businessId`, `name`, `category`, `sellingPrice`, `unitCost`, `description`, `active`, `updatedAt`.
- **`AudienceSegment`**: `id`, `name`, `fitReason`, `motivation`, `suggestedProductId`, `preferredChannel`, `messageAngle`, `evidenceLabel` (`Suggested audience` | `Observed pattern`).
- **`Campaign`**: `id`, `ownerUid`, `businessId`, `version`, `parentCampaignId?`, `name`, `goal`, `productId`, `productName`, `targetSegmentName`, `channel`, `timingNote`, `offer` (`OfferSpec` + server-computed `ProfitEvaluation`), `couponCode`, `promoSpend`, `validityDays`, `status` (`draft` | `active` | `completed`), `content` (`CampaignContent`), `overrideReason?`, `createdAt`.
- **`CouponRedemption`**: `id`, `ownerUid`, `businessId`, `campaignId`, `couponCode`, `orderAmount`, `discountApplied`, `estimatedProductCost`, `estimatedContribution`, `channel` (`WhatsApp` | `Instagram` | `Walk-In` | `Other`), `note?`, `recordedAt`.

---

## 5. Authentication & Authorization Model

- **Demo Mode:** Operates purely on an isolated `demo` workspace context (`X-MarketMate-Mode: demo` or `/api/demo/*` session-scoped state). Demo writes never touch real user Firestore collections.
- **Authenticated Mode:** Client signs in via Firebase Auth and attaches `Authorization: Bearer <Firebase ID Token>`. Server verifies token via `firebase-admin` `auth().verifyIdToken(token)` and extracts `uid`.
- **Owner-Level Isolation:** Every repository read/update/delete queries or verifies `doc.ownerUid === uid`. Cross-tenant IDs return `403`/`404` without leaking existence or internal details.
- **Firestore Security Rules (`firestore.rules`):** Default deny-all for direct client access when server API handles persistence, or strict `request.auth.uid == resource.data.ownerUid` defence-in-depth.
- **Rate Limiting Scope:** `server/rateLimit.ts` enforces sliding-window limits in-memory per warm serverless function instance (free, zero external accounts). Authenticated callers are keyed by `auth:<uid>`, while Demo Mode enforces **both** trusted platform IP (`x-vercel-forwarded-for` / Node socket address—never trusting client-spoofed `x-forwarded-for`) and `demo:<sessionId>`. In multi-instance production on Vercel, pair with Vercel WAF/Firewall rules or an optional free-tier distributed store (e.g., Upstash Redis) for global cross-container enforcement.

---

## 6. Gemini Request/Response Flow & Fallback Strategy

1. Validate request payload with Zod and verify caller identity/rate limit.
2. Build a concise system + data-isolated prompt (user text enclosed as untrusted data fields; rules forbid inventing prices, stock, testimonials, or guarantees).
3. Check in-memory bounded TTL cache keyed by `(scopeUid, endpoint, normalizedInputHash)` — tenant-isolated so Merchant A never receives Merchant B's cached copy.
4. If `GEMINI_API_KEY` is present, reuse a cached `GoogleGenAI` client (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`, with transient `503` overload retry onto `gemini-3.5-flash`), request JSON output matching a strict response schema, and enforce a `16s` timeout using `AbortController` with timer cleanup.
5. Parse and validate JSON output with Zod. If missing key, timeout, error, or invalid schema, invoke the deterministic rule-based fallback generator (without caching transient fallbacks; `setCached` prunes expired entries before active FIFO eviction).
6. Re-run any proposed offers through `shared/domain/profitEngine.ts` before returning.
7. Return payload tagged with `aiSource: 'live' | 'fallback'` so the UI accurately labels the source.

---

## 7. Deterministic Profit & Analytics Flow

- **Single/Basket Offer Math:**
  - Percentage: `discount = min(qualifyingAmount * (pct / 100), maxDiscountCap?)` (subject to `minBasketValue`).
  - Flat: `discount = min(flatAmount, qualifyingAmount)` (subject to `minBasketValue`).
  - Bundle/Combo: `bundlePrice` vs `sum(included item costs)` (explicitly labelling estimated add-on cost if unpriced).
  - `netCollected = round2(qualifyingAmount - discount)`
  - `contribution = round2(netCollected - totalProductCost)`
  - `marginPct = netCollected > 0 ? round2((contribution / netCollected) * 100) : null`
- **Safety Classification (using configurable `marginFloorPct`, default `20%`):**
  - `Loss-making`: `contribution <= 0`
  - `Tight margin`: `contribution > 0 && marginPct < marginFloorPct`
  - `Healthy`: `contribution > 0 && marginPct >= marginFloorPct`
- **Break-Even:** If `contribution > 0 && promoSpend > 0`, `Math.ceil(promoSpend / contribution)`. If `contribution <= 0`, return `breakEvenPossible: false` (displayed as `"Not possible with this offer"`).
- **Analytics Provenance:**
  - `Recorded`: redemptions count, gross order value, discounts applied, promo spend, channel split.
  - `Estimated`: product cost ratio applied to multi-item orders, contribution before/after promo spend, ROI (only when `promoSpend > 0` and redemptions > 0).
  - `Demo`: persistent badge whenever viewing seeded demo records.

---

## 8. Requirement-to-Implementation Mapping

| Req # | Requirement | Screen / Route | API / Domain | Verification |
|---|---|---|---|---|
| 1 | Business profile & catalogue | `/shop` | `api/shop`, `api/products`, `profitEngine` | Unit + API integration + E2E |
| 2 | Social captions & promo content | `/campaigns` | `api/content`, `geminiService`, PNG/QR export | API integration + fallback test + E2E |
| 3 | Campaign suggestions | `/buyers-offers` | `api/suggestions`, `geminiService` | API integration + fallback test + E2E |
| 4 | Potential customer groups | `/buyers-offers` | `api/suggestions`, segment mapper | Unit + API integration + E2E |
| 5 | Profit-safe offers & discounts | `/buyers-offers`, `/campaigns` | `shared/domain/profitEngine.ts` | Unit tests (all edge cases) + E2E |
| 6 | Marketing performance analytics | `/sales-improve`, `/` | `api/analytics`, `analyticsEngine.ts` | Unit + API integration + E2E |
| 7 | Evidence-based improvements (v2) | `/sales-improve` | `api/optimize`, `api/campaigns` | API integration + E2E |

---

## 9. Environment Variables & Deployment

Required only for live AI / real-account persistence (Demo Mode + deterministic fallback work with zero config):
- `GEMINI_API_KEY` (server-only)
- `GEMINI_MODEL` (default `gemini-3.5-flash-lite`)
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (server-only)
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` (client public config)
- `ALLOWED_ORIGINS` (server-only comma-separated production origin allowlist)

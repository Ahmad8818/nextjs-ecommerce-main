# CLAUDE.md — Production E-Commerce Upgrade

> Governing document for upgrading this Next.js 14 + Prisma/MongoDB store from ~70% to a
> production-grade, secure, scalable e-commerce platform. **This file is the single source of
> truth for architecture rules, phase status, decisions, and migration risks. Keep it updated
> after every significant change. Never delete historical decisions.**

---

## 1. Project Overview

An existing, functional e-commerce app (Next.js 14 App Router, TypeScript, Prisma + MongoDB,
Stripe, Clerk, React Query, Tailwind, Zustand, MUI/Radix/Lucide). The upgrade preserves working
functionality, refactors unsafe architecture, and implements the missing production features:
real local + Google auth backed by our own DB, a full order/payment/checkout domain, product
variants + inventory, deals, delivery charges, a complete admin operations panel, Cloudinary-only
media, and hardening for high concurrency.

**Do NOT rebuild from scratch. Audit → preserve → refactor → implement → integrate → test → document.**

Out of scope (do not build): Reviews, Ratings, Wishlist, Coupons, Tax/VAT, Cash on Delivery,
multi-currency conversion.

---

## 2. Architecture Rules

- Keep the stack: **Next.js 14 App Router + Prisma + MongoDB**. Do NOT migrate to Mongoose.
- Layering for non-trivial endpoints: `route handler → validation (zod) → service → db access`.
  Keep thin routes; put business logic in `lib/services/*`. Do not over-engineer trivial CRUD.
- **MongoDB is the source of truth** for users, profiles, addresses, roles, orders, settings.
  Clerk is used ONLY as a Google OAuth provider (Phase 1), never as the app's authz layer.
- Separate flows visually and logically: Browse ≠ Product ≠ Cart ≠ Checkout ≠ Payment ≠
  Confirmation ≠ Order History ≠ Tracking ≠ Account ≠ Admin. Never merge them into one page.
- Reuse working code. Before replacing a feature ask: is it broken / unsafe / does the new
  requirement force a change / can it be enhanced instead?

## 3. Technology Rules

- Server state → React Query (`@tanstack/react-query` v5). Client-only state (cart, UI, filters)
  → Zustand / local state. Do not duplicate server data across unrelated global stores.
- Validation → **zod** on every mutating endpoint. Shared schemas in `lib/validations/*`.
- Auth crypto → **bcryptjs** (password hashing, pure-JS, Windows-safe) + **jose** (JWT in
  edge-compatible middleware, httpOnly cookie sessions).
- Email → **nodemailer** (OTP, password reset).
- Remove obsolete/duplicate deps as their usages are eliminated: `@aws-sdk/client-s3`,
  `react-query` (v3, keep only `@tanstack/react-query`), legacy `@material-ui/*` (migrate to `@mui/*`),
  `material-ui-search-bar`, `react-paginate` (replaced by infinite loading). Do not add a new lib
  when an existing one already covers the need (carousel = embla; charts = recharts; motion = CSS/tailwindcss-animate).

## 4. Database Rules

- All schema changes must be **migration-safe for existing MongoDB documents**: every field added
  to an existing model (`Product`, `Category`, `Billboard`, `Order`, `OrderItem`, `Size`) must be
  optional (`?`) or have `@default(...)`, otherwise Prisma reads of legacy docs fail.
- Snapshot order data at purchase time; never reconstruct historical orders from live `Product`.
- Add indexes for real query patterns (see Phase 5 list). Use compound indexes where queries need them.
- Prefer strong data ownership. Embedded JSON is acceptable for immutable snapshots (shipping
  address, variant info) but not for entities that must be queried/updated independently.

## 5. Authentication Rules

- Two providers, one source of truth (our DB): **LOCAL** (email+password) and **GOOGLE** (via Clerk OAuth).
- Local signup → create pending user → hashed 6-digit OTP (expiry, single-use, attempt limit,
  resend cooldown, rate limit) → verify → `emailVerified=true` → issue app session (JWT httpOnly cookie).
- Passwords hashed with bcryptjs. Never store plaintext. Password change verifies current password
  server-side (no email step). Forgot-password uses a secure single-use, expiring reset token/OTP;
  invalidate sessions on reset where appropriate.
- Google: Clerk OAuth → verify identity server-side → find/create local `User` (authProvider=GOOGLE,
  clerkUserId set) → issue our app session. The rest of the app authenticates against our session.
- Roles: `USER`, `ADMIN` only. Multiple admins allowed. Role changes validated server-side.

## 6. Security Rules

- Every API route must answer: public? auth required? admin required? owned by current user?
  Enforce **server-side**. Frontend hiding is never a security boundary.
- Admin authorization = authenticated user **AND** `role === ADMIN`, checked server-side on every
  admin endpoint (helper: `requireAdmin()`), never via Clerk `unsafeMetadata`.
- Never trust the client for: product price, final price, discount, delivery charge, grand total,
  stock, payment status, order status, role. Client sends identifiers + intent only.
- Validate all payloads (zod). Consistent HTTP status codes + error shape (`{ error, details? }`).
- Validate uploads (MIME, size, extension). Cloudinary secrets are server-only. Rate-limit sensitive
  mutations (OTP, login, reset, checkout). Guard against IDOR, role escalation, price/stock/payment
  tampering, duplicate orders/webhooks.

## 7. UX Rules

- Polished commercial feel: clear hierarchy, strong typography, consistent spacing, subtle shadows,
  clean borders, reusable patterns. Avoid gradient/shadow/glassmorphism/animation overuse.
- Every async section has loading (skeleton) / empty / error+retry states. No blank white space.
- Fully responsive (mobile, tablet, desktop, large). Admin tables scroll horizontally, don't break.
- Accessibility: keyboard nav, focus states, ARIA labels, form labels, contrast, reduced-motion.
- Motion is fast, smooth, purposeful, accessible (CSS/tailwindcss-animate; embla for sliders).

## 8. Cloudinary Rules

- Cloudinary ONLY for all media (products, billboards, categories, payment proofs, profiles, deals).
- Server-side uploads only; secrets never exposed to client. Store both `secureUrl` and `publicId`
  so images can be deleted/replaced. Use transformations for thumbnails/cards/hero/proofs.
- S3 fully removed (dep, env, hardcoded URLs, fallback logic).

## 9. Payment Rules

- Methods: **Stripe, JazzCash, Easypaisa, Bank Transfer** (NO COD). Methods are admin-managed data,
  never hardcoded in client. Checkout shows only enabled methods; disabling hides instantly.
- Manual methods (JazzCash/Easypaisa/Bank): show configured details; customer must provide payer
  name + payer phone/account (required), reference + receipt image (optional). Never auto-verify —
  admin verifies. Receipt image → Cloudinary.
- Stripe: order created (payment pending) → Checkout Session with **server-calculated totals** →
  webhook is the authoritative confirmation (verify signature, idempotent). Never trust success URL.

## 10. Order Rules

- Every order belongs to a user; customer order APIs filter by `currentUser.id`. Admin sees all
  only after `requireAdmin()`.
- Immutable purchase snapshot (totals, currency, address, customer, per-item price/qty/variant/image).
- Human-readable unique order number: `ORD-YYYYMMDD-NNNN`.
- Status state machine (no arbitrary transitions) + timeline history (status, message, changedBy, at).
  Customer may cancel only in `PENDING`/`PAYMENT_PENDING`. Returns only from eligible statuses.
- Idempotency for order creation, Stripe session creation, webhook processing, stock deduction.

## 11. Performance Rules

- Design for thousands of concurrent users. Bounded queries, indexes, projections, no N+1.
- Infinite loading (cursor/page API internally) for product grids and order lists. Never load the
  full catalog / all orders / unbounded notifications.
- Debounced search (~300–400ms), backend-indexed, limited suggestions. No API call per keystroke.
- Cloudinary CDN + optimized images (no layout shift). Query caching + invalidation after mutations.
- Rate limiting, request dedup/cancellation of stale requests, idempotency.

---

## Architecture Assessment (Audit — Phase 1, baseline)

Current stack (package.json): Next 14.0.3, React 18, TS 5, Prisma 5.6 + MongoDB, Stripe 14.9,
Clerk 4.29, `@tanstack/react-query` 5.8 **and** legacy `react-query` 3.39, Zustand 4.4,
`@mui/*` 5 **and** legacy `@material-ui/*` 4, embla-carousel, recharts, react-paginate, cloudinary 2.10,
`@aws-sdk/client-s3` (to remove). No bcrypt / jwt / nodemailer / zod yet.

Current Prisma models: `Product` (title, description, imageURLs[], category, categoryId, price,
finalPrice?, discount?, featured, productSizes[]), `Category` (billboard, billboardId, category,
categorySizes[]), `Billboard` (billboard title, imageURL), `Size`, `ProductSize`, `CategorySize`,
`OrderItem` (orderId, productId, productName), `Order` (orderItems, isPaid, phone, address).
**No `User` model.**

Confirmed problems / risks:
- **Privilege escalation:** admin gate = Clerk `user.unsafeMetadata.isAdmin` (client-writable) in
  `app/(admin)/admin/layout.tsx`; user CRUD via `clerkClient` in `app/api/clerk/users/*`.
- **IDOR:** `GET /api/orders` returns all orders to any authenticated user (no `userId` filter).
- **Price manipulation + wrong currency:** `app/api/checkout/route.ts` uses client `product.price`,
  hardcodes `"USD"`, creates order with no user/totals/status, and jumps cart→Stripe (no checkout page).
- **Missing admin gate:** `POST /api/product`, `/api/billboards`, `/api/categories` only check
  "logged in"; `POST /api/sizes` has NO auth at all.
- **Webhook:** verifies signature but not idempotent; only `checkout.session.completed`. Env
  `STRIPE_WEBHOOK_SECRET` is a wrong `pk_test_...` value → verification currently fails.
- **Inconsistent errors:** several routes return HTTP 200 with `{ error, status }` in the body.
- **Catalog gaps:** no variants/SKU/stock; `Category` depends on billboard; `Billboard` has title,
  no `categoryId`; no slug/active/sortOrder/category image.
- **Storefront gaps:** cart keyed by `id+size` only; fetches full catalog + client-filters featured;
  `react-paginate` instead of infinite loading; navbar uses Clerk `UserButton` (no Account/Orders/Logout).
- **Media:** `lib/cloudinary.ts` upload/delete work but store only `secure_url` (no `publicId`);
  S3 lingers as hardcoded fallback in billboard components + `@aws-sdk/client-s3` dep + env comment.

Good foundations to preserve: Cloudinary lib + product/billboard upload paths; Prisma singleton
(`lib/db.ts`); React Query provider; Stripe lib; embla carousel; recharts; Radix/Tailwind UI kit.

---

## PHASES (exactly 5 — do not add more)

### PHASE 1 — Foundation, Database, Authentication & Security  🔄 IN PROGRESS
Objectives: audit; create CLAUDE.md; establish architecture; replace Clerk-first auth with local
JWT auth + Google-via-Clerk sync; User & Address models; OTP verification + Nodemailer; password
reset & change; logout; role system + server-side admin authorization; security middleware &
validation; Cloudinary foundation (publicId+secureUrl); remove S3; update Prisma schema (migration-
safe) with data-preservation strategy; centralized config; PKR currency config; API error architecture.

Exit criteria: existing app still runs; local auth works; Google auth works; MongoDB holds app users;
admin authz is server-side; Cloudinary works; S3 removed; migration complete; no critical auth/security regression.

### PHASE 2 — Catalog, Variants, Inventory, Hero, Category, Deals & Storefront UX  ⬜ NOT STARTED
Objectives: product variant architecture (size/color/SKU/price/stock); inventory (stock/reserved/
threshold) + low/out-of-stock; stock reservation foundation; category redesign (image, independent
of billboard); billboard redesign (image + category + active + sortOrder, no title) + hero slider
(embla) linking to `/shop/<category>`; deals domain (product/category/store; %/fixed/BXGY) + home
deals section + `/deals` page; product card redesign; product page variant UX (disable invalid combos);
infinite loading; debounced search + suggestions; footer; responsive storefront polish.

Exit criteria: admin manages variants; variant-level price/stock; valid combos selectable, invalid
disabled; hero works; billboard→category nav works; categories independent of billboards; deals
manageable and applied server-side; professional responsive storefront; infinite loading correct;
search not per-keystroke.

### PHASE 3 — Checkout, Delivery, Payments, Orders & Customer Account  ⬜ NOT STARTED
Objectives: internal checkout page; saved + one-time addresses; delivery charge engine; PKR totals;
server-side pricing; stock validation + reservation; Stripe checkout + authoritative webhook;
JazzCash/Easypaisa/Bank manual flow + payment proof + verification; order creation + order number +
ownership; order history (infinite) + detail + tracking + timeline; customer cancellation rules;
return/refund requests; account area (profile, personal info, addresses, orders, tracking, security);
order navbar shortcut; transaction/idempotency protection.

Exit criteria: full checkout journey; backend-calculated delivery; client cannot manipulate price;
variant stock validated; Stripe confirmed via webhook; manual payments require payer name+phone,
receipt optional; admin verifies manual payments; customers see only their orders; tracking works;
cancellation follows status rules; return/refund workflow works.

### PHASE 4 — Complete Admin Operations & Management System  ⬜ NOT STARTED
Objectives: operations dashboard (revenue, orders, customers, products sold, pending orders/payments,
low/out-of-stock) + charts + top-selling/recent/low-stock/pending sections; admin notifications (bell,
types, read/unread/mark-all, entity links, no dupes); order management + payment verification; payment
method management (CRUD + enable/disable/reorder); delivery charge management; user management + admin
role management (server-validated); size management (safe deletes); product/variant/inventory/category/
billboard/deal management; contact management (consumed by footer/contact); currency management;
settings hub (tabbed/sidebar sections); audit-safe CRUD (confirm destructive, soft-disable referenced).

Exit criteria: admin operates the store without dev intervention; orders fully manageable; manual
payments verifiable; delivery + payment methods + hero + deals + inventory configurable; notifications
useful; settings centralized.

### PHASE 5 — Hardening, Performance, Testing & Production Readiness  ⬜ NOT STARTED
Objectives: full API/security/authorization audit; DB indexes; query optimization; infinite-loading &
search optimization; Cloudinary optimization; Stripe webhook & payment idempotency; order-creation
safety; stock concurrency protection; error/loading/empty states; accessibility; responsive QA;
unit tests (where valuable) + integration tests for critical business flows + e2e for critical
customer/admin journeys; build validation; lint/type checks; production env validation; documentation;
deployment readiness.

Final exit criteria: `npm run build` succeeds; TypeScript passes; lint passes; critical user journeys
work; critical security cases pass; no obvious production-breaking errors.

---

## Current Phase: **PHASE 1 — Foundation, Database, Authentication & Security**

### Completed
- [x] Full repository audit (stack, schema, routes, auth, security, media) — see Architecture Assessment.
- [x] Created `CLAUDE.md` with rules + exactly 5 phases.

### In Progress
- [ ] Redesign Prisma schema (migration-safe): User, Address, VerificationToken, ProductVariant,
      Deal, Payment, OrderStatusHistory, DeliveryCharge, PaymentMethod, Notification, ReturnRequest,
      StoreSettings; expand Order/OrderItem/Category/Billboard; enums.

### Remaining (Phase 1)
- [ ] Foundation libs: `lib/currency.ts`, `lib/api-response.ts`, `lib/rate-limit.ts`, `lib/auth/*`
      (password, jwt session, otp, mailer), `lib/authz.ts` (`getCurrentUser`, `requireAdmin`).
- [ ] Local auth API: signup, verify-otp, resend-otp, login, logout, forgot-password, reset-password,
      change-password. Google-via-Clerk sync endpoint. Session cookie + middleware.
- [ ] Add Cloudinary `publicId` storage + folder expansion; remove S3 (dep, env, fallback URLs).
- [ ] Server-side admin authorization on all existing admin endpoints; replace `unsafeMetadata` gate.
- [ ] Centralized site/currency config (PKR / ₨). Consistent API error architecture.
- [ ] Data migration/backfill notes for legacy Product/Order/Category/Billboard records.
- [ ] Add deps: bcryptjs, jose, nodemailer, zod (+ types). Remove `@aws-sdk/client-s3`.
- [ ] Verify existing app still runs (`prisma generate`, typecheck, build).

---

## Important Architectural Decisions
- **AD-1:** Keep Prisma + MongoDB (no Mongoose). MongoDB is the source of truth; Clerk = Google OAuth only.
- **AD-2:** App sessions = JWT (jose) in httpOnly cookies; middleware validates for protected areas.
  Passwords = bcryptjs (Windows-safe). This replaces Clerk as the app's authz layer.
- **AD-3:** Schema evolves additively; new fields on existing models are optional/defaulted to keep
  legacy documents readable. `Order.userId` is `String?` at DB level (legacy orders have none) but
  always set for new orders and enforced in application logic.
- **AD-4:** Product keeps base `price`/`finalPrice` for backward compatibility; `ProductVariant`
  holds authoritative per-variant price/stock/SKU. Simple products get a default variant during backfill.
- **AD-5:** Currency is centralized (StoreSettings + `lib/currency.ts`), default PKR / ₨. No `$`/`USD`
  in business logic or reusable components. No tax anywhere.

## Known Migration Risks
- **MR-1:** Legacy `Order` docs lack userId/orderNumber/totals/status. Mitigation: userId optional;
  new required-ish fields defaulted; backfill script assigns orderNumber + status to legacy orders,
  or purge test orders (test Stripe data). Decision pending; document outcome here.
- **MR-2:** `Category.billboard`/`billboardId` deprecated → made optional; billboard↔category link
  moves onto `Billboard.categoryId`. Old categories keep stale fields until backfilled with image/slug.
- **MR-3:** `Billboard.billboard` (title) deprecated → optional; requires `categoryId` for new hero slides.
- **MR-4:** Cloudinary images stored historically as URL-only; new schema adds `publicId`. Old records
  keep null publicId (delete falls back to URL parsing in `lib/cloudinary.ts`).
- **MR-5:** `STRIPE_WEBHOOK_SECRET` in env is invalid (a `pk_test_...` value). Must be replaced with a
  real `whsec_...` secret before Stripe confirmation works.

## Testing Status
- Baseline: not yet validated in this session. Next: `npx prisma validate` + `npx prisma generate`
  after schema change, then `npm run build` / typecheck. Record results here per phase.

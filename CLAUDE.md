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

### PHASE 1 — Foundation, Database, Authentication & Security  ✅ CODE COMPLETE (runtime/env validation pending)
Objectives: audit; create CLAUDE.md; establish architecture; replace Clerk-first auth with local
JWT auth + Google-via-Clerk sync; User & Address models; OTP verification + Nodemailer; password
reset & change; logout; role system + server-side admin authorization; security middleware &
validation; Cloudinary foundation (publicId+secureUrl); remove S3; update Prisma schema (migration-
safe) with data-preservation strategy; centralized config; PKR currency config; API error architecture.

Exit criteria: existing app still runs; local auth works; Google auth works; MongoDB holds app users;
admin authz is server-side; Cloudinary works; S3 removed; migration complete; no critical auth/security regression.

### PHASE 2 — Catalog, Variants, Inventory, Hero, Category, Deals & Storefront UX  🔄 IN PROGRESS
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

### PHASE 3 — Checkout, Delivery, Payments, Orders & Customer Account  🔄 IN PROGRESS (code complete; manual journey runtime-verified; Stripe path pending MR-5)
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

### PHASE 4 — Complete Admin Operations & Management System  ✅ CODE COMPLETE + RUNTIME-VERIFIED (Chunks 1–5 done)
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

### PHASE 5 — Hardening, Performance, Testing & Production Readiness  🔄 IN PROGRESS
Objectives: full API/security/authorization audit; DB indexes; query optimization; infinite-loading &
search optimization; Cloudinary optimization; Stripe webhook & payment idempotency; order-creation
safety; stock concurrency protection; error/loading/empty states; accessibility; responsive QA;
unit tests (where valuable) + integration tests for critical business flows + e2e for critical
customer/admin journeys; build validation; lint/type checks; production env validation; documentation;
deployment readiness.

Final exit criteria: `npm run build` succeeds; TypeScript passes; lint passes; critical user journeys
work; critical security cases pass; no obvious production-breaking errors.

---

## Current Phase: **PHASE 5 — Hardening, Performance, Testing & Production Readiness**
> (Phases 1–4 are code-complete and build-verified. Phase 4 — the full admin operations panel (order mgmt +
> payment verification, notifications, payment-method/delivery/settings config, users/roles, size/inventory/
> returns admin, and the operations dashboard) — is now complete and runtime-verified end-to-end against live
> Atlas across all 5 chunks. The manual checkout journey + customer account area are runtime-verified (Phase 3).
> Remaining cross-phase items are user-blocked: MR-5 (real `whsec_` for Stripe auto-confirm), MR-1 (legacy
> `Order` backfill), and auth flows against live SMTP. Active focus moves to Phase 5.)

### Completed
- [x] Full repository audit (stack, schema, routes, auth, security, media) — see Architecture Assessment.
- [x] Created `CLAUDE.md` with rules + exactly 5 phases.
- [x] **Prisma schema fully redesigned, migration-safe** (`prisma/schema.prisma`): enums (Role, AuthProvider,
      VerificationPurpose, OrderStatus, PaymentStatus, PaymentMethodType, DealType, DealTargetType,
      NotificationType, ReturnStatus); models User, Address, VerificationToken, Product(+variants/slug/
      active/sortOrder), ProductVariant, Category(+image/slug/active), Billboard(+categoryId/active),
      Deal, Order(+production fields), OrderItem(+snapshot, productId optional), OrderStatusHistory,
      Payment, PaymentMethod, DeliveryCharge, ReturnRequest, Notification, StoreSettings. Every new field
      on a pre-existing model is optional/defaulted; `Product.imagePublicIds[]` parallels `imageURLs[]`.
- [x] Foundation libs: `lib/currency.ts` (PKR/₨ + `formatCurrency`), `lib/api-response.ts`
      (`ok`/`badRequest`/`unauthorized`/`forbidden`/`fromZod`/… — `{ error, details? }`), `lib/rate-limit.ts`
      (in-memory fixed window, es5-safe), `lib/authz.ts` (`getCurrentUser`/`isAdmin`/`requireUser`/`requireAdmin`
      with tokenVersion invalidation), `lib/auth/*` (password=bcryptjs, session=jose httpOnly cookie,
      otp/token, mailer=nodemailer w/ dev console fallback), `lib/services/auth-service.ts`
      (`issueOtp`/`consumeOtp`/`canResend`/`toPublicUser`/`initialRole`), `lib/validations/auth.ts` (zod).
- [x] Local auth API (`app/api/auth/*`): signup, verify-otp, resend-otp, login, logout, forgot-password,
      reset-password, change-password, me. Hashed single-use expiring OTP; rate-limited; generic responses
      (no user enumeration); session bumped on reset/change.
- [x] Google-via-Clerk sync endpoint (`app/api/auth/google-sync`): reads Clerk identity **server-side**
      (`currentUser()`), links/creates local `User` (authProvider, clerkUserId), issues our app session.
- [x] Cloudinary foundation (`lib/cloudinary.ts`): stores `secureUrl`+`publicId`, folder types, MIME/size
      validation, `uploadImage`/`deleteByPublicId` (+ legacy URL-parse fallback for null-publicId docs).
- [x] **S3 fully removed**: `@aws-sdk/client-s3` uninstalled; hardcoded `baseUrl` removed from billboard
      components; README updated to Cloudinary.
- [x] **Server-side admin authorization** on every admin/mutation endpoint via `requireAdmin()`
      (product, product/edit, product/[id], billboards(+edit), categories(+edit), sizes, graph, orders,
      clerk/users(+[id])). Admin layout uses `getCurrentUser()`+`isAdmin()`, not Clerk `unsafeMetadata`.
      Fixed `/api/orders` IDOR (admin-gated), unauthenticated `POST /api/sizes`, and HTTP-200-error-body bugs.
- [x] Deps added & used: bcryptjs, jose, nodemailer, zod.
- [x] **Client auth foundation & UI**: `hooks/use-auth.ts` (`useAuth` via `/api/auth/me` React Query +
      `useLogout`), `components/auth/google-session-bridge.tsx` (Clerk→app session exchange),
      `components/auth/{auth-shell,google-button,account-menu}.tsx`, `lib/api-error.ts`; auth pages under
      `app/(auth)/`: login, signup, verify, forgot-password, reset-password, sso-callback. Navbar now uses
      session-driven `AccountMenu` (Account/Orders/Logout, avatar) instead of Clerk `UserButton`; `nav-item`
      Admin link gated on our role.
- [x] Verified: `npx tsc --noEmit` clean; `npm run build` succeeds (all routes incl. auth pages compile).

### In Progress
- [ ] Live validation of auth flows against a real MongoDB + SMTP (signup→OTP→verify, login, Google sync,
      forgot/reset, change-password). Code complete; not yet exercised end-to-end in this session.

### Remaining (Phase 1)
- [ ] Sync new indexes to Atlas: run `npx prisma db push` (schema adds many `@@index`; scalar-list/optional
      fields need no data migration). Confirm `prisma generate` on deploy.
- [ ] Legacy data decision (MR-1): backfill `orderNumber`/status/totals on old `Order` docs, or purge test
      orders. Document outcome here.
- [ ] Seed/confirm first ADMIN (`initialRole()` promotes emails in the admin allowlist env; verify config).

### Deferred (intentionally, to later phases — not Phase 1 gaps)
- Customer-scoped order APIs, address APIs, and the account area (`/account/*`) → **Phase 3**.
- Full db.User admin user-management UI replacing legacy `clerk/users` routes (kept but gated) → **Phase 4**.
- Vestigial Clerk `sign-in`/`sign-up` pages remain but are no longer linked; remove during Phase 4 cleanup.

---

## Phase 2 Progress Log

### Completed (Chunks 1–4 — data model, services, storefront consumers, admin catalog UI)
- [x] **Catalog data model + services.** `ProductVariant` (size/color/sku/price/stock/reserved/threshold/
      active) is authoritative for price & stock; `lib/services/product-service.ts` (`listProducts` cursor
      pagination + minPrice/maxPrice/featured/dealsOnly/q/sort/category filters, `getProductDetail`,
      `getRelatedProducts`, `searchSuggestions`, `normalizeProduct`, `slugify`), `lib/services/pricing.ts`
      (variant normalization, `computeEffectivePrice`, `summarizePricing`, `aggregateStock`,
      `buildDealBadges`), `lib/services/deal-service.ts` (`getLiveDeals`, `dealsForProduct`, `splitDeals`,
      `isDealLive`), `lib/services/catalog-service.ts` (`listCategories`/`listBillboards`). See AD-8/AD-9/AD-10.
- [x] **Catalog validation** (`lib/validations/catalog.ts`): `productListQuerySchema`, `PRODUCT_SORTS`,
      product/variant/category/billboard/deal create+update schemas (zod v4).
- [x] **Catalog API** (server-authoritative, `requireAdmin` on mutations, `{error,details?}` shape):
      `/api/product(+/[id],/edit/[id],/category/[id])`, `/api/categories(+/edit/[id])`,
      `/api/billboards(+/edit/[id])`, `/api/deals(+/[id])`, `/api/search`. GET routes reuse services (AD-10).
- [x] **Storefront consumers migrated** to the new model & PKR pricing: home (`page.tsx`, service-direct SSR
      + hero slider + categories + deals + featured), shop sidebar (categories-only, no full-catalog load),
      URL-driven price filter & sort, product page + variant-selection `Info` (invalid/out-of-stock combos
      disabled, legacy sizes display-only), cart (`CartLine` model, PKR line totals), navbar search
      (debounced 350ms ≥2 chars suggestions), footer. `api/checkout` neutralized to 501; `/checkout` is an
      auth-gated Phase-2 stub. Deleted dead `app/utils/filteredData.tsx`.
- [x] Verified: `npx tsc --noEmit` clean; `npm run build` succeeds (all Phase 2 routes compile).
- [x] **Chunk 4 — Admin catalog UI** (the new model is now fully manageable without dev intervention):
      • **Product variant editor** — shared `app/(admin)/admin/products/_components/variant-editor.tsx`
        (rows: size[from category sizes]/colour/SKU/price/stock/low-stock/active + pure `serializeVariants`/
        `validateVariants`/`rowsFromVariants` helpers mirroring server `variantInputSchema`). Rewrote
        `add-product.tsx` (drops legacy size-picker; empty variant list ⇒ simple product, AD-9) and the product
        **edit** flow: `edit-product.tsx` (React-Query load of `GET /api/product/edit/[id]` + loading/error+retry),
        `edit-form.tsx` (prefills variants, tracks `removeImagePublicIds` + new `files`, sends JSON `requestData`
        per `productUpdateSchema` — fixes the old broken `name`/`image` FormData contract; legacy null-publicId
        images are display-only per MR-4). `table-products.tsx` → `useInfiniteQuery(scope=admin)` with PKR pricing,
        stock/active/featured chips + "Load more".
      • **Category form** (`new-categorie.tsx`) — name + Cloudinary image + active + sortOrder; **billboard field
        removed** (categories are billboard-independent). Multipart `file` + `data` JSON; create/edit via
        `useParams().categoryId`. `table-categories.tsx` → Image/Name/Status/Sort/Date (dropped billboard column,
        off react-paginate).
      • **Billboard form** (`new-billboard.tsx`) — Cloudinary image + **category select (`categoryId`)** + active +
        sortOrder; **title field removed**. Multipart `file` + `data` JSON; create/edit via `useParams().id`.
        `table-billboards.tsx` → Image/Links-to(category name)/Status/Sort/Date (dropped title, off react-paginate).
      • **Deals admin (new)** — `app/(admin)/admin/deals/{page,new/page,edit/[id]/page}.tsx`, `table-deals.tsx`
        (GET `/api/deals?all=true`; live/scheduled/expired/disabled/used-up status chips, PKR/percent/BXGY value
        rendering) and `new-deal.tsx` (type PERCENTAGE/FIXED/BUY_X_GET_Y, targetType PRODUCT/CATEGORY/STORE with
        bounded product[≤100]/category multi-select, datetime-local window, usage limit, optional banner image;
        client validation mirrors `dealCreateSchema` refines). Added a **Deals** link to the admin sidebar
        (`app/(admin)/_components/nav-item.tsx`).
      • Verified: `npx tsc --noEmit` clean; `npm run build` succeeds (46/46 pages; `/admin/deals(+/new,/edit/[id])`
        registered). Not yet runtime-exercised against a live DB.

### In Progress
- [ ] Nothing actively in progress for admin catalog UI — Chunk 4 code-complete & build-verified.

### Remaining (Phase 2, after Chunk 4)
- [x] Storefront runtime-verified (2026-08-24, live Atlas + dev server, one seeded product): `/`, `/shop`,
      `/deals` all render 200 with no error overlay; product cards show PKR pricing (₨ 2,500); hero slider +
      Top Category + Featured sections render; `/api/search` returns product+category suggestions;
      `/api/product` returns the `{items,nextCursor,hasMore}` infinite-loading contract with full AD-8/AD-9
      pricing+variant-stock payload. **Fixed a test-data bug:** the seed used a `picsum.photos` image which
      `next/image` rejects (host not in `next.config.js`) → crashed `/shop`; `next.config.js` correctly
      allowlists `res.cloudinary.com`+`img.clerk.com` (the real hosts), so the seed was switched to a
      Cloudinary URL (`scripts/seed-test-product.mjs`). Not a production bug.
- [x] Minor: the previously-noted "setState during render" React warning in `components/store/product-grid.tsx`
      / `components/ui/product-card.tsx` is **resolved** — audited in Phase 5 Chunk D: `product-card.tsx` holds no
      React state at all (click → `router.push`, image fade via `onLoad` DOM class toggle), and `product-grid.tsx`
      does its work in `useEffect` (IntersectionObserver). No setState-in-render pattern remains in either file.

---

## Phase 3 Progress Log

### Completed (Chunk 1–3 — server domain: checkout, delivery, payments, orders, account APIs)
- [x] **Schema:** added migration-safe `Order.idempotencyKey String?` + `@@index([idempotencyKey])` for
      app-level order-creation idempotency (pushed to Atlas; legacy docs unaffected).
- [x] **Validation** (`lib/validations/checkout.ts`): address (create/update), cart line, region,
      `checkoutPreviewSchema`, `checkoutCreateSchema` (superRefine: addressId XOR one-time address; requires
      paymentMethodId + idempotencyKey; optional payer fields), `paymentProofSchema`, `cancelOrderSchema`,
      `returnRequestSchema`, `profileUpdateSchema`, `orderListQuerySchema` (cursor/limit/status). Client sends
      identifiers + intent ONLY — never prices (Security Rules).
- [x] **Services** (`lib/services/`):
      • `delivery-service.ts` — `resolveDeliveryCharge({country,city})` precedence country+city → country →
        global default → none; case-insensitive; reads active `DeliveryCharge` rows.
      • `checkout-service.ts` — `priceCart(items)` server-authoritative (reuses `normalizeProduct` + live deals
        so prices match storefront exactly; synthetic `default-` variants carry `realVariantId:null` → no stock
        row, AD-9), `quoteCheckout(items,region)` = priceCart + delivery (subtotal + delivery, NO TAX).
      • `address-service.ts` — all userId-scoped (IDOR guard); first address auto-default; delete promotes
        another default.
      • `notification-service.ts` — `createNotification` dedupes on unread (type,entityId); best-effort.
      • `order-service.ts` — TRANSITIONS state machine + `canTransition`/`customerCanCancel`(PENDING/
        PAYMENT_PENDING)/`customerCanReturn`(DELIVERED); `generateOrderNumber`=`ORD-YYYYMMDD-NNNN`
        (count+collision-retry); `createOrder` (idempotencyKey reuse; server pricing; **atomic stock
        reservation** re-checked under tx; immutable snapshot of items+totals+address+customer; PENDING +
        Payment PENDING + initial history); `transitionOrder` (validated; commits stock on PAYMENT_VERIFIED /
        releases on CANCELLED/PAYMENT_FAILED; sets `isPaid`); `cancelOrderAsCustomer`; `requestReturn`
        (DELIVERED-only, one per order, creates ReturnRequest[status REQUESTED] + →RETURN_REQUESTED); queries
        `listUserOrders`(cursor)/`getUserOrder`/`getUserOrderByNumber`/`getOrderForAdmin`.
      • `payment-service.ts` — `PublicPaymentMethod` strips gateway creds (paymentId/merchantId);
        `listEnabledPaymentMethods`/`getEnabledPaymentMethod`; `createStripeCheckoutSession` (HOSTED Checkout,
        server totals in PKR minor units, delivery line, success/cancel URLs, metadata.orderId, stores
        stripeSessionId → AD-11); `submitPaymentProof` (ownership, non-Stripe only, Payment SUBMITTED +
        →PAYMENT_PENDING); `verifyManualPayment`/`rejectManualPayment` (admin, Phase 4 wiring).
- [x] **APIs** (all `{error,details?}` shape, correct codes): `POST /api/checkout/preview` (requireUser,
      server quote), `POST /api/checkout` (requireUser, rate-limited 10/min, resolves address saved|one-time,
      enabled payment method, manual→payer required, `createOrder`, Stripe→hosted session redirectUrl,
      manual→PENDING; NEW_ORDER/PAYMENT_PENDING notifications), `GET /api/payment-methods` (public, sanitized),
      `GET|POST /api/account/addresses` + `PUT|PATCH|DELETE /api/account/addresses/[id]`,
      `GET /api/account/orders` (cursor list), `GET /api/account/orders/[id]` (detail, ownership→404),
      `POST /api/account/orders/[id]/cancel`, `POST /api/account/orders/[id]/return`,
      `PUT /api/account/profile`, `POST /api/orders/[id]/payment-proof` (multipart; optional receipt →
      Cloudinary `payments` folder via assertValidImage+uploadImage).
- [x] **Stripe webhook rewrite** (`app/api/webhook/route.ts`): verifies signature; **idempotent** (skips
      already-PAID orders); `checkout.session.completed`→Payment PAID + `transitionOrder` PAYMENT_VERIFIED
      (commits stock) + PAYMENT_VERIFIED notification; `checkout.session.expired`→PAYMENT_FAILED (releases
      stock) when still awaiting payment; 500 on handler error so Stripe retries. Fixes old `orderdId` typo +
      non-idempotent legacy handler.
- [x] **Seed** (`prisma/seed.mjs`, `npm run seed`): idempotent — 4 payment methods (Stripe/Bank/JazzCash/
      Easypaisa; gateway creds blank) + 2 delivery charges (Pakistan default ₨250, Karachi ₨150). Ran against
      Atlas successfully so checkout is exercisable. Full admin CRUD for these is Phase 4.
- [x] Verified: `prisma generate` + `prisma db push` (idempotencyKey index synced); `npm run seed` ran;
      `npx tsc --noEmit` clean; `npm run build` succeeds (all Phase 3 routes registered). Not yet
      runtime-exercised end-to-end (needs a live checkout + real `whsec_` — see MR-5).

### In Progress
- [ ] Nothing actively in progress — Phase 3 UI (Chunk 4) code-complete, build-verified, **and the manual
      (non-Stripe) checkout journey + full customer account area are now runtime-verified end-to-end against
      live Atlas + the dev server** (see the runtime-validation entry below). Only two items remain: Stripe
      auto-confirm (blocked by MR-5, needs a real `whsec_`) and the legacy `Order` backfill decision (MR-1).

### Completed (Chunk 4 — Phase 3 UI: checkout flow, order confirmation, customer account)
- [x] **Checkout page** (`app/(routes)/checkout/`): `page.tsx` (Suspense + Footer, bg-neutral-50) →
      `_components/checkout-client.tsx` orchestrator (auth-gate → `/login?redirect=/checkout`; reads cart;
      stable idempotency key per cart-signature via `keyRef`; POSTs `/api/checkout/preview` for the
      **server-authoritative** quote — Subtotal/Discount/Delivery/Total — and `/api/checkout` to place;
      Stripe→`window.location.href = redirectUrl`, manual→`/checkout/success?order=<orderNumber>`; toasts on
      `?canceled`). `_components/address-step.tsx` (saved-address picker + one-time address form, emits
      normalized `AddressSelection`; server re-validates). `_components/payment-step.tsx` (renders only enabled
      methods from `GET /api/payment-methods`; manual methods collect payer name/phone/reference; Stripe shows
      redirect note). Client sends identifiers + intent ONLY — never prices.
- [x] **Order confirmation** (`app/(routes)/checkout/success/`): `page.tsx` (Suspense + Footer) →
      `_components/success-client.tsx` (reads `?order=<orderNumber>`, fetches
      `GET /api/account/orders/by-number/[number]`, clears the local cart once the order loads, renders
      order number + `StatusBadge` + itemized summary/totals; **manual + payment PENDING ⇒ inline
      `PaymentProofForm`**; Stripe ⇒ "confirming payment" notice; links to order detail + shop).
- [x] **Customer account area** (`app/(routes)/account/`): `_components/account-shell.tsx` (client auth-gate +
      responsive section sidebar Profile/Addresses/Orders/Security), server `layout.tsx` (+Footer). Pages:
      `page.tsx` (profile: name/phone via `PUT /api/account/profile`, email read-only), `security/page.tsx`
      (change password via `POST /api/auth/change-password`; Google-only accounts nudged to forgot-password),
      `addresses/page.tsx` (full CRUD + set-default over `/api/account/addresses(+/[id])`, inline `AddressForm`,
      loading/empty/error states), `orders/page.tsx` (**infinite** list via `useInfiniteQuery` on
      `/api/account/orders`, StatusBadge + PKR totals + "Load more" + empty state), `orders/[id]/page.tsx`
      (detail: items snapshot, totals, shipping snapshot, payment info + receipt link, `OrderTimeline`,
      customer **cancel** [PENDING/PAYMENT_PENDING] + **return** [DELIVERED] inline forms, manual-payment
      `PaymentProofForm` when still pending).
- [x] **Shared order/payment UI primitives**: `components/orders/{types.ts,status-badge.tsx,order-timeline.tsx}`
      (client `ClientOrder`/`ClientPayment`/… shapes mirroring the Prisma order models exactly + `statusLabel`;
      per-status colour map; oldest→newest vertical timeline) and `components/checkout/payment-proof-form.tsx`
      (multipart payer name/phone required + reference/receipt optional → `POST /api/orders/[id]/payment-proof`).
- [x] Navbar Orders shortcut confirmed (existing `account-menu.tsx` links My Account/My Orders; Admin role-gated).
      Removed dead `?success`/`?canceled` cart-page handling from `cart/_components/summary.tsx` (superseded by
      `/checkout/success` + `/checkout?canceled=1`); `Summary` still routes to `/checkout` after the auth check.
- [x] Verified: `npx tsc --noEmit` clean; `npm run build` succeeds — `/checkout`, `/checkout/success`,
      `/account`, `/account/{addresses,orders,orders/[id],security}` all registered.

### Completed (Chunk 5 — bug fix + end-to-end runtime validation, 2026-08-24)
- [x] **Bug fix — duplicate saved address on idempotent checkout replay** (`app/api/checkout/route.ts`):
      the route persisted a one-time `saveAddress` address via `createAddress` **before** `createOrder`'s
      idempotency short-circuit, so a double-submit (same `idempotencyKey`) created a second identical
      `Address`. Fixed: address resolution no longer saves eagerly — it records `saveOneTimeAddress`, and
      the `createAddress` call is **deferred until after `createOrder` returns**, guarded by `!order.reused`.
      The NEW_ORDER and manual PAYMENT_PENDING admin notifications are likewise guarded by `!order.reused`
      (they were relying on notification-dedup alone). `npx tsc --noEmit` clean.
- [x] **Runtime validation — manual checkout journey + account area** (live Atlas, dev server on :3000,
      test user `phase3.tester@example.com`; one seeded Category+Product+variant via
      `scripts/seed-test-product.mjs`). All verified through page-context `fetch` (real httpOnly session):
      • **Pricing/quote:** `POST /api/checkout/preview` returns server-authoritative Subtotal + Karachi
        delivery ₨150 + Total, **NO tax**; `GET /api/payment-methods` sanitized (no gateway creds).
      • **Order placement (Bank Transfer / manual):** creates immutable snapshot, `ORD-YYYYMMDD-NNNN`,
        reserves stock; **idempotent replay returns the SAME order — no double-reservation, and (post-fix)
        NO duplicate saved address** (address count stayed at 2, not 3, across a real submit+replay).
      • **Retrieval:** list / by-number / detail endpoints 200 with correct snapshot data.
      • **Confirmation:** `/checkout/success` renders order + totals + `StatusBadge`, auto-clears cart once;
        payment-proof submit → PENDING→PAYMENT_PENDING, Payment SUBMITTED, payer details persisted.
      • **Order detail:** items/timeline/shipping/payment/actions render; customer **cancel** →
        CANCELLED, reserved stock released, timeline appended.
      • **Address CRUD:** create (via `saveAddress`), update (PUT 200), set-default (PATCH 200, default
        correctly swaps), delete (200); **IDOR guard**: foreign/nonexistent id → 404 (no leak).
      • **Security (change-password):** wrong current pw → 400; success → 200 with the **current device
        staying logged in** (session re-issued with bumped `tokenVersion`); OLD-pw login → 401; NEW-pw
        login → 200 (tokenVersion invalidation confirmed). Reverted to documented credentials afterward.
- [x] Test data left in Atlas (intentionally, for Phase 4 admin runtime testing): test user + seeded
      product/variant (stock restored to 50, reserved 0) + cancelled test orders `ORD-20260823-0001/0002`.

### Remaining (Phase 3, after UI)
- [ ] MR-5: replace `STRIPE_WEBHOOK_SECRET` (currently a `pk_test_…`) with a real `whsec_…`; run Stripe CLI
      `listen` to verify the webhook end-to-end (payment→PAYMENT_VERIFIED→stock committed).
- [ ] MR-1: legacy `Order` backfill decision (orderNumber/status/totals) or purge test orders — document here.
- [ ] Runtime (remaining): **Stripe** checkout path end-to-end (hosted session → webhook → PAYMENT_VERIFIED →
      stock committed) — blocked by MR-5. The manual journey (login→address→cart→checkout→proof→cancel, incl.
      idempotency + stock reserve/release) is ✅ verified above; the DELIVERED-only **return** flow
      (request → admin approve → refund, with ReturnRequest.status sync) is ✅ verified in Phase 4 Chunk 1.

---

## Phase 4 Progress Log

### Audit (2026-08-24) — what EXISTS vs what's MISSING for a full admin ops panel
**Exists & works:** admin auth gate (`requireAdmin`/`getCurrentUser`/`isAdmin`, MongoDB role = source of truth);
Product/Category/Billboard/Deal admin CRUD (Phase 2 Chunk 4); a basic dashboard at `/admin/page.tsx`
(order-count + product-count cards + monthly-revenue bar chart via `GET /api/graph`); the **order domain layer
is fully built** (`order-service`: `TRANSITIONS` state machine, `canTransition`, `transitionOrder` w/ atomic
stock commit/release, `getOrderForAdmin`; `payment-service`: `verifyManualPayment`/`rejectManualPayment`;
`inventory-service`: `setVariantStock`) — but only reachable via the Stripe webhook, NOT over admin HTTP;
notification **emit** path (`createNotification`, deduped) fired from checkout+webhook; `delivery-service.resolveDeliveryCharge`
(read-only); `payment-service.listEnabledPaymentMethods` (public read). Rich Prisma schema already covers every
admin entity (Notification, PaymentMethod, DeliveryCharge, StoreSettings, ReturnRequest, Payment, Order enums).

**Missing / to build (Phase 4 targets):**
1. **Order management UI + API** — admin order **detail** page + list rebuilt on *production* fields (current
   `/admin/orders` table shows legacy `isPaid/phone/address`, react-paginate, no status/verify). Need HTTP
   routes wiring `getOrderForAdmin`, `transitionOrder`, `verifyManualPayment`, `rejectManualPayment`, and an
   admin cursor/status-filtered order list. **Unblocks Phase 3's return-flow runtime test (admin→DELIVERED).**
2. **Notifications bell** — service reads (`listNotifications`/`unreadCount`/`markRead`/`markAllRead`) + `/api/notifications*` + bell UI in admin Navbar. (Only emit exists today.)
3. **Payment-method CRUD** — service+API (POST/PUT/DELETE/toggle/reorder, Cloudinary logo/QR) + `/admin/payment-methods`. Nothing writes `db.paymentMethod` yet (only seed).
4. **Delivery-charge CRUD** — service+API + `/admin/delivery`. Nothing writes `db.deliveryCharge` yet (only seed).
5. **Store settings hub** — `StoreSettings` model is entirely unused; build get/update singleton service + API + tabbed settings page (store info, currency, contact). Implement the referenced-but-missing `getStoreCurrency()` and wire `lib/currency.ts` to it.
6. **User/role management** — migrate off legacy Clerk `clerk/users` to `db.User` role management (promote/demote ADMIN, server-validated; guard last-admin / self-demote). Nav "Manage Users" currently reads Clerk `unsafeMetadata`.
7. **Size edit/delete** — `PUT`/`DELETE /api/sizes/[id]` (safe delete: block/soft-disable if referenced) + wire the dead edit/delete icons in `table-sizes.tsx`.
8. **Returns admin** — list + approve/reject/refund wiring `transitionOrder` (RETURN_APPROVED/REJECTED/REFUNDED) + `ReturnRequest` status; no admin route/UI today.
9. **Inventory admin** — expose `setVariantStock` via API + low/out-of-stock view; emit LOW_STOCK/OUT_OF_STOCK notifications.
10. **Dashboard upgrade + nav cleanup** — real KPIs (revenue, orders, customers, products sold, pending orders/payments, low/out-of-stock) + top-selling/recent/low-stock/pending sections; add nav links (Notifications/Payment Methods/Delivery/Returns/Settings), remove the dead `/admin/dashboard` stub, fix hardcoded `create-button.tsx`.

### Planned chunks (dependency order)
- **Chunk 1 — Order management + payment verification** (operational core; unblocks Phase 3 return flow). ✅ DONE
- **Chunk 2 — Notifications (bell + read APIs).** ✅ DONE
- **Chunk 3 — Store ops config: Payment Methods CRUD + Delivery CRUD + Settings hub (currency/contact/store).** ✅ DONE
- **Chunk 4 — Users/roles (db.User) + Size edit/delete + Inventory admin + Returns admin.** ✅ DONE
- **Chunk 5 — Dashboard upgrade + nav cleanup + audit-safe CRUD polish (confirm destructive, soft-disable referenced).** ✅ DONE

### Completed (Chunk 1 — Order management + payment verification, 2026-08-24)
- [x] **Admin order APIs** (thin routes → services; `requireAdmin` on every one; `{error,details?}` shape):
      `GET /api/admin/orders` (cursor list; `status`/`paymentStatus`/`q` filters — q spans orderNumber +
      customerName/email/phone, case-insensitive), `GET /api/admin/orders/[id]` (detail + `allowedTransitions`
      via `nextTransitions`), `PATCH /api/admin/orders/[id]` (validated `transitionOrder`; 409 on illegal move),
      `POST /api/admin/orders/[id]/payment` (`verify`/`reject`). All `export const dynamic = "force-dynamic"`.
- [x] **Validation** `lib/validations/admin.ts`: `adminOrderListQuerySchema`, `orderTransitionSchema`,
      `paymentActionSchema` (superRefine: reject requires a reason).
- [x] **Service additions:** `order-service.nextTransitions` (drives the UI's valid-next-status list) +
      `listAllOrders` (admin cursor pagination). `payment-service.verifyManualPayment`/`rejectManualPayment`
      hardened with guards: reject STRIPE (auto-confirmed via webhook), missing payment, and already
      VERIFIED/PAID (409).
- [x] **Return-status sync fix (`transitionOrder`):** added `RETURN_STATUS_SYNC` so entering
      RETURN_APPROVED/RETURN_REJECTED/REFUNDED updates the parallel `ReturnRequest.status`
      (APPROVED/REJECTED/REFUNDED) in the SAME transaction — previously the order moved but the ReturnRequest
      stayed REQUESTED (stale for the Returns admin + Return card). One-off `scripts/reconcile-returns.mjs`
      backfilled the single pre-fix record (ORD-…0003 → REFUNDED).
- [x] **Admin UI:** rebuilt `app/(admin)/admin/orders/_components/table-orders.tsx` (was legacy MUI +
      react-paginate showing isPaid/phone/address) → debounced search (350ms) + status/payment `<select>`
      filters + `useInfiniteQuery` → `/api/admin/orders`, PKR totals, colored payment chips + `StatusBadge`,
      row→detail, "Load more". New `app/(admin)/admin/orders/[id]/page.tsx` + `_components/order-detail.tsx`
      (items snapshot, totals, timeline, shipping snapshot, payment card w/ proof image, **Verify/Reject**
      buttons, **Update-status** select driven by `allowedTransitions`, Return card). Widened both page
      containers off the legacy `w-3/4`.
- [x] **Runtime-verified end-to-end** (live Atlas + dev server; test user promoted to ADMIN via
      `scripts/promote-admin.mjs`; helpers `scripts/check-order.mjs`, `scripts/recent-orders.mjs`):
      order list renders (6 orders, PKR, all 15 status / 7 payment filter options, badges); detail page
      renders fully; **Verify payment (UI)** → PAYMENT_VERIFIED + **stock committed** (variant 50→49,
      reserved→0); full state-machine advance PAYMENT_VERIFIED→…→DELIVERED (each step exposes exactly the
      valid next statuses); **illegal transition rejected** (DELIVERED→SHIPPED = 409); **Reject payment**
      validation (no reason = 400) + guard (already-verified = 409) + happy path (fresh order → PAYMENT_FAILED
      + payment REJECTED + **stock released** + reason in timeline); **customer return** (DELIVERED→RETURN_REQUESTED,
      duplicate = 409) → admin Return card + RETURN_APPROVED/RETURN_REJECTED options → **transition UI**
      (select+submit) RETURN_APPROVED→REFUNDED (terminal); **ReturnRequest.status auto-sync proven live**
      (ORD-…0004 order RETURN_APPROVED ⇒ return APPROVED). `npx tsc --noEmit` clean.
- [x] This **unblocks Phase 3's return-flow runtime test** (needed an admin→DELIVERED transition) — now ✅ done.

### Completed (Chunk 2 — Notifications bell + read APIs, 2026-08-24)
- [x] **Service reads/mutations** (`lib/services/notification-service.ts`, added after the existing deduped
      `createNotification` emit): `listNotifications` (cursor pagination, newest-first `createdAt desc, id desc`,
      `limit+1` has-more probe, optional `unreadOnly`), `unreadNotificationCount` (cheap `count where read:false`),
      `markNotificationRead(id)` (idempotent `updateMany where {id, read:false}` — safe no-op if missing/already
      read), `markAllNotificationsRead` (returns count). Notification model is **global** (no userId) — shared
      across all admins, matching the emit design.
- [x] **Validation** (`lib/validations/admin.ts`): `notificationListQuerySchema` (cursor, limit ≤50 default 15,
      `unreadOnly` = literal "true"), `notificationReadSchema` (superRefine: requires `id` OR `all:true`).
- [x] **APIs** (all `requireAdmin`-gated, `{error,details?}` shape, `export const dynamic="force-dynamic"`):
      `GET /api/notifications` (list + `unreadCount` via `Promise.all`), `GET /api/notifications/unread-count`
      (badge poll, count only), `POST /api/notifications/mark-read` (branch `all` → markAll else `id` → markOne;
      returns fresh `unreadCount`).
- [x] **Bell UI** (`app/(admin)/_components/notification-bell.tsx`, wired into `_components/Navbar.tsx` between
      `CreateButton` and `AccountMenu`): lucide `Bell` + red unread badge (99+ cap); React-Query poll of
      `/unread-count` (`refetchInterval: 30s`); dropdown fetches the list **lazily** (`enabled: open`); per-type
      icon+accent (NEW_ORDER/PAYMENT_*/LOW_STOCK/OUT_OF_STOCK/ORDER_CANCELLED/RETURN_REQUESTED); dep-free relative
      `timeAgo`; click item → mark-read + navigate to `link`; "Mark all read"; loading/error+retry/empty states;
      account-menu dropdown pattern (open state + ref + mousedown click-outside).
- [x] **Runtime-verified end-to-end** (live Atlas + dev server, admin session): all three endpoints 200; bell
      rendered "Notifications, 10 unread" with "10" badge; dropdown listed 10 items (titles, relative times
      21m/23m/35m/1h, PKR messages, `/admin/orders` links, `hasMore:true`); **single click** → mark-read
      (10→9) + navigated to link; **Mark all read** → count 0, badge cleared, `unreadOnly=true` returns 0;
      **empty body → 400** "Validation failed"; **idempotent re-mark** of a read id → 200 no-op. `npx tsc
      --noEmit` clean; `npm run build` succeeds (`/api/notifications(+/mark-read,+/unread-count)` registered).

### Completed (Chunk 3 — Store ops config: Payment Methods + Delivery + Settings, 2026-08-24)
- [x] **Validation** (`lib/validations/store.ts`): `storeSettingsUpdateSchema` (storeName, description, 3-letter
      `currencyCode`→uppercase, currencySymbol, supportEmail, storePhone, whatsapp, address, supportHours, `social`
      as `z.record(z.string(), z.string())` — **zod v4 needs both args**; `optionalTrimmed()` helper normalises
      ""→null); `PAYMENT_METHOD_TYPES` + `paymentMethodCreateSchema`/`paymentMethodUpdateSchema` (all-optional +
      `removeLogo`/`removeQr`) + `paymentMethodReorderSchema`; `deliveryChargeCreate/UpdateSchema`.
- [x] **Services:** `settings-service.ts` (singleton keyed `"singleton"`, lazy `upsert` so a fresh install always
      has defaults; `getStoreSettings`/`updateStoreSettings`/`getPublicStoreSettings`; **implemented the
      referenced-but-missing `getStoreCurrency()`** → reads currency from `StoreSettings`, falls back to
      `lib/currency.CURRENCY`, server-only). `payment-service` admin section: `AdminPaymentMethod` shape (adds
      `enabled`+publicIds+timestamps but **still strips gateway creds** `paymentId`/`merchantId`),
      `listAllPaymentMethods`/`getPaymentMethodForAdmin`/`create`/`update` (Cloudinary replace + old-asset cleanup,
      honors removeLogo/removeQr)/`delete` (Cloudinary cleanup; **no in-use guard needed** — orders snapshot the
      payment *type* immutably, never reference the config row by id)/`setPaymentMethodEnabled`/`reorderPaymentMethods`
      (tx, index→sortOrder). `delivery-service` admin section: `listDeliveryCharges`/`create`/`update`/`delete`
      (tx clears other defaults when one is set default; 404 via `CheckoutError`).
- [x] **HTTP upload helper** (`lib/http-upload.ts`): `parseMultipart(req, imageKeys[], folder)` — routes may only
      export handlers, and services must not parse FormData, so this bridges: multipart→`data` JSON + validated
      Cloudinary uploads per key; plain JSON→null file refs. Reused by both payment-method routes.
- [x] **APIs** (`requireAdmin` on all mutations, `{error,details?}`, `dynamic="force-dynamic"`):
      `GET|PUT /api/settings` (GET public via `getPublicStoreSettings`; PUT JSON or multipart logo replace to
      `profiles` folder + old-asset cleanup + `removeLogo`), `GET|POST /api/admin/payment-methods`,
      `GET|PATCH|DELETE /api/admin/payment-methods/[id]`, `POST /api/admin/payment-methods/reorder`,
      `GET|POST /api/admin/delivery`, `PATCH|DELETE /api/admin/delivery/[id]`.
- [x] **Admin UIs** (native `<select>`/`<textarea>`/checkboxes — no Label/Switch/Select primitives exist; plain
      `<img>` thumbnails to avoid remote-host image config): **Delivery** (`/admin/delivery` + `delivery-manager.tsx`
      — inline add/edit form + table, PKR charge, default/active chips, edit-in-place+cancel, confirm delete);
      **Payment Methods** (`/admin/payment-methods` manager table — logo thumb, type, account, enable/disable
      toggle, up/down reorder, edit/delete-with-confirm; `+/new`, `+/edit/[id]` sharing `payment-method-form.tsx`
      — type select, STRIPE hides account/QR with an env-keys note, logo+QR upload w/ remove checkboxes, load+retry
      on edit); **Settings** (`/admin/settings` replaced the vestigial Clerk `UserProfile` stub with a tabbed
      `settings-form.tsx` — Store/Currency/Contact/Social, logo upload+remove, social record built from 5 platforms).
      Added **Payment Methods** + **Delivery** links to the admin sidebar (`nav-item.tsx`, after Deals).
- [x] **Runtime-verified end-to-end** (live Atlas + dev server, admin session): all three pages render with seeded
      data (2 delivery rules PKR ₨250 default / ₨150 Karachi; 4 payment methods Stripe/Bank/JazzCash/Easypaisa).
      **Delivery** create(201)→update(200 charge+active)→delete(200). **Payment methods** create(201, **no secrets in
      response**)→detail(200, key list confirms NO paymentId/merchantId)→toggle(200)→delete(200)→reorder(200).
      **Settings** PUT round-trip (200) persists description/social/supportEmail then restores; tab switch shows only
      that tab's fields. All 11 sidebar links present in order. `npx tsc --noEmit` clean; `npm run build` succeeds
      (`/admin/{delivery,payment-methods,payment-methods/new,payment-methods/edit/[id],settings}` +
      `/api/settings`, `/api/admin/payment-methods(+/[id],+/reorder)`, `/api/admin/delivery(+/[id])` all registered).

### Completed (Chunk 4 — Users/roles + Size edit/delete + Inventory admin + Returns admin, 2026-08-24)
- [x] **4a — Users/roles migrated off Clerk to `db.User`** (closes the top audit item — the client-writable
      `unsafeMetadata` privilege-escalation vector). `lib/services/user-service.ts`: `publicSelect` (NEVER exposes
      `passwordHash`/`tokenVersion`; includes `_count` orders/addresses), `listUsers` (cursor pagination, `q`
      email/name, `role` filter), `getUserForAdmin`, `countAdmins`, `setUserRole(actingId,targetId,nextRole)` with
      server-side guards: **self-demote blocked** (400) and **last-admin blocked** (`countAdmins()<=1` → 400). No
      tokenVersion bump needed — `getCurrentUser()` reads role LIVE per request, so a demotion takes effect
      immediately. Users are **never hard-deleted** (orders/addresses/returns reference `userId`).
      `lib/validations/admin.ts`: `adminUserListQuerySchema`, `userRoleUpdateSchema`. APIs `GET /api/admin/users`,
      `GET|PATCH /api/admin/users/[id]`. UI `app/(admin)/admin/users/_components/user-table.tsx` rebuilt off Clerk
      (`useInfiniteQuery` + debounced search + role filter + promote/demote with confirm; self-demote button
      disabled). **Deleted legacy Clerk user code:** `new-user.tsx`, `users/new/`, `users/edit/`, and the entire
      `app/api/clerk/` tree.
- [x] **4b — Size edit/delete** (wired the previously-dead edit/delete icons). `lib/services/size-service.ts`:
      `listSizesWithUsage`, `renameSize` (404 if missing), `deleteSizeSafe` (**audit-safe** — counts references
      across `productVariant`/`productSize`/`categorySize`; if referenced throws **409** with a clear message +
      `{variants,productSizes,categorySizes}` details, else deletes). `sizeUpdateSchema`. APIs `PUT|DELETE
      /api/admin/sizes/[id]` — **DEVIATION from CLAUDE.md's literal `/api/sizes/[id]` wording:** the pre-existing
      `GET /api/sizes/[id]` is **category-scoped** (`[id]`=categoryId → that category's sizes, consumed by the
      product forms), so overloading it would be ambiguous; mutations live under the unambiguous `/api/admin/sizes/[id]`
      namespace (consistent with other admin CRUD). `table-sizes.tsx` rewritten: inline rename (Enter/Escape),
      delete-with-confirm surfacing the 409 message via toast; dropped react-paginate.
- [x] **4c — Inventory admin.** `lib/services/inventory-service.ts` extended: `availableOf`/`stockStatus`
      (ok/low/out), `listInventory({filter,cursor,limit,q})` (**AD-12** — `filter=all` DB cursor pagination;
      `low`/`out` bounded in-memory scan ordered `stockQuantity asc`, `INVENTORY_SCAN_CAP=500`, `capped` flag),
      `inventoryAlertCounts` (dashboard KPI helper, Chunk 5), and **`maybeNotifyStock(variantId)`** (best-effort,
      deduped — emits `OUT_OF_STOCK` if available≤0 else `LOW_STOCK` if available≤threshold; `entityId`=variantId,
      link `/admin/inventory`). `commitStock` (paid sale) and `setVariantStock` (admin edit) both call it so
      threshold crossings raise notifications. `adminInventoryListQuerySchema`, `inventoryUpdateSchema` (≥1 field).
      APIs `GET /api/admin/inventory`, `PATCH /api/admin/inventory/[id]` (Prisma P2025→404). UI
      `/admin/inventory` + `inventory-manager.tsx` (All/Low/Out tabs, debounced search, inline edit
      stock/threshold/active, `capped` banner, status chips, "Load more").
- [x] **4d — Returns admin.** `lib/services/return-service.ts`: `listReturnRequests({status,cursor,limit})`
      (ReturnRequest + order[number/status/`totalAmount`/currency] + user[name/email], newest-first cursor),
      `pendingReturnCount` (queue badge, Chunk 5). `adminReturnListQuerySchema`. API `GET /api/admin/returns`.
      UI `/admin/returns` + `returns-table.tsx` (status tabs, order link, reason/note, PKR total via
      `formatCurrency`, status chips; **decisions REUSE `PATCH /api/admin/orders/[id]`** — Approve→RETURN_APPROVED,
      Reject→RETURN_REJECTED, "Mark refunded"→REFUNDED — driven by the order state machine + `RETURN_STATUS_SYNC`,
      so no new mutation endpoint; actions shown conditionally on return status, terminal states show "No action").
- [x] Added **Inventory** + **Returns** links to the admin sidebar (`nav-item.tsx`; Returns after Orders,
      Inventory after Products). All new admin pages use the widened `w-full max-w-6xl` container.
- [x] **Runtime-verified end-to-end** (live Atlas + dev server, admin session `phase3.tester@example.com`):
      all GET lists 200 (inventory all/low/out; returns all + status filter; users list with `_count`, **no
      passwordHash/tokenVersion leak**); **self-demote guard** 400 "You cannot remove your own admin role.";
      invalid role 400; inventory empty-body 400, bogus-id 404, no-op round-trip 200; **size rename** 200
      round-trip (restored), **size delete 409** on a genuinely-referenced size (`{categorySizes:1,productSizes:1}`),
      rename/delete 404 on bogus id; **`maybeNotifyStock` proven** — dropping stock 48→3 emitted a `LOW_STOCK`
      notification (entityId=variantId, "3 left", link `/admin/inventory`), stock restored + test notification
      marked read (unread back to 0); **return-status sync visible live** (ORD-…0004 RETURN_APPROVED⇒return
      APPROVED, ORD-…0003 REFUNDED⇒return REFUNDED). Both new UI pages render (Inventory table with the live
      variant; Returns table with PKR totals, order links, correct status-conditional actions). `npx tsc --noEmit`
      clean; `npm run build` succeeds (all Chunk 4 routes registered).

### Completed (Chunk 5 — Dashboard upgrade + nav cleanup + audit-safe CRUD polish, 2026-08-24)
- [x] **Operations dashboard rebuilt.** New `lib/services/dashboard-service.ts` (`getDashboardStats`) — a single
      server-side aggregator (all independent queries in one `Promise.all`) powering KPIs (revenue, total/paid/
      pending orders, payments-to-verify, customers, products-sold, low/out-of-stock, pending returns), a 12-month
      revenue series for the chart, recent orders, top-selling products, and low-stock items. **Reuses**
      `inventoryAlertCounts()` (AD-12) + `pendingReturnCount()` + `listInventory({filter:"low"})` so each metric has
      one owner. **Metric consistency (one source of truth per metric):** a shared `REALISED_ORDER_WHERE`
      (`isPaid && orderStatus notIn [CANCELLED, REFUNDED, RETURN_APPROVED]`) gates *every* revenue/units metric —
      the revenue aggregate, `productsSold`, the monthly chart, and the `topSellingProducts` groupBy — so the
      headline revenue, chart, units-sold, and top-products list can never disagree (a refunded/returned paid order
      is excluded everywhere). `paidOrders` remains a distinct *gross* count (orders that were paid at all).
      Thin route `GET /api/admin/dashboard` (`requireAdmin`, `force-dynamic`). New client
      `app/(admin)/admin/_components/revenue-chart.tsx` (recharts BarChart, PKR-compact axis) + rewritten
      `app/(admin)/admin/page.tsx` (React-Query `useQuery` → loading/error+retry; KPI cards; 5 "needs attention"
      alert tiles that turn amber/red on non-zero counts, linking to orders/inventory/returns; revenue chart;
      recent-orders list with `StatusBadge` + payment chips + PKR; top-products; low-stock list — all with empty states).
- [x] **Nav / dead-code cleanup.** Deleted the vestigial Clerk **`app/(auth)/sign-in/`** + **`app/(auth)/sign-up/`**
      pages (Google OAuth uses `/sso-callback`, AD-7; nothing linked them — ClerkProvider/middleware set no
      sign-in/up URLs), the dead **`app/(admin)/admin/dashboard/`** stub, the unused **`app/api/graph/`** route
      (superseded by `/api/admin/dashboard`; it loaded ALL orders unbounded, ignored paid status, hardcoded `$`,
      and returned HTTP-200 error bodies), and the unused **`components/overview.tsx`** (hardcoded `$`). Rewrote
      `app/(admin)/_components/create-button.tsx` from a hardcoded "Create Product" (shown on every admin page) to
      a **pathname-aware** shortcut: maps the current section → its create route+label (Products/Billboards/
      Categories/Deals/Payment Methods/Sizes), and renders nothing on sections with no create action (dashboard,
      orders, returns, inventory, users, settings, delivery) or when already on the create form itself.
- [x] **Audit-safe CRUD polish (never orphan referenced entities).** (1) **Category delete** now guards:
      `app/api/categories/edit/[id]/route.ts` DELETE counts referencing `Product`/`Billboard` first and returns
      **409** `{error, details:{products,billboards}}` with a clear "reassign or deactivate instead" message when
      referenced (categories have an `active` toggle for soft-disable) — never hard-deletes out from under live
      products/hero slides. `table-categories.tsx` delete handler now surfaces the server 409 message via toast.
      (2) **Product delete** (`app/api/product/[id]/route.ts`) now also `deleteMany`s the product's `ProductVariant`
      rows (was orphaning inventory rows) and detaches historical `OrderItem.productId → null` (snapshot preserved).
      All four catalog deletes already had `window.confirm`.
- [x] **Runtime-verified end-to-end** (live Atlas + dev server, admin session `phase3.tester@example.com`; known
      password set + documented via new idempotent `scripts/set-test-password.mjs` → `Test1234!`, which also
      ensures ADMIN + emailVerified): `GET /api/admin/dashboard` 200 with the full payload; **metric-consistency
      fix proven live** — before the shared filter, `topProducts` reported ₨5,000 / `productsSold` 2 while headline
      revenue was ₨0 (both paid test orders were refunded/returned); after, revenue/productsSold/topProducts/
      monthly-total are all 0 and agree, while `paidOrders` stays 2. Dashboard **page renders** every section (4
      KPI cards, 5 alert tiles, chart SvgRoot, 6 recent orders with badges + PKR, correct empty states); navbar
      chrome (`/api/auth/me`, `/api/notifications/unread-count`) live-200 under the session (the two `401`s in the
      log were stale pre-login requests). **Create button** context-aware (absent on `/admin`, "New Product" on
      `/admin/products`). **Category 409 guard proven** on a genuinely-referenced category (`{products:1,billboards:0}`,
      correct singular "1 product", category NOT deleted — count stayed 2). **Low-stock path proven with data** —
      temporarily dropping the seeded variant to stock 2 (threshold 5, direct DB write, no notification side-effect)
      made `lowStock:1` + the low-stock card render "Phase 3 Test Tee … 2 left"; **restored to as-found (stock 48/
      reserved 0)**. `npx tsc --noEmit` clean (incl. the Prisma `groupBy`/`aggregate` relation filters); clean
      `rm -rf .next && npm run build` succeeds — `/admin` + `/api/admin/dashboard` registered; `/admin/dashboard`,
      `/api/graph`, `/sign-in`, `/sign-up` all gone.

### Phase 4 status: ✅ COMPLETE (Chunks 1–5 all done, build- + runtime-verified). Next: **Phase 5 — Hardening, Performance, Testing & Production Readiness.**

### In Progress
- [ ] Nothing actively in progress — **Phase 4 is complete**. Chunk 5 code-complete, build-verified, and
      runtime-verified end-to-end. Remaining cross-phase items are user-blocked: MR-5 (real `whsec_` for Stripe
      auto-confirm), MR-1 (legacy `Order` backfill decision), and auth flows against live SMTP. Active focus moves
      to **Phase 5** (full security/authorization audit, DB indexes, query/infinite-loading/search optimization,
      Stripe/payment idempotency hardening, stock-concurrency protection, a11y + responsive QA, tests, build/env
      validation, deployment readiness).

---

## Phase 5 Progress Log

### Completed (Chunk A — security/authz audit, UX states, dep cleanup, indexes; prior session)
- [x] **API security/authorization hardening:** added zod validation (`sizeCreateSchema`) + consistent
      `{error,details?}` shapes to the previously-unvalidated `POST /api/sizes` and the two other size routes;
      added the missing `requireAdmin` gate to `GET /api/billboards/edit/[id]`; per-account rate-limit on
      `POST /api/auth/change-password`; **deleted a dead unbounded `/api/orders` collection route** (had returned
      all orders — an IDOR/perf risk superseded by the customer-scoped `/api/account/orders` + admin
      `/api/admin/orders`).
- [x] **UX states / infinite-loading deopt fix:** exported `ProductGridSkeleton` and wrapped `useSearchParams`
      consumers in `<Suspense>` on `/shop`, `/shop/[category]`, `/featured` (fixes the Next.js CSR-bailout
      build deopt); styled the error/retry state in `table-sizes.tsx`.
- [x] **Responsive admin polish:** widened 19 admin `page.tsx` containers (`w-3/4` → `w-full max-w-6xl`) so
      admin tables use the viewport and scroll horizontally instead of breaking.
- [x] **Dependency cleanup:** removed 6 dead deps (`@material-ui/core`, `@material-ui/icons`,
      `@material/icon-button`, `material-ui-search-bar`, `react-paginate`, legacy `react-query` v3) now that all
      usages are eliminated (per Technology Rules). `@mui/*` v5 + `@tanstack/react-query` v5 remain the canonical libs.
- [x] **DB indexes:** schema `@@index` set synced to Atlas via `prisma db push` (added across the production
      models for the real query patterns — order lists, notifications, inventory, catalog cursors).

### Completed (Chunk B — pricing-display reconciliation fix + audit + build/env validation; this session, 2026-08-25)
- [x] **Correctness fix — order-summary discount/subtotal reconciliation** (4 views). The server math was
      always correct (`total = discounted subtotal + delivery`, NO tax), but the UI showed the *already-
      discounted* `subtotal` on the same panel as a separate "Discount −₨X" line, so the column visibly failed
      to reconcile (e.g. ₨1,350 − ₨150 + ₨150 delivery ≠ shown total ₨1,500). Fixed to display the *pre-discount*
      amount on the Subtotal row so `original − discount + delivery = total` in every case:
      • `app/(routes)/checkout/_components/checkout-client.tsx` → uses the quote's `originalSubtotal`
        (`/api/checkout/preview` already returns it).
      • `app/(routes)/checkout/success/_components/success-client.tsx`, `app/(routes)/account/orders/[id]/page.tsx`,
        `app/(admin)/admin/orders/[id]/_components/order-detail.tsx` → the persisted `Order` has NO
        `originalSubtotal` column, so they reconstruct it as `subtotal + (discountAmount ?? 0)` — provably equal to
        the server's `originalSubtotal` (checkout-service: `discountAmount = round2(originalSubtotal − subtotal)`)
        and a no-op when there is no discount. Display-only change; server pricing/authoritative totals untouched.
        Live-verified on `/checkout`: Subtotal ₨1,500 / Discount −₨150 / Delivery ₨150 / Total ₨1,500 ✓.
- [x] **Full API authorization audit (clean).** 56 route files / 81 handlers mapped: **29 admin routes** gated by
      `requireAdmin()`, **11 customer routes** gated by `requireUser()` (ownership enforced in the service layer →
      IDOR returns 404), **7 auth mutations + `/api/checkout`** rate-limited. The remaining ungated routes are all
      legitimately public **read-only** endpoints — `sizes/[id]` (category sizes), `sizes/product/[productId]`,
      `product/category/[id]`, `search`, `payment-methods` (sanitized — gateway creds stripped) — plus `webhook`
      (Stripe-signature gated) and the auth routes (rate-limited, no session yet). `change-password` correctly
      reads the session via `getCurrentUser()` (401 if absent) + verifies the current password server-side. No
      mutation or customer-data route is missing a gate.
- [x] **Build exit-criterion validated.** Clean `rm -rf .next && npm run build` **succeeds** (exit 0; full route
      table generated). Only benign warnings remain (Browserslist freshness; a third-party `setImmediate` Edge-
      runtime notice from React's `scheduler` pulled in by the Clerk middleware — not from our code). `npx tsc
      --noEmit` clean; `npm run lint` = "✔ No ESLint warnings or errors". **Gotcha documented:** running
      `next build` while the preview `next dev` server writes the same `.next` dir corrupts chunks (`Cannot find
      module './779.js'` during "Collecting page data") — always stop the dev server (or build in isolation)
      before a build validation.
- [x] **Production env validation (`npm run check:env`).** New self-contained `scripts/check-env.mjs`
      (run via the repo's `dotenv -e .env.local --` convention) classifies env into CORE (always required:
      `DATABASE_URL`, `AUTH_SECRET`≥16) + all-or-nothing FEATURE groups (Cloudinary, Clerk/Google, SMTP, Stripe),
      with format checks; exit 1 on any error (CI-gate friendly). Run against the live `.env.local` it correctly
      **flags MR-5 as the one error** (`STRIPE_WEBHOOK_SECRET` is not a `whsec_`), and warns on empty SMTP (dev
      console fallback), missing `NEXT_PUBLIC_APP_URL`/`APP_URL` (Stripe would redirect to `http://localhost:3000`),
      and missing `ADMIN_EMAILS`; Cloudinary + Clerk are NOT flagged → both are properly configured (consistent
      with working uploads + Google OAuth). No runtime code path touched (cannot break build/dev).

### Completed (Chunk C — unit test suite for the money/state-machine core + deployment docs; this session, 2026-08-25)
- [x] **Deployment readiness (README).** Added a full "## Production Setup & Deployment" section: prerequisites,
      an env-var matrix (required/notes for DATABASE_URL, AUTH_SECRET, Cloudinary, Clerk, Stripe API+webhook,
      app URL, SMTP, ADMIN_EMAILS), install/migrate/seed commands, `npm run check:env`, build/start, Stripe
      webhook setup (`POST /api/webhook`, `stripe listen --forward-to localhost:3000/api/webhook`), first-admin
      bootstrap. Corrected the tech stack (removed Material-UI) and the stale "Add New Users" bullet (Phase-4
      role management, no user creation).
- [x] **Test framework installed** — `vitest@^4` as a devDependency (dev-only; **not imported by any route/app
      code**, so the Next build graph is untouched). Config authored as **`vitest.config.mts`** (ESM, so Vite loads
      it natively with no deprecation warning; `.mts` is NOT matched by the tsconfig `**/*.ts` include, so it's
      excluded from the type gate). Alias `@/` → project root mirrors tsconfig `paths`. Scripts: `npm test`
      (`vitest run`) + `npm run test:watch`.
- [x] **Unit tests — the "server is the source of truth for price / no arbitrary transitions" core (45 tests,
      all green).** The most valuable pure logic, and exactly where the Chunk-B discount bug lived:
      • `tests/pricing.test.ts` — `lib/services/pricing.ts` money math: `applyDealToPrice` (%/FIXED/BXGY,
        clamp-at-0), `computeEffectivePrice` (best-of-many deals wins; **AD-8 precedence proven — a live deal
        beats the product-discount fallback even when the fallback is cheaper**; 0%-deal not on-sale; FIXED
        clamp), `normalizeVariant` (available = stock−reserved clamped ≥0; inactive ⇒ not purchasable; default
        threshold 5 + LOW/OUT/IN boundaries; effective-price passthrough), `summarizePricing` (min/max effective,
        original-at-min, discount %, **inactive variants excluded from the displayed floor**, no-sale ⇒ null %),
        `aggregateStock` (sum availability, status vs max threshold), `buildDealBadges` (%/PKR/BXGY labels,
        BXGY needs buyX+getY, product-discount fallback only when no deal badges).
      • `tests/currency.test.ts` — `lib/currency.formatCurrency`: ₨ prefix, thousands grouping, `withSymbol:false`,
        explicit decimals, default whole-rupee rounding, non-finite → `₨ 0`, and **never emits `$`/`USD`** (AD-5).
        (Assertions avoid ICU-version-sensitive 6-digit lakh grouping.)
      • `tests/order-state-machine.test.ts` — `lib/services/order-service.ts` (`@/lib/db` mocked so no Prisma
        engine loads): `canTransition`/`nextTransitions` (valid forward edges; illegal/backward rejected;
        CANCELLED/RETURN_REJECTED/REFUNDED terminal; **invariants: no self-loops, every target is a real
        `OrderStatus`**) + `customerCanCancel` (PENDING/PAYMENT_PENDING only) + `customerCanReturn` (DELIVERED only).
      • Verified: `npm test` → **3 files / 45 tests passed**; `npx tsc --noEmit` clean **with the tests in the
        graph** (they're type-checked too); `tests/` is outside the default `next lint`/build lint dirs, so no
        lint/build regression. Build graph unchanged ⇒ the previously-validated clean `npm run build` still holds.

### Completed (Chunk D — storefront UX polish + image-performance pass + full-route smoke + clean prod build; this session, 2026-08-25)
- [x] **Footer Account column is now session-aware** (real navigation correctness — a logged-in user no longer
      sees "Sign in / Create account"). Split the static server `Footer` so its Account list is a new client
      component `components/footer-account-links.tsx` (`useAuth()` → guest links `Sign in`/`Create account`/`Your
      cart` by default, matching SSR for stable hydration, swapping to `My account`/`My orders`/`Your cart` once
      `/api/auth/me` resolves — mirrors the navbar `AccountMenu`). `components/footer.tsx` stays a server component
      that renders `<FooterAccountLinks/>`. **Runtime-verified**: under the live admin session the footer rendered
      the member links.
- [x] **Shop sidebar width fixed** — `app/(routes)/shop/_components/sidebar-products.tsx` `w-1/6` (cramped on wide
      desktops) → `w-full sm:w-56 lg:w-64 sm:shrink-0` (256 px fixed at `lg`, 224 px at `sm`, full-width stacked on
      mobile). Verified the class applies live.
- [x] **Image-performance pass (Cloudinary/next-image; Performance Rules — optimized images, no layout shift).**
      Audited **every** `<Image>` usage: all `fill` images already carried `sizes` **except the cart thumbnail** —
      added `sizes="(max-width: 640px) 96px, 192px"` to `app/(routes)/cart/_components/cart-item.tsx` (matches its
      `h-24 w-24 sm:h-48 sm:w-48` box, so Next stops serving a full-width source). Admin table/preview images all
      use fixed `width`/`height` (fine). **LCP fix:** the first product image on listing pages was lazy-loaded —
      added an optional `priority?: boolean` prop to `components/ui/product-card.tsx` and set `priority={index < 3}`
      for the first row in `components/store/product-grid.tsx` (shop/featured/deals/category). **Runtime-verified**:
      the first-row product `<img>`s now render `fetchpriority="high"` + eager (no `loading="lazy"`) while keeping
      `sizes`; the stale dev-buffer "missing sizes"/LCP warnings do not reflect the live DOM.
- [x] **AD-5 currency-leak audit — clean.** Swept `**/*.{ts,tsx}` for `USD|\$[0-9]|dollar`: only benign hits
      (the currency test's negative assertions, explanatory comments, and `settings-service.ts`'s `LOCALE_BY_CODE`
      lookup table where PKR is the default and USD/GBP/EUR/AED/INR are alternates for admin-configurable currency).
      No hardcoded `$`/`USD` in any business logic or component.
- [x] **Full-route render smoke test (live dev server, admin session).** All **5 storefront routes** (`/`, `/shop`,
      `/deals`, `/featured`, `/cart`) return 200 and render the full layout to completion (footer present ⇒ no
      mid-render crash); the "could not be found" substring is Next **dev-mode** not-found-boundary scaffolding, a
      confirmed false positive. All **13 admin routes** (`/admin` + orders/products/categories/billboards/deals/
      inventory/returns/users/payment-methods/delivery/settings/sizes) return 200 with **no redirect to `/login`**
      under the admin session (server-side `requireAdmin` layer intact).
- [x] **Clean production build re-validated after all edits** (the footer introduced a new server→client boundary,
      which the prod compiler enforces more strictly than dev). Stopped the dev server first (dev + `next build`
      sharing `.next` corrupts webpack chunks), then `rm -rf .next && npm run build` → **exit 0, 49/49 pages**,
      every storefront/admin/API route registered; deleted routes still absent (`/admin/dashboard`, `/api/graph`,
      `/sign-in`, `/sign-up`). Only pre-existing benign warnings (webpack cache string-size hint, outdated
      `caniuse-lite`, and the known `@clerk/nextjs`→react-dom Edge-Runtime `setImmediate`/`MessageChannel` warning
      from the Clerk middleware — all in `node_modules`, none from our code). `npx tsc --noEmit` clean; `npm run
      lint` clean ("No ESLint warnings or errors"); `npm test` → 45/45 green.

### Completed (Chunk E — customer/admin mobile navigation separation; this session, 2026-08-28)
- [x] **Bug fixed — non-admins saw the full Admin Workspace sidebar (all 13 admin tabs) on mobile.** Root cause: the
      customer header `components/navbar.tsx` imported and rendered the **admin** drawer
      `app/(admin)/_components/mobile-sidebar.tsx`, which hardcodes an "Admin Workspace" header and renders the admin
      `NavItem` (13-tab list) with **no role gate** to every mobile visitor (the customer's own nav was passed in as
      children *below* the admin tabs). **UI leak only, not privilege escalation** — the admin area stays gated
      server-side in `app/(admin)/admin/layout.tsx` (`getCurrentUser()` + `isAdmin()` → redirect); a non-admin tapping
      an admin tab is bounced. That server gate is **untouched**.
- [x] **Structural fix — customer navigation fully decoupled from the admin app.** Rewrote `components/navbar.tsx` as
      a **single responsive header** that no longer imports the admin `MobileSidebar`; shared controls (search, cart,
      `AccountMenu`) mount **exactly once** (avoids double-mounting `GoogleSessionBridge` → double google-sync). The
      desktop (`md+`) layout is unchanged: `MobileNav` hamburger is `md:hidden`, and the `Logo + NavItem` (left) /
      centered `NavbarSearch` / `NavbarActions + AccountMenu` (right) row is pixel-identical to before.
- [x] **Separated state (honoring the explicit "no one generic `isMenuOpen`" requirement).** New customer UI store
      `hooks/use-customer-ui.tsx` with **distinct named booleans** + mutually-exclusive actions: `isMobileNavOpen`
      (`openMobileNav()` also closes search / `closeMobileNav()`), `isSearchOpen` (`openSearch()` also closes nav /
      `closeSearch()`), `closeAll()` (route-change). State-ownership map — each concern owned by exactly one mechanism:
      mobile nav drawer → `use-customer-ui`; mobile search → `use-customer-ui`; cart → **not a drawer**, a
      `router.push("/cart")` in `navbar-actions.tsx`; profile → `AccountMenu` local `open` (click-outside); **admin
      sidebar → the separate admin-only `hooks/use-mobile-sidebar.tsx`** (left fully separate; added a clarifying
      "admin sidebar only" doc comment).
- [x] **New customer mobile components** (`md:hidden`, Radix `Sheet` → free Escape/outside-click/focus-trap/scroll-
      lock): `components/mobile/mobile-nav.tsx` — `Sheet side="left"` drawer with sr-only `SheetTitle`, `Logo`, the 4
      **customer** links (Home/Shop/Featured/Deals, active-state via `usePathname`), then a role-aware account block
      from `useAuth()`/`useLogout()` (guest → Sign in/Create account; customer → My Account/My Orders/Logout; **admin
      → a visually separated single "Admin Panel" link → `/admin`, NEVER the 13 tabs**); closes on `pathname` change.
      `components/mobile/mobile-search.tsx` — `Sheet side="top"` wrapping `<NavbarSearch autoFocus />` + sr-only
      `SheetTitle`. Consumer-ecommerce styling (light, spacious) — **not** the admin-workspace look.
- [x] **Supporting edits:** `components/navbar-search.tsx` gained an optional `autoFocus?: boolean` prop (default
      false; true only in the mobile search sheet) and had leftover dark-drawer `max-md:` classes stripped;
      `components/nav-item.tsx` stripped its `max-md:` dark classes (it is desktop-only now) and keeps the role-gated
      Admin link; `components/auth/account-menu.tsx` made **only the guest branch** responsive (a single compact
      user-icon → `/login` at `<sm`, the existing Sign in/Sign up pair at `sm+`) to stop mobile crowding — the
      authenticated avatar branch (incl. its `isAdmin` "Admin Dashboard" link) is unchanged;
      `app/(admin)/_components/mobile-sidebar.tsx` got an sr-only `SheetTitle` ("Admin navigation") to clear the Radix
      DialogTitle a11y warning (no behavioral change — still admin-only, still the sole consumer of
      `use-mobile-sidebar`).
- [x] **Runtime-verified end-to-end** (live dev server, preview browser). **Guest drawer** shows ONLY
      Home/Shop/Featured/Deals + Sign in/Create account — no "Admin Workspace", no "Admin Panel", none of the 13 tabs;
      background scroll locked while open. **Admin drawer** (logged in as `phase3.tester@example.com`) adds My
      Account/My Orders/Logout + a single **"Admin Panel"** link — `controls: [Home,Shop,Featured,Deals,My Account,My
      Orders,Logout,Admin Panel,Close]`, `hasAdminPanelLink:true`, `leaksAdminTabs:false`, `leaksAdminWorkspace:false`.
      The **13 admin tabs render ONLY inside `/admin`'s own sidebar** (legitimate), which now has an accessible title
      (`aria-labelledby` → "Admin navigation") and **no Radix a11y console warning**. **Search:** icon → top sheet
      opens, input autofocuses, ≥2 chars shows category+product suggestions (PKR), Escape/outside-click close.
      **Cart:** badge count correct; tap → `/cart` only (never a menu/admin UI). **Mutual exclusion:** opening search
      closes the drawer and vice-versa. **Responsive sweep** 320/375/430px — no horizontal scroll, controls fit, no
      overlap; **desktop ≥768 unchanged** (hamburger + mobile-search hidden; Logo + NavItem + centered search + cart +
      account; no scroll).
- [x] **Gates all green** (build in isolation — stopped the dev server first): `rm -rf .next && npm run build` →
      **exit 0, 51/51 pages** (all storefront/admin/API routes registered); `npx tsc --noEmit` clean; `npm run lint`
      clean except the pre-existing benign `<img>` LCP warning in `app/(routes)/checkout/_components/qr-payment-dialog.tsx`
      (untouched this session; intentional Cloudinary QR image); `npm test` → **48/48 green**. No new dependencies.

### Remaining (Phase 5)
- [ ] Tests (extended, optional): integration tests for critical business flows + e2e for the critical
      customer/admin journeys. **Unit layer done** (pricing/currency/state-machine, 45 tests) — the highest-value,
      lowest-risk coverage; integration/e2e would need a test DB + Playwright and is optional given the app is
      already runtime-verified end-to-end across all phases.
- [x] Minor UX (non-blocking): **both done in Chunk D** — the shop sidebar was widened
      (`w-1/6` → `w-full sm:w-56 lg:w-64`) and the footer Account column is now session-aware
      (`components/footer-account-links.tsx`), so logged-in users no longer see "Sign in / Create account".
- [x] Optional perf: dashboard `monthlyRevenueSeries` no longer loads a year of order rows into Node to sum
      them — rewritten as **12 concurrent, index-backed (`@@index([isPaid, createdAt])`) monthly `aggregate`s**
      that sum `totalAmount` in the DB (bounded, no row materialisation; wall-clock ~one round-trip). Identical
      semantics (same `REALISED_ORDER_WHERE` + UTC month windows); runtime-verified 200 with the 12-bucket
      Jan–Dec shape and `monthlyTotal` consistent with the headline `revenue` aggregate.
- [x] Deployment readiness: README production/deploy section (env matrix + `check:env` + Stripe webhook setup). **Done.**
- **User-blocked (do not attempt):** MR-5 (real `whsec_` — `check:env` now flags it), MR-1 (legacy `Order`
  backfill decision), auth flows against live SMTP (SMTP vars are present-but-empty → dev console fallback).

---

## Important Architectural Decisions
- **AD-13 (COD payment model):** Stripe has been removed from the application. The supported payment
      types are `COD`, `JAZZCASH`, `EASYPAISA`, and `BANK_TRANSFER`. COD orders transition from `PENDING`
      to `CONFIRMED` immediately after server-side pricing and stock reservation; that transition commits
      stock, while transfer methods remain pending until manual proof verification. Legacy `STRIPE` values
      were converted to `COD` with `scripts/migrate-stripe-to-cod.mjs`; optional legacy Stripe ID fields
      remain in the schema solely so old documents remain readable.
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
- **AD-6:** `middleware.ts` stays Clerk's `authMiddleware` with **all routes public** — it is required only
  so Clerk's client SDK (Google OAuth: `useSignIn`, `<AuthenticateWithRedirectCallback/>`) works. It is NOT
  the app's authorization layer. App authz is enforced in route handlers (`requireAdmin`/`requireUser`) and
  server components (`getCurrentUser`+`isAdmin`) against our own JWT session. Session invalidation uses the
  `tokenVersion`/`tv` claim (bumped on password reset/change).
- **AD-7:** Client identity comes solely from `useAuth()` → `GET /api/auth/me` (our session), never from
  Clerk client hooks. `GoogleSessionBridge` (mounted in the navbar) detects "Clerk signed-in + no app
  session" and calls `/api/auth/google-sync` once to mint our session. Google button → `/sso-callback`
  (Clerk finalize) → `redirectUrlComplete` → bridge exchange. Auth pages live in the existing `(auth)`
  route group (NavBar/Footer chrome); avatars render via plain `<img>` to avoid remote-host image config.
- **AD-8 (Pricing precedence):** Server is authoritative for every displayed & charged price. Base = the
  selected `ProductVariant.price` (falls back to `Product.price` for the synthetic variant). The best
  *price-reducing* live `Deal` targeting the product/category/store wins (lowest resulting price); if no
      deal applies, the legacy `Product.discount` % is the fallback reduction. **BXGY deals are quantity-based** —
      the catalog shows the badge, while checkout calculates free units per line (`floor(quantity / (buyX + getY)) * getY`)
      and charges only paid units. The best price deal and best BXGY deal are applied together when both qualify.
      Deal usage is claimed once per order inside the stock/order transaction; capped deals use a conditional atomic
      update and failed claims roll back the order. `lib/services/pricing.ts` (`computeEffectivePrice`/
      `bestPriceDeal`/`calculateBxgy`/`summarizePricing`/`buildDealBadges`) is the single implementation; the client
      only renders what the server computed and sends identifiers + intent (never prices).
- **AD-9 (Synthetic default variant):** Legacy products with no `ProductVariant` rows are normalized on
  read into a single synthetic variant (`id` = product id, price = `finalPrice ?? price`, stock =
  `LEGACY_STOCK_SENTINEL` = 999 so legacy items remain purchasable until inventory is set). `hasVariants`
  distinguishes real vs synthetic so the product page shows real size/color selectors only when they exist;
  legacy `Size` rows render as display-only annotations. Real variants added via admin supersede this.
- **AD-10 (Server-side catalog reads / checkout disabled):** Server components MUST read through the
  service layer directly (`lib/services/catalog-service.ts` `listCategories`/`listBillboards`,
  `product-service.listProducts`, `deal-service.getLiveDeals`) — NEVER via axios to their own API routes
  with a relative URL (no host during SSR → silent empty fallback). API GET routes reuse the same services
  (DRY). The insecure client-priced/USD `POST /api/checkout` (audit flag) is neutralized to `501` until
  Phase 3 rebuilds it server-authoritatively; `Summary` routes to an auth-gated `/checkout` stub, not Stripe.
- **AD-11 (Stripe = hosted Checkout, server-authoritative):** Phase 3 rebuilds `POST /api/checkout`. The
  server prices the cart, creates the Order (PENDING) + reserves stock, then for Stripe creates a **hosted
  Checkout Session** (`payment-service.createStripeCheckoutSession`, PKR minor units, delivery as its own
  line, `metadata.orderId`) and returns `redirectUrl` (`session.url`) — the client only redirects. Chosen
  over Stripe Elements so NO publishable key is needed client-side and totals are never client-set. The
  success URL is NOT trusted; the **webhook is the sole confirmation** (`checkout.session.completed` →
  Payment PAID + `transitionOrder` PAYMENT_VERIFIED → commits reserved stock; idempotent on replay). Manual
  methods skip Stripe entirely: order stays PENDING → customer submits proof (`/api/orders/[id]/payment-proof`)
  → PAYMENT_PENDING → admin verifies (Phase 4). Idempotency of order creation is app-level via
  `Order.idempotencyKey` (client UUID per attempt), not a DB unique constraint (Phase 5 may harden).
- **AD-12 (Inventory low/out = bounded in-memory scan):** Availability is `stockQuantity - reservedQuantity`,
  and "low" means `available <= lowStockThreshold` — a **field-to-field comparison Prisma/MongoDB cannot express
  in a `where`**. So `listInventory` (`lib/services/inventory-service.ts`): `filter=all` uses normal DB cursor
  pagination (`updatedAt desc, id desc`); `filter=low`/`out` run a **bounded scan** (`orderBy stockQuantity asc`,
  capped at `INVENTORY_SCAN_CAP=500` so the worst-off surface first) and filter in memory, returning a `capped`
  flag the UI surfaces ("refine with search"). Not silent truncation (Performance Rules). Chunk 5's dashboard
  KPIs (`inventoryAlertCounts`) use the same bounded approach. Admin size mutations live under
  **`/api/admin/sizes/[id]`** (not `/api/sizes/[id]`, which is category-scoped) — deviation documented in the
  Phase 4 Chunk 4 log.

## Known Migration Risks
- **MR-1:** Legacy `Order` docs lack userId/orderNumber/totals/status. Mitigation: userId optional;
  new required-ish fields defaulted; backfill script assigns orderNumber + status to legacy orders,
  or purge test orders (test Stripe data). Decision pending; document outcome here.
- **MR-2:** `Category.billboard`/`billboardId` deprecated → made optional; billboard↔category link
  moves onto `Billboard.categoryId`. Old categories keep stale fields until backfilled with image/slug.
- **MR-3:** `Billboard.billboard` (title) deprecated → optional; requires `categoryId` for new hero slides.
- **MR-4:** Cloudinary images stored historically as URL-only; new schema adds `publicId`
  (`Product.imagePublicIds[]`, `Billboard.imagePublicId`, etc.). Old records keep null/empty publicId;
  `lib/cloudinary.ts` `deleteFromCloudinary` falls back to URL parsing when no publicId is present. **Done.**
- **MR-5 (OPEN — blocks Stripe confirmation):** `STRIPE_WEBHOOK_SECRET` in `.env.local` holds a `pk_test_…`
  publishable key, NOT a `whsec_…` webhook secret → `stripe.webhooks.constructEvent` will reject every event
  (400). Webhook code is correct & idempotent (`app/api/webhook/route.ts`); only the secret is wrong. USER
  ACTION: set a real `whsec_…` (Stripe Dashboard → Developers → Webhooks, or `stripe listen` for local).
  Manual payment methods work without this; only Stripe auto-confirmation is blocked until fixed.
  **`npm run check:env` now detects this** (errors if `STRIPE_WEBHOOK_SECRET` doesn't start with `whsec_`).

## Testing Status
- **Phase 1 (2026-08-23):** `npx tsc --noEmit` passes clean. `npm run build` succeeds — all routes compile,
  including the new auth pages (`/login`, `/signup`, `/verify`, `/forgot-password`, `/reset-password`,
  `/sso-callback`) and all `/api/auth/*` handlers. Static build does not exercise DB/SMTP.
- **Phase 2 (2026-08-23):** `npx tsc --noEmit` clean; `npm run build` succeeds (46/46 pages) with all Phase 2
  routes compiling (`/deals`, `/checkout` stub, `/shop`, `/shop/[category]`, `/api/deals(+/[id])`, `/api/search`,
  `/api/product/category/[id]`) plus the **admin catalog UI** (`/admin/deals(+/new,/edit/[id])`, rewritten
  product/category/billboard forms & tables, shared variant editor). Storefront consumers (home, shop
  sidebar/price/sort, product page + variant `Info`, cart, navbar search, footer) migrated to the new
  catalog/pricing model. Not runtime-exercised.
- **Phase 3 (2026-08-24):** server domain complete — `prisma generate` + `prisma db push` (idempotencyKey
  index synced to Atlas); `npm run seed` populated 4 payment methods + 2 delivery charges; `npx tsc --noEmit`
  clean; `npm run build` succeeds with all Phase 3 routes registered (`/api/checkout`, `/api/checkout/preview`,
  `/api/payment-methods`, `/api/account/{addresses,addresses/[id],orders,orders/[id],orders/[id]/cancel,
  orders/[id]/return,profile}`, `/api/orders/[id]/payment-proof`, `/api/webhook`). **Phase 3 UI (Chunk 4)
  now also code-complete**: `/checkout` (address+payment+server-quote review+place), `/checkout/success`
  (confirmation + manual proof), `/account` (profile), `/account/{addresses,orders,orders/[id],security}` —
  `npx tsc --noEmit` clean and `npm run build` succeeds with every route registered. **The manual
  (non-Stripe) checkout journey + full account area are now runtime-verified end-to-end** against live Atlas
  + the dev server (server-authoritative quote incl. ₨ delivery/no-tax; manual order placement w/ immutable
  snapshot + `ORD-…` number + stock reservation; **idempotent replay = same order, no double-reserve, no
  duplicate address after the fix**; success page + auto cart-clear; payment-proof → PAYMENT_PENDING; cancel
  → CANCELLED + stock released; address CRUD incl. IDOR→404; change-password w/ session re-issue + old-pw
  invalidation). Also fixed a duplicate-saved-address-on-replay bug in `POST /api/checkout` (defer
  `createAddress` until after `createOrder`, guard on `!order.reused`). Stripe auto-confirm still blocked by
  MR-5 (bad secret); Stripe path + DELIVERED-only return flow remain to runtime-verify.
- **Phase 4 — Chunk 1 (2026-08-24):** admin order-management + payment-verification core. New `/api/admin/orders`
  (list + `[id]` + `[id]/payment`) over existing services, `lib/validations/admin.ts`, rebuilt
  `/admin/orders` table + new `/admin/orders/[id]` detail. `npx tsc --noEmit` clean. **Runtime-verified
  end-to-end** on live Atlas: order list (filters/search/PKR/badges); Verify payment → PAYMENT_VERIFIED +
  stock commit; full state-machine advance to DELIVERED; illegal transition = 409; Reject payment
  (validation 400 / guard 409 / happy-path PAYMENT_FAILED + stock release); customer return → admin
  approve → REFUNDED. Fixed `transitionOrder` to sync `ReturnRequest.status` on RETURN_APPROVED/REJECTED/
  REFUNDED (`RETURN_STATUS_SYNC`); `scripts/reconcile-returns.mjs` backfilled the one pre-fix record.
  This closes Phase 3's outstanding return-flow runtime test.
- **Phase 4 — Chunk 2 (2026-08-24):** admin notifications bell + read APIs. New `/api/notifications`
  (list+unreadCount), `/api/notifications/unread-count`, `/api/notifications/mark-read`; service reads
  (`listNotifications`/`unreadNotificationCount`/`markNotificationRead`/`markAllNotificationsRead`);
  `notification-bell.tsx` wired into the admin Navbar. `npx tsc --noEmit` clean; `npm run build` succeeds
  (all three routes registered). **Runtime-verified end-to-end** on live Atlas (10 existing unread from
  Phase 3 checkout emits): bell badge "10", dropdown list (types/times/PKR/links), single-item click →
  mark-read (10→9) + navigate, "Mark all read" → 0 + badge cleared, empty body → 400, idempotent re-mark
  → 200 no-op.
- **Phase 4 — Chunk 3 (2026-08-24):** store-ops config — Payment Methods CRUD + Delivery CRUD + Settings hub.
  New `lib/validations/store.ts`, `lib/services/settings-service.ts` (incl. the now-implemented
  `getStoreCurrency()`), `lib/http-upload.ts` (`parseMultipart`), admin sections on `payment-service` +
  `delivery-service`; routes `/api/settings` (GET public / PUT admin), `/api/admin/payment-methods(+/[id],
  +/reorder)`, `/api/admin/delivery(+/[id])`; UIs `/admin/{delivery,payment-methods(+/new,+/edit/[id]),settings}`
  (Clerk `UserProfile` settings stub replaced) + 2 new sidebar links. `npx tsc --noEmit` clean; `npm run build`
  succeeds (all pages/routes registered, confirmed in `.next/server/app`). **Runtime-verified end-to-end** on
  live Atlas: all 3 pages render seeded data; delivery create/update/delete; payment-method
  create/detail/toggle/delete/reorder with **gateway secrets never in any response** (detail key list has no
  paymentId/merchantId); settings PUT round-trip persists + restores; tab switching scoped; 11 sidebar links in
  order. (Screenshot capture hit a transient viz-service error; verified via a11y snapshots + API round-trips.)
- **Phase 4 — Chunk 4 (2026-08-24):** Users/roles + Size edit/delete + Inventory admin + Returns admin.
  New `lib/services/{user-service,size-service,return-service}.ts` + extended `inventory-service.ts`
  (`listInventory`/`maybeNotifyStock`/`availableOf`/`stockStatus`/`inventoryAlertCounts`, AD-12); schemas
  appended to `lib/validations/admin.ts`; routes `/api/admin/users(+/[id])`, `/api/admin/sizes/[id]`,
  `/api/admin/inventory(+/[id])`, `/api/admin/returns`; UIs `/admin/{users(rebuilt off Clerk),inventory,returns}`
  + wired `table-sizes.tsx` edit/delete; 2 new sidebar links (Inventory, Returns). **Deleted the legacy Clerk
  `app/api/clerk/` tree + user new/edit pages** (closes the `unsafeMetadata` escalation vector). `npx tsc
  --noEmit` clean; `npm run build` succeeds (all Chunk 4 route artifacts confirmed in `.next/server/app`).
  **Runtime-verified end-to-end** on live Atlas (admin session): GET lists 200 (no passwordHash/tokenVersion
  leak); self-demote guard 400, invalid role 400; inventory empty-body 400 / bogus-id 404 / no-op 200; size
  rename 200 round-trip + **delete 409 on a referenced size** (`{categorySizes:1,productSizes:1}`) + 404 paths;
  **`maybeNotifyStock` proven** (stock 48→3 → `LOW_STOCK` notification, restored + marked read); **return-status
  sync visible live** (RETURN_APPROVED⇒APPROVED, REFUNDED⇒REFUNDED). Inventory + Returns pages render (PKR
  totals, order links, status-conditional actions). The only console errors were the deliberate negative-path
  test fetches (3×400, 3×404, 1×409).
- **Phase 4 — Chunk 5 (2026-08-24):** Dashboard upgrade + nav cleanup + audit-safe CRUD polish — **Phase 4
  complete**. New `lib/services/dashboard-service.ts` (`getDashboardStats`, shared `REALISED_ORDER_WHERE` for
  metric consistency), `GET /api/admin/dashboard`, `revenue-chart.tsx`, rewritten `admin/page.tsx` +
  pathname-aware `create-button.tsx`; category-delete 409 reference guard + `table-categories.tsx` error
  surfacing; product-delete variant-cascade. Deleted Clerk `sign-in`/`sign-up`, dead `/admin/dashboard` stub,
  unused `/api/graph` + `components/overview.tsx`. `npx tsc --noEmit` clean; clean `rm -rf .next && npm run
  build` succeeds (`/admin` + `/api/admin/dashboard` registered; deleted routes gone). **Runtime-verified**
  on live Atlas (admin session; known password via new `scripts/set-test-password.mjs`): dashboard endpoint
  200 + full payload; **metric-consistency fix proven live** (pre-fix topProducts ₨5,000/productsSold 2 vs
  headline revenue ₨0 → post-fix all agree at 0 for refunded/returned orders, paidOrders stays 2); page
  renders every section; create button context-aware (absent on `/admin`, "New Product" on `/admin/products`);
  **category 409 guard proven** on a referenced category (not deleted); **low-stock path proven with data**
  (temp stock 2 → lowStock:1 + card renders → restored to as-found 48). Navbar chrome live-200 under session.
- **Phase 5 (2026-08-25):** hardening/validation. **Full API authorization audit clean** (56 files/81 handlers:
  29 `requireAdmin`, 11 `requireUser` w/ service-layer ownership, 7 auth mutations + checkout rate-limited; the
  ungated routes are all read-only public catalog/search/sanitized-payment-methods + signature-gated webhook).
  **Order-summary discount/subtotal reconciliation fix** across `checkout-client.tsx` (uses quote
  `originalSubtotal`) + `success-client.tsx`/`account/orders/[id]/page.tsx`/admin `order-detail.tsx`
  (reconstruct `subtotal + discountAmount`) — display-only; live-verified ₨1,500 − ₨150 + ₨150 = ₨1,500.
  **Clean `rm -rf .next && npm run build` succeeds** (exit 0, full route table; only benign Browserslist +
  third-party Edge `setImmediate` warnings). `npx tsc --noEmit` clean; `npm run lint` clean. **New
  `npm run check:env`** (`scripts/check-env.mjs`) validates prod env — against live `.env.local` it correctly
  errors on MR-5 (`STRIPE_WEBHOOK_SECRET` ≠ `whsec_`) and warns on empty SMTP / missing app URL / missing
  `ADMIN_EMAILS`, while confirming Cloudinary + Clerk are configured. **Unit test suite added** — `vitest@^4`
  (dev-only; build graph untouched), `vitest.config.mts`, `npm test`; **3 files / 45 tests green** covering the
  money/state-machine core (`pricing.ts` deal math + AD-8 precedence + variant stock/availability +
  `summarizePricing`/`aggregateStock`/`buildDealBadges`; `currency.formatCurrency` incl. never-`$`/`USD`; order
  `canTransition`/`nextTransitions` incl. no-self-loop/terminal invariants + `customerCanCancel`/`customerCanReturn`).
  `npx tsc --noEmit` clean with tests in-graph. **README "Production Setup & Deployment" section added.**
  **Not yet done in Phase 5 (optional):** integration/e2e tests (need a test DB + Playwright; app already
  runtime-verified end-to-end).
- **Phase 5 — Chunk D (2026-08-25):** storefront UX polish + image-performance pass + full-route smoke + clean
  prod build. **Footer Account column made session-aware** (new client `components/footer-account-links.tsx` via
  `useAuth()`; guest links on SSR → member links once `/api/auth/me` resolves — logged-in users no longer see
  "Sign in / Create account"; `footer.tsx` stays a server component). **Shop sidebar width fixed**
  (`w-1/6` → `w-full sm:w-56 lg:w-64 sm:shrink-0`). **Image pass:** added the missing `sizes` to the cart
  thumbnail (`cart-item.tsx`) and above-the-fold `priority` to first-row product cards
  (`product-card.tsx` `priority?` prop + `product-grid.tsx` `index < 3`) — DOM-verified `fetchpriority="high"` +
  eager on row 1, `sizes` intact. **AD-5 currency-leak sweep clean** (no hardcoded `$`/`USD` in business
  logic/components). **18-route render smoke** under the live admin session — 5 storefront (`/`, `/shop`,
  `/deals`, `/featured`, `/cart`) + 13 admin routes all **200, no bad `/login` redirect** (the "could not be
  found" substring is Next dev-mode not-found scaffolding, a confirmed false positive). **Clean
  `rm -rf .next && npm run build` re-validated after the new footer server→client boundary → exit 0, 49/49
  pages**, all routes registered, deleted routes absent; only pre-existing benign `node_modules` warnings.
  `npx tsc --noEmit` clean; `npm run lint` clean; `npm test` → 45/45 green. Resolved the long-standing Phase 2
  "setState during render" note (audited: `product-card` holds no state; `product-grid` uses `useEffect`).
- **Phase 5 — Chunk E (2026-08-28):** customer/admin mobile navigation separation. **Fixed the mobile admin-tab
  leak** — `components/navbar.tsx` no longer imports `app/(admin)/_components/mobile-sidebar.tsx` (which had rendered
  the admin 13-tab `NavItem` ungated to every mobile visitor); rewrote it as a single responsive header (shared
  search/cart/`AccountMenu` mount once → no double `GoogleSessionBridge`), desktop `md+` layout pixel-identical.
  New **separated-state** store `hooks/use-customer-ui.tsx` (`isMobileNavOpen`/`isSearchOpen`, mutually exclusive,
  `closeAll()`), new `components/mobile/{mobile-nav,mobile-search}.tsx` (Radix `Sheet`; drawer = 4 customer links +
  role-aware account block with a single "Admin Panel" link for admins only; top search sheet wrapping
  `NavbarSearch autoFocus`). Supporting: `navbar-search.tsx` `autoFocus?` prop + stripped dark `max-md:` classes;
  `nav-item.tsx` desktop-only (stripped `max-md:`); `account-menu.tsx` responsive guest branch; admin
  `mobile-sidebar.tsx` sr-only `SheetTitle` (clears Radix a11y warning; still admin-only, sole consumer of
  `use-mobile-sidebar`). **Runtime-verified:** guest drawer = customer nav only (no Admin Workspace/13 tabs, scroll
  locked); admin drawer adds a single "Admin Panel" link (`leaksAdminTabs:false`); 13 tabs render only inside
  `/admin`'s own titled sidebar (no a11y warning); search autofocus + suggestions + Escape/outside-click; cart badge
  → `/cart` only; search/drawer mutually exclusive; responsive 320/375/430 no h-scroll; desktop ≥768 unchanged. **UI
  leak only — server `requireAdmin` gate on `/admin` untouched.** Gates (build in isolation): `rm -rf .next && npm
  run build` → exit 0, 51/51 pages; `npx tsc --noEmit` clean; `npm run lint` clean (only the pre-existing benign
  `<img>` LCP warning in `checkout/_components/qr-payment-dialog.tsx`); `npm test` → 48/48 green. No new deps.
- **Not yet done:** Stripe checkout runtime validation (hosted session → webhook → PAYMENT_VERIFIED → stock
  commit) — needs a real `whsec_` (MR-5); auth flows against live SMTP (signup→OTP→verify, forgot/reset);
  legacy `Order` backfill (MR-1). Record results here per phase.

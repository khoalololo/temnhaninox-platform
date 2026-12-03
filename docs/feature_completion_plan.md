# TEM NHÃN INOX - UI/UX Overhaul & Feature Completion Plan
**Document type:** Agent execution plan (phases A-D, follows completed Phase 1-3 backend and initial Phase 4 storefront work)
**Status (2026-11-29, `main` @ `257792e`):** **All feature phases A–K are implemented on `main` and build/unit-test verified** (`mvn -f backend/pom.xml test` passes **117/117 tests** across all 6 modules: 7 `api-gateway`, 18 `auth-service`, 27 `catalog-pricing-service`, 65 `order-service`; `npm --prefix frontend run build` passes with zero errors).
- **Completed feature waves:** Phases A–F (design system, Google OAuth + SHA-256 password reset, catalog pagination/mega-menu/detail, admin catalog & pricing CRUD, Flyway `V1`/`V2` + secret/network hardening, `BALANCE_NOT_SETTLED` guard + `scripts/e2e-smoke.mjs` + JaCoCo), Phase G (private admin payment-proof streaming, payment-verification safeguards, no-scroll responsive Kanban `/admin/board`, per-material non-metal pricing safeguard, customer/internal note split), Phase H (VNPAY sandbox hardening + IPN idempotency), Phase I (Telegram ops alerts + 08:00 ICT stale-order digest), Phase J (guardrailed read-only SSE AI chatbot), and Phase K (3D Quote Builder v2 with PBR etched/engraved artwork mapping, 3 lighting presets, 2D WebGL fallback, shareable quote URL, printable A4 Vietnamese spec-sheet PDF, and borderless storefront UI polish).
- **Live runtime verified (2026-12-03):** `node scripts/e2e-smoke.mjs` passes **49/49 checks (`0 failed, 0 warnings`)** against the live gateway, PostgreSQL, and SeaweedFS object storage (after fixing `PaymentService.submitPaymentProof` `saveAndFlush` UUID generation), and real Gmail SMTP password reset (`UC-01`) is verified end-to-end.
- **What remains (optional live credentials & owner numbers only):** (1) clean `docker compose up --build` container check if deploying via Compose, (2) manual browser visual pass + report screenshots (`UC-03`–`UC-16` at desktop & `375px`), (3) optional live external credentials (`VNPAY` sandbox + tunnel, `Telegram` bot, local `llama-server` with `AI_CHAT_ENABLED=true`), and (4) owner business numbers (actual `đ/m²` rate for Mica/Decal in `/admin`, plus confirmation of `×5` thick-metal multiplier).

> **How to use this document:** Execute ONE phase at a time. After each phase, stop and manually verify against the Use-Case Checklist (Section 3) before telling the agent to proceed to the next phase. Do not trust a "done" report from the agent without clicking through the actual running app yourself - this is the same rule as the Master Implementation Plan review: an agent's report of completion and the feature actually working are two different facts.

---

## 1. Design System Specification

### 1.1 Current Visual Direction & Resolved Fixes
The storefront uses the NVX forest-green palette (`#187115` primary brand green) on clean light/dark surfaces with local workshop and product photography mapped from `public/assets/products/`.

Resolved in recent updates:
- **Database & Asset Seeding:** `infra/postgres/init.sql` (`DROP SCHEMA IF EXISTS ... CASCADE`) and `infra/postgres/seed_products.sql` (11 categories, 37 products) run cleanly; `CatalogApiService` normalizes `images[]` to `imageUrl` and `galleryUrls` with an `(error)` fallback to the diagonal-hatch `"Chưa có ảnh"` placeholder for any missing upstream image.
- **Numeric Readability:** Replaced narrow `font-mono` glyphs on product prices (`60.000 đ`), dimensions (`400 × 300 × 1.2 mm`), SKUs, and stock counters with `font-sans tabular-nums` so numbers align cleanly and remain legible at card sizes.
- **Solid tags and semantic action colors:** Shared `.tni-chip` tags are compact square-corner labels with full-color fills and dark text. Use semantic tones consistently: green for success/available, amber for pending/warning, blue for informational/custom-work states, mauve for active production/accent states, red for rejected/destructive states, and gray for neutral states.
- **Button hierarchy:** Keep primary actions as white-on-brand-green. Use neutral gray for secondary actions, amber for low-emphasis/ghost actions, and red for destructive actions; use other filled colors only when the action/status meaning supports it. Keep text dark on all non-primary fills.
- **Navigation and compact controls:** Use clear, larger navigation targets and consistent hover/active states. Category filters and other selection controls should be readable, squared, and visibly selected without using pills by default. Give each top-level catalog category its own varied hue, with lighter related shades for its child categories; reserve the neutral fill for “all categories.” Reuse colors for tags/buttons only when they convey the same semantic nature, not merely to create a repeating palette.
- **Kanban layout:** Show all active workflow stages without horizontal scrolling. Use responsive grids (7 stages normally, 8 with cancelled visible; collapse to 4 and 2 columns at narrower breakpoints), slim lanes, readable cards, and internal vertical scrolling where needed. Preserve business transitions and payment guards.
- **3D preview contrast:** Keep dimensions, material details, camera instructions, and camera preset controls on opaque/high-contrast panels above the dark render.

### 1.2 Color Tokens

```css
:root {
  /* Light / Industrial Storefront Surfaces */
  --color-bg: #FFFFFF;
  --color-bg-elevated: #FFFFFF;
  --color-surface: #F7F9F7;
  --color-surface-raised: #EEF4EE;
  --color-border: #DCE5DC;

  /* Text */
  --color-text-primary: #1A241A;
  --color-text-secondary: #445244;
  --color-text-muted: #6E7D6E;

  /* Brand Accents */
  --color-accent: #187115;        /* Brand green; primary CTA stays white on green */
  --color-accent-hover: #1E8A1B;
  --color-steel: #397500;
  --color-steel-hover: #2B5900;

  /* Status */
  --color-success: #187115;
  --color-danger: #B20000;
  --color-warning: #D97706;
}
```

Semantic badge fills are intentionally distinct from the theme tokens so that tag text remains dark and legible: warning `#F7DF91`, info `#B8E4F2`, accent/production `#DFC5EB`, success `#C8E6C1`, danger `#F3B9B9`, and muted `#D9DDDA`.

### 1.3 Typography

| Role | Font | Weight | Notes |
|---|---|---|---|
| Headings (`h1`-`h3`) | **Space Grotesk** / **Be Vietnam Pro** | 600-700 | Clean Vietnamese diacritic support with geometric industrial weight |
| Body & UI text | **Be Vietnam Pro** / **IBM Plex Sans** | 400-500 | Default UI font |
| Prices, Dimensions, SKUs & Tables | **Sans-serif + `tabular-nums`** | 600-700 | Replaces `font-mono` for crisp numeric legibility and aligned columns |

### 1.4 Spacing, Radius & Elevation
- Base spacing unit: `4px` (`4, 8, 12, 16, 24, 32, 48, 64, 96`).
- Border radius: approximately `4-6px` for inputs/buttons/tags, `10px` max for cards. Prefer square-corner tags over pill badges.
- Elevation: `1px` `--color-border` outline on cards at rest; introduce subtle shadow only on hover/focus (`0 4px 16px rgba(0, 0, 0, 0.08)` in light mode, `rgba(0, 0, 0, 0.3)` in dark mode).

### 1.5 Iconography and UI Punctuation
- Do not display arrows, checkmarks, crosses, emoji, or decorative icon glyphs as text anywhere in the site. Use inline SVG artwork for visual icons, and provide accessible labels when an icon conveys meaning.
- Write transitions and navigation instructions in plain words. Do not use em dashes as UI punctuation; use commas, periods, colons, or regular hyphens where appropriate.
- This rule applies to every route and shared component, including storefront, account, checkout, payment, and admin pages. Preserve meaningful mathematical notation and normal language punctuation.

---

## 2. Consolidated Feature Gap Tiers (Updated 2026-11-29)

> **Why items remain in these tables:** Every code defect and missing feature originally tracked here has been **implemented, compiled, and covered by unit/slice tests (`117/117` passing)** on `main`. Per the verification rule at the top of this plan, an item is only marked **100% closed** once its **live runtime / browser / owner-input check** has also been executed. The **Code Status** column separates finished engineering from remaining runtime sign-off.

### Tier 1 - Runtime & Production Sign-Off Gates (Code Complete; Live Run Pending)
| # | Item | Code & Unit-Test Status (`main` @ `257792e`) | Remaining Runtime / Deployment Action |
|---|---|---|---|
| 1 | Full cross-service order lifecycle end-to-end verification | **VERIFIED LIVE (2026-12-03):** `node scripts/e2e-smoke.mjs` passed **49/49 checks (`0 failed, 0 warnings`)** covering custom quote -> admin review -> prototype -> deposit -> production -> balance -> completion + S3 upload + standard VNPAY IPN. | Optional: capture one clean manual browser walkthrough for report screenshots. |
| 2 | Storefront & admin browser acceptance checks | **CODE & BUILD DONE:** All 19 Angular routes, pagination, mega-menu, 3D Quote Builder v2, Kanban, and error/loading states compile cleanly (`ng build`); `UC-02` (Google sign-in) verified by owner. | Click through `UC-01` (Mailpit reset) and `UC-03`–`UC-16` on desktop (`1440px`) and mobile (`375px`). |
| 3 | Production RBAC & network boundary enforcement | **CODE & COMPOSE ISOLATION DONE:** `JwtAuthGlobalFilter` strips spoofed `X-User-*` headers (`7` tests); `infra/docker-compose.yml` exposes only `:8080` (`api-gateway`) and `:4200` (`frontend`), keeping `8081–8083` private on `temnhaninox-net`; `application.yml` requires `${JWT_SECRET}` (dev fallback isolated to `application-dev.yml`). | When deploying to production, set `SPRING_PROFILES_ACTIVE=prod` with a strong `JWT_SECRET` and verify `CHECK_DIRECT=1 node scripts/e2e-smoke.mjs` denies direct port access. |

### Tier 2 - Architecture & Infrastructure Alignment
| # | Item | Code & Unit-Test Status (`main` @ `257792e`) | Remaining Runtime / Design Decision |
|---|---|---|---|
| 4 | Repeatable Docker / Nginx startup verification | **CODE DONE:** Multi-stage Dockerfiles (`api-gateway`, `auth`, `catalog`, `order`, `frontend`), `infra/docker-compose.yml`, Nginx `/api` proxy, and Mailpit are wired. | Run `docker compose -f infra/docker-compose.yml --env-file infra/.env up -d --build` from a clean state and confirm container health. |
| 5 | S3 object storage & private payment-proof streaming | **CODE & UNIT TESTS DONE:** SeaweedFS S3 (`forcePathStyle`) auto-creates `design-files`, `product-images`, `prototypes`, and private `payment-proofs`; `AdminPaymentProofController` streams proofs with `nosniff` (`S3StorageServiceTest` 6 tests). | Verify live file upload + admin proof lightbox on running Compose stack (SeaweedFS works out of the box; switching to MinIO is optional). |
| 6 | Admin order Kanban & single-screen cockpit | **CODE & BUILD DONE (Phase G):** `/admin` 5-tab cockpit + `/admin/board` responsive no-horizontal-scroll Kanban (8/4/2 columns) implemented and compiled. | Verify `UC-13` drag-and-drop transitions and rollback toasts in a live browser. |
| 7 | Separate `OrderStateMachineService` class name | **CLOSED (Design Choice):** All 8-state transitions, deposit gates, and `BALANCE_NOT_SETTLED` rules are enforced and unit-tested inside `AdminOrderService` (`15` tests) and `OrderService` (`7` tests). | None required (extracting a separate class is purely cosmetic). |

### Tier 3 - Quality & Reproducibility Evidence
| # | Item | Status (`main` @ `257792e`) | Remaining Action |
|---|---|---|---|
| 8 | Pricing engine boundary & coverage evidence | **RESOLVED:** JaCoCo `0.8.12` wired in `backend/pom.xml`; `PricingEngineServiceTest` (`10` tests) covers `1.00`/`1.01 mm` thickness boundary, `999`/`1000` bulk tier, VAT, 50% deposit, and `NULL` non-metal rate refusal. | Quote the exact JaCoCo percentage from `catalog-pricing-service/target/site/jacoco/index.html` if citing line/branch coverage. |
| 9 | Reproducible schema & seed startup check | **CODE DONE:** Per-service Flyway `V1` + `V2` migrations (`6` total), non-destructive `init.sql`, `seed_products.sql` (`11` categories, `37` products), and `dev-reset.sql` checked in. | Record one clean startup verification alongside Tier 2 #4. |

### Tier 4 - Business Rules, Deferred Scope & Completed Enhancements
| # | Item | Current Status (`main` @ `257792e`) |
|---|---|---|
| 10 | Google sign-in and forgot/reset-password | **CODE & TESTS DONE (Phase B):** `GoogleAuthServiceTest` (`4`) + `PasswordResetServiceTest` (`4`). Google sign-in verified by owner; reset link awaits `UC-01` Mailpit browser check. |
| 11 | Meaning of “1 ly” | **RESOLVED (2026-11-27):** `1 ly = 1 mm` (`THIN_SHEET_THRESHOLD_MM = 1.0`). Admin UI label updated to `"Ngưỡng tấm mỏng (1 ly = 1 mm)"`. |
| 12 | Mica/Decal pricing rate | **CODE SAFEGUARD DONE (`V2` migration + tests):** `5,000,000 đ/m²` applies to metals only; unconfigured non-metals are refused cleanly. **Owner input pending:** ask the uncle for the real `đ/m²` for Mica/Decal and enter it in `/admin` -> Định giá -> Giá theo vật liệu. |
| 13 | Official tax-authority VAT e-invoice PDF | **DEFERRED / OUT OF SCOPE:** Print-friendly order summary and Quote Builder A4 technical spec PDF (`spec-sheet-pdf.ts`) are implemented; official Red VAT serial is recorded via `vatInvoiceNumber`. ERP e-invoice integration remains future scope. |
| 14 | Customer-visible vs internal order notes | **RESOLVED & TESTED (`704faee`):** Flyway `V2__customer_progress_note.sql` separates `customerProgressNote` from internal `productionWorkerNote`/`adminInternalNote` (`OrderMapperVisibilityTest` passing). |
| 15 | Image previews & static asset sizing | **RESOLVED (Phase G):** Customer/admin thumbnails + `app-image-lightbox` + private proof streaming implemented. Compressing static showcase photos remains optional. |

---

## 3. Use-Case Checklist (verify manually)

| ID | Actor | Scenario | Steps | Expected result |
|---|---|---|---|---|
| UC-01 | Customer | Forgot password | `/login` to "Quên mật khẩu?" to enter email to open Mailpit (http://localhost:8025) to click link to set new password to log in with it | Same success message for unknown emails; link works once and expires after 1 h; reusing it fails |
| UC-02 | Customer | Google sign-in | Set `GOOGLE_CLIENT_ID` (backend) and `app-config.ts` (frontend), click the Google button | New CUSTOMER account created, JWT issued; an existing ADMIN email is refused; button hidden when no client ID |
| UC-03 | Visitor | Browse paginated catalog | Open `/products` with 37 seeded items | Shows page size (e.g., 12) + pagination bar; page 2 loads next set |
| UC-04 | Visitor | Use category mega-menu | Hover/click "Sản phẩm" in top nav | Dropdown shows nested categories (`Tem Nhãn` to `Inox`, `Nhôm`, `Đồng`, `Mica`, `Decal`, `CNC`, `Laser`, `Máy Móc`, `Hoá Chất`, `Vật Phẩm Lưu Niệm`) |
| UC-05 | Visitor | View product detail | Click a product card | Image gallery with thumbnail swap, full spec table, "Thêm vào giỏ" (`STANDARD_ITEM`) or "Tuỳ chỉnh kích thước 3D" (`CUSTOM_TEMPLATE`) |
| UC-06 | Admin | Create a new product | Admin to Products to New | Set name, category, type, upload images via `/api/v1/files/upload`, save; appears in catalog immediately |
| UC-07 | Admin | Edit a pricing rule | Admin to Pricing Rules to edit thin-sheet rate | Change persists; next quote calculation reflects new rate immediately |
| UC-08 | Customer | Track an order | Open Orders to select an order | Visual 7-step lifecycle stepper with status history |
| UC-09 | Any user | Mobile nav | Resize viewport to 375px | Nav collapses to hamburger drawer with all links reachable and no horizontal overflow |
| UC-10 | Any user | List error state | Stop backend, reload `/products` | Styled error state with retry button |
| UC-11 | Customer | Session expiry | Expired JWT on authenticated request | Redirects to login with notification |
| UC-12 | Admin | View dashboard | Open `/admin` | Live KPI widgets from `/api/v1/admin/dashboard/summary` |
| UC-13 | Admin | Kanban board | Open `/admin/board` (tab “Bảng Kanban”); drag a card from “Đang sản xuất” to “Sẵn sàng giao”; try the “ to  Sẵn sàng giao” button; drag a card to a column that is not allowed | Valid drag moves the card and writes a status log; invalid drop shows a toast telling you to open the order; “Hoàn tất” is refused until the balance is paid; cards open `/admin?order=<id>` |
| UC-14 | Admin | Preview uploaded images | Open an order that has a customer design image, a prototype and a payment proof | Thumbnails render in the inspector; clicking opens a full-size preview (Esc closes); non-image designs (.cdr/.ai) show a download tile |
| UC-15 | Admin | Mica/Decal pricing | Admin to Định giá to “Giá theo vật liệu”: enter a đ/m² for Mica / Decal, save; request a mica quote in `/quote-builder` | Before saving: the quote is refused with “Price per m2 is not configured yet...”; after saving: price = area (m²) × the mica rate; metals are unchanged |
| UC-16 | Customer | Order screens | `/account/orders` and `/account/orders/:id` at desktop and 375px | List shows status chips, payment progress and a “Cần thao tác” hint for orders awaiting sample approval/deposit; detail shows a numbered stepper, Vietnamese timeline labels, VAT as “10%”, payment history, and previewable design/prototype/proof images; no internal worker note |

---

## 4. Agent Execution Prompts

Run these as separate sessions, in order. **Stop after each and run the relevant Use-Case rows above before starting the next.**

### Manual Prerequisites
- Google sign-in: the OAuth Client ID is set in `GOOGLE_CLIENT_ID` (backend) and `frontend/src/app/core/config/app-config.ts`; verified working by the owner.
- Password reset needs Mailpit (`docker compose up mailpit`, UI at http://localhost:8025).
- Mica/Decal quotes need a per-material rate entered in Admin to Định giá (see Tier 4 #12).

---

### Phase A - Remaining Design System Polish [IMPLEMENTED & BUILD-VERIFIED ON `main`]

```
Apply the remaining design system updates from docs/PHASE_UI_IMPLEMENTATION_PLAN.md Section 1 across the Angular frontend.

### Scope
1. Standardize CSS variables (:root tokens from Section 1.2) in `frontend/src/styles.css` with clean light/dark surface support.
2. Ensure Google Fonts (`Space Grotesk` for headings and `Be Vietnam Pro` for UI/body) are loaded in `index.html` and mapped in `styles.css` / Tailwind config.
3. Ensure all numeric fields (prices, dimensions, SKUs, stock counts, table numbers) use `font-sans tabular-nums` instead of `font-mono`.
4. Upgrade product card top-left status badges (`GIA CÔNG 3D`, `CÓ SẴN`) to high-contrast solid pills (`bg-emerald-900/90 text-white backdrop-blur-sm`) so they remain crisp on dark product images.
5. Audit all cards/panels so border-radius is <= 10px with a 1px border outline at rest and subtle shadow on hover only.

### Verification
- Run `npm run build` with zero errors and visually inspect `/products` in both light and dark modes.
```

---

### Phase B - Auth Completeness (Google Sign-In + Forgot/Reset Password) [MERGED ON `main` — UNIT TESTS PASSING; `UC-02` OWNER-VERIFIED, `UC-01` MAILPIT CHECK PENDING]

```
Already implemented (see summary below). Do not re-run this prompt; use it only as the spec to verify against.

Implement Google sign-in and forgot/reset password for backend/auth-service (8081) and the Angular frontend, building on the existing JWT auth from Phase 1.

### Part 1: Database (new Flyway migration `backend/auth-service/src/main/resources/db/migration/V2__google_and_password_reset.sql`; do NOT edit init.sql or V1)
1. Alter `auth_schema.users`: add `auth_provider` (VARCHAR, 'LOCAL' | 'GOOGLE', default 'LOCAL'), add `google_id` (VARCHAR, nullable, unique), and make `password_hash` nullable.
2. New table `auth_schema.password_reset_tokens`: `id` (UUID PK), `user_id` (FK to users), `token` (VARCHAR, unique, indexed), `expires_at` (TIMESTAMP WITH TIME ZONE), `used_at` (TIMESTAMP WITH TIME ZONE, nullable).

### Part 2: backend/auth-service
1. Add `com.google.api-client:google-api-client` (`GoogleIdTokenVerifier`) and `spring-boot-starter-mail`.
2. `POST /api/v1/auth/google` - verify `{ idToken }` against `GOOGLE_CLIENT_ID`, find or create a `CUSTOMER` user (`authProvider=GOOGLE`, `googleId=sub`), and return the standard `ApiResponse<AuthResponse>` JWT.
3. `POST /api/v1/auth/forgot-password` - accept `{ email }`, always return a generic success response, generate a 1-hour UUID reset token if the user exists, and send a reset link (`http://localhost:4200/reset-password?token=<token>`) via Spring Mail (`localhost:1025`).
4. `POST /api/v1/auth/reset-password` - validate `{ token, newPassword }` (exists, unexpired, unused), update `password_hash` (BCrypt), and set `used_at = NOW()`.

### Part 3: infra/docker-compose.yml
Add a `mailpit` service (`axllent/mailpit`) exposing SMTP on `1025` and Web UI on `8025`.

### Part 4: frontend
1. Load `https://accounts.google.com/gsi/client` in `index.html` and wire "Đăng nhập với Google" on the Login page to `POST /api/v1/auth/google`.
2. Build `ForgotPasswordComponent` (`/forgot-password`) and `ResetPasswordComponent` (`/reset-password`) styled with the NVX design system.

### Verification
- Verify UC-01 and UC-02 manually using Mailpit at `http://localhost:8025` and run JUnit tests for `auth-service`.
```

**Phase B implementation summary (merged on `main`, `auth-service` 18/18 JUnit tests passing):**
- Flyway `V2__google_signin_and_password_reset.sql` (validated on Postgres 16): `auth_provider`, `google_id` (unique), nullable `password_hash` and `phone`, `password_reset_tokens` (stores SHA-256 hash only).
- `POST /api/v1/auth/forgot-password` (always generic 200), `POST /api/v1/auth/reset-password` (1 h, single use, invalidates all of the user's tokens), `POST /api/v1/auth/google` (verifies via Google tokeninfo, checks audience + `email_verified`, never links to an ADMIN account).
- Spring Mail + Mailpit in compose; frontend `/forgot-password`, `/reset-password`, Google button on `/login`.
- Manual prerequisite: create the Google OAuth Client ID and set it in two places (backend env + `app-config.ts`).
- Known limits: tokeninfo adds one HTTP call per Google login (fine at this scale; switch to `GoogleIdTokenVerifier` if volume grows); no rate limit on forgot-password yet; no "change password" screen for logged-in users yet.

---

### Phase C - Catalog Pagination, Mega-Menu, Mobile Drawer & Product Detail Page [IMPLEMENTED; MANUAL CHECKS PENDING]

```
Implement catalog pagination, the data-driven category dropdown menu, mobile drawer nav, and the detailed product page.

### Part 1: frontend - PaginatorComponent
Build a reusable `PaginatorComponent` (prev/next, page numbers, current-page highlight, `tabular-nums`) and wire `page`, `size`, and `totalPages` from `PageResponse<Product>` into `/products` and admin list views.

### Part 2: frontend - NavbarComponent
1. Use the cached `/api/v1/catalog/categories` tree to render a hover/click dropdown menu under "Sản phẩm" matching the nested hierarchy (`Tem Nhãn` to `Inox`, `Nhôm`, `Đồng`, `Mica`, `Decal`, `CNC`, `Laser`, `Máy Móc`, `Hoá Chất`, `Vật Phẩm Lưu Niệm`).
2. Add a mobile drawer below `768px` with a hamburger toggle, Escape/outside-click close handling, and zero horizontal overflow.

### Part 3: frontend - ProductDetailComponent (`/products/:slug`)
1. Breadcrumb trail (`Trang chủ / Category / Product name`).
2. Image gallery with main photo, thumbnail strip switcher using `galleryUrls` / `images[]`, and fallback placeholder on missing images.
3. Full specification table (material, default dimensions, thickness, processing method, estimated lead time).
4. Differentiated CTA: quantity selector + "Thêm vào giỏ" for `STANDARD_ITEM`, or "Tuỳ chỉnh kích thước 3D" routing to `/quote-builder` pre-filled with the product's material and category for `CUSTOM_TEMPLATE`.

### Verification
- Confirm UC-03, UC-04, UC-05, and UC-09 pass manually on desktop and a `375px` mobile viewport.
```

---

### Phase D - Admin Product & Pricing Management [IMPLEMENTED; MANUAL CHECKS PENDING]

```
Build the admin UI for product and pricing-rule management wired to the existing backend admin endpoints.

### Part 1: frontend - AdminProductListComponent & AdminProductFormComponent
1. Paginated product table with image thumbnail, name, SKU, category, product type, price/stock, active toggle, and edit/delete actions, plus search and category/type filters.
2. Create/edit product form supporting `STANDARD_ITEM` (fixed price, stock quantity) and `CUSTOM_TEMPLATE` (material, processing method, default dimensions).
3. Multi-image uploader wired to `POST /api/v1/files/upload` with thumbnail previews, reordering, and image removal.

### Part 2: frontend - AdminPricingRuleListComponent
1. Owner-editable form for `pricing_rules` (`THIN_SHEET_RATE_M2`, `THICK_METAL_MULTIPLIER`, `THIN_SHEET_THRESHOLD_MM` with explicit `mm` unit label, `BULK_DISCOUNT_MIN_QTY`, `BULK_DISCOUNT_RATE`, `VAT_RATE`, `DEPOSIT_RATE`).
2. Ensure updates persist via `PUT /api/v1/admin/pricing/rules` and immediately affect new quote calculations on `/quote-builder`.

### Verification
- Confirm UC-06 and UC-07 pass manually end-to-end.
```

---

### Phase E - Hardening Before Phase 5 [MERGED ON `main` — UNIT TESTS PASSING; LIVE COMPOSE/SANDBOX CHECK PENDING]

Done on branch `hardening/phase5-prep` (review the diff, then run `cd backend && mvn test` and start all services):

| # | Change | How to verify |
|---|---|---|
| E1 | VNPAY **IPN** endpoint `GET /api/v1/payments/vnpay-ipn` (public in gateway) returning VNPAY's `{RspCode, Message}`; shared signature check; **amount must match** `vnp_Amount = amount×100`; processing is idempotent (only `PENDING` changes), so IPN + browser return in any order never double-count. | 4 new tests in `PaymentServiceTest`. Manually: pay in sandbox, close the tab before returning, confirm order still reaches `IN_PRODUCTION`. IPN needs a public URL (e.g. ngrok) registered in the VNPAY merchant portal. |
| E2 | **Secrets**: no more hardcoded fallbacks in `application.yml`. Local dev uses `application-dev.yml` (active by default). Production sets `SPRING_PROFILES_ACTIVE=prod` and must supply `JWT_SECRET`, `POSTGRES_PASSWORD`, `ADMIN_EMAIL`/`ADMIN_PASSWORD`, `S3_*`, `VNPAY_*` or the service fails to start. See `infra/.env.example`. | Start with `SPRING_PROFILES_ACTIVE=prod` and no env to startup error. Start normally to works as before. |
| E3 | **Flyway** per service (`db/migration/V1__baseline_*.sql`, history table in each service's own schema, `baseline-on-migrate` so your existing DB is adopted, not rebuilt). `init.sql` no longer drops anything; `infra/postgres/dev-reset.sql` is the explicit dev wipe. Baseline SQL was checked to produce a schema identical to the old `init.sql` (pg_dump diff) with 5 materials, 7 pricing rules, 12 compatibility rows. | Start each service on your existing DB: Flyway should log "Successfully baselined". On an empty DB: it should create everything and Hibernate `validate` must pass. All future schema changes = new `V2__...sql`, never edit V1. |

**Still open after Phase E**
- Downstream services still trust `X-User-*` headers: fix by network isolation (compose) now; consider a gateway-signed internal token later.
- Existing admin keeps its old password; change it manually (no password-change UI yet - add with Phase B).
- Phase B Part 1 must now be a Flyway migration `auth-service/.../V2__google_and_password_reset.sql`, not an edit to `init.sql`.
- Pricing unit/rate questions in Section 5 still block trusting any quote.

---

### Phase F - Automated verification & guard fixes [MERGED ON `main` — UNIT TESTS PASSING; LIVE SMOKE SCRIPT RUN PENDING]

Branch `feature/e2e-smoke-and-coverage` (includes Phase B):
- **Bug fixed:** admin could move an order to `COMPLETED` without the full balance being verified (the `BALANCE_NOT_SETTLED` error code existed but was never used). `AdminOrderService.updateOrderStatus` now enforces `paidAmount >= totalAmount`; 2 new tests.
- **`scripts/e2e-smoke.mjs`** (Node 18+, no dependencies): auth and role checks (401/403, admin cannot use the cart), password-reset enumeration safety, pricing vector (INOX_304 100×50×2 mm ×10 = 33,702.50/unit, +10% VAT), custom order `QUOTE_PENDING to QUOTE_APPROVED to PROTOTYPING to AWAITING_DEPOSIT to IN_PRODUCTION to READY_FOR_DELIVERY to COMPLETED` including the guards (no production before deposit, no completion before balance), status history, cross-customer isolation, standard-item order, and VNPAY IPN (wrong amount 04, bad signature 97, success 00, replay 02). Creates throw-away users/orders: dev DB only. `CHECK_DIRECT=1` also reports whether service ports are reachable directly.
- Run: start Postgres + object storage + the 4 services (or compose), then `node scripts/e2e-smoke.mjs`. Exit code 1 on any failure.

**Decisions recorded for the remaining Tier 2 items**
- Admin layout (#6, Kanban + single-screen cockpit): the tabbed inspector supports full order handling; the requested at-a-glance board is now implemented at `/admin/board`. Continue to validate the board in a real browser.
- `OrderStateMachineService` (#7): transitions live in `AdminOrderService`/`OrderService` and are unit-tested; extract only if you want it as a showcase of design, not for correctness.
- Storage (#5): decide whether to retain SeaweedFS or move to MinIO. Payment proofs are stored in the private `payment-proofs` bucket and are displayed through an authenticated admin stream, not by exposing a direct public object URL.

---

### Phase G - Admin Kanban, UI/UX polish, image previews & per-material pricing [MERGED ON `main` — FRONTEND BUILD & 117 BACKEND TESTS PASSING; LIVE BROWSER PASS PENDING]

**G1 - Kanban board** (`frontend/src/app/features/admin/order-board/`, route `/admin/board`, guarded by `adminGuard`)
- One lane per visible status with counts; completed/cancelled hidden by default. Lanes are arranged in a responsive grid with no horizontal scrolling. Data via one `getOrders` request per status (`forkJoin`); search + type filter client-side; silent 60 s refresh (paused while dragging or when the tab is hidden).
- Cards: order code, order type, recipient, total units (separate from line-item count), total, paid-% bar, VAT tag, and age/stale tag.
- Moves allowed by drag or the card's button: `IN_PRODUCTION to READY_FOR_DELIVERY`, `READY_FOR_DELIVERY to COMPLETED` (blocked until paid ≥ total, mirroring the backend `BALANCE_NOT_SETTLED` guard), and cancel from any non-terminal status. Everything else opens the inspector (`/admin?order=<id>`) because it needs data. Optimistic update with rollback + toast.
- Limitation: drag-and-drop is HTML5 DnD (no touch drag on phones - use the card buttons there). Counts for completed/cancelled show only the page size (15).
- The board's responsive layout is 7 columns normally and 8 when cancelled is shown on wide screens, 4 columns at medium widths, and 2 on phones. Cards may scroll vertically within their own lane.

**G2 - Shared UI primitives** (`frontend/src/styles.css` `.tni-*`, `shared/utils/order-ui.ts`, `shared/components/image-lightbox/`)
- Status/type/payment solid-fill square tags, progress bars, switch, avatars, thumbnails, empty states, sticky-header tables, filters; one place for Vietnamese status/phase/method labels and tones; `app-image-lightbox` (Esc to close, “open original”). Palette rules: green success, amber warning, blue info, mauve accent, red danger, gray neutral, all with dark label text.
- Shared action buttons: primary actions remain white on brand green; secondary actions use neutral gray, ghost actions amber, destructive actions red, with dark text on non-primary fills. Catalog sidebar, quote step navigation, quantity presets, file picker, and 3D camera controls use the same accessible filled-control direction.
- Catalog category filters assign a varied hue to every top-level category and use lighter shades for its subcategories; “all categories” and reset remain neutral. These category colors are distinct from semantic status tags, whose shared colors remain consistent when the meaning is the same.

**G3 - Admin cockpit polish** (`admin-cockpit.component.ts`)
- Orders: status pill filter, table with type/VAT chips, payment progress, selected-row accent, helpful empty state; inspector shows a localized status chip, thumbnails for the customer's design, the prototype and payment proofs (click to enlarge), payment phase/method/status in Vietnamese.
- Pricing: new “Giá theo vật liệu” panel (per-material đ/m², saves through `PUT /api/v1/admin/catalog/materials/{id}`); labels clarify that 1 ly = 1 mm and that the global thin-sheet rate is for metals.
- Products: thumbnail + name/SKU cell, type tag, price, stock tag (out / low / ok), on/off switch instead of a bare checkbox, row actions as text actions, better search bar and empty state. Customers: avatar, e-mail under the name, active/blocked tag.
- Action columns keep clear of the floating contact buttons on wide screens.
- Payment proofs are retrieved with an authenticated admin API call from the fixed private `payment-proofs` bucket. The catalog service validates object keys and streams safe image/PDF types; API gateway routes the admin endpoint. Do not render direct private S3 links.

**G4 - Customer order screens** (`features/account/orders/`)
- List to responsive cards with status/type chips, paid-% bar, a “Cần thao tác” banner and filters (Tất cả / Cần thao tác / Đang xử lý / Hoàn tất-Đã hủy), a contextual button (Duyệt mẫu / Đặt cọc / Theo dõi).
- Detail to numbered stepper (vertical on phones), status chip in the header, VAT shown as a percentage (it showed `0.1%` before), payment history with chips and receipt thumbnails, previewable design/prototype images, timeline with Vietnamese labels instead of raw enum names, progress bar in the totals, cleaner bank-transfer form. The internal `productionWorkerNote` is no longer shown to customers (see Tier 4 #14).

**G5 - Pricing change for Mica/Decal** (backend, `catalog-pricing-service`)
- `V2__material_specific_thin_sheet_rate.sql`: `materials.thin_sheet_rate_per_m2` becomes nullable and is cleared for non-metal materials (Mica/Decal were seeded with the metal 5,000,000).
- `PricingEngineService`: thin-sheet price uses the material's own rate; if it is null a *metal* falls back to the global `THIN_SHEET_RATE_M2`, a *non-metal* throws `VALIDATION_ERROR` (“Price per m2 is not configured yet for ...”). `Material` no longer defaults the rate to 5,000,000; `MaterialRequest.thinSheetRatePerM2` is optional.
- Tests: the mica test now uses an explicit 2,000,000 đ/m² test rate (100×50 mm to 10,000 đ/unit); new test `calculateQuote_nonMetalWithoutOwnRate_isRefusedInsteadOfUsingMetalRate` (**compiled & passing** in `PricingEngineServiceTest`, 10/10 tests). The smoke script's pricing vector (INOX_304) is unaffected.

**Additional implementation notes (2026-11-28 / 2026-11-29)**
- Payment verification requires an uploaded receipt for bank-transfer approvals, rejects manual changes to VNPAY transactions, and verifies only the selected transaction; tests cover preserving other pending attempts.
- `OrderSummaryResponse` now includes `totalQuantity`, mapped as the sum of each order item's quantity; the frontend model consumes it for Kanban quantity tags while retaining `itemCount` as the number of lines (**compiled & passing** in `order-service`, 65/65 tests).
- Admin theme/account controls and underline navigation, responsive order inspector/proof preview and order views, product editor navigation and image ordering, storefront theme/account order, product quantity selector and detail gallery, cart/profile tags, quote-builder controls, and 3D preview instructions/readability were refined during the UI pass (including borderless storefront polish in `257792e`).
- The quote 3D workspace is taller; the model is normalized to the current width/height proportions and the camera auto-fits when dimensions change. Product links supply product default dimensions, while standalone quote-builder visits use the documented 80 × 40 × 0.8 mm fallback.
- Product and quote contracts currently do not include a shape field, and pricing uses width × height as rectangular area. Do not present non-rectangular 3D shapes as production-accurate until shape metadata and matching pricing rules are added end to end.
- Latest checked on `main` (`257792e`): `mvn -f backend/pom.xml test` (`117/117` passing) and `npm --prefix frontend run build` succeed cleanly. Live visual browser pass and `node scripts/e2e-smoke.mjs` remain to be run against the started stack.

**Verification for Phase G:** Run Maven tests for `catalog-pricing-service` and `order-service` plus the gateway route; run `npm run build`; visually verify the new responsive grid and color hierarchy; verify UC-13 to UC-16; run `node scripts/e2e-smoke.mjs`.

---

## 5. Business Rules - Owner Answers & What Is Still Open
**Resolved (2026-11-27)**
1. **“1 ly” = 1 mm.** Thin-sheet rule applies to thickness ≤ 1.0 mm (unchanged in code).
2. **5,000,000 đ/m² is for metals only.** It does not apply to Mica/Decal; those use their own per-material đ/m² rate.

**Still open - ask the uncle**
3. The actual đ/m² price for Mica and for Decal (they may need two different materials/rates; today “Mica / Decal Công Nghiệp” is one material).
4. Whether the ×5 multiplier for thick metal (> 1 mm, price = weight × price/kg × 5) is the intended rule or a placeholder.
5. ~~Customer-visible progress note~~ — implemented (Tier 4 #14); admin writes it in the order panel when moving an order forward.
6. Bucket decision: SeaweedFS vs MinIO (Tier 2 #5). Payment proofs already use the private `payment-proofs` bucket.

---

## 6. Post-Core Feature Phases H–K (Implemented on `main`; Live External Checks Pending)
Phases H–K have all been implemented, merged onto `main` (`b1c28f8` and `257792e`), and verified via `mvn test` (`117/117`) and `npm run build`. Only live external-credential / browser checks and optional priced add-on confirmation remain.

**H — VNPAY sandbox, hardened & ready for live run (`b1c28f8`, unit-tested).** Implemented: `vnp_ExpireDate` (GMT+7), unique `vnp_TxnRef` per attempt, IPv4 `vnp_IpAddr` normalization, ASCII `vnp_OrderInfo`, Vietnamese response-code messages + retry button on `/payment/vnpay-return` creating a new `txnRef`, double-payment guards (`PENDING` within expiry or already paid), unit tests (`PaymentServiceTest` 17 tests), extended `scripts/e2e-smoke.mjs`, and `docs/vnpay-sandbox-runbook.md`. Remaining manual check: set real sandbox `VNPAY_TMN_CODE`/`VNPAY_HASH_SECRET` in `infra/.env`, start a `cloudflared`/`ngrok` tunnel for `/api/v1/payments/vnpay-ipn`, and walk through the 6-step checklist in `docs/vnpay-sandbox-runbook.md`.

**I — Telegram bot (`b1c28f8`, unit-tested).** Implemented: Vietnamese HTML-escaped alerts (`1.250.000 đ` + `{FRONTEND_URL}/admin?order=<id>` deep link) for new custom quotes, new standard (`DIRECT_STORE_ORDER`) order, customer cancellations, `READY_FOR_DELIVERY`, payment proofs, and VNPAY confirmations; `AFTER_COMMIT` + `@Async` dispatch; `@Scheduled` daily 08:00 `Asia/Ho_Chi_Minh` stale-order digest (> 3 days in `QUOTE_PENDING`/`AWAITING_DEPOSIT`/`PROTOTYPING`); token-safe error logging; 7 unit tests in `TelegramNotificationServiceTest`; and `docs/telegram-setup.md`. Remaining manual check: set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in `infra/.env` and verify a live message. Out of scope for now: inline “Duyệt / Từ chối” buttons / webhooks.

**J — Simple AI chatbot (side window) (`257792e`, implemented & unit-tested).** Placed inside `catalog-pricing-service` (`GET /api/v1/chat/config`, `POST /api/v1/chat` SSE) with optional-auth JWT parsing in `JwtAuthGlobalFilter` and caller-only order context from `order-service` (never `productionWorkerNote`/`adminInternalNote`). System prompt built from `docs/chatbot-faq.md` (workshop survey + About/Contact info), catalog summary, and verbal pricing rules (never quotes exact prices; refers to `/quote-builder` and `098 98 20 101`). Guardrails: `AI_CHAT_ENABLED=false` default, max 10 messages / 1,000 chars, 20 msgs / 10 min rate limit, 30s timeout, metadata-only logging (`ChatServiceTest` 6 tests, `ChatControllerTest` 5 tests). Frontend `AiChatWidgetComponent` merges into the floating contact dock (desktop side panel / mobile full-screen sheet, disclaimer, suggested questions, clear, `Esc` closes, dark/AMOLED mode). Remaining manual check: start `llama-server` (`Qwen3.5` 3B/7B `Q4_K_M`), set `AI_CHAT_ENABLED=true`, and verify streaming in browser (`docs/ai-chat-setup.md`).

**K — Enhanced 3D Quote Builder v2 (`257792e`, implemented & build-verified).** Implemented: (1) `300 ms` debounced `POST /api/v1/quotes/calculate` retaining previous price while recalculating + clear refusal messaging for unconfigured materials, (2) PNG/JPG/SVG artwork preview (`<= 5 MB`, plus `.cdr`/`.ai`/`.pdf`/`.dxf` badge) projected with procedural etched/engraved bump & roughness maps and scale/X/Y/rotation controls, (3) 3 lighting presets (`Studio`, `Xưởng sáng`, `Ánh nghiêng`), full GPU resource disposal, `prefers-reduced-motion`, touch orbit, and 2D WebGL fallback, (4) shareable URL query parameter sync (`"Sao chép link báo giá"`), and (5) zero-dependency A4 Vietnamese technical spec-sheet PDF generator (`spec-sheet-pdf.ts`, `"Tải bản vẽ kỹ thuật (PDF)"`). Deferred until owner confirms workshop pricing: priced hole/corner-radius/mounting DB add-ons.

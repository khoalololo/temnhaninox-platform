# Tem Nhan Inox Platform (`temnhaninox-platform`)

B2B/B2C e-commerce platform, interactive 3D nameplate quote builder, and workshop operations portal built for **Xuong Gia Cong Ki Nghe NVX - Sai Gon** (`temnhaninox.com`, District 12, Ho Chi Minh City).

Replaces manual Zalo/Excel quoting and paper order tracking with deterministic server-side pricing, browser-based 3D metal preview, split deposit/balance payments, and an 8-stage fulfillment pipeline.

---

## Key Features

- **Piecewise `BigDecimal` Pricing Engine (`catalog-pricing-service`):**
  - Thin sheets (`<= 1.0 mm`): area-based valuation (`5,000,000 VND/m²` for metals; per-material rate for non-metals, refusing unconfigured `MICA_DECAL` rather than falling back to metal rates).
  - Thick metals (`> 1.0 mm`): mass-based valuation (`volume_m3 × density_kg_m3 × price_per_kg × 5.0`) using alloy densities (`Inox 304/201`, `Aluminum`, `Copper/Brass`).
  - Automatic `10%` bulk discount at `>= 1,000` units, optional `10%` Vietnamese Red VAT invoice, and `50%` deposit calculation with `RoundingMode.HALF_UP`.
- **Interactive 3D Quote Builder (`Angular 18` + `Three.js`):**
  - Millimeter-scaled PBR metal/plastic preview, 4-corner mounting rivets, customer logo/artwork projection (`PNG/JPG/SVG`) with transform sliders, 3 lighting presets, automatic 2D canvas fallback when WebGL is unavailable, shareable quote URLs, CAD/vector upload (`<= 50 MB`, 8 extensions), and client-side A4 technical spec PDF export.
- **Dual Checkout & 8-State Fulfillment Lifecycle (`order-service`):**
  - Ready-made items create `DIRECT_STORE_ORDER` (`AWAITING_DEPOSIT`, `100%` upfront); custom items create `CUSTOM_QUOTE_ORDER` (`QUOTE_PENDING` → `QUOTE_APPROVED` → `PROTOTYPING` → `AWAITING_DEPOSIT` → `IN_PRODUCTION` → `READY_FOR_DELIVERY` → `COMPLETED` / `CANCELLED`).
  - Immutable `OrderItem` snapshots frozen at checkout so later catalog edits never alter placed orders.
  - Hard server-side guards: prototype approval before deposit, verified deposit before production, and `BALANCE_NOT_SETTLED` blocking `COMPLETED` until `paidAmount >= totalAmount`.
- **Payments & Security (`api-gateway`, `auth-service`, `order-service`):**
  - Stateless HS256 JWT authentication, Google OAuth 2.0 sign-in, SHA-256 single-use password reset tokens (`Mailpit` in dev, `Gmail STARTTLS :587` in live testing), and bidirectional RBAC (`CUSTOMER` blocked from `/admin/**`; `ADMIN` blocked from shopping/checkout/VNPAY).
  - VNPAY 2.1.0 HMAC-SHA512 signed redirect URLs, localized browser return (cancel code `24` retry with new `txnRef`), and idempotent server-to-server IPN (`RspCode` `00/01/02/04/97`).
  - Manual bank-transfer receipts stored in a private S3 bucket (`payment-proofs`, `url = null`) and streamed exclusively to authenticated admins with `X-Content-Type-Options: nosniff`.
- **Admin Operations Cockpit, Kanban & Alerts:**
  - 5-tab `/admin` cockpit (KPIs, Order Queue & Inspector, Catalog CRUD, Materials/Pricing Rules, Customer Directory) plus an 8-column `/admin/board` Kanban view.
  - Separated internal notes (`adminInternalNote`, `productionWorkerNote`) and customer-visible `customerProgressNote`.
  - Asynchronous `AFTER_COMMIT` Telegram Bot operational alerts and daily `08:00 ICT` stale-order digest.
- **Optional Read-Only AI Support Assistant:**
  - Feature-flagged (`AI_CHAT_ENABLED=false` by default) SSE streaming assistant backed by a local OpenAI-compatible `llama-server` (`Qwen3.5`), grounded in workshop FAQs, live catalog data, and (when signed in) the caller's own recent orders, with sliding-window rate limiting (`20 msg / 10 min`).

---

## Architecture & Tech Stack

| Layer | Technology | Port | Responsibility |
| --- | --- | --- | --- |
| **Frontend** | Angular 18 (standalone, Signals), TypeScript 5.5, Three.js, Tailwind CSS 3.4, Nginx | `4200` | Storefront (19 routes, Light/Dark themes), 3D Quote Builder, Admin Cockpit & Kanban, AI Chat Widget |
| **API Gateway** | Spring Cloud Gateway (WebFlux / Netty), JJWT 0.12.6 | `8080` | Single HTTP ingress, CORS, HS256 JWT verification, header-spoofing stripping (`X-User-*`), RBAC |
| **Auth Service** | Spring Boot 3.3.5, Java 17, Spring Security, Flyway | `8081` | Registration, BCrypt login, Google OAuth 2.0, password reset email, saved B2B VAT profiles |
| **Catalog & Pricing** | Spring Boot 3.3.5, AWS SDK v2 (S3), Flyway | `8082` | Catalog CRUD, compatibility rules, `BigDecimal` pricing engine, S3 uploads/private streaming, SSE AI chat |
| **Order Service** | Spring Boot 3.3.5, `@Async`, `@Scheduled`, Flyway | `8083` | Persistent cart, dual checkout, 8-state machine, VNPAY 2.1.0 & IPN, Telegram alerts & daily digest |
| **Database** | PostgreSQL 16 (`temnhaninox_db`) | `5432` | 15 tables across 3 isolated schemas (`auth_schema`, `catalog_pricing_schema`, `order_schema`), `ddl-auto=validate` |
| **Object Storage & Mail** | SeaweedFS S3 (`4` buckets), Mailpit / Gmail STARTTLS | `9000` / `8025` | `design-files`, `product-images`, `prototypes`, private `payment-proofs`; dev/live password reset mail |

---

## Repository Structure

```text
temnhaninox-platform/
├── backend/
│   ├── pom.xml                     # Multi-module Maven reactor
│   ├── common-lib/                 # Shared DTOs, enums, ErrorCode (15 codes), ApiResponse, GlobalExceptionHandler
│   ├── api-gateway/                # Reactive Spring Cloud Gateway + JwtAuthGlobalFilter
│   ├── auth-service/               # Identity, OAuth2, password recovery, VAT profiles (auth_schema)
│   ├── catalog-pricing-service/    # Catalog, BigDecimal pricing, S3 storage, SSE AI chat (catalog_pricing_schema)
│   └── order-service/              # Cart, orders, state machine, VNPAY 2.1.0, Telegram alerts (order_schema)
├── frontend/                       # Angular 18 SPA + Three.js PBR 3D viewer + Tailwind CSS
├── infra/
│   ├── docker-compose.yml          # Full containerized stack
│   ├── .env.example                # Environment variable template
│   ├── nginx/default.conf          # Frontend SPA + /api/* reverse proxy
│   └── postgres/                   # Schema bootstrap scripts
├── scripts/
│   └── e2e-smoke.mjs               # Zero-mock 49-assertion cross-service E2E integration suite
├── docs/                           # Operational runbooks & project documentation
└── PROJECT_STATUS.md               # Current verification snapshot
```

---

## Quick Start

### 1. Configure Environment
Copy the environment template and fill in your local values (`infra/.env` is git-ignored):

```bash
cp infra/.env.example infra/.env
```

### 2. Run with Docker Compose
```bash
docker compose -f infra/docker-compose.yml --env-file infra/.env up -d --build
```

- Storefront: `http://localhost:4200`
- API Gateway: `http://localhost:8080`
- Mailpit Inbox (dev): `http://localhost:8025`
- SeaweedFS S3: `http://localhost:9000`

### 3. Or Run Locally (IDE / CLI)
Start PostgreSQL 16 (port `5432`) and SeaweedFS/MinIO S3 (port `9000`), run the four Spring Boot apps (`api-gateway`, `auth-service`, `catalog-pricing-service`, `order-service`) with environment variables from `infra/.env`, then start the Angular dev server:

```bash
npm --prefix frontend install
npm --prefix frontend start
```

---

## Verification & Testing

1. **Backend Unit & Controller Slice Tests (`117/117` passing across 21 test classes):**
   ```bash
   mvn -f backend/pom.xml test
   ```
2. **Frontend Production Build:**
   ```bash
   npm --prefix frontend run build
   ```
3. **Zero-Mock Cross-Service E2E Integration Suite (`49/49` passing against live services):**
   ```bash
   node scripts/e2e-smoke.mjs
   ```
   *(Auto-loads `infra/.env`; exercises auth/RBAC, piecewise pricing, S3 upload, full custom order lifecycle `QUOTE_PENDING -> COMPLETED`, balance/deposit guards, and VNPAY cancel/retry/IPN `00/01/02/04/97`.)*

---

## Documentation

- [Project Status](PROJECT_STATUS.md) — Current build and verification snapshot
- [Feature Completion Plan](docs/feature_completion_plan.md) — Roadmap and rollout checklist
- [VNPAY Sandbox Runbook](docs/vnpay-sandbox-runbook.md) — Sandbox credentials, tunnel setup, NCB test card, and 6-step verification
- [Telegram Operations Setup](docs/telegram-setup.md) — `@BotFather` token, chat ID discovery, and alert events
- [AI Chat Setup](docs/ai-chat-setup.md) — Local `llama-server` configuration and guardrails
- [Workshop Chatbot FAQ](docs/chatbot-faq.md) — Grounded Vietnamese workshop knowledge base

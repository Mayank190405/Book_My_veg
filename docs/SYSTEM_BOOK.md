# Book My Veg — Complete System Book & Living Changelog

> **Purpose:** Single source of truth for the Book My Veg platform architecture, business logic, APIs, integrations, operations, and chronological system updates.
> **Production Domain:** `https://bookmyveg.co.in`
> **Last Updated:** `2026-12-11`

---

## Table of Contents
1. [Architecture & Infrastructure](#1-architecture--infrastructure)
2. [Portals & User Roles](#2-portals--user-roles)
3. [Core Data Models](#3-core-data-models)
4. [Store Selection & Fulfillment Rules](#4-store-selection--fulfillment-rules)
5. [Product Catalog, Multi-Photo & Website Visibility](#5-product-catalog-multi-photo--website-visibility)
6. [Customer Categories (Tiers) & MBG ChatHub Sync](#6-customer-categories-tiers--mbg-chathub-sync)
7. [POS, Credit Dues & Payment Flows](#7-pos-credit-dues--payment-flows)
8. [WhatsApp Messaging & Notifications](#8-whatsapp-messaging--notifications)
9. [API Route Map](#9-api-route-map)
10. [Deployment & Operations Runbook (EC2)](#10-deployment--operations-runbook-ec2)
11. [Timely Updates (Living Changelog)](#11-timely-updates-living-changelog)

---

## 1. Architecture & Infrastructure

Book My Veg runs as a containerized multi-service stack orchestrated by `docker-compose.yml` behind Nginx on AWS EC2 (`/home/ubuntu/apps/Book_My_veg`).

| Container | Service | Port (Host → Container) | Stack / Role |
| :--- | :--- | :--- | :--- |
| `bmv-client` | Next.js 16 (App Router, PWA) | `3000:3000` | Customer Storefront, Admin Portal, POS UI |
| `bmv-server` | Node.js / Express / TypeScript + Socket.io | `5000:5000` | Core REST API, Prisma ORM, FIFO Inventory, Cron/Queues |
| `bmv-db` | PostgreSQL 15 (`postgres:15-alpine`) | `5435:5432` | Primary relational database (`bookmyveg`) |
| `bmv-redis` | Redis 7 | `6385:6379` | API caching, trending products, BullMQ queues |
| `bmv-easebuzz` | Easebuzz Node.js Kit | `3003:3000` | Payment gateway signing & transaction proxy |

### Key Directories
- `client/` — Next.js frontend (`src/app/(app)` storefront, `src/app/admin` dashboard, `src/app/pos` POS terminal, `src/app/pay` payment links).
- `server/` — Express backend (`src/controllers`, `src/services`, `src/routes`, `src/modules/messaging`, `prisma/schema.prisma`).
- `paywitheasebuzz-nodejs-lib/` — Easebuzz gateway integration service.
- `docs/` — Technical & operational documentation (`SYSTEM_BOOK.md`, `IMAGE_GUIDELINES.md`, incident/remediation packs).

---

## 2. Portals & User Roles

Roles defined in `server/prisma/schema.prisma`:
- `USER` — Storefront customer (OTP/phone login, orders, saved addresses, wallet/dues).
- `ADMIN` / `SUPER_ADMIN` — Global owner access across all stores, reports, users, and financial controls.
- `STORE_ADMIN` — Store hub manager (also supports virtual Store PIN logins with token ID `STORE_<locationId>`).
- `POS_OPERATOR` — In-store counter billing, cash denominations, due settlement, WhatsApp due reminders.
- `PURCHASE_MANAGER` — Procurement, purchase orders, P&L across assigned locations.
- `MANAGER` — Store operations & daily product reports.
- `PACKING` — Order packing & QR verification (`/packer`).
- `DELIVERY_PARTNER` — Delivery assignment, OTP delivery confirmation, cash collection (`/driver`).

### Frontend Routes
- **Storefront (`client/src/app/(app)/`):** `/`, `/products`, `/products/[id]`, `/categories`, `/cart`, `/checkout`, `/account`, `/orders`, `/pay`
- **Admin (`client/src/app/admin/`):** `/admin/dashboard`, `/admin/stores`, `/admin/products`, `/admin/categories`, `/admin/variants`, `/admin/inventory`, `/admin/orders`, `/admin/users`, `/admin/reports`, `/admin/reports/customers`, `/admin/reports/daily-products`, `/admin/coupons`, `/admin/banners`
- **POS (`client/src/app/pos/`):** `/pos` (counter billing, hold/resume bills, split payments, customer ledger, WhatsApp due reminders)

---

## 3. Core Data Models

Defined in `server/prisma/schema.prisma`:
- **`User`**: Phone (unique), name, email, role, `locationId`, `totalDue`, `accountBalance`, `customerTier` (`REGULAR` | `PREMIUM` | `SILVER` | `GOLDEN` | `DIAMOND`), `averageOrderValue`.
- **`Location`**: Physical store hub (`name`, `slug`, `latitude`, `longitude`, `deliveryRadius`, `isOpen`, `isWebsiteEnabled`, `isDeliveryEnabled`, `isPickupEnabled`, `minOrderAmount`, `upiId`).
- **`Product` & `ProductVariant`**: Catalog items (`images: String[]`, `isActive`, `isWebsitePublished`, `categoryId`, `sku`, `barcode`, `taxSlab`, `gstRate`, `hsnCode`) and pack/weight variants (`name`, `price`, `weight`, `weightUnit`).
- **`Pricing` & `Inventory` & `Batch`**: Per-channel (`POS`, `WEB`) pricing, per-location stock (`currentStock`, `reservedStock`, `threshold`), and FIFO stock `Batch` records.
- **`Order`, `OrderItem`, `Payment`**: Tracks `channel` (`WEB`, `POS`, `WHATSAPP`), `status`, `paymentStatus`, `isPaid`, `isCredit`, `isDelivery`, `cashCollected`, `easebuzzCollected`, `denominations`.
- **`AuditLog`**: Durable audit trail for inventory, pricing, WhatsApp reminder claims/dispatches (`WHATSAPP_DUE_REMINDER`, `WHATSAPP_DUE_REMINDER_CLAIM`), and admin actions. *(Note: `staffId` is sanitized to `null` for virtual `STORE_*` / `SYSTEM` / `API_KEY_*` actors to satisfy `AuditLog_staffId_fkey`.)*

---

## 4. Store Selection & Fulfillment Rules

Each `Location` has independent operational switches managed in **Admin → Stores** (`client/src/app/admin/stores/page.tsx`):
- `isWebsiteEnabled` (**Website Live / Off**): Controls whether the store appears on the customer website and can be auto-selected.
- `isDeliveryEnabled` (**Delivery Active / Off**): Controls whether home delivery is offered by that store.
- `isPickupEnabled` (**Pickup Active / Off**): Controls in-store self-pickup.
- `isOpen` (**Open / Closed**): Indicates live operating status.

### Auto-Selection Logic
- Implemented in `client/src/app/(app)/layout.tsx`, `client/src/components/features/LocationSelector.tsx`, and `client/src/app/(app)/account/page.tsx`.
- Stores with `isWebsiteEnabled === false` are **excluded** from website auto-selection and from the `/account` store switcher.
- Among website-enabled stores, **open stores (`isOpen !== false`)** are prioritized first, then sorted by Haversine distance (`calculateDistance`).

---

## 5. Product Catalog, Multi-Photo & Website Visibility

- **Multi-Photo Upload:**
  - `client/src/components/features/ImageUpload.tsx` supports `multiple` mode (up to 8 images per product), magic-byte & script-payload validation, sequential upload to `POST /api/v1/products/upload-image`, **Make Primary** reordering (`images[0]`), and individual removal.
  - The storefront product detail page (`client/src/app/(app)/products/[id]/page.tsx`) renders a thumbnail gallery whenever `product.images.length > 1`.
- **Hide / Unhide from Website (`isWebsitePublished`):**
  - Admins can toggle `Live` / `Hidden` on any product in **Admin → Products** (table row, grid card, or edit modal) and filter by `All` / `Website Live` / `Hidden`.
  - Storefront APIs (`getProducts`, `getTrendingProducts`, `getFlashDeals`, `getSimilarProducts` in `server/src/controllers/productController.ts`) enforce `isWebsitePublished: true`.
  - POS (`/pos/products/store`) still shows all active products even when hidden from the website.
  - `InventoryService` no longer overwrites `isWebsitePublished` during stock adjustments so manual visibility choices are preserved.

---

## 6. Customer Categories (Tiers) & MBG ChatHub Sync

Implemented in `server/src/services/customerTierService.ts` and `server/src/services/mbgContactSyncService.ts`:

### Tier Thresholds (by Lifetime Average Order Value)
Calculated across all non-cancelled, non-failed orders:
| Tier | Average Order Value | Badge Color |
| :--- | :--- | :--- |
| `DIAMOND` | `>= ₹999` | Sky Blue |
| `GOLDEN` | `>= ₹799` | Amber / Gold |
| `SILVER` | `>= ₹499` | Zinc / Silver |
| `PREMIUM` | `>= ₹299` | Emerald |
| `REGULAR` | `< ₹299` | Slate |

### Automatic Backfill & Upgrade Events
1. **Startup Backfill:** `ensureAndBackfillCustomerTiers()` runs on server boot (`server/src/index.ts`), ensuring `"customerTier"` and `"averageOrderValue"` columns exist and updating all past customers in one SQL pass.
2. **Real-Time Recalculation:** `recalculateCustomerTier(userId)` runs after online order creation/cancellation (`orderService.ts`) and POS order creation (`posController.ts`).
3. **Tier Upgrade Event:** When a customer moves up a rank (`REGULAR < PREMIUM < SILVER < GOLDEN < DIAMOND`), `customerTierEvents` emits `CUSTOMER_TIER_UPGRADED`, notifies global admins over Socket.io, and pushes the updated contact to MBG ChatHub.

### MBG ChatHub Sync (`https://chatbotbe.digitalmbg.com/api`)
- Uses `MBG_CHATHUB_API_KEY` (falling back to `MBGCARD_API_TOKEN`) via `x-api-key` header.
- Upserts custom fields (`customer_tier`, `avg_order_value`, `previous_tier`) via `POST /custom-fields/upsert_custom_field`.
- Syncs contacts via `POST /contacts` (`set_field_value` actions). If `MBG_TIER_UPGRADE_FLOW_ID` is set, upgrades also trigger that flow.
- **Admin UI:** **Admin → Customer Reports** (`client/src/app/admin/reports/customers/page.tsx`) includes clickable tier filter pills, sortable `Category / Avg` column, and a **Sync to MBG** button with live progress polling (`POST /api/v1/dashboard/customer-tiers/sync-mbg`).

---

## 7. POS, Credit Dues & Payment Flows

- **POS Counter (`client/src/app/pos/page.tsx` & `server/src/controllers/posController.ts`):**
  - Supports Cash, UPI, Card, Split Payments, and Credit (`isCredit`) bills.
  - Cash denomination tracking (`500` down to `1`) updates active `CashierShift` drawers.
  - Virtual Store PIN logins (`STORE_<locationId>`) are safely handled across `Order`, `InventoryLog`, and `AuditLog`.
- **Sales Reports (`GET /api/v1/dashboard/reports`):**
  - Computes `summary` (`totalOrders`, `totalRevenue`, `totalDue`, `byChannel`, `byMethod`) directly in PostgreSQL using `groupBy` + targeted unpaid order queries.
  - Omits heavy `items` / `product.inventory` joins by default (pass `includeItems=true` for PDF product breakdown, `summaryOnly=true` for totals only).
- **Easebuzz & Due Payment Links (`/pay`):**
  - Supports UPI-focused checkout and multi-bill due settlement cascade (`DUE_...` / `SET_...` transaction references) via `bmv-easebuzz`.

---

## 8. WhatsApp Messaging & Notifications

Centralized under `server/src/modules/messaging/`:
- **Provider:** `MbgWhatsAppProvider` (`https://consolewebwhatsapp.digitalmbg.com/api/whatsapp/send_meta_templet`) using `MBGCARD_API_TOKEN`.
- **Non-Production Safety:** Live WhatsApp dispatches are sandboxed outside `NODE_ENV=production`.
- **24-Hour Reminder Cooldown & Locking:** `NotificationRepository` uses PostgreSQL row locking + `AuditLog` lease claims (`WHATSAPP_DUE_REMINDER_CLAIM` / `WHATSAPP_DUE_REMINDER`) to prevent duplicate reminders across concurrent clicks or restarts.

---

## 9. API Route Map

Mounted in `server/src/index.ts`:
- `/health` — Service health check
- `/api/v1/auth` — OTP login, staff/store PIN login, token refresh
- `/api/v1/locations` — Store hubs, geo-routing, fulfillment flags
- `/api/v1/categories`, `/api/v1/products`, `/api/v1/variants`, `/api/v1/units`, `/api/v1/banners` — Catalog & image upload
- `/api/v1/inventory`, `/api/v1/purchase-orders`, `/api/v1/vendors` — Stock, FIFO batches, procurement
- `/api/v1/cart`, `/api/v1/orders`, `/api/v1/addresses`, `/api/v1/coupons`, `/api/v1/reviews` — E-commerce checkout & fulfillment
- `/api/v1/payments`, `/api/v1/pay` — Easebuzz checkout & due settlement links
- `/api/v1/pos` — POS billing, customer search, due customers, WhatsApp due reminders
- `/api/v1/dashboard` — Stats, `/reports`, `/customer-reports`, `/daily-product-reports`, `/customer-tiers/recalculate`, `/customer-tiers/sync-mbg`
- `/api/v1/users`, `/api/v1/attendance`, `/api/v1/expenses`, `/api/v1/staff-advances` — Staff & store finance
- `/api/v1/messaging`, `/api/v1/templates`, `/api/v1/chathub`, `/api/v1/chat` — WhatsApp templates & ChatHub
- `/api/integration/v1`, `/api/v1/integration-keys` — External API-key integrations

---

## 10. Deployment & Operations Runbook (EC2)

```bash
# 1. Connect to EC2 & pull latest code
cd /home/ubuntu/apps/Book_My_veg
git pull origin main

# 2. Rebuild and restart services
docker compose up -d --build server client

# 3. Inspect live logs
docker compose logs -f --tail=100 server client

# 4. Run Prisma schema push (only when schema columns require manual sync)
docker compose exec server npx prisma db push
```

---

## 11. Timely Updates (Living Changelog)

> **How to keep this book current:** Whenever a feature, bugfix, or infrastructure change is pushed to `main`, append a dated entry at the top of this section with commit hash, scope, and impact.

### 2026-12-11
- **`4313114` — Product Hide/Unhide from Website (`isWebsitePublished`):**
  - Added 1-click `Live` / `Hidden` toggles and `All / Website Live / Hidden` filter tabs in Admin Products (`client/src/app/admin/products/page.tsx`).
  - Enforced `isWebsitePublished: true` across storefront product queries (`getProducts`, `getTrendingProducts`, `getFlashDeals`, `getSimilarProducts`) while keeping POS unaffected.
  - Stopped `InventoryService` from overwriting `isWebsitePublished` on stock changes.
- **`beda752` — Multi-Photo Product Upload:**
  - Upgraded `ImageUpload.tsx` and Admin Products modal to support uploading up to 8 photos per product, setting a primary cover photo, and removing individual photos.
- **`4b29b23` — Website Store Selection Fix:**
  - Fixed `findNearestStore` in `(app)/layout.tsx` and `/account` store list to exclude stores with `isWebsiteEnabled === false` and prioritize `isOpen !== false` stores.
- **`b398b0e` — Customer Tiers, MBG ChatHub Sync, Sales Reports Speedup & AuditLog FK Fix:**
  - Categorized all past & future customers by Average Order Value (`PREMIUM` ≥ ₹299, `SILVER` ≥ ₹499, `GOLDEN` ≥ ₹799, `DIAMOND` ≥ ₹999) with automatic startup backfill and `CUSTOMER_TIER_UPGRADED` events.
  - Added MBG ChatHub contact sync (`mbgContactSyncService.ts`) and **Sync to MBG** button in Customer Reports.
  - Optimized `/api/v1/dashboard/reports` with PostgreSQL `groupBy` aggregations and removed default `items`/`inventory` joins (eliminating 78.5 MB report payloads).
  - Fixed `AuditLog_staffId_fkey` foreign key errors for virtual `STORE_*` sessions in `NotificationRepository`.

### 2026-11-19
- **`a28f7ec` — Image Style & Optimization Guidelines:** Added `docs/IMAGE_GUIDELINES.md`.
- **`3f9f58d` — Store Fulfillment & Variant Creation:** Added store-level `isWebsiteEnabled`, `isDeliveryEnabled`, `isPickupEnabled`, and 1-click store variant creation.

### 2026-11-18
- **`69a55c3` / `4f4569c` / `f2e6014` — Storefront UI Modernization:** Redesigned `/products` 3-column grid, warm cream category cards, UPI-focused checkout, real coupons, and mobile cart bar padding.

### 2026-11-01 to 2026-11-17
- **`b5e6ca7` / `f0ba93f` / `9fc9ac0` / `04bf023` — WhatsApp Production Hardening:** Centralized messaging module (`server/src/modules/messaging`), non-production sandboxing, Docker `NODE_ENV=production` + `MBGCARD_API_TOKEN` injection, and updated MBG API URL to `consolewebwhatsapp.digitalmbg.com`.

### 2026-10-24 to 2026-10-31
- **`ea2414b` / `dfe4ddb` / `1d2d073` — Easebuzz Multi-Bill Settlement:** Fixed Easebuzz due-settlement cascade and formatted WhatsApp reminder payment links with phone + userId.

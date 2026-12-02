# Console features: design and contract (2026-12-02)

Approved from clickable mockups (`~/blink/.superpowers/brainstorm/638-1796227850/content/dashboard-features-v2.html`, open in a browser or read the HTML). Build all seven screens and reorganise the dashboard. Web dashboard + blink-server only: **no mobile app change, no POS web app change**.

Worktrees (branch `feat/console` in both): server `~/blink-server-console`, dashboard `~/blink-dashboard-console`. Never touch `~/blink-server`, `~/blink-dashboard`, `~/blink` or `~/safwanPos`.

## Ground rules
- Read the repo's `CLAUDE.md` first (dashboard). Next.js 16: check `node_modules/next/dist/docs/` before using an unfamiliar API.
- Reuse the existing UI kit and feature patterns (Library = server search + infinite scroll; Promotions = DB RPC stats + staff CRUD; Merchant pricing = `blinkApi` writes).
- Dashboard: reads with `createAdminClient()` behind `requirePathAccess(path)`; every server action re-checks `getStaffActor(path)` / `blinkApi` roles. Zero-trust inputs: validate in the action.
- Copy in en, fr AND ar. RTL logical classes. Money as `Da`, dates in Africa/Algiers.
- All new server endpoints are tagged `admin-<domain>` and gated by `requireStaffRole`. Keep business rules in pure `src/lib/*.ts` with `*.test.ts`.
- New SQL: additive, idempotent, RLS on with no policies for new tables, functions `security definer set search_path = public` (or invoker) and `revoke all ... from public, anon, authenticated; grant execute ... to service_role`. Mirror tables in `src/db/schema`.
- **Migrations are files only. Nobody applies SQL to any database, deploys, pushes, or commits.** Pages must degrade cleanly when the migration is not applied yet (existing `migrationPending` pattern).
- Edit only the files you own. Shared dashboard files (`src/lib/nav/*`, `src/lib/auth/access.ts`, `src/i18n/messages*`, `src/components/ui/*`, `src/lib/shell/*`, `CLAUDE.md`) are already prepared; if you need a change there, report it instead.
- Amounts, statuses and permissions are enforced on the server, never only in the UI.

## Facts that shape the design
- Orders are cash only; customers have **no wallet**. So a "refund" is a **compensation coupon** (`customer_coupons`, `source='staff'`), never money.
- Staff never set `rider_id`. Staff send a request with the existing offer handshake (`src/lib/rider-offer.ts`); the rider accepts.
- `device_tokens.token` is unique per device, so "same device" abuse cannot be detected. Use same address / same name / burst.
- `rider_challenges`, `rider_benefits`, `rider_challenge_participants` do **not exist in production** (00038 never applied, and it seeds fake partner offers). Our migration creates them without seeds.

## Server contract

### S1 Orders: `src/routes/orders/admin*.ts`, `src/lib/order-staff.ts` (+test), `src/validators/order-staff.ts`, migration `20261202180000_order_staff_actions.sql`, schema `order-staff-actions.ts`
Table `order_staff_actions(id uuid pk, order_id uuid fk orders on delete cascade, actor_id uuid fk users set null, action text check in ('offer','offer_withdraw','status','cancel','compensate','note'), reason text, amount numeric(10,2), coupon_id uuid fk customer_coupons set null, details jsonb default '{}', created_at timestamptz default now())`, index (order_id, created_at desc).
Roles: `ops_admin` (super_admin implied). Bodies use `expected_status` where a write changes state → 409 `{error, code:'stale'}`.
- `GET /orders/admin/{id}/riders` → `{ riders: [{ id, name, photo_url, rating, distance_km|null, eta_min|null, availability: 'available'|'busy'|'offline', requested: bool, declined: bool }] }` available first, nearest first.
- `POST /orders/admin/{id}/offer` `{ rider_id, expected_status }` → `{ ok: true, expires_at }`. Same eligibility and compare-and-swap rules as the merchant assign (mode blink). Store orders must be accepted/ready; courier and ride orders must be `searching`. Multi-store checkout → 400 `code:'checkout'`. Pushes the rider.
- `DELETE /orders/admin/{id}/offer` → `{ ok: true }`.
- `POST /orders/admin/{id}/cancel` `{ reason: 'no_rider'|'store_unavailable'|'customer_request'|'fraud'|'other', note?, notify: bool, expected_status }` → `{ ok: true, status }`. Reuse the existing staff cancel side effects (trip closed, coupon released, rider told); extract shared code from `update-status.ts` rather than copying. Final orders → 409 `code:'final'`. A multi-store checkout member cancels only itself with the same trip rule. `reason` must be one the customer app can display (map to an existing key if needed).
- `POST /orders/admin/{id}/status` `{ status, reason (min 5 chars), expected_status }` → `{ ok: true, status }`. Only transitions allowed by a pure `allowedStaffTransitions(order)`. NEVER let staff mark `delivered` unless the same completion path the rider's advance uses runs (trip completed, commission, referral). If that path cannot be safely reused, leave `delivered` out and say so.
- `POST /orders/admin/{id}/compensate` `{ kind: 'full'|'items'|'delivery_fee'|'custom', item_indexes?: number[], amount?: number, reason (min 5), idempotency_key: uuid }` → `{ ok: true, coupon_code, amount }`. The server computes the amount from the order (never trusts the client total). `delivered`: total of all compensations ≤ order total. `canceled`/`merchant_rejected`: ≤ 500 Da. Other statuses → 409 `code:'not_final'`. Above 5,000 Da → `super_admin` only (403 `code:'needs_super_admin'`). Fixed coupon, 60 days, min_order 0, notifies the customer (en/fr/ar). Concurrent/double submits must not issue two coupons (unique idempotency key + row lock or SQL function).
- `POST /orders/admin/{id}/notes` `{ text 1..1000 }` → `{ ok: true }`.
Every action writes `order_staff_actions`. SQL function `admin_search_orders(p_q text, p_statuses text[], p_type text, p_wilaya text, p_from timestamptz, p_to timestamptz, p_attention boolean, p_limit int, p_offset int)` returns `(id, short_ref, type, status, store_name, customer_id, customer_name, customer_phone, rider_id, rider_name, total, created_at, wait_from timestamptz, attention boolean, wilaya, total_count bigint)`; q matches short ref prefix, phone, customer, store; wilaya = customer's `users.wilaya`; attention uses the Live ops thresholds (dashboard `src/features/live-ops/aggregate.ts`). `admin_order_counts()` returns one jsonb `{active, attention, no_rider, on_the_way, canceled_today, orders_today, median_rider_min, median_rider_min_yesterday}`.

### S2 Growth: `src/routes/referrals/admin.ts`, `src/lib/referral-settings.ts` + `src/lib/referral-flags.ts` (+tests), `src/lib/referrals.ts`, `src/routes/perks-admin/*` mounted at `/perks/admin`, `src/lib/perks-admin.ts` (+test), migration `20261202181000_growth_admin.sql`
- Migration: rider perks tables exactly as `00038` (IF NOT EXISTS, policies, **no seed**), `referral_settings` singleton `(id boolean pk default true check (id), reward_amount, discount_amount, min_order numeric, enabled boolean default true, updated_by, updated_at)` seeded 500/500/1000/true.
- Referral status gains `held` and `cancelled`. The app overview must keep returning only its existing enum (held → `pending`). `completeReferralIfEligible` must skip held ones, and `referral_settings` replaces the constants (constants stay as fallback; reward/discount are snapshotted on the row as today; copy that says 500 uses the real amount).
- Roles `commerce_admin`. `GET /referrals/admin/settings`, `PUT /referrals/admin/settings` `{ reward_amount 0..5000, discount_amount 0..5000, min_order 0..20000, enabled }` → `{ settings }`.
- `GET /referrals/admin?status=&flag=&q=&page=&limit=` → `{ referrals: [{ id, referrer:{id,name,phone}, friend:{id,name,phone}|null, code, status, reward_amount, discount_amount, flags: ('same_address'|'same_name'|'burst')[], created_at, completed_at, order_id }], pagination, summary: { total, this_week, completed, reward_total, flagged_open } }`.
- `POST /referrals/admin/{id}/hold`, `/release`, `/cancel` `{ reason min 5 }` → `{ referral }`. Hold/cancel only while pending or held; release returns to pending and, if the friend already has a delivered order, completes it through the normal function. Cancel also revokes the friend's unused coupon. Completed → 409 `code:'completed'`.
- Perks. Roles `ops_admin`. `audience` = `rider` | `agent`. `GET /perks/admin/{audience}/challenges` (with `joined`, `won`, `paid_out`), `POST`, `PATCH /{id}`, `DELETE /{id}`; same for `/benefits`. Fields = table columns (agent challenges use `target_operations` + `operation_type`). Rules: reward 0..50,000; once anyone joined, `reward_amount`, target, `starts_at`, hours and `max_cancellations` are frozen (409 `code:'has_participants'`), `ends_at` may only move later, delete refused (deactivate instead).

### S3 Analytics, POS, catalog SQL: migration `20261202182000_console_analytics.sql` only (plus `scripts`-free SQL tests as comments). Called by the dashboard through `rpc()` with the service role. All return jsonb.
- `analytics_overview(p_from timestamptz, p_to timestamptz, p_wilaya text)` → `{ kpis: { revenue, revenue_prev, orders, orders_prev, active_customers, active_customers_prev, no_rider_rate, no_rider_rate_prev }, buckets: [{ start, merchant, shopper, courier, ride }], by_wilaya: [{ wilaya, orders }], top_stores: [{ id, name, orders, sales, rating }] }`. Revenue = what Blink earns on delivered orders: read how the server computes it (service fee, store commission from the snapshotted rates, rider commission on trips) and document the formula in a SQL comment. Previous period = same length just before. Bucket = day when range ≤ 14 days, week ≤ 120 days, else month (Africa/Algiers); include empty buckets.
- `analytics_retention(p_months int)` → `[{ cohort: 'YYYY-MM', size, months: [pct...] }]` by month of first delivered order.
- `analytics_customers(p_from, p_to)` → `{ new, returning, orders_per_customer, avg_basket, by_day: [{ day, new, returning }], top: [{ id, name, orders, spent }] }`.
- `analytics_stores(p_from, p_to)` → `[{ id, name, city, orders, sales, rating, reject_rate, median_prep_min, out_of_stock }]`.
- `analytics_riders(p_from, p_to)` → `[{ id, name, trips, earnings, cancel_rate, decline_count, rating, median_to_store_min }]`.
- `pos_overview(p_days int)` → `{ kpis: { stores, new_this_month, sales_today, receipts_today, tills_open, stores_open, need_help }, stores: [{ store_id, name, tills_open, sales_today, sales_7d, receipts_7d, last_sale_at, features: text[], flexy_failures, health: 'good'|'warning'|'inactive' }] }`. Never count cancelled sales. A store is on POS once it has a session or a sale.
- `admin_search_stores(p_q, p_filter text: all|open|low_stock|no_orders|private, p_limit, p_offset)` → rows `(id, name, owner_name, owner_phone, city, category, logo_url, products, out_of_stock, orders_30d, sales_30d, rating, status, is_open, visibility, total_count)`.
- `admin_store_summary(p_store uuid)` → jsonb with the above + commission_owed, median_prep_min.
- `admin_search_products(p_q, p_store uuid, p_filter text: all|out_of_stock|pending, p_limit, p_offset)` → rows `(id, title, image_url, store_id, store_name, price, blink_price, stock, sold_by, review_status, total_count)`.
- `admin_search_people(p_q, p_kind text: customer|merchant|all|, p_wilaya, p_limit, p_offset)` → rows with the columns the customers / merchants / users pages use today + `total_count`.
- `admin_search_trips(p_q, p_statuses text[], p_from, p_to, p_limit, p_offset)` → rows the trips list uses + `total_count`.
Use the exact production column names (read `supabase/migrations`). Test every function on a scratch local Postgres if one is available; otherwise say it was not run.

## Dashboard ownership
| Agent | Routes / features |
|---|---|
| D1 | `/orders` (list + `[id]`), `features/orders`, `/trips` list, `features/trips` |
| D2 | `/marketplace`, `features/marketplace`; `/customers`, `/merchants` (not verification), `/users` lists and their features |
| D3 | `/challenges`, `features/challenges`; `/referrals`, `features/referrals` |
| D4 | `/analytics` (+ `customers`, `stores`, `riders`), `features/analytics`; `/pos`, `features/pos` |
| lead | nav, access, shell, i18n registration, settings clean-up, `/test` removal, docs |

Lists: server search (debounced, URL params), filters, infinite scroll, total, CSV export of the filtered rows (formula-injection safe: reuse `features/blink-cash/lib/csv.ts`). Charts use Recharts through the kit with `CHART` tokens, a legend for 2+ series, tooltip and a table toggle; no dual axes.
Orders page: stat cards, tabs (active, needs attention, delivered, canceled, all), filters, row action (offer to rider when searching; call store when waiting for the store; else open), bulk export, bulk cancel (max 20, per-row result). Detail: action bar, attention banner, offer dialog, cancel, change status, compensate (called "Compensation", hidden unless the order is final), notes, staff timeline merged with the order timeline. A role without the right sees no button.

## Navigation
Home (Overview, Inbox) · Operations (Live ops, Orders, Trips, Demand) · Customers (Customers, All accounts, Deletion requests) · Support (unchanged minus deletion requests) · Partners (merchants: Merchants, Store verification, Blink POS; riders; agents; motivation: Challenges & benefits) · Catalog · Marketing (campaigns: Promotions, Coupons, Referrals; content: News, Notifications, Deep links) · Finance · Analytics (Business, Customers, Stores, Riders) · System (team: Access, MCP access; platform: Blink Server; configuration: App preferences, Settings). The one-page People module goes away. `/settings` loses its three fake tabs (General, Notifications, Danger zone) and opens on Security; `/test` is deleted.

## Out of scope
Trip disputes, customer 360, ratings moderation, supply/demand snapshots, full audit log, mobile and POS changes.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

# Blink Dashboard

The admin console for **Blink** — a multi-service delivery super-app for the Algerian market (currency **DZD**, displayed as **"Da"**). One codebase serves two surfaces from the same Next.js app: a public **marketing landing site** and an authenticated **ops/admin dashboard**, split by subdomain at the middleware layer.

## Stack

- **Next.js 16.2.6** (App Router) + **React 19.2** — see the Next.js rules above; verify APIs against `node_modules/next/dist/docs/` before writing.
- **Tailwind CSS v4** (CSS-first config via `@theme inline` in `src/app/globals.css` — no `tailwind.config.js`).
- **next-intl 4** — trilingual: English, French, Arabic (RTL). Config in [src/i18n/config.ts](src/i18n/config.ts). Strings are **co-located, not in a single root `messages/` folder** — see [i18n](#i18n-trilingual--co-located) below.
- **Supabase** (`@supabase/ssr`) for auth/data — clients in [src/lib/supabase/](src/lib/supabase/).
- **Zustand** for the few client-side stores, **react-hook-form** for forms, **@tanstack/react-table** behind `DataTable`, **motion** for the custom scrollbar.
- TypeScript, ESLint (`eslint-config-next`). Deployed on Vercel.

## Architecture

- **Subdomain routing** ([src/middleware.ts](src/middleware.ts)): requests to a `dashboard.*` host are internally rewritten to `/d/*` and gated by Supabase auth (`updateSession` from [src/lib/supabase/middleware.ts](src/lib/supabase/middleware.ts) — unauthenticated → `/login`, authenticated-on-`/login` → `/`). On the main domain, `/d` routes are blocked (rewritten to `not-found`). `/login` is shared by both surfaces. The matcher skips static assets.
- **Landing site** — [src/app/(landing)/](<src/app/(landing)/>): the home `page.tsx` + 16 footer pages (about, blink-pay, careers, courier, drive, driver-app, driver-hub, earnings-calculator, for-business, marketplace, press, privacy, rides, safety, support, terms). Shared shell in `(landing)/components/page-shell.tsx` (Nav + Footer) and `content.tsx` (Section/FeatureGrid/CTA/…); styling in [src/app/landing.css](src/app/landing.css) (its own `--brand`/`--ink` token set, separate from the dashboard tokens).
- **Dashboard** — [src/app/d/](src/app/d/): routing + server data only. Each route is a thin **triad** (below) that composes UI from `src/features/` and `src/components/ui`. Chrome (top bar, module rail + menu, breadcrumbs, ⌘K, theme/lang switchers, scrollbar) lives in `d/layout.tsx` → [src/components/dashboard-shell.tsx](src/components/dashboard-shell.tsx) + [src/components/shell/](src/components/shell/).
- **Root layout** ([src/app/layout.tsx](src/app/layout.tsx)) loads Google fonts (Poppins/Inter/Arimo) for the **landing**, wraps `NextIntlClientProvider`, sets `<html lang dir>` from the locale, and runs an inline pre-paint script that applies the saved `data-theme` to avoid a flash.

## Dashboard routes (`src/app/d/`)

Navigation is a module workspace: an icon rail of modules, a module menu of pages, a top bar and breadcrumbs. One config drives all of it: [src/lib/nav/modules.ts](src/lib/nav/modules.ts) (`MODULES`, `CREATE_ACTIONS`, `resolvePath`, `visibleModules`, `pageCount`). Page labels reuse `sidebar.<key>`, module names/descriptions live in `shell.modules.<key>`. A module/page is shown only if `canAccessPath(role, href)`.

| Module | Pages |
|---|---|
| Home | Overview `/` · Inbox `/inbox` |
| Operations | Live ops · Orders · Trips · Demand |
| Customers | Customers · All accounts (`/users`) · Deletion requests |
| Support | Overview · *Conversations:* Live chat · Email · Tickets · *Tools:* Knowledge base · Macros · AI bot · *Performance:* CSAT · SLA & rules · Agents |
| Partners | *Merchants:* Merchants · Store verification · Blink POS · *Riders:* Riders · Rider verification · *Agents:* Agents · Agent verification · *Motivation:* Challenges & benefits |
| Catalog | Marketplace · Product library · Packs · Catalog review (`/merchant-pricing`) |
| Marketing | *Campaigns:* Promotions · Coupons · Referrals · *Content:* News · Notifications · Deep links |
| Finance | Blink Cash (the single finance hub; `/transactions` redirects here) |
| Analytics | Business · Customers · Stores · Riders |
| System | *Team:* Access · MCP access · *Platform:* Server · *Configuration:* App preferences · Settings (opens on Security) |

**Add a page = the route triad + one entry in `src/lib/nav/modules.ts`** (plus its `sidebar.<key>` label in all three locales and an `access.ts` rule). Sub-routes are not menu entries; they resolve to their parent page. Shell components live in [src/components/shell/](src/components/shell/). Run `npm test` for the nav config tests (Vitest).

**Data source per route** — most pages are **mock/seed-driven** (data lives in the feature's `data.ts` or a client store). Only these fetch real Supabase data in `page.tsx`:

| Route           | Supabase query                                               | Mutates?                                                                                       |
| --------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `/` (overview)  | counts of users, rider_profiles, orders, trips, transactions | —                                                                                              |
| `/inbox` + top-bar bell | `staff_notifications` via the blink-server RPCs `staff_inbox` / `staff_inbox_unread` (service role, filtered to the kinds the role may see) | **yes** — read marks (`staff_inbox_mark_read`, `staff_inbox_mark_all_read`) through [src/lib/shell/actions.ts](src/lib/shell/actions.ts) |
| `/users`        | `users` table                                                | **yes** — [src/app/d/users/action.ts](src/app/d/users/action.ts) (toggle active, edit, delete) |
| `/orders` (+ `/[id]`) | `rpc('admin_search_orders')` / `rpc('admin_order_counts')` (service role; falls back to a plain list before migration `20261202180000`); detail ⨝ customer / rider / store / driver / coupon / zone / trips + `order_staff_actions`; route map = `OpsMap` | **yes** — offer to a rider (never assigns one), withdraw, status, cancel (bulk ≤ 20), compensation coupon, note, all via blink-server `/orders/admin/*` ([action.ts](src/app/d/orders/action.ts), ops_admin) |
| `/riders`       | `rider_profiles` ⨝ `users` (name, phone, `users.wilaya`) ⨝ `vehicles` by `user_id`, newest first, limit 1000 (service role); client-side search + pagination; detail panel shows vehicle specs and gray card / insurance (motorcycles only) | — |
| `/trips` (+ `/[id]`) | `rpc('admin_search_trips')`; detail ⨝ rider / customer (`users`) + the linked `orders` row (mappers in `@/features/trips`) | — |
| `/customers`, `/merchants`, `/users` | `rpc('admin_search_people')` ([people-queries.ts](src/app/d/users/people-queries.ts)) | **yes** — edits are rebuilt by `profilePatch()` (never pass client data to a service-role write) and refuse staff accounts |
| `/marketplace` (stores · products · categories) | `rpc('admin_search_stores' / 'admin_store_summary' / 'admin_search_products')`, `marketplace_categories` | **yes** — hide a store via blink-server (showing it again goes through store verification, because approval verifies its documents); category CRUD |
| `/library/studio` (Image studio tab of the Product library; `?product=<id>&photo=<n>`) | one `library_products` row; the photo bytes come through [studio/image/route.ts](src/app/d/library/studio/image/route.ts) (same-origin, so the canvas stays exportable). Editing is client-side canvas (`features/library/studio.ts`); background removal runs in the browser with `@imgly/background-removal` (AGPL-3.0, model files fetched from its CDN on first use) | **yes** — the result uploads to the `library` bucket and `saveStudioPhoto` replaces or appends it ([action.ts](src/app/d/library/action.ts)) |
| `/challenges` (rider / agent challenges and benefits) | blink-server `/perks/admin/*` | **yes** — CRUD; reward and target freeze once someone joined |
| `/referrals` | blink-server `/referrals/admin*` | **yes** — hold / release / cancel, reward settings |
| `/analytics` (+ customers, stores, riders), `/pos` | `rpc('analytics_*')`, `rpc('pos_overview')` (migration `20261202182000`) | — |
| `/pos-usage` | blink-server `GET /admin/pos-usage?from&to&store_id` (staff token via `blinkApi`, commerce_admin + super_admin; loader in [data.ts](src/app/d/pos-usage/data.ts)). The known POS feature keys / pages in `features/pos-usage/lib/known.ts` are copied from the POS repo | — |
| `/blink-cash`   | `transactions` (limit 50) — feeds the **Ledger** tab & Overview "latest activity" | —                                                                         |
| `/agents`       | `users` (role agent) ⨝ `agent_profiles` ⨝ `agent_shops` (service role, limit 1000); list shows the shop + its review status, detail panel shows profile, shop and weekly hours | **yes** — edit / delete ([action.ts](src/app/d/agents/action.ts)) |
| `/promotions` (+ `/new`, `/[id]`, `/analytics`) | `promotions` + `rpc('promotion_stats')` / `rpc('promotion_daily')` (service role; loaders in [data.ts](src/app/d/promotions/data.ts)) | **yes** — create / edit / pause / duplicate / archive / delete, cover upload to the `news` bucket ([action.ts](src/app/d/promotions/action.ts), gated by `getStaffActor`) |
| `/coupons` (+ `/new`) | `customer_coupons` ⨝ `users` ⨝ `promotions` (service role, limit 1000; `?promotion=<id>` filter) | **yes** — extend / revoke / restore / issue ([action.ts](src/app/d/coupons/action.ts)) |
| `/app-preferences` (translations · publish · history) | app text catalog, drafts and releases via blink-server `/app-preferences/admin/*` (super_admin only; the dashboard never reads the tables) | **yes** — save / reset drafts, publish, restore ([action.ts](src/app/d/app-preferences/action.ts)) |
| `/merchant-pricing` (Catalog review: prices · products · history) | `store_products` ⨝ `stores` ⨝ `users` (service role) | **yes** — via blink-server `PATCH /merchant/admin/products/{id}/review` ([action.ts](src/app/d/merchant-pricing/action.ts)) |
| `/packs-management` (under review · all, + `/new`, `/[id]` editor) | `store_packs` ⨝ `stores` ⨝ `users` + item products; the editor also reads `stores` and one store's `store_products` (service role, loaders in [data.ts](src/app/d/packs-management/data.ts)) | **yes** — all via blink-server ([action.ts](src/app/d/packs-management/action.ts)): review `PATCH /merchant/admin/packs/{id}/status`; staff create `POST /merchant/admin/stores/{storeId}/packs`, edit `PATCH /merchant/admin/packs/{id}`, delete `DELETE /merchant/admin/packs/{id}` (edits / deletes send `expected_updated_at`); pack photos upload to the public `merchant` bucket under `packs/{storeId}/` |
| `/merchants/verification` (pending review · rejected · live) | `stores` ⨝ `users` + `store_products(count)` (service role), loaders in [data.ts](src/app/d/verification/data.ts), gated on `/merchants` | **yes** — via blink-server `PATCH /merchant/admin/stores/{id}/status` with `expected_updated_at` ([action.ts](src/app/d/verification/action.ts)); the dashboard never writes status columns |
| `/riders/verification` | `rider_profiles` ⨝ `users`, documents signed from the private `rider-documents` bucket ([partner-data.ts](src/app/d/verification/partner-data.ts) `getRiderQueue`, gated on `/riders`) | **yes** — rider document verdicts via blink-server staff endpoints ([partner-action.ts](src/app/d/verification/partner-action.ts), re-checks `/riders`) |
| `/agents/verification` | `agent_profiles` + `agent_shops` under review / rejected (`getAgentQueue`, gated on `/agents`) | **yes** — agent document verdicts and shop approve / reject ([partner-action.ts](src/app/d/verification/partner-action.ts), re-checks `/agents`) |

**Partners restructure:** verification is split per partner type and lives under its section (`/merchants|riders|agents/verification`; the loaders and actions stay in `src/app/d/verification/` and each gates on its own section, so the review access follows `ROLE_ACCESS` — see `rolesWithAccess`). `/verification` redirects to the first of the three the role can open (else `/`), `/vehicles` → `/riders`, `/vehicles/documents` → `/riders/verification`, `/agent-shops` → `/agents`. Those legacy paths are not in `ROLE_ACCESS` (the shell lets them through via `isRedirectOnlyPath`; the target enforces access). Vehicles (previously a mock store) are now the real `vehicles` table inside Riders. Attention counts: `storesPending`, `ridersPending`, `agentsPending` (src/lib/shell/attention.ts).

`/transactions` is now a **redirect → `/blink-cash`** (no UI of its own). Within Blink Cash, the **Ledger** is real data and the **Dues** tab shows real *merchant* dues from blink-server (`GET /merchant/admin/dues`, "Remind" → `POST /merchant/admin/dues/{store_id}/remind`, see [action.ts](src/app/d/blink-cash/action.ts)); the **Agent Float** tab, the deposits-vs-withdrawals chart, fee config & headline stats stay UI aggregates over mock data.

**Staff inbox (bell + `/inbox`):** blink-server triggers write a row into `staff_notifications` for every app-side event staff should hear about — sign-ups, partners joining or uploading documents, stores / products / price suggestions / packs sent for review, canceled or rejected orders and 1–2★ ratings, trip disputes, customers waiting on support, inbound email, deletion requests, dues paid, fired alerts and scheduled campaigns sent or failed (migration `20261019120000_staff_notifications.sql`; events of one group within an hour fold into one row). The dashboard maps each `kind` to its page in [src/lib/shell/inbox-kinds.ts](src/lib/shell/inbox-kinds.ts), so a role sees only kinds whose page it can open (`canAccessPath`; full access also sees kinds the dashboard doesn't know yet, by their English summary). Copy is `inbox.kinds.<kind>` in [src/features/inbox/locales](src/features/inbox/locales/). Live updates: `InboxProvider` ([src/components/shell/inbox-provider.tsx](src/components/shell/inbox-provider.tsx)) joins the private Realtime topic `staff:notifications` and refetches on each event (polls every 60s if the socket is down); each event also refreshes the attention badges. **Add an event = a trigger in the blink-server migration + an `INBOX_KINDS` entry + its copy in en/fr/ar** (`inbox-kinds.test.ts` checks the three stay in sync).

Staff writes that blink-server owns (it notifies the merchant, applies side effects) go through [src/lib/blink-api.ts](src/lib/blink-api.ts) (`blinkApi(path, { method, body, roles })`, signed with the operator's Supabase token) — server actions and server components only.

Everything else (`deep-links`, `demand`, `live-ops`, `news`, `notifications` + `notifications/[id]`, `settings`, `support`) is presentational over mock data — safe to iterate on without a database.

## Feature-first layout (`src/features/`)

The codebase follows a **feature-first** structure (see the Next.js "split by feature" strategy in `node_modules/next/dist/docs/01-app/01-getting-started/02-project-structure.md`). `src/app/` is for routing/data; each domain owns its code under [src/features/](src/features/).

**The 13 feature folders:** `blink-cash`, `coupons`, `deep-links`, `demand`, `live-ops`, `marketplace`, `news`, `notifications`, `promotions`, `settings`, `support`, `users`, `verification`.

A feature folder holds:

- a **`components/` folder, one React component per file** (kebab-case). Each imports the UI kit from `@/components/ui` and data/types from `../data`. Mark a component `"use client"` **only when it uses hooks**.
- **`data.ts`** — mock/seed data + re-exported types (most features; `settings`, `users` and `verification` have none — they're driven by Supabase rows or static config; `verification` keeps pure row mappers in `queue.ts` instead).
- **`types.ts`** — domain types (a `TFn` translator type recurs across features).
- a public **`index.ts` barrel** — the only allowed import surface: `@/features/<name>`, never deep paths.
- **`locales/{en,fr,ar}.json`** — the feature's own strings (all 13 have these).
- some features also keep a **`store.ts`** (Zustand) for client-side state: `deep-links`, `marketplace`, `notifications`.

> **Route vs. feature:** a route under `src/app/d/<name>/` may compose a matching feature (e.g. `/coupons` → `@/features/coupons`), or hold its view directly in `client.tsx` with co-located locales and no feature folder — this is the case for the `orders` / `trips` list views (their `[id]` detail pages use the row mappers and shared detail components in `@/features/orders` / `@/features/trips`) and `blink-cash` (the latter composes the `@/features/blink-cash` components but fetches the `transactions` ledger in its own `page.tsx`).

**`src/components/`** holds only cross-feature code: `ui/` (the shared UI kit, below) and standalone chrome — `dashboard-shell.tsx`, `shell/`, `theme-switcher.tsx`, `language-switcher.tsx`, `motion-scrollbar.tsx`.

**`src/lib/`** is cross-cutting infra: `supabase/{server,client,middleware}.ts` (server client uses cookie sessions; `client.ts` is the browser factory; `middleware.ts` does the auth refresh/gate), `theme.ts` (color tokens mirroring the mobile app), `dash-metadata.ts` (`pageMeta()` builds per-page `<title>` from translations), `use-document-title.ts` (client hook for live badge titles). Auth emails (password reset, sign-in code, the Access page's "send reset email") don't use Supabase's mailer: `auth/auth-email.ts` mints the token with `auth.admin.generateLink`, builds the `/auth/confirm?token_hash=…` link itself and sends it over SMTP (`email/smtp.ts`, en/fr/ar templates in `email/auth-templates.ts`, same `SMTP_*` env names as blink-server). With no `SMTP_*` env (local dev) it falls back to Supabase's mailer.

### App page triad (`src/app/d/<name>/`)

Each dashboard route folder follows a strict triad so `app/` stays routing/data only:

- **`page.tsx`** — the server entry. Either fetches data (`createClient()` from `@/lib/supabase/server` + a query, passing only serializable props — rows, counts, `error?.message`) or just renders `<Client />` with `pageMeta()` for mock pages. No `"use client"`.
- **`client.tsx`** — `"use client"`; **holds the view**. Owns `useTranslations`, column/render definitions, local state, and the JSX. Composes the feature's components from `@/features/<name>` and primitives from `@/components/ui`. Default export `function <Name>Client()`.
- **`action.ts`** — `"use server"` mutations, **only when the page actually mutates data**. Currently only `users` has one; read-only pages omit it. Client components import server actions from `@/app/d/<name>/action`.

When adding a dashboard domain: create `src/features/<name>/` (`components/*` + `data.ts` + `types.ts` + `locales/*` + `index.ts`), then the `src/app/d/<name>/` triad (`page.tsx` → `client.tsx` → `action.ts` if it mutates), and add the nav entry in `src/lib/nav/modules.ts`.

### The UI kit (`src/components/ui/`)

The single source of shared UI — **one component per file**, all re-exported from `@/components/ui` (the barrel). Never reintroduce a parallel `dash/` kit — extend `ui/` instead. Current surface:

- **Non-visual helpers** (`primitives.ts`): `Variant` (semantic color union), `Lang`/`LANGS`/`emptyLang`/`dirFor` (trilingual), `toggleInList` (multi-select with exclusive "All"), and class fragments `btnBase`/`btnPrimary`/`btnSecondary`/`fInput`.
- **Icons** (`icons.tsx`): `DashIcon` (renders by name from the `DI` path map), `DI`, `BMark` (brand mark).
- **Core:** `Button`, `Badge`, `Card` + `CardHeader`, `StatCard`, `StatGrid`, `DataTable` (+ `Column<T>`), `EmptyState`, `PageHeader`, `Modal`.
- **Layout / chrome:** `Toolbar`, `SearchBox`, `Avatar`, `NameCell`, `Toggle`, `Stepper`, `LivePill`, `Segmented`, `RoleChips`, `FilterPills`, `FormRow`, `SubTabs` (+ `SubTab`), `LangTabs`.
- **Charts:** `Donut` (+ `DonutSegment`), `ColumnChart` (+ `ColumnDatum`), `Legend`, `ChartHead`.

Conventions worth knowing: `Button` and `StatCard` accept `icon` as a **DashIcon name string or a ReactNode**; `Card` renders an optional inline header via `title`/`description`/`action` (+ `bodyClassName`); `Modal` closes on backdrop click and Escape; `DataTable` is TanStack-backed with sorting + pagination and takes `Column<T>[]`.

## i18n (trilingual & co-located)

- Locales live in [src/i18n/config.ts](src/i18n/config.ts): `en` (default, LTR), `fr` (LTR), `ar` (**RTL**). Active locale is read from the **`NEXT_LOCALE` cookie** in [src/i18n/request.ts](src/i18n/request.ts) and written by [src/i18n/actions.ts](src/i18n/actions.ts) (the `language-switcher`).
- **Strings are distributed, not centralized.** There is **no root `messages/` directory.** They come from three places, all merged by `getAllMessages()` in [src/i18n/messages.ts](src/i18n/messages.ts) into the flat object next-intl expects:
  1. **Shared** — [src/i18n/messages/{en,fr,ar}.json](src/i18n/messages/) (namespaces: `landing`, `common`, `auth`, `language`, `sidebar`, `dash`).
  2. **Per feature** — `src/features/<name>/locales/{en,fr,ar}.json`.
  3. **Per Supabase-backed route** — `src/app/d/<name>/locales/{en,fr,ar}.json` (`orders`, `trips`, plus the dashboard-root `src/app/d/locales/`). The `blink-cash` strings live in the feature bundle (`src/features/blink-cash/locales/`).
- **When you add or change copy, edit all three languages** and register any new bundle in `messages.ts`. Respect RTL for Arabic (use logical classes — `ms-`/`me-`, `ps-`/`pe-`, `start`/`end`, `rtl:` — and the `dirFor(lang)` helper).

## Theming

Dark/light via a `data-theme` attribute on `<html>` — toggled in [src/components/theme-switcher.tsx](src/components/theme-switcher.tsx), persisted to `localStorage`, applied pre-paint by the inline script in the root layout. Tokens are defined as CSS variables in [src/app/globals.css](src/app/globals.css) under `[data-theme="dark"]` (the dashboard default, `--background: #020617`) and `[data-theme="light"]`. The dashboard intentionally renders with a **system-ui font stack** (`--font-sans`) — no Google fonts on the admin surface.

## Design system — `.blink-design-system/`

A **handoff bundle from Claude Design** (HTML/CSS/JS prototypes) is the brand source of truth. Read [.blink-design-system/project/README.md](.blink-design-system/project/README.md) for the full system; the `ui_kits/dashboard/` kit is a faithful recreation of this very repo. Treat prototypes as visual spec — recreate pixel-perfectly in React, don't copy their internal structure.

Brand essentials (reference the CSS vars in `globals.css`, never hardcode hex):

- **Color:** one dominant **Blink raspberry `#EE335F`** (`--primary`, hover `--primary-hover`) on cool slate neutrals; pale-pink tints (`--soft-pink`) for info surfaces. Dark is the dashboard default. Use semantic vars: `--text`, `--subtext`, `--card`, `--card-hover`, `--border`, `--muted`, `--success/danger/info/warning(-light)`.
- **Type:** **Poppins** for headings/buttons/numbers (+0.04em tracking), **Inter** for body/UI in the design kit and on the landing site. (The admin dashboard renders with the system-ui stack — see Theming.)
- **Shape:** pill buttons & inputs, 16px cards with soft low-contrast shadows, generous radii. Voice is energetic, casual, Title Case labels; money shown as a big bold figure with an all-caps label above (`BALANCE` → **2450 Da**).
- **Icons:** clean rounded line icons; the source app maps SF-Symbol names → Material Icons. Dashboard icons live in [src/components/ui/icons.tsx](src/components/ui/icons.tsx) (`DashIcon`/`DI`).

## Conventions

- Reference design tokens through the Tailwind theme vars (e.g. `bg-card`, `text-subtext`, `border-border`) rather than literal colors.
- Keep all user-facing copy in the co-located `locales/*.json` across **all three** locales; respect RTL for Arabic.
- Import features and the UI kit only through their barrels — `@/features/<name>` and `@/components/ui`, never deep paths.
- `npm run dev` to develop · `npm run build` · `npm run lint` · `npm test`.

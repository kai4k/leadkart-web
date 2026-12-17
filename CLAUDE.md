# LeadKart Web

SvelteKit BFF (adapter-node, SSR) over the `leadkart-go` API for a pharma PCD SaaS: every module is an **app** in one **dock**, built on the **Pebble World** design system.

## Owner rules

- **Reuse first (top priority).** The **second** similar UI occurrence becomes a shared piece; pages never re-implement system parts. Adding one migrates every occurrence in the stable features (auth, home, tenant, users, roles, permission-requests, operator, audit, search) in the same commit; leads, orders, inventory get only mechanical edits. Non-UI code whose two uses differ in shape waits for a third; no generic nobody calls twice.
- **Never delete business records.** Active / inactive only: person Inactive or Globally suspended; company Pending, Active or Suspended (ADR 0071). No delete UI.
- **English only;** Hindi deferred. **Pre-launch:** no backfills, legacy tolerance or compat shims.
- **Go is the API source of truth.** The e2e mock proves nothing about the contract; `tests/live` does.
- **Process.** TDD per task, fast targeted checks; per feature one heavy run (full e2e + Go integration + live), one review, one fix wave. One branch per parallel agent; the owner pushes.
- **Page rebuilds** (leads, orders, inventory) follow `docs/superpowers/plans/2026-11-20-phase-2-ui-foundation.md` §9.
- **Test data** comes from the seeded schema-driven faker over `src/lib/api/generated` (`tests/support/fake/`): override only what the test cares about, assert only on overridden values, never hand-write a whole DTO.
- **Playwright runs fully parallel** (`tests/e2e/helpers/servers.ts`; `E2E_MOCK_PORT_BASE` / `E2E_APP_PORT_BASE` pick a runner's ports, the `fixedClock` fixture sets the browser clock: `running` by default, ticking from `FAKE_NOW`; `frozen` for `visual`; `off` for a spec about frames or motion): one mock server + one app server per worker; no test depends on another's state or order.
- **Protected files change only as a deliberate, reviewed change; never weaken a gate to get green.**
  - Hash-pinned server files (`UNGUARDED*` tables in `tests/unit/server/app-server-files.test.ts`: root layout and page, `(app)/+layout.server.ts`, the `(auth)` pages, `(dev)/+layout.server.ts`, logout, email-confirm, `api/[...path]`, `api/operator/scope`): read the whole file (every Go call, cookie, import), update pins and hash in the same commit, review in the commit message; never rehash from failure output. A new unguarded server file joins all four tables.
  - `src/routes/(app)/+layout.svelte` stays byte-for-byte.
  - `.dependency-cruiser.cjs` and arch gates keep strength and thresholds; `scripts/arch/allowlists/phase2-rebuild-pending.json` never grows; a stale allowlist entry fails.
  - `tests/e2e/fixtures/tokens-light-iris.json` is re-recorded only via `LK_RECORD_TOKENS` (`tests/e2e/tokens-probe.spec.ts`).
  - Visual baselines are Linux-only from CI (`[regen-visuals]` in a commit subject, or the `visual-refresh` workflow); never commit Windows or macOS ones.

## Hard rules

1. **Feature-first layout.** `lib/features/`, primitives in `lib/components/{ui,form,feedback,data,layout}/`, shell in `lib/layouts/`, route groups `(auth)` `(app)` `(dev)` `(public)` (`(public)` = signed-in or not, no session reads: legal pages). No type-first folders (`components/common/`). Import via `#lib/...`.
2. **The BFF owns auth** (`docs/superpowers/specs/2026-05-20-bff-cookie-auth-adr.md`). httpOnly cookies `__Host-lk_access` (prod) / `lk_access` (dev, test), `lk_refresh` (`Path=/`), `lk_op_tenant`, `__Host-lk_imp` / `lk_imp` (an impersonation session's token; the Bearer for the company while held, exclusive with `lk_op_tenant`, never refreshed). Only the BFF writes Bearer, `X-Tenant-Id`, `X-Tenant-Scope-Reason` (ADR 0076 P3); browser values are ignored; the browser never holds a token or calls Go. CSRF: `lk_csrf` + `X-CSRF-Token` via `crypto.timingSafeEqual`. `(app)` and `(auth)` both SSR; `(auth)` forms work without JS. Strict CSP: never inject `<style>` / `<script>`.
3. **TypeScript everywhere;** `.js` only for generated types and config.
4. **Svelte 5 runes only.** Shared state in `*.svelte.ts` factories (`export function createX(): X`, getters over local `$state`). No classes (error subclasses exempt), no module-level `$state`, no module singleton with per-request state (use context or `page.data`).
5. **One icon library:** `@lucide/svelte` via `#lib/icons` (add missing re-exports there).
6. **Components never `fetch`;** calls go through `lib/features/<x>/api.ts` over `lib/api/client.ts`.
7. **Tokens are the only visual source.** Semantic utilities (`bg-background`, `border-border`); colour literals only in `src/styles/theme/*.css` and `src/styles/tokens.css`; a new colour is a new token. Contrast colour is an opaque token or material; `check-token-contrast`: text 4.5:1, UI boundaries 3:1. Readable text ≥ 12 px; secondary lines `--text-meta` (13 px).
8. **Each route group ships its own `+error.svelte`.**
9. **One resource hierarchy** (`docs/superpowers/specs/2026-05-18-adr-0038-draft-unified-endpoint-surface.md`): `/v1/{resource}` only, never `/v1/platform/{resource}` for tenants, users, roles, persons; `/v1/platform/*` only for platform-wide operations. Operator scope = `X-Tenant-Id` (read) or impersonation JWT (write).
10. **People and tenants are never in a URL; business records may be.** No person, member, staff-profile or tenant (slug, UUID) id in the URL bar: those apps open records as page state (`no-person-ids-in-routes.test.ts`). Leads, orders, quotations, products, batches, consignments may carry ids. Operator scope lives in `lk_op_tenant` (the BFF resolves slug → UUID server-side and signs it with the reason): enter only via `createEnterScope().start(company)` (`features/operator/scope/`; a reason unless it is the operator's own company; lands on `/operator/scope/*`), exit `DELETE /api/operator/scope`. Every operator call into a company, `/v1/tenants/{id}/...` included, runs inside its scope (`path-door-callers.test.ts`).
11. **A write answers the resource when the caller may read it** (Go ADR 0074; leadkart-go `docs/BFF_API_CHANGES.md` 4f): `200` = the resource as its `GET`; `204` = may write but not read, or the re-read failed; `201 {id}` for creates. Gateways type `T | null` (`api.postResource` / `putResource` / `patchResource` map `204` → `null`). Every mutation is `createResourceMutation({ fn, writes, invalidate })` (`src/lib/api/mutations.ts`), a context change (scope, impersonation) `createContextChangeMutation`; the answer is the refetch, never `await mutate(); await refetch();`.
12. **RFC 9457 errors.** The client throws typed subclasses (`ValidationError`, `AuthError`, …) from `code` + `fields`; components match the subclass, never the message; validation errors carry per-field keys.

## Stack and libraries

One library per concern.

- **Headless:** bits-ui via shadcn-svelte, only in `src/lib/components/ui/` (edits: `ui/CUSTOMIZATIONS.md`). **Motion:** CSS + tw-animate-css. **Bottom sheet:** `ui/sheet` side `bottom`. **Toasts:** svelte-sonner. **Variants:** cva. **Class merge:** `cn()`.
- **Forms:** `useForm` + `FormSheet` / `FormDialog`; `ActionForm` (`enhance` + `failForm`) for server actions. **Tables:** `DataTable` (`#lib/components/data/data-table/index.ts`). **Server state:** svelte-query, one `QueryClient` per request. **First screen** (owner, 2026-12-10): a page's universal `+page.ts` runs `loadFirstScreen(event, plan)` (`#lib/api/first-screen.ts`): the plan's reads (the same key + read pair as the page's queries, gateways take `via`) go through the BFF proxy with `event.fetch` and the context fingerprint, within a 1.5 s budget, and are dehydrated into `page.data.firstScreen`, which the page's `QueryClient` hydrates; the browser replays the answers while hydrating, then the client queries own them. A failed read seeds nothing (logged; a plan that throws too) and the client query takes over; 3 timed-out loads in a row turn the reads off for 30 s (`seed-breaker.ts`); never a server-only load for this, never Go directly.
- **Dates:** `CalendarDate`, typed entry + calendar, wire `YYYY-MM-DD` via `toDateOnly` / `fromDateOnly` (`#lib/utils/date-only.ts`), never `toISOString`.
- **Svelte work:** read `docs/svelte-canon-prompt.md` first; use the Svelte MCP `svelte-autofixer`.

**Banned:** GlassSurface, Svelte Bits, vaul-svelte, lucide-svelte, mode-watcher, tailwind-variants, Superforms; theme demo-data components; i18n setup outside `lib/i18n/`; inline colour mixes; legacy token names; `/<alpha>` on contrast colours; `focus:` without `focus-visible:`; a Vite `/api/*` proxy; tokens in `localStorage`; physical left / right CSS; raw `<table>` `<textarea>` `<select>` `<input>` in features and routes.

## Visual system

Truth: `docs/design/pebble-world/reference.html` (tab "world", see `README.md` beside it) + `docs/superpowers/specs/2026-11-25-pebble-world-theme-design.md`; the reference wins over code. Shipping-product practice beats internal docs.

- **Materials** (`material-*` in `src/styles/utilities.css`). **Glass** only on the top bar, dock and one overlay at a time; none on sign-in. **Clay:** cards, tiles, buttons, pebbles. **Milk** (opaque): popovers, menus, dialogs, sheets, toasts. App surface = **sheet**, groups = **tray**. **Trough:** fields, tracks. Nested material is opaque; text never translucent; clay and trough carry a transparent 1 px border.
- **Palettes** `iris` (default), `ocean`, `coral`, `emerald` via `<html data-palette>` + `data-mode` (`light | dark | auto`), never `.dark`; `color-scheme` only in `theme/semantic.css`. Status colours fixed, never app colours; counts neutral; red = overdue or at risk. App colour `--app-<key>`; brand text `--primary-text`, marks `--primary-indicator`.
- **Look settings** (`features/preferences/`) live in the `lk_ui` cookie (`v:2`), written to `<html data-*>` at SSR: no FOUC script, no `localStorage`. Signed in they sync to `/v1/auth/me/preferences` (not while impersonating or a password change is pending). Components set `data-density` on their root, never read the store.
- **Budgets** (`tests/e2e/material-budget.spec.ts`, never loosened): ≤ 4 filtered layers; ≤ 3 over scrolling content (2 on coarse); ≤ 35% of the viewport blurred at rest. Glass falls back to opaque (`transparency=off`, OS reduce-transparency, increased contrast, forced colours, print, coarse-pointer panes). No `will-change` on materials; scrim never blurred. Motion: press squish, 2 px lift, 150 ms fade, none under reduced motion; no loops, except ambient motion only in the world scene (`components/world` vehicles and a rider's name, inside a `[data-world-stage]`): transform-only, off under reduced motion, paused when hidden.
- **Shell** (`src/lib/layouts/`): `[data-shell=screen]` is the one scroller, never under the glass `Topbar` or `Dock`; geometry `--shell-*`. **The dock is the OS rule:** one shape everywhere; opening an app only moves the highlight. ≤ 640 px (coarse ≤ 760 px) → `TabBar` (4 top-`phonePriority` apps, New, More); bulk actions replace it while rows are selected.
- **`src/lib/config/nav.ts`** is the single source for dock, tab bar, New menu, breadcrumbs and route guards (`routeForPath`). Sub-views are `SectionNav`, never dock items.
- **Patterns** (never re-implement): `AppFrame` (≥ 1100 px 3 panes, ≥ 760 px 2, else 1 with detail as sheet, < 640 px phone shell; under `short` the detail pane is sticky); `DetailPane` (every `*Detail`); `createPaneSelection` (open record = history entry; the id is in `page.state` for people and companies, the route's `[[id]]` for the path apps: leads, orders, stock, roles, dispatch, permission requests); `createDraft` (edits survive refetch); `ActionFooter` (reserved pane footer, never floats); `SectionNav` (import from `layouts/`); `AppPebble`, `StatCard`, `StatusPill`, `EmptyState`, `LoadingState` (the one loading block), `ListRow`, `LinkedRecords`, `WidgetGrid`, `ImportAction` (an app's way into its import page; guards itself by its `nav.ts` entry), `MissingFieldNote` (a 422 `missing_field` refusal) / `MissingFieldsTray` (a record's gaps). **Lazy chunks:** `LazyComponent` for a sheet, dialog or tray (`preload` for a first open that must be instant; `onerror` with `when`, or when mounted only while open: the owner closes or resets, the toast is shared); `LazyPage` for a page's body (a failure offers Try again in place).
- **Catalogue** `/styleguide` (`src/routes/(dev)/styleguide/`): every token, primitive and pattern; a new shared component joins it in the same change.
- **Spec names** are variants, never new components; the rest share their file name:

| Spec          | Implementation                        |
| ------------- | ------------------------------------- |
| `StageStones` | `ui/stepper` `variant="stones"`       |
| `Meter`       | `ui/progress` `variant="meter"`       |
| `KpiTile`     | `ui/StatCard.svelte`                  |
| `WidgetCard`  | `ui/card` (`Card.Header` icon/action) |
| `StatusTray`  | `ui/alert` `variant="tray"`           |

**Screen fit.** One fluid layout; no per-screen, resolution or scaling code. **No document scroll from 1280 × 768 up (owner, 2026-12-10); below, the tablet or phone view: the page may scroll, no sideways scroll, nothing clipped, every control reachable.** A screen under the floor's height is one shared condition, `short` (`src/app.css`: a `desk` under 48rem tall, not a phone): the fit chain lets go (`theme/layouts.css`), a one-sheet page takes its natural height and the screen scrolls; never a page's own height test. Narrower screens follow the width classes. Under `short` an `AppFrame`'s open record sticks in the screen (under the banners, their measured height) and scrolls inside itself, its `ActionFooter` in sight at the top and at the end of the list; its room (`--app-frame-pane-block`) assumes only the page's end, the footer and the gutter follow the sheet (`PageContainer`, `Footer`). Never hide content to fit; fix the rhythm. Width classes decide layout; `--space-fit-*` / `--size-fit-*` (`tokens.css`, tightest at the floor) set spacing and type. Up to FHD; larger may scroll. Fit tests reuse `FIT_SCREENS` with `expectScreenFits` and `SHORT_SCREENS` with `expectScreenReachable` (`tests/e2e/helpers/screens.ts`; `SCREEN_SAMPLES` pairs them); also check phones, 1366×768 at 125%, 200% zoom. **Exception (owner, 2026-11-28): Home is a dashboard:** at every `FIT_SCREENS` size the first screen shows the world and the role's key cards whole, the rest follows at natural height (a shorter screen scrolls), no card clips or scrolls inside, and at 1920 × 945 the whole Home fits, the owner's excepted (owner, 2026-12-03): the owner board places Top products and Recent activity after the first screen and scrolls at FHD; every other role's board still fits whole there. Today shows the five most urgent kinds (Go sorts them, BFF 5j); "N more to do" opens the full list in a sheet.

**Design rules.**

1. Match the reference's spacing, type and colour; justify a reshape in the PR.
2. Every gap, padding and margin is a spacing token (or `--space-fluid-*` / `--space-fit-*`); an odd value maps to the nearest token or becomes one, never a one-off px.
3. Empty widget = token card with a `display-2` em-dash; empty list = `EmptyState`. No decorative fillers.
4. System fonts only (no webfont); type via `.h1`–`.h6`, `.body-*`, `.caption`, `.overline`.
5. Text levels `foreground` → `muted-foreground` → `subtle-foreground` (metadata only); no raw shades. One primary button per view.
6. Before a PR, screenshot the change in context: light, dark, desktop, mobile, fit sizes.
7. **No hardcoded px sizes** (owner, 2026-12-10). Sizes, gaps and type are tokens (`--space-*`, `--space-fit-*`, `--size-fit-*`, `--text-*`, container steps `--container-*`) or relative units (rem, %, fr, a viewport unit in a `clamp()`); a hairline is `var(--border-thin)` or a `border` utility. Only the token sources (`tokens.css`, `theme/materials*.css`) write px; Stylelint `unit-disallowed-list` and `check-no-px` (Tailwind arbitrary values, inline `style`, container and media conditions) refuse the rest, with no allowlist: a length that must stay fixed becomes a token.

## Architecture

Gateway → Service → ViewModel → Component (`.dependency-cruiser.cjs`):

- **Gateway** `api.ts`: HTTP, status mapping, Zod-parse; no logic or state. **ViewModel** `view-models.ts`: pure DTO → render shape.
- **Service** `service.ts` / `*.svelte.ts`: orchestration, state, retry; no fetch or DOM. Needed once a component would do more than call and set; split at 3+ concerns.
- **Component**: renders the VM; no fetch, raw DTOs or business logic.
- **SOLID:** split mixed concerns (`check-loc-budgets`); cva / keyed config over enum switches; no `instanceof` dispatch; no fat interfaces; inject, never `new` a service in a component.

**Backend.** `src/routes/api/[...path]/+server.ts` is the only proxy to `GO_API_URL`. Missing access cookie → `hooks.server.ts` refreshes once; failure clears the session. Go `401` + `WWW-Authenticate` → refresh once, replay once. Refresh can't reach Go → `503`, session kept. Production runs `node server.ts`: the build's `handler.js` behind compression (brotli / gzip from 1 KB; nothing in front of the BFF compresses); every browser suite runs it too.

## Testing and CI

`CI pass` gates every PR (`.github/workflows/ci.yml`, official Playwright image):

- **install** `npm audit` (high+ blocks); **typecheck** `npm run check`.
- **lint** `lint`, `lint:css`, `lint:deps`, `arch:check` (every `scripts/arch/check-*.mjs`), `lint:dead` (Knip); `npm run verify` runs them all.
- **test** Vitest projects `server` (`tests/unit/{server,contract,scripts}`) and `client` (jsdom, the rest + co-located `*.test.ts`); components via `mount` / `flushSync`. Coverage floors only rise: statements 73%, branches 72%, functions 67%, lines 75%.
- **build** + `size:critical` (first load of each key route in `scripts/size/key-routes.mjs`: Kit + app entries, every layout on the route and the page, each with its static imports, + render-blocking CSS; the largest ≤ 408 kB gzip: the one byte cap, the measured size; moved only by an owner-reviewed edit) + `size:report` (per area from Vite's manifest, report only).
- **size** (PRs): each area against `main` in one sticky comment; warn > +5%, fail > +10% or +10 kB (an area < 20 kB fails +10% only from +1 kB) unless the owner's `size-approved` label (`docs/performance/size-budget-policy.md`).
- **e2e** `tests/e2e/` on `server.ts` over the prebuilt `build/` (rebuild first) + `mock-server/`; chromium per PR, firefox + webkit on `main`.
- **lighthouse** `test:lhci` (the key routes; mobile + desktop, median of 3): LCP > 2.5 s or CLS > 0.1 fails on both presets, TBT > 200 ms warns.
- **visual** `test:visual`; **a11y** `test:a11y` (zero serious/critical WCAG 2.2 AA; each new route adds a check to `tests/a11y/routes.spec.ts`); **live** `test:live` on real Go.

## Where things are

Tokens `src/styles/{theme/,tokens.css}` · API client and errors `src/lib/api/` · BFF `src/hooks.server.ts`, `src/lib/server/`, `src/routes/api/` · `src/lib/{features,layouts,components,hooks,icons,i18n,utils,config}/` · gates `scripts/arch/`.

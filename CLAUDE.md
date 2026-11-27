# LeadKart Web — Project Context

> Read this first. Then read README.md + the layout map below.

## What this is

The Svelte frontend for LeadKart's pharma SaaS: an operating system for a pharma PCD company where every module is an **app** with an icon, living in one **dock**. Targets the `leadkart-go` JSON API. NOT a Blazor port — fresh build per Phase 0 decision (Svelte chosen over Blazor for cost + dashboard responsiveness). The design system is **Pebble World**; the pages are rebuilt one by one on top of it.

## Component library doctrine

One source per concern. No two libraries doing the same job.

- **Headless primitives:** **bits-ui v2** through **shadcn-svelte** (CLI output + the edits listed in `src/lib/components/ui/CUSTOMIZATIONS.md`). Imported ONLY under `src/lib/components/ui/`.
- **Materials:** CSS utilities in `src/styles/utilities.css` (`material-glass`, `material-bar`, `material-milk`, `material-sheet`, `material-clay`, `material-clay-sm`, `material-pebble`, `material-tray`, `material-trough`) over tokens in `src/styles/theme/materials.css`. No GlassSurface, no SVG refraction, no `.glass-*` classes.
- **Motion:** CSS only. **tw-animate-css** for `animate-in` / `fade-in-0` / `zoom-in-95` / `slide-in-from-*`. No Svelte Bits, no animation library.
- **Bottom sheets:** the milk `ui/sheet` primitive (side `bottom`). `vaul-svelte` is banned; `ui/drawer` is a shim over the sheet.
- **Toasts:** **svelte-sonner** (only).
- **Variants:** **cva** (`class-variance-authority`, only).
- **Class merge:** clsx + tailwind-merge via `cn()` (`#lib/utils/cn.ts`).
- **Icons:** `@lucide/svelte` through the `#lib/icons` registry (add the re-export there when an icon is missing).
- **Forms:** `useForm` + `FormSheet` / `FormDialog` for client mutations; `ActionForm` (Kit `enhance` + `failForm`) for server actions. Superforms and formsnap are not adopted.
- **Tables:** `@tanstack/svelte-table` + `virtua`, wrapped by `DataTable` in `src/lib/components/data/data-table/` (import it from `#lib/components/data/data-table/index.ts`). The older hand-rolled `ui/data-table` is deleted; `check-legacy-imports` fails any import of it.
- **Server state:** `@tanstack/svelte-query` (one `QueryClient` per request: `check-query-client-per-request`).

**Banned packages:** GlassSurface, Svelte Bits, vaul-svelte, lucide-svelte, mode-watcher, tailwind-variants. `check-banned-packages` fails on an import or a `package.json` entry.

**Dates are calendar dates.** The date fields take typed entry and a calendar. The value is a `CalendarDate`. The wire format is ISO `YYYY-MM-DD` through `toDateOnly` / `fromDateOnly` (`#lib/utils/date-only.ts`), never `Date#toISOString`.

## Visual canon — Pebble World

**Source of truth:** the approved reference `docs/design/pebble-world/reference.html` (Pebble World v8, tab "world") plus the written spec `docs/superpowers/specs/2026-11-25-pebble-world-theme-design.md`. When the code and the reference disagree, the reference is the spec to match. Domiex is a **structure** reference only (geometry, spacing, layout ideas). It is no longer the visual source of truth, and the old Domiex-derived token names, sidebar and customizer are gone. Online best practice and shipping products beat any internal doc when the two conflict; this file is the baseline, not the design source.

**Three materials, each with one job:**

- **Glass floats.** Only the shell: the top bar, the dock and one overlay at a time (⌘K, notifications, New menu). The sign-in family (the Split desk: a brand panel on the wallpaper, the form on an opaque sheet) uses no glass.
- **Clay sits.** Cards, tiles, buttons, app icons ("pebbles"), stage stones. Popovers, menus, dialogs, sheets and toasts are **milk** (opaque white, no blur, to save the blur budget). An app's working surface is a **sheet**; grouped areas inside it are a **tray**.
- **Troughs sink.** Everything you fill: fields, tracks, search, switch / meter / slider tracks.

A material inside a material is opaque. Text is never translucent. Every clay and trough element carries a transparent 1 px border so forced colours still draw an edge.

**Palettes and modes.** Four logo palettes: `iris` (default), `ocean`, `coral`, `emerald`, each in light and dark. `<html data-palette>` picks the palette; `<html data-mode>` (`light | dark | auto`) picks the scheme; never a `.dark` class. Light and dark come from one `light-dark()` declaration, and `color-scheme` is declared only in `theme/semantic.css`. Status colours are fixed across palettes and never aliased to an app colour; a count is neutral, red means overdue or at risk only. Each app has an identity colour `--app-<key>` (an `.app-<key>` scope sets `--app-accent`). Brand-as-text uses `--primary-text`; marks use `--primary-indicator`.

**Look settings** (schema `src/lib/features/preferences/schema.ts`, `PREFERENCE_VALUES`): `palette`, `mode`, `dock` (`bottom | side`), `autoHideDock`, `density` (`comfortable | compact`), `transparency` (`glass | reduced | off`, shown as Glass / Tinted / Solid). They live in the `lk_ui` cookie (codec `v:2`; anything else decodes to defaults). The server writes them into `<html data-*>` and `lang` at SSR (`src/lib/server/html-shell.ts`), so there is no FOUC script and no `localStorage` read. A signed-in person's look also syncs to Go (`GET/PUT /v1/auth/me/preferences`, `src/lib/features/preferences/{api,sync}.ts`, mounted by `PreferencesSync`); the cookie alone applies while impersonating or while a password change is pending. A component never reads the preferences store for density: it puts `data-density` on its own root, which re-scopes the density tokens.

**Fallbacks and budgets.** Glass resolves to opaque under `transparency=off`, OS reduce-transparency, increased contrast, forced colours, print and coarse pointer (panes); clay and trough keep their shape. Layer budget (`tests/e2e/material-budget.spec.ts`, limits never loosened): at most 4 filtered layers in any state, at most 3 over scrolling content on a fine pointer (2 on coarse), at most 35% of the viewport blurred at rest. No `will-change` on a material. The scrim is never blurred. Motion: press squish, 2 px hover lift, 150 ms cross-fade; nothing loops; `prefers-reduced-motion` removes all of it.

**The shell** (`src/lib/layouts/`):

- `AppShell` = `[data-shell=desk]` (fixed full-viewport layer, the `desk` size container, palette wallpaper) holding the glass `Topbar` capsule and the `Dock`, plus `[data-shell=screen]`: the one scroller, clipped between the bar's band and the dock's band. Nothing ever sits under the bar or the dock. Geometry is `--shell-*` tokens in `theme/layouts.css`.
- **The dock is the OS rule.** One shape on every screen; opening an app moves the highlight and nothing else (no compact state inside apps). `data-dock` swaps bottom (centred) or side (slim rail); `data-dock-autohide` tucks it under the edge. Roving tabindex, `g` + a letter switches app (`dock-keys.ts`), `?` opens `ShortcutSheet`. Containers ≤ 640 px (or coarse pointer ≤ 760 px) get `TabBar`: 4 highest-`phonePriority` apps, a centre New button, More. The bulk-action bar takes the tab bar's place while rows are selected.
- **The app catalogue** is `src/lib/config/nav.ts` (`AppKey`, `NAV_ROUTES`, access rules, `phonePriority`, create actions). It is the single source for the dock, tab bar, New menu, breadcrumbs and the server route guards (`routeForPath`). An app's sub-views are its `SectionNav`, never dock items. Icons in `nav-icons.ts`.
- Look and feel lives in `LookAndFeel` (+ `LookPreview`, `CustomizerTile`); quick palette and dock controls are in `UserMenu`.

**Generic patterns** (build pages from these, never re-implement them): `AppPebble` (`ui/`), `AppFrame` (`components/layout/`: up to three panes, section nav · list · detail; ≥ 1100 px 3 panes, ≥ 760 px 2 panes, below that 1 pane with the detail as a sheet, below 640 px the phone shell), `DetailPane` (`components/layout/`: a record in the detail pane: name, meta, badge, the body, and the reserved footer row for its actions; every `*Detail` uses it), `createPaneSelection` (`hooks/`: the open record is a history entry, so Back closes the sheet; a person's, member's or company's id lives only in `page.state`), `createDraft` (`hooks/`: a form's edits never overwritten by a refetch, `ChangedElsewhere` when the saved record moved), `SectionNav` (`layouts/`), `ListRow`, `LinkedRecords`, `WidgetGrid` (`components/data/`), `ActionFooter` (`components/form/`: the pane's reserved footer for its main action, never floats over content), `StatCard`, `StatusPill`, `EmptyState`, `Progress`, `Stepper` (`ui/`). **`SectionNav` lives in `layouts/` on purpose** (decision M-L7): it is nav chrome used by `AppFrame`, the settings and operator layouts and the catalogue; it is not a content primitive, so it stays beside `PageHeader` / `TabBar` rather than moving to `components/layout/`. Import it from its `layouts/` path.

**Spec name → implementation** (spec §7.2; each spec pattern is a variant of an existing piece, not a new component):

| Spec name       | Implementation                                                             |
| --------------- | -------------------------------------------------------------------------- |
| `AppPebble`     | `ui/AppPebble.svelte`                                                      |
| `AppFrame`      | `components/layout/AppFrame.svelte`                                        |
| `SectionNav`    | `layouts/SectionNav.svelte`                                                |
| `ListRow`       | `components/data/ListRow.svelte`                                           |
| `ActionFooter`  | `components/form/ActionFooter.svelte`                                      |
| `StageStones`   | `ui/stepper/Stepper.svelte` with `variant="stones"`                        |
| `Meter`         | `ui/progress/Progress.svelte` with `variant="meter"`                       |
| `KpiTile`       | `ui/StatCard.svelte`                                                       |
| `WidgetCard`    | `ui/card` (`Card.Root` + `Card.Header` with its `icon` / `app` / `action`) |
| `WidgetGrid`    | `components/data/WidgetGrid.svelte`                                        |
| `StatusTray`    | `ui/alert/alert.svelte` with `variant="tray"`                              |
| `LinkedRecords` | `components/data/LinkedRecords.svelte`                                     |

**The catalogue** is the `(dev)/styleguide` route (`/styleguide`, with `/styleguide/shell` and `/styleguide/layout`): every token, primitive and pattern with its states, in all four palettes and both modes. Add a new shared component there in the same change. `docs/design/pebble-world/README.md` explains the reference file.

**Screen fit (owner rule, 2026-11-26).** One fluid layout, no code per screen, resolution or scaling. **No document scroll at any viewport from 1280 × 585 up**; below that, scrolling is fine, with no sideways scroll, nothing clipped and every control reachable. Nothing is hidden or collapsed to win height; if a page does not fit, its vertical rhythm is wrong. Layout decisions use width classes (container queries and the existing breakpoints); spacing and type come from `clamp()` tokens that follow the available block size (`--space-fit-*`, `--size-fit-*` in `tokens.css`). We support up to FHD; larger screens fit and may scroll. Every page's fit test reuses `FIT_SCREENS` from `tests/e2e/helpers/screens.ts` (1280×585, 1536×730, 1920×945, 2048×1010, 2560×1305), which are samples of the promise, not design targets. Phones, 1366×768 at 125% and 200% zoom are checked too.

## Owner rules

- **Reuse first / DRY (top priority).** The **second** similar occurrence becomes a shared piece. Do not copy a second time; pages never re-implement system parts. A task that adds a shared piece migrates every occurrence in the stable features (auth, dashboard, tenant, users, roles, permission-requests, operator, audit, search) in the same commit. Leads, orders and inventory get only mechanical changes until their rebuild.
- **Never delete business records.** Active / inactive only: a person is Inactive or Globally suspended; a company is Pending, Active or Suspended (ADR 0071). No delete UI, no erasure.
- **English only for now.** Hindi is deferred: no translation or review work. `check-locale-parity` covers the enabled locales only.
- **Pre-launch: nothing is live.** No real data, so no backfills, legacy tolerance or compat shims.
- **Visual baselines are Linux-only and come from CI.** Push a commit whose subject contains `[regen-visuals]`, or run the `visual-refresh` workflow by hand. Never commit Windows or macOS baselines. Browser CI jobs run in the official Playwright image.
- **Protected files change only as a deliberate, reviewed change.** Never weaken a gate to get green.
  - The hash-pinned server files (`UNGUARDED` in `tests/unit/server/app-server-files.test.ts`, with their pins `UNGUARDED_CALLEES`, `UNGUARDED_LOCAL_IMPORTS` and hash `UNGUARDED_REVIEWED`: the root layout and page, `(app)/+layout.server.ts`, the `(auth)` pages, `(dev)/+layout.server.ts`, the logout and email-confirm endpoints, the proxy `api/[...path]/+server.ts` and `api/operator/scope/+server.ts`): read the whole file (every Go call, every cookie it sets, every import), update its pins and hash in the same commit, and put the review in the commit message. Never rehash from the failure output alone. A new unguarded server file joins the same four tables the same way.
  - `src/routes/(app)/+layout.svelte` stays byte-for-byte.
  - `.dependency-cruiser.cjs` keeps its rule strength; the arch gates keep their strictness and thresholds; the `check-raw-elements` allowlist (`scripts/arch/allowlists/phase2-rebuild-pending.json`) never grows.
  - The token fixture (`tests/e2e/fixtures/tokens-light-iris.json`) is re-recorded only through `LK_RECORD_TOKENS` (`tests/e2e/tokens-probe.spec.ts`), never edited by hand.
  - Visual baselines come only from CI (`[regen-visuals]`, the rule above).
- **The Go backend is the API source of truth.** The web adapts to `leadkart-go`; the e2e mock server proves nothing about the contract (`tests/live` does).
- **Process.** TDD red → green → refactor per task; fast targeted checks per task, one heavy run (full e2e + Go integration + live) per feature or checkpoint, then one review and one fix wave. Team-style branches: one branch per parallel agent, merged after review; the owner pushes.
- **Page rebuilds** (leads, orders, inventory) follow the Phase 2 contract in `docs/superpowers/plans/2026-11-20-phase-2-ui-foundation.md` §9 and are built on the Pebble World system (`docs/superpowers/plans/2026-11-25-pebble-world-design-system.md`).

## Hard architectural rules

1. **Industry-canonical SvelteKit layout.** Feature-first under `lib/features/`. Cross-feature primitives under `lib/components/{ui,form,feedback,data,layout}/`. Layout shell under `lib/layouts/`. Route groups `(auth)`, `(app)` and `(dev)` for layout-different sections. NEVER type-first dumps like `lib/components/{common,layout-components,...}/`. Imports use the `#lib/...` subpath imports from `package.json` (`#lib/features/auth/index.ts`). The `$features`, `$api` and `$icons` aliases are gone.
2. **BFF via adapter-node, SSR on.** SvelteKit's Node server is the auth-context owner. Three httpOnly cookies live at the SvelteKit ↔ browser boundary: the access JWT (`__Host-lk_access` in prod over HTTPS, `lk_access` in dev/test over HTTP — Chrome rejects `__Host-*` without Secure), the refresh token (`lk_refresh`, `Path=/`, so the proxy, the `(app)` layout and logout all receive it), and the operator-scope context (`lk_op_tenant`, holds the currently-acted-on tenant identifier — never appears in the URL bar). SvelteKit talks server-to-server to the Go API with Bearer extracted from the access cookie and `X-Tenant-Id` plus the operator's `X-Tenant-Scope-Reason` (ADR 0076 P3) extracted from the scope cookie; **the BFF is the sole writer of both headers — any value the browser supplies is ignored**. Browser never sees a token, never talks to Go directly. CSRF: double-submit-cookie via the non-httpOnly `lk_csrf` cookie + `X-CSRF-Token` header, compared with `crypto.timingSafeEqual`. `(app)` and `(auth)` routes both render on the server for first paint (the sign-in family holds no secret, and its forms work without JavaScript), then route client-side. The CSP is strict (`script-src 'self'` plus Kit nonces); never inject a `<style>` or `<script>` at runtime. Full contract + flow diagrams in `docs/superpowers/specs/2026-05-20-bff-cookie-auth-adr.md`.
3. **TypeScript everywhere.** No `.js` source except generated types and config files.
4. **Svelte 5 runes only.** `$state`, `$props`, `$derived`, `$effect`, `$bindable`. Shared reactive logic lives in `*.svelte.ts` files (canonical extension) as **factory functions** — `export function createX(): X { ... }` returning an object whose reactive accessors are getters closing over local `$state` / `$derived`. NO classes (TS/React-OOP shape — Svelte 5 runes were designed for closures, not class fields). NO module-level `let foo = $state(...)` (silently breaks cross-module reactivity — use the factory instead). Enforced by `check-no-class-stores` and `check-no-export-let`. A module-level singleton is banned when it holds per-request state: on the server a module value is shared by every request. Per-request state goes through Svelte context or `page.data`. Error subclasses (`class FooError extends Error`) are exempt — they're type tags, not reactive stores.
5. **One icon library.** `@lucide/svelte` via the `#lib/icons` registry. No remixicon, boxicons, line-awesome — they bloat the bundle.
6. **API calls via typed feature wrappers.** Components NEVER call `fetch` directly. Always go through `lib/features/<x>/api.ts` which uses `lib/api/client.ts`.
7. **Design tokens are the only source of truth for visual decisions.** Components use the semantic tokens through Tailwind utilities (`bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, `ring-ring`) — NEVER inline hex / RGB / oklch literals at the call site. Literals live only in `src/styles/theme/*.css` and `src/styles/tokens.css`; surfacing a new colour requires adding a token. Anything that carries contrast uses an opaque token or a material utility; the contrast gate (`check-token-contrast`) proves every combination against WCAG AA floors: text 4.5:1, UI boundaries (controls, borders, meters, rings) 3:1. Nothing a person reads is under 12 px; secondary lines use `--text-meta` (13 px).
8. **Per-route `+error.svelte` for every route group.** Svelte has no JavaScript-style error boundaries; an unhandled error climbs to the nearest `+error.svelte`. Each route group (`(auth)`, `(app)`, `(dev)`, future `(marketing)` etc.) ships its own so error UI matches the surrounding layout.
9. **Identity-driven scope, single resource hierarchy** (per ADR 0038 draft — `docs/superpowers/specs/2026-05-18-adr-0038-draft-unified-endpoint-surface.md`). Frontend talks to `/v1/{resource}` paths only — NEVER `/v1/platform/{resource}` for tenant/users/roles/persons. Operator scope is set via `X-Tenant-Id` header (read-side) or scoped JWT from impersonation (write-side). `/v1/platform/*` paths are reserved for genuinely platform-wide operations (impersonation sessions, cross-tenant stats, platform-tenant convenience read).
10. **People and tenants are never in a URL; business records may be.** A person, a member (membership) and a platform staff profile never have an identifier in the browser URL bar, and neither does a tenant (slug or UUID): the Team, People and Companies apps open the picked record as page state beside the list (no route takes an id, `tests/unit/contract/no-person-ids-in-routes.test.ts`), and a member's handover is a tab of the member. A business record (a lead, an order, a quotation, a product or batch, a consignment note) may be linked by its id. The operator-scope flow uses a cookie, not a URL segment: opening a tenant (`createEnterScope().start(company)` in `src/lib/features/operator/scope/`, the one entry) asks the reason for any company but the operator's own, POSTs `{slug, reason}` to `/api/operator/scope`, the BFF resolves slug → UUID server-side, checks the reason, signs both into the `lk_op_tenant` httpOnly cookie, and navigates to the slug-agnostic `/operator/scope/{profile,members,roles,activity,settings}` tree. The proxy auto-injects `X-Tenant-Id` and `X-Tenant-Scope-Reason` from that cookie on every Go call. Go asks the reason on the `/v1/tenants/{id}/...` path routes too, so every operator call into a company (the lifecycle actions included) is made inside its scope (`tests/unit/contract/path-door-callers.test.ts`). Exit context = `DELETE /api/operator/scope` → cookie cleared → back to `/operator/tenants`. API request paths under `/api/v1/*` may still carry resource IDs for the time being (visible only in DevTools, not the URL bar); migrating those to header-scoped paths is a backend follow-up. Pattern reference: Stripe Test Mode, Linear workspace switcher, GitHub Enterprise context switch.
11. **A write answers the resource when the caller may read it, and nothing otherwise** (Go ADR 0074, `docs/adr/0074-mutations-answer-the-resource.md` in leadkart-go; per-route answers in its `docs/BFF_API_CHANGES.md` 4f). Three answers: `200` with the resource exactly as its `GET` returns it to this caller; `204` when the caller may write but not read it, or the follow-up read failed after the write committed; `201 {id}` (or the route's own envelope) for a create. Never assume a body: a gateway types the answer `T | null` (`api.postResource` / `putResource` / `patchResource` map a `204` to `null`). Write every mutation with `createResourceMutation({ fn, writes, invalidate })` (`src/lib/api/mutations.ts`): `writes` lists the cache entries the answer refreshes, so a DTO goes in with `setQueryData` and a `204` re-reads the same keys; `invalidate` names the lists. The answer IS the refetch: NEVER write `await mutate(); await refetch();` (`check-no-mutate-then-refetch`).
12. **Structured errors (RFC 9457 ProblemDetails).** API client throws typed error subclasses (`NetworkError`, `ValidationError`, `AuthError`, etc.) mapping from the response's `code` + `fields`. Components pattern-match on the subclass, not on the message string. Validation errors carry per-field error keys for inline form rendering.

## Architectural pattern — Gateway → Service → ViewModel → Component

Per Niko Heikkilä "Clean Frontend Architecture with SvelteKit" + Strapi SOLID + the parallel TDL Wild Workouts pattern enforced on the Go side.

```
┌──────────────────┐  ┌──────────────────┐  ┌───────────────┐  ┌─────────────┐
│   API GATEWAY    │  │     SERVICE      │  │   VIEW MODEL  │  │  COMPONENT  │
│  (lib/api/+      │→ │  (lib/features/  │→ │  (transform   │→ │  (renders   │
│   features/<x>/  │  │   <x>/service.ts)│  │   for display)│  │   VM)       │
│   api.ts)        │  │                  │  │               │  │             │
└──────────────────┘  └──────────────────┘  └───────────────┘  └─────────────┘
   raw HTTP +            business logic        DTO → display       dumb,
   schema validate       (orchestration,       shape transform     agnostic,
   at boundary           state mutation,                           composes
                         retry, refresh)                           primitives
```

Layer rules (enforced by `.dependency-cruiser.cjs`, `npm run lint:deps`):

- **Gateway (`api.ts`):** owns HTTP shape, status mapping, Zod-parse of the response. Imports `#lib/api/client.ts`. NO business logic; NO state mutation.
- **Service (`service.ts` or a `*.svelte.ts` store):** orchestration, multi-step flows, state mutation, retry/refresh decisions. Imports gateway and stores. NO direct fetch; NO DOM access.
- **ViewModel (`view-models.ts`):** pure functions turning DTOs into render-ready shapes. NO async; NO side effects.
- **Component (`*.svelte`):** renders the VM, emits user events, composes primitives. NO `fetch`; NO direct API DTO consumption; NO business logic.

A feature needs a separate `service.ts` when its component would otherwise hold logic beyond "call gateway, set state". Example: `auth/stores/session.svelte.ts` IS the auth service (in-memory session state; no persistence, no token handling). When a store hits 3+ orthogonal concerns, split it.

## Reuse first, then the Rule of Three

**The owner's DRY rule overrides everything below: the second similar occurrence means a shared piece.** For UI (components, patterns, tokens, layout) there is no waiting for a third.

**Rule of Three** applies only to NON-UI utilities, services and schema patterns whose two occurrences still differ in shape: extract once three concrete callers show the pattern, because the cost of a wrong abstraction there outweighs one duplication. If the two are plainly the same thing, the DRY rule wins and you extract now. Premature abstraction (a generic nobody calls twice) is still banned.

## SOLID conformance signals (audit grep targets)

- **SRP:** a file >300 LOC with mixed concerns → split per concern (`check-loc-budgets` enforces size limits).
- **OCP:** a `switch` / `if-else` ladder on a stable type enum → strategy via `cva` variants or keyed config.
- **LSP:** `instanceof` checks before method calls → refactor the base type's contract.
- **ISP:** an interface with >5 methods where clients use 1-2 → split per use case.
- **DIP:** `new ConcreteService()` in a component or handler → inject via store / props / hooks.

New code must stay SOLID-clean.

## Where to find things

- **Design tokens:** `src/styles/theme/{palettes,semantic,materials,materials-fallbacks,layouts}.css` (reference ramps, semantic roles, materials, fallbacks, shell geometry) + `src/styles/tokens.css` (type, space, fit, radius, shadow, motion, z-index). Material utilities in `src/styles/utilities.css`. Barrel `src/styles/index.css`; also `base.css`, `typography.css`, `layout.css`, `animations.css`.
- **Visual reference + spec:** `docs/design/pebble-world/{README.md,reference.html}`, `docs/superpowers/specs/2026-11-25-pebble-world-theme-design.md`, plan `docs/superpowers/plans/2026-11-25-pebble-world-design-system.md`.
- **Component catalogue:** route `src/routes/(dev)/styleguide/` (`Foundations`, `Components`, `Fields`, `Overlays`, `Patterns`, `shell/`, `layout/`), served at `/styleguide`.
- **API client + error types:** `src/lib/api/{client,errors}.ts` (also `query-client.ts`, `query-keys.ts`, `csrf.ts`).
- **BFF / server side:** `src/hooks.server.ts`, `src/lib/server/` (cookies, proxy, scope, csrf, capabilities, html-shell), proxy route `src/routes/api/[...path]/+server.ts`, operator scope route `src/routes/api/operator/scope/`.
- **Auth feature:** `src/lib/features/auth/` (api.ts gateway, schemas.ts Zod, stores/session.svelte.ts service, permissions.ts, capabilities.ts). The signed-out frame is `layouts/AuthShell` (Split desk: `AuthBrandPanel`, `AuthArt`) with `ui/AuthCard` as its sheet; `SuspendedCard` and the check-your-email screen live in the feature; the wait counter is `hooks/use-countdown.svelte.ts`.
- **Home feature:** `src/lib/features/home/` (`schemas.ts` the drafted contract, `api.ts` + `queries.ts`, `home-layout.ts` which Home a person gets and the cards per Home, `row-widgets.ts` / `meter-widgets.ts` keyed card config, `components/` the cards and `HomeScreen`). The world is drawn from boxes: `components/world/` (`iso.ts`, `IsoBox`) and `features/home/campus-layout.ts`.
- **Preferences (look settings):** `src/lib/features/preferences/` (schema, codec, store, api, sync, `components/PreferencesSync.svelte`).
- **Layout shell:** `src/lib/layouts/` (AppShell, AuthShell, Topbar, Dock, TabBar, SectionNav, Footer, PageHeader, PageContainer, UserMenu, LookAndFeel, NewMenu, BellButton, ShortcutSheet).
- **AppFrame:** `src/lib/components/layout/AppFrame.svelte`.
- **UI primitives (shadcn-svelte + LeadKart composites):** `src/lib/components/ui/` (edits in `ui/CUSTOMIZATIONS.md`; `AppPebble`, `StatCard`, `StatusPill`, `EmptyState`, brand marks).
- **Form fields, FormSheet, FormDialog, ActionForm, ActionFooter:** `src/lib/components/form/`.
- **List and table pieces (DataTable wrapper, Toolbar, FilterBar, Pagination, ListRow, WidgetGrid, LinkedRecords):** `src/lib/components/data/` (the DataTable wrapper in `src/lib/components/data/data-table/`).
- **Feedback (QueryState, RouteError, ReasonConfirmDialog):** `src/lib/components/feedback/`.
- **App catalogue + RBAC-aware nav:** `src/lib/config/nav.ts`; icons `src/lib/config/nav-icons.ts`; tenant settings sections `src/lib/config/tenant-sections.ts`.
- **Shared hooks (factory functions: use-form, use-url-filters, use-list-pagination, ...):** `src/lib/hooks/*.svelte.ts`, barrel `src/lib/hooks/index.ts`.
- **Icon registry + sized wrapper:** `src/lib/icons/`.
- **i18n setup + locales:** `src/lib/i18n/`.
- **Utilities:** `src/lib/utils/` (`cn.ts`, `date-only.ts`, `format.ts`, ...).
- **Route groups:** `src/routes/(auth)/`, `src/routes/(app)/` (guard in `+layout.server.ts`), `src/routes/(dev)/` (dev-only catalogue); each has its own `+error.svelte`.
- **Architecture gates:** `scripts/arch/` (allowlists in `scripts/arch/allowlists/`). **Brand assets generator:** `scripts/brand/generate-icons.mjs`.
- **Svelte canon prompt (load before any Svelte task):** `docs/svelte-canon-prompt.md` — verbatim from `https://svelte.dev/docs/ai/prompts/llms.txt`.
- **Svelte MCP server config:** `.mcp.json` — registers `@sveltejs/mcp` (tools: `svelte-autofixer`, `get-documentation`, `list-sections`, `playground-link`).

## Stack versions

Svelte 5.57, SvelteKit 3.3 (adapter-node), Tailwind 4, Vite 8, TypeScript 6, Vitest 4, ESLint 10 + oxlint, Storybook 10, Node 22.17+. All deps tracked at LATEST via Dependabot (see `.github/dependabot.yml` — weekly grouped PRs).

## CI gates (every PR must pass the `CI pass` sentinel)

`.github/workflows/ci.yml` runs these jobs. Browser jobs run in the official Playwright image for the locked version.

- **install** — `npm audit --omit=dev --audit-level=high` (high+ CVEs block).
- **lint** — `npm run lint` (prettier + oxlint + ESLint), `npm run lint:css` (Stylelint), `npm run lint:deps` (dependency-cruiser), `npm run arch:check` (all `scripts/arch/check-*.mjs` gates, run in parallel), and Knip (`npm run lint:dead`), a hard gate: an unused export, file or unlisted dependency fails the job (`.github/workflows/_lint.yml`). `npm run verify` runs the static set, Knip included.
- **typecheck** — `npm run check` (svelte-check + tsc).
- **test** — Vitest in 4 shards (projects `server` and `client`), merged, then coverage thresholds from `vitest.config.ts`: statements 65%, branches 62%, functions 62%, lines 65%. The floors sit just under the measured value and only ratchet up.
- **build** — `npm run build`, the service-worker test, `npm run size:critical` (entry + sync JS ≤ 120 KB gzip), then `npm run size` (`size-limit`): total CSS ≤ 60 KB gzip, total cacheable JS ≤ 600 KB gzip.
- **e2e** — Playwright (`npm run test:e2e`), 4 shards. `chromium` on every PR and push; `firefox` and `webkit` on every push to `main` only. `npm run test:live` runs `tests/live` against a real Go API.
- **visual** — Playwright `visual` project (`npm run test:visual`, chromium, Linux baselines).
- **a11y** — Playwright `a11y` project (`npm run test:a11y`): axe-core, zero serious/critical WCAG 2.2 AA violations, on every route and on the catalogue.

**Arch gates** (`npm run arch:check` runs every `scripts/arch/check-*.mjs`): `check-bits-ui-boundary`, `check-banned-packages`, `check-raw-elements` (no raw `<table>`, `<textarea>`, `<select>`, `<input>` in features or routes), `check-legacy-imports`, `check-tokens` (no legacy token names, no inline colour mixes, `color-scheme` in one file), `check-token-contrast` (every colour × mode × palette combination, app pebbles, field borders, meters and the material layers), `check-no-class-stores`, `check-no-export-let`, `check-no-raw-api-fetch`, `check-no-client-capability-guards`, `check-no-mutate-then-refetch`, `check-no-platform-paths`, `check-no-vite-api-proxy`, `check-query-client-per-request`, `check-form-submit-canon`, `check-route-error-pages`, `check-component-inventory`, `check-feature-structure`, `check-loc-budgets`, `check-rtl-safety` (logical CSS, no physical left/right), `check-i18n-keys`, `check-i18n-coverage`, `check-locale-parity`. Allowlists for pages waiting on their rebuild are in `scripts/arch/allowlists/`; an entry that outlives its reason fails.

## Testing

- **Unit:** Vitest, `tests/unit/` (server project: `tests/unit/{server,contract,scripts}`; client project: the rest, in jsdom). Components are tested with Svelte's `mount` / `unmount` / `flushSync`. `@testing-library/svelte` is not installed. Co-located `*.test.ts` also run.
- **E2E:** Playwright under `tests/e2e/` against `npm run build` + `npm run preview:e2e`, with the mock Go server in `tests/e2e/mock-server/`. Playwright serves the prebuilt `build/`: rebuild before running it. Shared helpers in `tests/e2e/helpers/` (`screens.ts` holds `FIT_SCREENS`).
- **A11y:** `@axe-core/playwright`, `tests/a11y/routes.spec.ts` — every new route adds an a11y assertion.
- **Visual:** `tests/visual/`, Linux baselines from CI only.
- **Live:** `tests/live/` via `playwright.live.config.ts` (`npm run test:live`) against a real leadkart-go.

## Banned

- Hand-rolled fetch in components or services (use feature API wrappers)
- Demo-data components (CartList, ProjectHead, fake User profiles) — strip on import from any third-party theme; the reference's demo data (Ravi Pharma, the campus) shows the language, not a page spec
- Type-first folder organization (`lib/components/common/`, `lib/components/layout-components/`)
- Mixing svelte-i18n setup with route files — keep in `lib/i18n/`
- `vaul-svelte`, `lucide-svelte`, `mode-watcher`, `tailwind-variants`, GlassSurface, Svelte Bits; multiple icon libraries
- `bits-ui` imports outside `src/lib/components/ui/`
- Inline hex / RGB / oklch literals outside `src/styles/theme/` and `tokens.css` — every colour is a token
- Module-level `let foo = $state(...)` + function accessors — use the factory pattern
- `class X` in `*.svelte.ts` files (error subclasses exempt)
- `focus:` ring without `focus-visible:` (focus rings on click are a11y noise)
- A Vite `/api/*` proxy, tokens in `localStorage`, physical `left/right` utilities, raw `<table>`/`<textarea>`/`<select>`/`<input>` in features and routes, `/<alpha>` on contrast colours
- Per-screen, per-resolution or per-scaling layout code (Screen fit rule); layout that hides or collapses content to win height
- Premature abstraction in non-UI code

## Design implementation discipline

Per Toptal "10 Front-End Design Principles" (Bryan Grezeszak) — craft discipline that complements the architecture rules above. The architecture is the substrate; these are the rules for HOW we translate the Pebble World reference into code without drift.

**Source of truth for visual design:** Pebble World v8 (`docs/design/pebble-world/reference.html`) + the spec. Domiex (`d:\Development\Domiex-svelte-ts-admin\Svelte`) is a structure reference only. The reference's demo data is language, not a page spec: pages are built one by one against real data, each with its own design pass.

**Rules:**

1. **Match the design, don't beat it.** Keep the reference's spacing / typography / colour relationships. When reshaping, justify it in the PR.
2. **Whitespace is multiples of the base spacing unit.** The `4px` base of the spacing tokens means every gap, padding, margin resolves to a token (or a fluid `--space-fluid-*` / `--space-fit-*` token for cross-section gaps). NEVER inline `12px`, `15px`, `padding: 0.625rem` — they break rhythm. Shell dimensions come from `src/styles/theme/layouts.css`.
3. **Less is more for placeholder + empty-state + filler.** Widgets without data → a token-styled card with `display-2` em-dash, no decorative gradient. Empty-state lists → simple icon + caption (`EmptyState`), not an illustrated hero. Fillers carry NO design intent; they surrender to the surrounding design until real content arrives.
4. **Pixel-perfect against the reference.** Open the reference in parallel and match spacing / weight / size tokens exactly. When it uses an unusual value, either map it to the nearest token OR add a new token. NEVER hand-pick a one-off pixel value.
5. **Typography is Apple's system font.** `--font-sans` starts with `-apple-system` / SF Pro, then the other platforms' system fonts (Segoe UI Variable, Roboto, `system-ui`); `--font-mono` starts with `ui-monospace` / SF Mono. San Francisco is never bundled (Apple-only licence). No webfont, no Inter. Headings use semibold/bold via `.h1`-`.h6` classes; body text via `.body-{lg,base,sm}`; labels via `.caption` / `.overline`. Mixing fonts mid-page is banned.
6. **Hierarchy via whitespace + tokenized colour.** Proximity = relationship; whitespace = separation. Three levels: `text-foreground` → primary, `text-muted-foreground` → secondary, `text-subtle-foreground` → tertiary (timestamps, hints, metadata only; never body text or anything needed to act; AA in every theme). NEVER use raw shades (`text-slate-500`) for hierarchy — that breaks on theme switch. One primary button per view.
7. **Tunnel vision check before merge.** Before opening a PR, take a screenshot of the changed UI in context (full route, light and dark, desktop and mobile, and at the Screen fit sizes). Confirm the change doesn't over-emphasize relative to surrounding design.

These map onto the architecture: tokens enforce 1-2-5-6 mechanically; primitives enforce 7 by limiting variant API; the e2e + a11y + contrast + fit gates catch regressions automatically.

## Backend integration

Cookie auth through the BFF. No Vite proxy: in dev and prod the route `src/routes/api/[...path]/+server.ts` is the only proxy to `GO_API_URL` (`http://localhost:8080` in dev).

Auth flow:

1. The sign-in form action POSTs to Go server-side. SvelteKit sets the httpOnly cookies (`lk_access`, `lk_refresh`, `lk_csrf`); the browser never receives a token. Responses are Zod-validated at the gateway boundary.
2. Browser calls go to `/api/v1/*` on our own origin. The BFF adds Bearer + `X-Tenant-Id`; mutating calls carry `X-CSRF-Token`.
3. Access cookie gone + refresh cookie present → `hooks.server.ts` refreshes once, silently, before the request runs. A failed refresh clears the session and the guard sends the user to `/signin`. Mid-request, a Go `401` carrying `WWW-Authenticate` (`isAuthExpired` in `src/lib/server/auth-refresh.ts`) makes the proxy and `goFetch` refresh once and replay the call once. A refresh that cannot reach Go is a `503` (the session is kept), never a sign-out.
4. Look settings live in the `lk_ui` cookie and sync to Go (see Visual canon); there is no FOUC script and no `localStorage` read.

## Roadmap

- **Done:** v0.1 auth flow + shell, v0.2 theme components, v0.3 tenant + user management, the Pebble World design system (tokens, materials, palettes, shell, dock, patterns, catalogue).
- **Page rebuilds in flight:** the sign-in family (Split desk) and Home per role with the world (campus, route) are rebuilt; `/dashboard` is `/home` (the hash-pinned root redirect and sign-in action still name `/dashboard` until the reviewed rehash). Home reads a drafted Go endpoint (`GET /v1/home/summary`, contract request A-1); the other pages follow one by one.
- **Next (deferred list):** page data, Go endpoints (orders list, home summary), then the remaining pages one by one.
- **Later:** v0.4 platform module UI (marketplace + lead credits), v0.5 CRM UI (lead conversion, call logs, reminders, hierarchy-scoped lists), then per-module UIs as the backend ships.

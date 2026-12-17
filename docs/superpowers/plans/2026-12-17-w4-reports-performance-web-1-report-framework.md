# W4 reports and performance, web 1: the report framework (ReportPage v1, catalogue, drill-down, saved views, PDF) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** w1's one report screen grows to serve every report of this slice from Go's answer: period with presets, the report's filters, one group-by, compare to the previous period or year, every offered column sortable (screen and file in the same order), totals and subtotals, a link from every number to the list or record it summarises, saved views, export to CSV / Excel / PDF and print; the Reports catalogue lists every report the caller may open, by family, with search.

**Architecture:** Grows w1-registers-exports' web pieces in place (plan `2026-12-17-w1-registers-exports-web.md` Tasks 5, 8, 9; pre-flight B F-B1): one `REPORTS: Record<ReportKey, ReportEntry>` in `src/lib/features/reports/catalogue.ts`, one `ReportEntry` (w1's fields plus this slice's), one gateway (`getReport(path, query)`, `reportRead`, `exportReport(path, format, query)` with fetch + `createDownload`), one `ReportPage`, w1's dynamic route `src/routes/(app)/reports/[report=reportkey]/` (the matcher derived from `REPORTS`), w1's period presets (`period-presets.ts`, plus `this-week`) and w1's print document (`[data-print-document]`, `src/styles/print.css`). Zod from `src/lib/api/generated` (Go's `components/schemas/Report` v1, go-1 Task 5); a pure view-model builds params and rows; `catalogue.ts` holds families, titles, permissions and drill maps (design §10 call 10); Go owns columns, dimensions and filters. One app-level `drillTo` (drill.ts) is the only way a number becomes a link (web-2 and web-4 call it; pre-flight A S8). Each key is a hidden `nav.ts` entry built by `reportRoute()` so `guardAppRoute` (`src/routes/(app)/reports/+layout.server.ts`) guards it by its view permission.

**Tech Stack:** SvelteKit 2 + Svelte 5 runes, TypeScript, svelte-query, Zod, bits-ui via `ui/`, Vitest (jsdom `mount` / `flushSync`), Playwright (mock server, `tests/live` on real Go), axe.

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w4-reports-performance-design.md` §5 (contract v1, catalogue, drill-down, saved views), §9, §10 calls 6, 7, 8, 10.

**Repo:** `leadkart-web`, branch `feat/w4-report-framework` off `main` after w1's web Tasks 5, 8, 9 and go-1 (incl. Task 6) are merged and `src/lib/api/generated` is regenerated from Go's OpenAPI. Saved views (Task 5) need w3's `features/saved-views` (`2026-12-17-w3-lists-daily-2-framework-web.md` Task 6) and w3 plan 5 Task E3 accepting report keys (go-1 Task 6 registers them as list specs; pre-flight B F-B3); register sorting needs w3's `createListSort` / `SortMenu` (Task 2 there). Read `CLAUDE.md` and `docs/svelte-canon-prompt.md`; run the Svelte MCP `svelte-autofixer` on every new component.

**Merge order with w1-registers-exports web (consolidation item 3, written in both plans):** w1 web Tasks 5, 8, 9 merge first; this plan grows them in place (`group` → `family`, `this-week`, `compareReportRows`, `reportRoute()`), migrating every w1 entry on `main` at its merge. A w1 web task merging after this plan's Task 2 (w1 Tasks 10, 11, 12) uses `family`, `reportRoute()` and `compareReportRows` itself (w1-registers-exports-web header).

## Global Constraints

- Reuse first (F-B1): no second `ReportEntry`, `REPORTS`, gateway, route, print rule or preset list. Every change to w1's pieces migrates w1's entries (sales register, day book, GSTR pages, purchase register, purchase lines, ITC summary) in the same commit, their tests green.
- Rule 10: no membership id in the URL. A person filter (seller, owner, logged by, team root) lives in page state (`createPageFilters`, w3 Task 3: its `snapshot` is an opaque key) and is sent to Go as a query parameter of the BFF call only. Exports are fetched (w1's `exportReport` + `createDownload`), never an href, so a person id never sits in a link.
- Rule 6 / architecture: components never fetch; gateway → view-model → component; `createResourceMutation` for the saved-view writes (w3's).
- Sorting (F-S3): Go's comparator is the truth (value, then row `key` ascending; empties last both ways; text lower-cased, code-point order, no locale or natural order). Summaries: the screen sorts the complete rows client side through one `compareReportRows` passed to each report column as its `DataTable` sorting function, replacing w1's per-column `sortValueOf` ordering; the export sends `sort=` (w3's `key:dir`) so the file keeps the screen's order (go-1 `SortedRows`). Registers: `sorting: { mode: 'server' }` with w3's `createListSort` over Go's sort options, `pagination: { mode: 'cursor' }`.
- `report_too_large` (F-S4): w1's one mapping (code match on the `ValidationError` subclass; no new error class) → `ui/alert` `variant="tray"`, copy from the refusal's `max_rows`: entries whose export walks the whole set (w1's v0 reports, every register) "More than {max_rows} rows: narrow the period or export"; summaries "More than {max_rows} rows: narrow the filters"; never a truncated table.
- Tokens only, no px (`check-no-px`), `.h*`/`.body-*` type, one primary button per view (Export is secondary; the page has none primary). Screen fit: `FIT_SCREENS` with `expectScreenFits`, `SHORT_SCREENS` with `expectScreenReachable`, phones: the table becomes `ListRow` cards (w1's `ReportCards`).
- Each new route adds a check to `tests/a11y/routes.spec.ts`; each new shared component joins `/styleguide` in the same task.
- Test data from the seeded faker (`tests/support/fake/`), overriding only what a test asserts.
- English only. Commits: Conventional Commits, `git add <paths>` only, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; `npm run verify` green before each commit.

## Review Focus

1. **A person filter never reaches the URL bar**, including after Back, after saving a view and on export. Test: Task 2 e2e `report person filter stays in page state`.
2. **Ratio totals.** The footer shows Go's totals, never a client sum of a percentage column. Test: Task 3 `ReportTable footer renders Go totals for ratio columns`.
3. **Compare with keys in one window.** A row with only compare values renders 0 current and a negative delta; a null `delta_bps` renders "New". Test: Task 3 `delta cell renders New for a null base`.
4. **Drill from a grouped row.** Grouped by rep, a click on a rep's net opens Invoices with the period and the rep in page state. Test: Task 4 `drill from a grouped row carries the group key`.
5. **w1's reports keep their entry, presets and filters.** Sales register, Day book (its `defaultPreset: 'today'`), GSTR pages and the purchase reports render as before the growth. Test: Task 2 e2e `w1 reports keep their pages`.
6. **Screen order equals file order.** "item 9" / "item 10", ties and empties sort the same on screen and in the exported CSV. Test: Task 3 `compareReportRows matches go-1's cases`, Task 6 e2e `exported csv rows follow the screen's sort`.

---

## File Structure

| Path                                                                                                                                                                                                                        | Responsibility                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `src/lib/features/reports/{api.ts,schemas.ts,queries.ts,view-models.ts,catalogue.ts,first-screen.ts,index.ts}` (modify w1's); `report-params.ts`, `drill.ts`, `compare-rows.ts` (create)                                    | Gateway, params, catalogue, drill, comparator    |
| `src/lib/features/reports/components/{ReportPage.svelte,ReportTable.svelte,ReportCards.svelte,ReportTotals.svelte,ReportCatalogue.svelte}` (w1's, modify); `components/{ReportControls.svelte,CompareCell.svelte}` (create) | Screen pieces                                    |
| `src/lib/components/form/period-presets.ts` (w1's, modify: `this-week`)                                                                                                                                                     | Presets                                          |
| `src/lib/components/data/data-table/*` (modify only if `DataTable` has no per-column sorting function prop)                                                                                                                 | Custom comparator                                |
| `src/params.ts` (modify: `reportkey` derived from `REPORTS`)                                                                                                                                                                | Route matcher                                    |
| `src/routes/(app)/reports/[report=reportkey]/{+page.ts,+page.svelte}` (w1's, modify); `src/routes/(app)/reports/+page.svelte` (w1's catalogue, modify)                                                                      | Routes                                           |
| `src/lib/config/nav.ts` (modify: `reportRoute()`; w1's literal report entries replaced; `reportsCatalogue` access derived)                                                                                                  | Guards                                           |
| `src/lib/features/auth/permissions.ts`, `src/lib/features/roles/permissions-catalogue.ts`, `tests/support/go-personas.ts` (modify)                                                                                          | `P.reports*` names                               |
| `src/routes/(dev)/styleguide/Patterns.svelte` (modify)                                                                                                                                                                      | `ReportTable` v1, `CompareCell` in the catalogue |
| `tests/unit/features/reports/*.test.ts`, `tests/e2e/report-framework.spec.ts`, `tests/a11y/routes.spec.ts`, `tests/live/reports.live.spec.ts`                                                                               | Tests                                            |

Order: Task 1 → Task 2 → Task 3 → (Task 4 ‖ Task 5 ‖ Task 6) → Task 7.

---

### Task 1: Gateway, schemas and parameters (w1's, grown)

**Files:** `src/lib/features/reports/{api.ts,schemas.ts,queries.ts}` (modify), `report-params.ts` (create) + `tests/unit/features/reports/{report-params.test.ts,schemas.test.ts,api.test.ts}`

**Interfaces (w1's names kept; members added):**

```ts
// api.ts (w1)
export type ReportPath =
	/* w1's six */ `/v1/${'orders' | 'purchase' | 'inventory' | 'dispatch' | 'crm' | 'analytics'}/reports/${W4ReportKey}`;
export function getReport(
	path: ReportPath,
	query: ReportQuery,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Report>;
export function exportReport(
	path: ReportPath,
	format: 'csv' | 'xlsx' | 'pdf',
	query: ReportQuery,
	signal?: AbortSignal
): Promise<DownloadedFile>; // fetch + createDownload; path + '/export'
// report-params.ts (new)
export type CompareMode = 'previous_period' | 'previous_year';
export interface ReportParams {
	from: string;
	to: string; // YYYY-MM-DD (toDateOnly)
	group?: string;
	compare?: CompareMode;
	sort?: string; // sort: w3's "key:dir"
	filters: Record<string, string | string[]>; // URL filters
	people: Record<string, string[]>; // page-state filters (membership ids), sent to Go only
	cursor?: string; // registers
}
export function toReportQuery(p: ReportParams): ReportQuery; // w1's ReportQuery grown with group, compare, sort, cursor and repeated keys; people merged in; empty dropped
// queries.ts (w1): reportRead(path, query, via) and reportQuery(get) unchanged in shape
```

- `reportSchema` (w1) = the generated `Report` schema with the v1 members optional (`dimensions`, `group`, `sort`, `compare_period`, `compare_totals`, per column `sortable`/`ratio`/`compare`, per row `key`/`ids`/`compare`/`delta`/`delta_bps`, `next_cursor`, `subtotals`). No `reportExportHref`, no second `getReport`, no `ReportTooLargeError` (F-S4: w1's code match stays the one mapping).
- PDF refusals through `exportReport`: `503 renderer_unavailable` → the shared toast "PDF is not available right now. Try again in a minute."; `422 export_too_large` → w1's toast with `max_rows`; for `format=pdf` (cap 2,000 rows, controller ruling 2026-12-17) the toast reads "PDF holds at most {max_rows} rows. Export to Excel for the whole report." and offers the Excel export as its action (test `a pdf over 2,000 rows offers Excel`).

- [ ] **Step 1: Write the failing tests:** `toReportQuery repeats array filters and merges people`, `toReportQuery drops empty values`, `exportReport sends sort and format pdf`, `schema accepts a v0 answer (no v1 members)`, `schema accepts compare, ids and subtotals`, `w1's report_too_large mapping still matches on the ValidationError code`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/features/reports` → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS (w1's tests unchanged); `npm run check`.
- [ ] **Step 5: Commit** `feat(reports): report v1 params on w1's gateway and schema`.

---

### Task 2: One catalogue, permissions, routes and guards

**Files:** `src/lib/features/reports/catalogue.ts`, `components/ReportCatalogue.svelte` (w1's, modify); `src/params.ts`; `src/routes/(app)/reports/[report=reportkey]/{+page.ts,+page.svelte}` (w1's); `src/routes/(app)/reports/+page.svelte`; `src/lib/config/nav.ts`; `src/lib/features/auth/permissions.ts`; `src/lib/features/roles/permissions-catalogue.ts`; `tests/support/go-personas.ts`; tests `tests/unit/features/reports/catalogue.test.ts`, `tests/unit/config/nav-reports.test.ts`, `tests/e2e/report-framework.spec.ts` (first cases)

**Interfaces (w1's `ReportEntry` grown; w1's `group` renamed `family` in the same commit):**

```ts
export type ReportFamily =
	| 'sales'
	| 'money'
	| 'stock'
	| 'purchase'
	| 'dispatch'
	| 'crm'
	| 'marketplace'
	| 'performance'
	| 'growth'
	| 'compliance'
	| 'gst'
	| 'team';
export type ReportKey = /* w1's seven */ W4ReportKey; // this slice's 25 keys + presets (stock-valuation)
export interface ReportEntry {
	key: ReportKey;
	title: string;
	family: ReportFamily;
	description: string;
	path: ReportPath;
	route: NavRouteKey; // w1
	view: AccessRule;
	exportAccess: AccessRule; // w1's exportAccess; view added (catalogue, guard)
	presets: readonly PeriodPresetKey[];
	defaultPreset: PeriodPresetKey; // w1; the Day book's 'today' and Stock valuation's group are one mechanism:
	defaultGroup?: string; // "Stock valuation" = stock-as-of with defaultGroup 'manufacturer'
	filters: readonly FilterBarField[]; // w1
	register?: boolean; // keyset register vs complete summary
	exportWalks: boolean; // the tray copy (Global Constraints)
	formats: readonly ('csv' | 'xlsx' | 'pdf')[];
	drill?: Record<string, DrillTarget>; // column key → target (Task 4)
	page?: 'report' | 'funnel' | 'hour-grid' | 'gstr'; // the body view; default 'report'
}
export const REPORTS: Readonly<Record<ReportKey, ReportEntry>>; // the one record (w1's entries + this slice's)
export function catalogueFor(
	caps: Caps,
	q: string
): Array<{ family: ReportFamily; entries: ReportEntry[] }>; // only entries whose `view` the caller holds; text match on title and description
```

- `src/params.ts`: `reportkey = oneOf(Object.keys(REPORTS).filter((k) => REPORTS[k].page !== 'gstr'))` (the GST pages keep their own routes, as w1 decided).
- `nav.ts`: `const reportRoute = (key: ReportKey, label: string, access: AccessRule): NavRoute => ({ href: `/reports/${key}`, label, section: 'crm', context: 'own', access, hidden: true })`; w1's literal report entries (`reportsSalesRegister`, `reportsDayBook`, …) become `reportRoute(...)` calls in the same commit (their keys unchanged); one entry per new key; the `reports` app's `routes` list gains them (hidden: guards only). `reportsCatalogue` access = `anyOf(...every entry's view permissions, P.ordersOrdersRead)` derived from `REPORTS` (F-N11). A test asserts the `REPORTS` keys and the nav entries are the same set and each entry's access equals its `view`.
- `P`: `reportsReceivablesView`, `reportsReceivablesExport`, `reportsStockView`, `reportsStockExport`, `reportsDispatchView`, `reportsDispatchExport`, `reportsCrmView`, `reportsCrmExport`, `reportsComplianceView`, `reportsComplianceExport`, `reportsMarketplaceView`, `reportsMarketplaceExport`, `reportsGrowthView`, `reportsGrowthExport`, `reportsLeaderboardView`, `reportsLeaderboardExport`, `reportsPerformanceView`, `reportsPerformanceViewTeam`, `reportsPerformanceExport`, `analyticsActivityTargetsManage` (exact Go names, go-1 Task 3); w1's `reportsSales*`, `reportsPurchase*`, `reportsGst*` reused; `go-personas.ts` follows go-1's grants (leaderboard view for Team Lead, managers, Owner; not reps).
- Catalogue page (w1's `ReportCatalogue`): families as headings with report cards (`ui/card`, title and the entry's description: how it differs from the nearest list, F-N1), a `SearchInput`; an empty search → `EmptyState`.

- [ ] **Step 1: Write the failing tests:** `catalogueFor shows only permitted reports`, `catalogueFor searches title and description`, `every report key has a hidden nav entry guarded by its view permission`, `reportkey matcher admits every REPORTS key but the GST pages`, `reportsCatalogue access is derived from the catalogue`; e2e `catalogue lists reports by family for an accounts manager`, `w1 reports keep their pages`, `report route without its permission is the 403 page`.
- [ ] **Step 2–4:** run → FAIL, implement, run → PASS; `npm run verify`.
- [ ] **Step 5: Commit** `feat(reports): one catalogue of every report, its permissions and guarded routes`.

---

### Task 3: ReportPage v1: controls, table, compare, totals

**Files:** w1's `components/{ReportPage.svelte,ReportTable.svelte,ReportCards.svelte,ReportTotals.svelte}` (modify), `components/{ReportControls.svelte,CompareCell.svelte}` (create), `view-models.ts`, `compare-rows.ts`; `src/lib/components/form/period-presets.ts` (`this-week`); `src/routes/(app)/reports/[report=reportkey]/{+page.ts,+page.svelte}`; tests `tests/unit/features/reports/{view-models.test.ts,compare-rows.test.ts,ReportTable.test.ts,ReportControls.test.ts}`, `tests/unit/components/period-presets.test.ts`, e2e cases

**Interfaces:**

```ts
// view-models.ts (w1's toReportView grown)
export interface ReportColumnView {
	key: string;
	label: string;
	kind: 'text' | 'date' | 'money' | 'quantity' | 'rate' | 'flag';
	sortable: boolean;
	compare: boolean;
	align: 'start' | 'end';
	priority: 1 | 2 | 3;
	total?: string;
}
export interface ReportRowView {
	id: string;
	key: string;
	cells: Record<string, CellView>;
	compare?: Record<string, CellView>;
	delta?: Record<string, { value: number; bps: number | null }>;
	ids: Record<string, string>;
}
export function toReportView(
	r: Report,
	now: Date
): ReportView & {
	dimensions: { key: string; label: string }[];
	group?: string;
	comparePeriod?: { from: string; to: string };
	compareTotals?: Record<string, CellView>;
	subtotals?: { label: string; totals: Record<string, CellView> }[];
};
export function columnsFor(view, compared: boolean): DataTableColumn<ReportRowView>[]; // compare adds "<label> (prev)" and "Change" per compare column, defaultHidden below md
// compare-rows.ts
export function compareReportRows(
	column: ReportColumnView,
	dir: 'asc' | 'desc'
): (a: ReportRowView, b: ReportRowView) => number; // go-1's rule
// period-presets.ts (w1)
export type PeriodPresetKey =
	| 'today'
	| 'yesterday'
	| 'this-week'
	| 'this-month'
	| 'last-month'
	| 'this-quarter'
	| 'last-quarter'
	| 'this-fy'
	| 'last-fy'; // this-week added: Monday to today, business day
```

- `+page.ts` (w1's): `loadFirstScreen(event, plan)` with `reportRead(...)` for the URL's params (page-state filters are not in the URL, so the first screen is the unfiltered-by-person answer; the client query then owns it).
- `ReportControls`: w1's `DateRangePicker` with the entry's presets (Today, Yesterday, This week, This month, Last month, This quarter, Last quarter, This FY, Last FY, Custom), the report's filters through w3's `FilterBar` fields (`text`, `select` multi, `member` page-state, `date-range`, `amount-range`), a group `Select` (`dimensions`, "None" first; the entry's `defaultGroup` preselected), a compare `segmented` (Off, Previous period, Previous year; hidden when Go offers no compare). URL: `from`, `to`, `group`, `compare`, `sort`, filters (`createUrlFilters`); page state: people.
- `ReportTable` (w1's): `DataTable` with each column's sorting function `compareReportRows` (if `DataTable` has no per-column sorting function, add one prop to it, its styleguide entry and test in this task: its second use), the `footer` snippet (Go's totals; compare totals as a second footer row; `subtotals` as labelled rows above the totals), `columnVisibility`, sticky header; registers through `pagination: { mode: 'cursor', list }` (`createInfiniteList` over `next_cursor`).
- `ReportCards` (w1's): phone layout (< 640 px) unchanged in shape.

- [ ] **Step 1: Write the failing tests:** `toReportView maps kinds, keys and ids`, `columnsFor adds prev and change columns when compared`, `ReportTable footer renders Go totals for ratio columns`, `subtotals render as labelled footer rows`, `delta cell renders New for a null base`, `compareReportRows matches go-1's cases` ("item 9" after "item 10", ties by key, empties last both ways, "B" vs "a" lower-cased), `ReportControls hides compare when the report has none`, `presetRange this-week is Monday to today`; e2e `report: group by state, compare previous year, sort by change`, `report person filter stays in page state` (pick a seller, Back, forward: chip restored; `page.url()` has no uuid), `report too large shows the tray with max_rows`.
- [ ] **Step 2–4.** `svelte-autofixer` on each component; fit: `expectScreenFits` at `FIT_SCREENS`, `expectScreenReachable` at `SHORT_SCREENS`, phone 390 × 844.
- [ ] **Step 5: Commit** `feat(reports): report page v1 with group-by, compare, one comparator and totals`.

---

### Task 4: One drill-down for every number

**Files:** `src/lib/features/reports/drill.ts` (create), `components/ReportTable.svelte` / cell rendering (modify); tests `tests/unit/features/reports/drill.test.ts`, e2e cases

**Interfaces:**

```ts
export type DrillApp =
	| 'orders'
	| 'invoices'
	| 'leads'
	| 'follow_ups'
	| 'calls'
	| 'receipts'
	| 'payments'
	| 'quotations'
	| 'stock'
	| 'dispatch'
	| 'bills'
	| 'marketplace'
	| 'targets'
	| 'reports';
export type PageFilterSnapshot = PageFilters<Record<string, string[]>>['snapshot']; // w3's opaque key (F-N6)
export type DrillTarget =
	| {
			app: DrillApp;
			filters?: (row: ReportRowView, params: ReportParams) => Record<string, string | string[]>;
			people?: (row: ReportRowView, params: ReportParams) => Record<string, string[]>;
	  }
	| { record: (row: ReportRowView) => ResolvedPathname | null }; // a receipt, quotation, order, invoice, consignment note, batch ledger
// the one app-level mapper (pre-flight A S8): web-2's memberDrills and web-4's homeDrill call it
export function drillTo(
	app: DrillApp,
	filters: Record<string, string | string[]>,
	people: Record<string, string[]>,
	caps: Caps
): { href: ResolvedPathname; state?: { pageFilters: PageFilterSnapshot } } | null;
export function drillHref(
	entry: ReportEntry,
	column: string,
	row: ReportRowView | 'total',
	params: ReportParams,
	caps: Caps
): { href: ResolvedPathname; state?: { pageFilters: PageFilterSnapshot } } | null; // resolves the entry's target, then drillTo
export function peopleKeyOf(app: DrillApp): string | null; // the target list's people page key from its list-config.ts (leads: owner); null = the list has none (people drills plain). web-2 memberDrills and web-4 homeDrill use it
export const PENDING_FILTERS: Readonly<
	Partial<Record<DrillApp, readonly { filter: string; owner: string }[]>>
>; // filters a target list lacks yet, each naming the plan that adds it
```

- `drillTo` resolves the app's list route from `NAV_ROUTES` (`orders`, `invoices` (1.12), `leads`, `follow_ups` (3.4), `calls` (web-3 Task 3), `receipts` and `payments` (plan 0.3), `quotations`, `stock`, `dispatch`, `purchaseBills`, `marketplace`, `targets` (`/reports/targets/month`), `reports` (a report key in `filters.report`)); a target the caller cannot `canSee` returns null (plain text, never a dead link). The target's filter names are checked against its feature's `list-config.ts` (w3 Task 5: `ListConfig.url`); a filter the list does not offer yet is listed in `PENDING_FILTERS` (exported from `drill.ts`, typed above, each naming the plan that adds the filter; web-2 and web-3 add their entries), and `drillTo` answers null for it: plain text, never a link to a different number (F-S17). A test fails when a pending filter appears in its list's `ListConfig.url` (the entry is stale).
- Navigation: `goto(href, { state: { pageFilters } })` (rule 10); the target list restores the people chips from page state (w3 Task 3).

- [ ] **Step 1: Write the failing tests:** `drill from a grouped row carries the group key`, `drill uses the target list's own filter names`, `drill to a route the caller cannot see is plain text`, `drill of a total carries only the report filters`, `record drill opens the record route`, `drillTo is the only mapper` (web-2 and web-4 import it; a grep test in `tests/unit/features/reports/drill.test.ts` asserts no other `goto(` with `pageFilters` state in `features/{reports,performance,home}`); e2e `click a customer's net opens Invoices for that customer and period`.
- [ ] **Step 2–4.** **Step 5: Commit** `feat(reports): every number links to the list or record it summarises`.

---

### Task 5: Saved views on reports

**Files:** `components/ReportPage.svelte` (modify), `src/lib/features/reports/view-models.ts` (`toSavedViewPayload`, `fromSavedViewPayload`, `reportListState`); tests

- List key `reports.<key>` (design §5.4; accepted by Identity because go-1 Task 6 registers each report's list spec, F-B3); payload `{v:1, url: {from?, to?, preset?, group?, compare?, …filters}, page: {people…}, sort, columns}` (w3's `SavedViewPayload`); a saved period is stored as its preset name when it came from a preset ("This month" stays this month), else the dates.
- `ReportPage` has no w3 `ListState`, so `reportListState(page)` adapts the report's URL params, sort and page filters to the `ListState` shape `applySavedView` and `useDefaultSavedView` take (F-N6); `SavedViewsMenu` in the controls' `views` slot; the default view applies on a bare report URL.

- [ ] **Step 1: Write the failing tests:** `a preset period is saved by name`, `hidden columns round-trip`, `applying a view restores page-state people`, `reportListState satisfies ListState`; e2e `save a team view of sales by party and open it as another manager`.
- [ ] **Step 2–4.** **Step 5: Commit** `feat(reports): saved views of a report`.

---

### Task 6: Export (CSV, Excel, PDF) and print

**Files:** `components/ReportPage.svelte` (modify); w1's `ExportAction` (modify: its `formats` gains `'pdf'`, label "PDF"); tests

- Export calls `exportReport(entry.path, format, toReportQuery(params))` with the screen's params including `sort`; formats from the entry (`pdf` where Go's def has a renderer). PDF refusals: the toasts of Task 1.
- Print (F-S21): w1's print document only: the report body carries `data-print-document` and `src/styles/print.css` hides the controls; compare columns, subtotals and totals render inside that document; no `@media print` in a component; `window.print()` (no injected style; CSP).

- [ ] **Step 1: Write the failing tests:** `ExportAction offers PDF when the entry has it`, `export keeps the sort and the people`; e2e `export xlsx downloads with the report key and day in its name`, `exported csv rows follow the screen's sort`, `pdf unavailable shows the toast`, `print document holds compare columns and totals`.
- [ ] **Step 2–4.** **Step 5: Commit** `feat(reports): export to PDF; print through the one print document`.

---

### Task 7: Styleguide, a11y, live, visual

**Files:** `src/routes/(dev)/styleguide/Patterns.svelte` (`ReportTable` with compare, subtotals and totals, `CompareCell`), `tests/a11y/routes.spec.ts` (`/reports`, `/reports/sales-by-party`), `tests/live/reports.live.spec.ts` (one summary and one register against Go: group, compare, sort, export csv, save a view), visual baselines via CI only (`[regen-visuals]`)

- [ ] **Step 1:** a11y and live specs fail without the routes. **Step 2–4:** the feature's heavy run once: full e2e, `test:a11y`, `test:live`, `size:critical`. **Step 5: Commit** `test(reports): report framework a11y, live and styleguide`.

---

## Self-review

- Spec coverage: §5.1 (T1, T3), §5.2 (T2), §5.3 (T4), §5.4 (T5), PDF and print (T6), §9 catalogue and report rows (T2, T3).
- Names bound to w1-web (read in its plan): `REPORTS`, `ReportEntry {key, title, group→family, path, route, exportAccess, presets, defaultPreset, filters}`, `ReportKey`, `ReportPath`, `getReport`, `exportReport`, `reportRead`, `reportQuery`, `toReportView`, `ReportPage`, `ReportTable`, `ReportCards`, `ReportTotals`, `ReportCatalogue`, `first-screen.ts`, `PeriodPresetKey`, `presetRange`, `createDownload`, `ExportAction`, `data-print-document`, `reportsCatalogue`, `params.reportkey`; go-1 envelope members; w3 `createListSort`, `createPageFilters` (`snapshot`), `FilterBar`, `SavedViewsMenu`, `applySavedView`, `useDefaultSavedView`, `ListConfig`; existing `DataTable`, `loadFirstScreen`, `guardAppRoute`, `defineParams` / `oneOf`.
- Parallel: T1 → T2 → T3 → (T4 ‖ T5 ‖ T6) → T7.

### Pre-flight amendments (scan B; scan A S8, 2026-12-17)

- F-B1 applied: w1's catalogue, entry, gateway, route, presets and print grown in place; `group` → `family`; `reportRoute()` replaces w1's literal entries; no `reportExportHref`; Review Focus 5 rewritten.
- F-B3 applied: depends on go-1 Task 6 registering report list specs; saved views use `reports.<key>`.
- F-S3 applied: `compareReportRows` (Task 3). F-S4 applied: w1's mapping kept, copy by `exportWalks`. F-S17 / A-S8 applied: one `drillTo`, `DrillApp` + payments, quotations, targets, reports; record drills; pending filters render plain (Task 4). F-S20 applied: `this-week`. F-S21 applied: print through `data-print-document` / `print.css`.
- F-N1 applied (descriptions say how a report differs from its list; web-3 writes them). F-N6 applied (`reportListState`, `snapshot`). F-N11 applied (derived catalogue access).
- Cross-slice: this plan edits w1-web's files after w1 merges; w1-web needs no change before then (its N16 already expects `this-week`).

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Merge order with w1-registers-exports web (item 3): w1 web Tasks 5, 8, 9 land first; this plan grows `REPORTS` (group → family, this-week, `compareReportRows`, `reportRoute()`) in place; w1 web Tasks 10–12 merging after Task 2 use them.
- PDF `export_too_large` toast: "PDF holds at most {max_rows} rows. Export to Excel for the whole report." with an Excel action; test `a pdf over 2,000 rows offers Excel`.

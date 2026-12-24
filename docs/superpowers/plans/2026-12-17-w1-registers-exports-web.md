# W1 registers and exports: Web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The web side of roadmap 1.13, 1.14, 1.15 and 1.19: an Export (CSV / Excel) on every list that sends the list's
own filters, a Reports app whose catalogue opens the sales register (Day book), GSTR-1, GSTR-3B, the purchase register,
purchase lines and the ITC summary through one `ReportPage`, period presets with Indian FY quarters on every date range,
and the activity feed naming every export.

**Spec:** `docs/superpowers/specs/2026-12-17-w1-registers-exports-design.md` (its "Calls made" 1-22 are binding here).
**Go plan:** `docs/superpowers/plans/2026-12-17-w1-registers-exports-go.md` (21 tasks plus 6A-6E). This plan starts once Go Tasks
1-6 are merged (contract with the `Report` and `Gstr1Section` schemas, permissions, exporter, ITC-04 move); each later
task names the Go task it waits on.

**Exports are jobs (`leadkart-go/docs/adr/0094-exports-are-built-by-a-job.md`).** Tasks 1, 2 and 5 are done and Task 3
is done except `EXPORT_ACCESS`; Task 3A moves what they built to the job path. Where a later task names a gateway that
returns a `DownloadedFile` from a `GET …/export`, it is now `requestExport` on `POST …/export`, returning `{ id }`.

**Depends on (other slices):** w3-lists-daily plan 2 Task 4 (`ListToolbar`'s `export` slot) before Task 6; w3 plan 6
(the web batch register list over plan 5 Task B4) for the Batches button; w1-documents 1.12 (Invoices list), 0.1
(Receipts list); w3 plan 4 / 3.4 (Follow-ups list). Merge order: w3 plan 2 Task 4 → this plan's Task 6. If Task 6 must
land first, it places `ExportAction` in `ListToolbar`'s `actions` and w3 plan 2 Task 4 moves every one of them into
`export` in its own commit (the owner's reuse rule); the same holds for any list w3 rebuilds after this plan.

**Merge order with w4-reports-performance web-1 (consolidation item 3, written in both plans):** this plan's Tasks 5, 8
and 9 merge first; w4 web-1 then grows this plan's pieces in place: `REPORTS` / `ReportEntry` gain w4's fields and
`group` is renamed `family` (type `ReportFamily`) in one commit that migrates every entry; `PeriodPresetKey` gains
`this-week`; `compareReportRows` replaces `sortValueOf` as each report column's `DataTable` sorting function; `nav.ts`'s
literal report entries become `reportRoute(key, label, access)` calls. **A task of this plan (10, 11, 12) that merges
after w4 web-1 Task 2 writes its entries with `family`, registers its routes through `reportRoute()` and sorts through
`compareReportRows`; one that merges before is migrated by w4 web-1.** Neither plan forks the other's catalogue,
gateway, route, presets or print rule.

**Architecture:** Go names and builds every file; the web never builds a CSV or XLSX. An export is three calls through the
BFF proxy, so the context headers, refresh and CSRF stay the BFF's: `POST …/export?format=&<filters>` (202 `{ id }`),
`GET /v1/exports/{id}` polled while the person stays on the page, then `GET /v1/exports/{id}/file` (`api.getFile`). If
they leave, Go's notification carries the export id and opens the same download. One shared `ExportAction`
(`components/data/`, in `ListToolbar`'s `export` slot) takes the requests a list offers as functions its feature's
gateway supplies (components never fetch); one `createExport` service owns the pending state, the polling and the
refusal toasts. Reports are a feature (`lib/features/reports/`) with one gateway (`getReport`), one view model (columns
by kind, totals, phone cards, the `DataTable` `sortValue` of each column over the complete rows) and one `ReportPage`
that every report route renders with its catalogue entry. Report screens stay direct `GET`s.

**Tech Stack:** SvelteKit 2 / Svelte 5 runes, svelte-query, bits-ui via `ui/`, Zod over `src/lib/api/generated`,
Vitest (server + client projects), Playwright (`tests/e2e`, mock server), `tests/live` on real Go.

---

## Global Constraints

Copied from `CLAUDE.md`; every task obeys them, the reviewer checks them.

- Reuse first: `ExportAction`, `createExport`, the period presets and `ReportPage` are shared on their second use, so
  every occurrence in the stable features migrates in the same commit (the ITC-04 download, the audit date filter).
  Leads, orders, inventory get only mechanical edits (an `ExportAction` in the toolbar and a gateway function).
- Components never fetch: a list's export function lives in its feature's `api.ts` and reuses the list's own query
  builder, extracted once, so "the same filters" holds by construction (`leadsQuery` → `leadsFilterQuery` + cursor).
- People never in the URL (hard rule 10): the sales register's seller filter is page state, never a query parameter;
  a customer (a lead) and a supplier may be in the URL as their apps' lists already carry them. Report period and
  filters other than people live in the URL (`createUrlFilters`, `#lib/hooks/use-url-filters.svelte.ts`), so a report link is shareable.
- Tokens only, no px (design rule 7), no raw `<table>` `<select>` `<input>`: the report table is `DataTable`, the
  return period `ui/select` + `ui/segmented`, the period `DateRangePicker`. Spacing `--space-*` / `--space-fit-*`.
- Screen fit: no document scroll from 1280 × 768; the report table scrolls inside its sheet; under `short` the page
  takes natural height. Fit tests reuse `FIT_SCREENS` + `expectScreenFits` and `SHORT_SCREENS` + `expectScreenReachable`
  (`tests/e2e/helpers/screens.ts`). Phone: cards, no sideways scroll.
- One primary button per view: on a report page the primary is none (Export and Print are secondary).
- Never touch the hash-pinned server files (`api/[...path]` already passes `content-disposition`, so a file's
  name reaches the browser unchanged); never `src/routes/(app)/+layout.svelte`, `.dependency-cruiser.cjs`, the size cap.
- Contract cadence: every task that waits on a later Go task re-runs `npm run openapi:codegen` at that Go merge, commits
  `SOURCE.json` with it, and adds the `audit.request.post:/…/export` copy keys of the export routes that merge brought
  (Task 4's walk is red on `main` otherwise). Enums the web lists (`Gstr1Section`, `ExportFormat`) come from the
  generated schemas (`.options`), never hand-written.
- Exports are hidden inside an operator scope (`inTenantContext`) and during an impersonation session
  (`caps.impersonation`): Go refuses both (`tenant_scope_not_supported`, `impersonation_not_allowed`).
- Each new route: `+page.ts` with `loadFirstScreen` (`#lib/api/first-screen.ts`), a check in
  `tests/a11y/routes.spec.ts`, its `nav.ts` entry (the route guard); the `(app)` group's `+error.svelte` already covers it.
- Every new shared component joins `/styleguide` (`src/routes/(dev)/styleguide/`) in the same change.
- Test data from the seeded faker (`tests/support/fake/`): override only what a test asserts. No real customer data.
- Dates on the wire `YYYY-MM-DD` via `toDateOnly` / `fromDateOnly`; the business day from `businessDay`
  (`#lib/utils/business-time.ts`), never `toISOString`.
- English copy in `src/lib/i18n/locales/en.json` only (Hindi deferred).
- TDD per task; fast targeted checks (`npx vitest run <file>`, one Playwright spec); one heavy run at the end (Task 13).

## Review Focus

1. An export sends exactly the list's current filters (the shared query builder), never the cursor or page size.
2. `ExportAction` is invisible when the caller lacks the export permission, inside an operator's company scope and
   during an impersonation session (spec call 2).
3. A refusal is a toast matched on the error subclass and `code` (`export_too_large` with `max_rows`,
   `export_pending_limit`, `export_expired` / `export_not_found`, `AuthError` / 403), never on the message; a failed or
   expired export saves nothing and says how to get the file again; polling stops when the owner is destroyed.
4. Report money is integer paise formatted once by kind; totals are Go's, never re-summed on the client.
5. Client sort is offered only because the rows are complete (`has_more: false`); a `report_too_large` answer shows the
   tray, never a partial table.
6. The seller filter never reaches the URL bar or history state as a path or query parameter.
7. GSTR-1 downloads name the section on the offline-tool CSV and never offer a CSV without one.

## File Structure

**Create**

- `src/lib/api/export.ts`: `ExportFormat`, `EXPORT_TYPES`, `requestExport()`, `getExport()`, `getExportFile()`.
- `src/lib/hooks/use-export.svelte.ts`: `createExport()` (replaces `use-download.svelte.ts`, Task 3A).
- `src/lib/components/data/ExportAction.svelte`.
- `src/lib/utils/period-presets.ts`: the presets and the Indian FY arithmetic.
- `src/lib/features/reports/{schemas.ts,api.ts,queries.ts,view-models.ts,catalogue.ts,first-screen.ts,index.ts}`.
- `src/lib/features/reports/components/{ReportPage.svelte,ReportTable.svelte,ReportCards.svelte,ReportTotals.svelte,ReportCatalogue.svelte,ReturnPeriodField.svelte,Gstr1Downloads.svelte}`.
- `src/routes/(app)/reports/+page.{ts,svelte}` (catalogue), `src/routes/(app)/reports/[report=reportkey]/+page.{ts,svelte}`,
  `src/routes/(app)/reports/gstr-1/[[section=gstr1section]]/+page.{ts,svelte}`, `src/routes/(app)/reports/gstr-3b/+page.{ts,svelte}`.
- Tests: `tests/unit/api/export.test.ts`, `tests/unit/hooks/use-export.test.ts`,
  `tests/unit/components/export-action.test.ts`, `tests/unit/utils/period-presets.test.ts`,
  `tests/unit/features/reports/{view-models,catalogue,api}.test.ts`, `tests/unit/components/report-page.test.ts`,
  `tests/e2e/exports.spec.ts`, `tests/e2e/reports.spec.ts`, `tests/live/reports.live.spec.ts`.

**Modify**

- `src/lib/api/client.ts` (`getBlob` → `getFile`), `src/lib/api/generated/*` (codegen), `src/params.ts`
  (`reportkey`, `gstr1section`), `src/lib/config/nav.ts` (report routes, `EXPORT_ACCESS`),
  `src/lib/features/auth/permissions.ts`, `src/lib/features/roles/permissions-catalogue.ts`,
  `tests/support/go-personas.ts`, `src/lib/components/form/DateRangePicker.svelte` (+ its stories),
  `src/lib/components/data/FilterBar.svelte`, `src/lib/features/audit/view-models.ts`,
  `src/lib/i18n/locales/en.json`, `tests/unit/features/audit/view-models.test.ts`,
  `src/lib/features/purchase/{api.ts,queries.ts,components/JobWorkOverview.svelte,components/PayablesOverview.svelte,components/PurchaseApp.svelte}`,
  `src/lib/features/{leads,orders,payments,inventory}/api.ts` and their app components (`LeadsApp`, `OrdersApp`,
  `PaymentsApp`, `StockApp`), `src/routes/(dev)/styleguide/{Components,Patterns,Fields}.svelte`,
  `tests/e2e/mock-server/server.mjs` (a text body), `tests/a11y/routes.spec.ts`,
  `src/lib/api/errors.ts` (`copyValuesOf` reads `max_rows`), `src/lib/api/code-copy.ts` (+ `errors.code.*` in en.json),
  `src/lib/features/operator/audit/components/PlatformAccessList.svelte` (presets).

---

### Task 1: Contract and permissions mirror

**Waits on:** Go Tasks 1-6 merged.

**Files:** `src/lib/api/generated/*` (`npm run openapi:codegen` at the Go merge commit, `SOURCE.json` with it),
`src/lib/features/auth/permissions.ts`, `src/lib/features/roles/permissions-catalogue.ts`, `tests/support/go-personas.ts`.

**Interfaces (names, exactly):**

- `P` gains: `reportsSalesView`, `reportsSalesExport`, `reportsGstView`, `reportsGstExport`, `reportsPurchaseView`,
  `reportsPurchaseExport`, `crmLeadsExport`, `ordersQuotationsExport`, `ordersOrdersExport`, `ordersPaymentsExport`,
  `ordersInvoicesExport`, `inventoryCatalogExport`, `inventoryStockExport`, `purchaseSuppliersExport`,
  `purchaseOrdersExport`, `purchaseBillsExport`, `purchasePaymentsExport`, `purchaseMaterialsExport`,
  `purchaseJobworkExport` (values as Go Task 5).
- `PERMISSION_CATALOGUE`: the 19 entries, group `reports` for the six report names (new group, its label added where
  the role editor maps groups to headings), each export in its module's group; descriptions plain ("Export the leads
  list", "See the GST returns", "Download the GST returns").
- `SEEDED` (`tests/support/go-personas.ts`): the grants of Go Task 5, copied (spec call 12: the Accounts Executive
  holds `reports.{sales.view,gst.*,purchase.*}` and no list export; the Purchase Manager holds list exports and
  `reports.purchase.*` (purchase register and purchase lines) but no `reports.gst.*`, so not the ITC summary:
  controller ruling 2026-12-17, consolidation item 10).
- The generated contract now carries `Report`, `ReportColumn`, `ReportRef`, `Gstr1Section` and `ExportFormat` (Go
  Task 2), so Task 8 waits only on this task.

- [ ] **Step 1: Run the pins first** `npx vitest run tests/unit/features/auth/permissions.test.ts tests/unit/support/go-personas-pinned.test.ts` → FAIL after codegen (the catalogue and personas lag Go).
- [ ] **Step 2: Implement** the three edits.
- [ ] **Step 3: Run** the two files, `npm run openapi:check`, `npm run check` → PASS.
- [ ] **Step 4: Commit** `feat(contract): report and export permissions mirrored from Go`.

---

### Task 2: Files from Go: `api.getFile`, `exportFile`, the error plumbing, ITC-04 on `/export`, the streaming proof

**Done.** Its `exportFile`, the ITC-04 `GET` download and `export_busy` copy are replaced by Task 3A.

**Files:** `src/lib/api/client.ts`, create `src/lib/api/export.ts`, `tests/unit/api/export.test.ts`, the client's
existing test file for `getBlob` (rename its cases), `src/lib/api/errors.ts` (`copyValuesOf` reads `max_rows` as
`{max_rows}` with `formatCount`), `src/lib/api/code-copy.ts` and `errors.code.*` in en.json for `export_too_large`,
`export_busy`, `report_too_large`, `invalid_period`, `period_too_long`, `invalid_return_period`,
`company_not_gst_registered`, `gstin_mismatch`, `invalid_format`, `member_not_found` (if absent),
`impersonation_not_allowed` (if absent) (`tests/unit/api/code-copy.test.ts` guards them),
`src/lib/features/purchase/{api.ts,queries.ts}`, `src/lib/features/purchase/components/JobWorkOverview.svelte`,
`tests/e2e/mock-server/server.mjs`, create `tests/e2e/export-stream.spec.ts`.

**Interfaces:**

```ts
// client.ts — replaces getBlob (one caller, migrated here)
getFile(path: string, type: string, opts?: RequestOptions): Promise<DownloadedFile>
export interface DownloadedFile { blob: Blob; name: string | undefined } // name from Content-Disposition (filename*=UTF-8'' wins over filename=), path separators stripped

// export.ts
export type ExportFormat = 'csv' | 'xlsx' | 'json';
export const EXPORT_TYPES: Readonly<Record<ExportFormat, string>>; // text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json
export function exportFile(path: `/v1/${string}/export`, format: ExportFormat, query: Record<string, QueryValue>, signal?: AbortSignal): Promise<DownloadedFile>
```

- Purchase: `itc04Csv` → `itc04Export(from, to, table, signal)` over `exportFile('/v1/purchase/job-work-returns/export', 'csv', { from, to, table })`;
  `downloadItc04` returns `DownloadedFile`; `JobWorkOverview` saves under Go's name, its own name only as fallback.
- Mock server: a fixture may carry `text` (a string sent as is, with its `headers`) instead of `body`, or `chunks`
  (strings) with `chunkDelayMs` and `firstChunkDelayMs`: the status and headers go out at once, each chunk after its
  delay (no `Content-Length`); and `abortAfterChunks` (the socket destroyed after N chunks). Nothing else changes.
- **Streaming proof** (`tests/e2e/export-stream.spec.ts`, through the built `server.ts`, its compression and the real
  proxy): a fixture whose headers leave at once, whose first body chunk comes 12 s later (past
  `DEFAULT_UPSTREAM_TIMEOUT_MS`, 10 s) and whose body ends 2 s after that, typed
  `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` and, in a second case, `text/csv` (compressible):
  the download completes and is saved whole. A third case aborts after 2 chunks: the browser saves nothing and shows
  the cut-off toast. If the first two fail, stop: the proxy (or the compression in front of it) buffers or cuts a
  streamed body, and Task 14 is the deliberate fix.

- [ ] **Step 1: Write the failing tests**

```ts
it('getFile returns the bytes typed as asked and the name Go sent'); // attachment; filename="leads-2026-12-17.csv"
it('getFile prefers filename* and strips path separators'); // filename*=UTF-8''..%2F..%2Fx.csv → "x.csv"
it('getFile without Content-Disposition names nothing');
it('getFile over the size cap throws DownloadTooLargeError'); // existing case, renamed
it('getFile of a body cut mid-stream throws NetworkError');
it('exportFile sends format with the query and drops undefined values');
it('exportFile maps a 422 export_too_large to ValidationError whose copy names max_rows'); // "100,000", never "{max_rows}"
it('each new code has plain copy'); // code-copy.test.ts
// e2e
test('a streamed export whose body starts after 12 s is saved whole (xlsx, csv)');
test('a stream cut after its headers saves nothing and says so');
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/api` → FAIL.
- [ ] **Step 3: Implement**; `git grep -n getBlob src` is empty.
- [ ] **Step 4: Run** the unit files, `tests/e2e/purchase.spec.ts` (the ITC-04 download now registers `/purchase/job-work-returns/export` with a `text` body), `tests/e2e/export-stream.spec.ts` (rebuild first) → PASS.
- [ ] **Step 5: Commit** `feat(api): getFile names a download as Go does; ITC-04 downloads from /export; streamed files proved through the BFF`.

---

### Task 3: `ExportAction` and `createDownload`

**Done except `EXPORT_ACCESS`.** Task 3A adds it and replaces the download service and `ExportAction`'s file options.

**Files:** create `src/lib/hooks/use-download.svelte.ts` (export from `src/lib/hooks/index.ts`),
`src/lib/components/data/ExportAction.svelte` (export from `src/lib/components/data/index.ts`), tests;
`src/lib/config/nav.ts` (`EXPORT_ACCESS`); `src/routes/(dev)/styleguide/Patterns.svelte`;
`src/lib/features/purchase/components/JobWorkOverview.svelte` (its download goes through `createDownload`: the second
user, migrated in this commit); `src/lib/i18n/locales/en.json` (`export.*`).

**Interfaces:**

```ts
// use-download.svelte.ts
export interface Download {
	readonly busy: string | null; // the key of the file being fetched, else null
	start(
		key: string,
		fetch: (signal: AbortSignal) => Promise<DownloadedFile>,
		fallbackName: string
	): Promise<void>;
}
export function createDownload(): Download; // one at a time; aborts on teardown; saveFile on success;
// toasts: export_too_large → "More than {max_rows} rows: narrow the filters and try again";
// RateLimitError → "Other downloads are running: try again in {seconds} s"; AuthError/403 → FORBIDDEN_COPY;
// NetworkError after the request started → "The download was cut off: try again";
// TimeoutError/DownloadTooLarge*/ServerError → the existing copy by subclass; never the message

// nav.ts
export const EXPORT_ACCESS: { readonly [K in ExportKey]: AccessRule }; // ExportKey = 'leads' | 'orders' | 'quotations' | 'payments' | 'invoices' | 'catalog' | 'stock' | 'suppliers' | 'purchaseOrders' | 'bills' | 'purchasePayments' | 'materials' | 'jobwork'; each anyOf(P.<group>Export)
```

```svelte
<!-- ExportAction props -->
type ExportFileOption = { key: string; label: string; format: ExportFormat; fallbackName: string; fetch: (signal: AbortSignal) => Promise<DownloadedFile> };
type Props = { access: AccessRule; caps: Caps; inTenantContext: boolean; files: ExportFileOption[]; label?: string /* "Export" */ };
```

Behaviour: nothing rendered when `meetsAccess` fails, `inTenantContext`, or `caps.impersonation` (exports are
own-company only and never in an impersonation session); it is placed in `ListToolbar`'s `export` slot; one file →
a secondary button; several → `ui/dropdown-menu` with one item per file ("CSV", "Excel", or the file's label: "Batches
(Excel)"); the item of the running download shows a spinner and the menu stays usable for the others but disabled
for a second start (`busy`). Download icon from `#lib/icons` (add the re-export if missing).

- [ ] **Step 1: Write the failing tests**

```ts
// use-download.test.ts
it('saves the file under the name Go sent, else the fallback');
it('allows one download at a time and clears busy on failure');
it('a 422 export_too_large toasts the row cap and saves nothing');
it('a RateLimitError toasts the retry seconds');
it('aborts the running fetch when its owner is destroyed');
// export-action.test.ts
it('renders nothing without the export permission');
it('renders nothing inside an operator scope even with the permission');
it('renders nothing during an impersonation session');
it('a stream cut after its headers toasts the cut-off copy and saves nothing');
it('one file is a button, two are a menu named by format');
it('choosing Excel starts the xlsx fetch and marks it busy');
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/hooks/use-download.test.ts tests/unit/components/export-action.test.ts` → FAIL.
- [ ] **Step 3: Implement**; add the styleguide sample (both shapes, a fake fetch) and keep `catalogue-caps.ts` green.
- [ ] **Step 4: Run** the files, `npm run lint`, `npm run arch:check`, `npm run check` → PASS.
- [ ] **Step 5: Commit** `feat(data): ExportAction and createDownload, one way to take a file out of a list`.

---

### Task 3A: Request, poll, download: move the built pieces to the job path

**Waits on:** Go Task 6C (which waits on 6B and 6D). Merges together with Go 6C (no shim: between the two merges the ITC-04 download fails).

**Files:** `src/lib/api/generated/*` (codegen), `src/lib/api/export.ts`, `tests/unit/api/export.test.ts`; rename
`src/lib/hooks/use-download.svelte.ts` to `use-export.svelte.ts` (and its test and `hooks/index.ts` export);
`src/lib/components/data/ExportAction.svelte` and its test; `src/lib/config/nav.ts` (`EXPORT_ACCESS`, as Task 3's
interface); `src/lib/features/purchase/{api.ts,queries.ts,components/JobWorkOverview.svelte}`;
`src/routes/(dev)/styleguide/Patterns.svelte`; `src/lib/api/code-copy.ts`, `src/lib/i18n/locales/en.json`
(`export_pending_limit`, `export_not_found`, `export_not_ready`, `export_expired`; remove `export_busy` and
`export.busy`); `tests/e2e/mock-server/server.mjs`, `tests/e2e/purchase.spec.ts`; delete
`tests/e2e/export-stream.spec.ts`, and the mock's `chunks` / `abortAfterChunks` support if nothing else uses it
(`tests/e2e/helpers/mock.ts` types it). Because codegen brings Go's new notification category and target kind `export`
(Go 6E) and the compiler then demands them, this task also adds `CATEGORIES.export` (icon `Download`, group `work`),
`TARGET_LINKS.export: () => null` (there is no export page) in `src/lib/features/notifications/categories.ts` and
`notifications.category.export` in `en.json`; if 6E merges later, those three lines move with its codegen.

**Interfaces:**

```ts
// export.ts — exportFile is gone
export function requestExport(
	path: `/v1/${string}/export`,
	format: ExportFormat,
	query: Record<string, QueryValue>
): Promise<{ id: string }>; // POST, 202
export function getExport(id: string, signal?: AbortSignal): Promise<ExportStatus>; // { status: 'pending' | 'ready' | 'failed', format, file_name, rows, ready_at, expires_at }
export function getExportFile(
	id: string,
	format: ExportFormat,
	signal?: AbortSignal
): Promise<DownloadedFile>; // api.getFile('/v1/exports/{id}/file')

// use-export.svelte.ts
export interface ExportRun {
	readonly busy: string | null; // the key of the export being prepared
	start(key: string, request: () => Promise<{ id: string }>): Promise<void>; // request, then open(id)
	open(id: string): Promise<void>; // poll until ready or failed, then save the file
}
export function createExport(): ExportRun;
```

- At 202 a toast says "We're preparing your file. We'll notify you when it's ready."
- `open` polls every 2 s. `ready` saves the file under Go's name. Leaving the page stops the polling; nothing else
  is needed, the notification carries the id (Task 3B).
- `failed` → "We couldn't build your file. Export again." `410 export_expired` or `404 export_not_found` → "This file
  has expired. Export again." `429 export_pending_limit` → "Too many exports are waiting. Try again when one is
  ready." `422 export_too_large` keeps its copy.
- `ExportFileOption` is `{ key; label; format; request: () => Promise<{ id: string }> }`: `load` and `fallbackName` go.
- Purchase: `itc04Csv` → `requestItc04Export(from, to, table)`; `JobWorkOverview` calls
  `createExport().start(table, …)`.

- [ ] **Step 1: Write the failing tests**

```ts
it('requestExport posts the filters and the format and returns the id');
it('saves the file once the export turns ready');
it('a failed export says so and saves nothing');
it('an expired export says so and saves nothing');
it('the 11th pending export toasts the limit');
it('stops polling when its owner is destroyed');
it('choosing Excel requests an xlsx export and marks it busy'); // export-action.test.ts
// e2e purchase.spec.ts
test('an ITC-04 export is requested, prepared and downloaded');
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/api/export.test.ts tests/unit/hooks/use-export.test.ts tests/unit/components/export-action.test.ts` → FAIL.
- [ ] **Step 3: Implement**; `git grep -nE "exportFile|createDownload|export_busy" src tests` is empty.
- [ ] **Step 4: Run** the files, `tests/e2e/purchase.spec.ts`, `npm run lint`, `npm run arch:check`, `npm run check` → PASS.
- [ ] **Step 5: Commit** `feat(exports): an export is requested, prepared and then downloaded`.

---

### Task 3B: The export notification downloads the file

**Waits on:** Task 3A; Go Task 6E.

**Files:** `src/lib/layouts/NotificationBell.svelte`, `src/lib/features/notifications/{view-models.ts,components/Inbox.svelte,components/InboxPanel.svelte}`,
`src/lib/i18n/locales/en.json`, the notification unit tests, `tests/e2e/exports.spec.ts` (create).

**Interfaces:**

- A row whose target is `{ kind: 'export', id }` with a UUID id carries `exportId`, and choosing it calls
  `open(exportId)` in the inbox and the panel.
- `NotificationBell.svelte` owns the one `createExport()` and hands `open` down: the inbox overlay closes on
  choosing a notice, and a service owned inside it would be destroyed with it and cancel the download.

- [ ] **Step 1: Write the failing tests** `it('an export notice carries its export id')`, `it('a target without a UUID opens nothing')`, e2e `test('choosing a ready notice downloads the file')`, `test('a failed or expired one says so')`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the files, `npm run check` → PASS.
- [ ] **Step 5: Commit** `feat(notifications): an export notice downloads its file`.

---

### Task 4: The activity feed names every export

**Waits on:** Task 1 (the spec carries the export routes; extend as later Go tasks land: the walk fails until copy exists).

**Files:** `src/lib/features/audit/view-models.ts`, `src/lib/i18n/locales/en.json` (`audit.request.post:/<route>/export`
keys and `audit.export.*`), `tests/unit/features/audit/view-models.test.ts`.

**Interfaces:**

- `REQUEST_ACTIONS` adds `'api.export'`.
- The `POST` row reads `format`: "Requested an export of the leads list, Excel"; a refusal (status ≥ 400) "Tried to
  export the leads list (refused)" with the code line when known. The file row (`GET /v1/exports/{id}/file`) is named
  by its payload's `export_route` and reads "Exported the leads list: 1,234 rows, Excel". Rows by `formatCount`
  (`#lib/utils/format.ts`); format labels CSV / Excel / Portal JSON.
- The copy walk ("the copy table tracks the spec, both ways") walks writes (so every `POST …/export`) and `GET /v1/exports/{id}/file`.
  Each later task that regenerates the contract adds the keys its Go merge brought (contract cadence).

- [ ] **Step 1: Write the failing tests**

```ts
it('every export route has plain copy'); // fails for each POST .../export without a key
it('an export row says what, how many and which format');
it('a refused export says it was refused, never the rows');
it('a file download names the list from export_route');
it('has no orphan key'); // (existing) now counts export keys too
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/features/audit/view-models.test.ts` → FAIL.
- [ ] **Step 3: Implement** the keys for every export route in the generated spec at this commit.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(audit): the activity feed names every export, refused ones too`.

---

### Task 5: Period presets with Indian FY quarters

**Waits on:** none (pure web).

**Files:** create `src/lib/utils/period-presets.ts`, `tests/unit/utils/period-presets.test.ts`;
`src/lib/components/form/DateRangePicker.svelte` (+ `DateRangePicker.stories.svelte`),
`src/lib/components/data/FilterBar.svelte`, `src/lib/features/audit/components/ActivityFilters.svelte` (second user,
migrated), `src/lib/features/operator/audit/components/PlatformAccessList.svelte` (the stable operator feature's
picker: Today, Yesterday, This month, Last month, Custom), `src/lib/features/purchase/components/JobWorkOverview.svelte`
(the ITC-04 period: This quarter, Last quarter, This FY, Last FY, Custom), `src/routes/(dev)/styleguide/Fields.svelte`.

**Interfaces:**

```ts
export type PeriodPresetKey =
	| 'today'
	| 'yesterday'
	| 'this-month'
	| 'last-month'
	| 'this-quarter'
	| 'last-quarter'
	| 'this-fy'
	| 'last-fy';
export interface PeriodPreset {
	key: PeriodPresetKey;
	label: string;
}
export const PERIOD_PRESETS: readonly PeriodPreset[]; // in that order; Custom is the picker itself
export function presetRange(
	key: PeriodPresetKey,
	today: CalendarDate
): { start: CalendarDate; end: CalendarDate };
export function fyOf(day: CalendarDate): { start: CalendarDate; end: CalendarDate; label: string }; // "FY 2026-27"
export function quarterOf(day: CalendarDate): {
	start: CalendarDate;
	end: CalendarDate;
	label: string;
}; // "Q3 FY 2026-27" (Oct-Dec)
export function matchPreset(
	range: { start: CalendarDate; end: CalendarDate },
	today: CalendarDate
): PeriodPresetKey | null;
```

- `DateRangePicker` gains `presets?: readonly PeriodPresetKey[]` (default none: existing callers unchanged) and `today?:
CalendarDate` (default the business day); the presets render as a list beside the calendar in the popover
  (`ui/segmented` is too wide; plain menu items), choosing one sets the value and closes.
- `FilterBar` `date-range` field gains `presets` passed through and an optional `urlKeys?: { from: string; to: string }`
  (default `{key}_from` / `{key}_to`); reports set `{ from: 'from', to: 'to' }`, the one pair Go reads and
  `ReturnPeriodField` writes (a preset is sugar, the URL holds dates, so a link stays stable).

- [ ] **Step 1: Write the failing tests**

```ts
it('this-quarter on 2026-12-17 is 2026-10-01..2026-12-31');
it('last-quarter on 2026-04-10 is 2026-01-01..2026-03-31 (Q4 of FY 2025-26)');
it('this-fy on 2027-03-31 is 2026-04-01..2027-03-31; on 2027-04-01 the next FY');
it('last-month on 2026-03-31 is February, 28 days');
it('matchPreset names the preset of an exact range, else null');
it('the picker sets both ends from a preset and closes'); // component test
it('a date-range field with urlKeys from/to round-trips a preset through the URL');
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/utils/period-presets.test.ts` + the picker test → FAIL.
- [ ] **Step 3: Implement** with `@internationalized/date` arithmetic only (no `Date` month math).
- [ ] **Step 4: Run**, plus `tests/e2e/purchase.spec.ts` and the audit e2e → PASS.
- [ ] **Step 5: Commit** `feat(form): period presets with Indian FY quarters on every date range`.

---

### Task 6: Wave A list exports

**Waits on:** Tasks 3A, 4; Go Tasks 7-10; w3 plan 2 Task 4 (`ListToolbar` `export` slot: landed).

**Files:** `src/lib/features/{leads,orders,payments,inventory,purchase}/api.ts` (one `export<List>` each, over the
list's extracted filter builder), their app components (`LeadsApp.svelte`, `OrdersApp.svelte`, `PaymentsApp.svelte`,
`StockApp.svelte`, `PayablesOverview.svelte` / `PurchaseApp.svelte`: the `ExportAction` in the list's `ListToolbar`
`export` slot), co-located or `tests/unit/features/<x>/api.test.ts`; the contract re-generated at Go Tasks 7-10 with
their copy keys.

**Interfaces:**

Every gateway is `requestExport` over the route (a `POST`; it takes no abort signal and returns `{ id }`).

| Gateway (feature `api.ts`)                           | Go route                              | Filter builder (extracted, shared with the list) | `EXPORT_ACCESS` key |
| ---------------------------------------------------- | ------------------------------------- | ------------------------------------------------ | ------------------- |
| `exportLeads(params: ListLeadsParams, format)`       | `/v1/crm/leads/export`                | `leadsFilterQuery` (from `leadsQuery`)           | `leads`             |
| `exportOrders(params: ListOrdersParams, format)`     | `/v1/orders/orders/export`            | `ordersFilterQuery` (from `listOrders`)          | `orders`            |
| `exportReceivables(params, format)`                  | `/v1/orders/receivables/export`       | `receivablesFilterQuery`                         | `payments`          |
| `exportCustomerAccounts(params, format)`             | `/v1/orders/customer-accounts/export` | `customerAccountsFilterQuery`                    | `payments`          |
| `exportProducts(params: ListProductsParams, format)` | `/v1/inventory/products/export`       | `productsFilterQuery` (from `listProducts`)      | `catalog`           |
| `exportBatches(params, format)`                      | `/v1/inventory/batches/export`        | the batch register's builder (w3 plan 6)         | `stock`             |
| `exportPayables(params, format)`                     | `/v1/purchase/payables/export`        | the `listPage` params mapper, for payables       | `purchasePayments`  |

- Each app passes `files` for CSV and Excel built from the list's current params (the same `$derived` the list query
  reads, `sort` included once the list has one). Fallback names mirror Go's (`leads-<business day>.csv`).
- Batches: the button sits on w3's batch register list (plan 6, over plan 5 Task B4) and is added here only if that
  list has merged; otherwise Task 12 adds it (it re-checks).
- The leads list's assignee filter (a member id) goes in the export's query, never the URL: it already lives in page state.

- [ ] **Step 1: Write the failing tests** per gateway: `it('exportLeads sends the list filters and the format, never cursor or page_size')`; per app one component test `it('the Export menu offers CSV and Excel with the permission')`.
- [ ] **Step 2: Run** the files → FAIL.
- [ ] **Step 3: Implement**: extract each builder (the list's own call keeps its behaviour; its existing tests stay green unchanged), then add the gateway and the `ExportAction`.
- [ ] **Step 4: Run** the feature unit tests and `tests/e2e/exports.spec.ts` (Task 13 grows it; here one case per app: the BFF call carries the filter, the file is saved under Go's name once ready) → PASS.
- [ ] **Step 5: Commit** `feat(lists): Export on Leads, Orders, Due, Customers, Medicines and Payables` (and Batches when w3's list is in).

---

### Task 7: Invoices export

**Waits on:** Task 6; w1-documents 1.12 (the web Invoices list) and Go Task 11.

**Files:** `src/lib/features/orders/api.ts` (`exportInvoices` over the invoices list's filter builder, extracted as in
Task 6), the Invoices list component 1.12 ships, tests.

- [ ] Steps as Task 6 for one list; `EXPORT_ACCESS.invoices` = `anyOf(P.ordersInvoicesExport)`.
- [ ] **Commit** `feat(orders): Export on Invoices`.

---

### Task 8: The reports feature: envelope, view model, `ReportPage`

**Waits on:** Task 1 (the `Report` schema arrives with Go Task 2), Task 3A, Task 5.

**Files:** create `src/lib/features/reports/{schemas.ts,api.ts,queries.ts,view-models.ts,catalogue.ts,index.ts}`,
`components/{ReportPage.svelte,ReportTable.svelte,ReportCards.svelte,ReportTotals.svelte}`, tests.

**Interfaces:**

```ts
// schemas.ts — over the generated Report (components/schemas/Report)
export const reportSchema; export type Report; export type ReportColumn; // kind: 'text' | 'date' | 'money' | 'quantity' | 'rate' | 'flag'; priority 1 | 2 | 3
// api.ts
export function getReport(path: ReportPath, query: ReportQuery, signal?: AbortSignal, via?: LoadTransport): Promise<Report>;
export function requestReportExport(path: ReportPath, format: ExportFormat, query: ReportQuery): Promise<{ id: string }>; // POST path + '/export'
export type ReportPath = '/v1/orders/reports/sales-register' | '/v1/orders/reports/gstr-1' | '/v1/orders/reports/gstr-3b' | '/v1/purchase/reports/purchase-register' | '/v1/purchase/reports/purchase-lines' | '/v1/purchase/reports/itc-summary';
// queries.ts
export const reportRead = (path: ReportPath, query: ReportQuery, via?: LoadTransport) => ({ queryKey: ['report', path, query], queryFn });
export function reportQuery(get: () => { path: ReportPath; query: ReportQuery }); // keepPreviousData-free: a new period shows LoadingState
// view-models.ts
export interface ReportView { title: string; periodLabel: string; columns: ReportColumnView[]; rows: ReportRowView[]; totals: ReportTotalView[]; count: number; generatedLabel: string }
export function toReportView(r: Report): ReportView; // cells formatted once by kind (money `formatMoney`, rate `formatBps` (#lib/utils/format.ts), dates dd-MMM-yyyy, flags Yes / —)
export function sortValueOf(column: ReportColumnView): (row: ReportRowView) => string | number; // the DataTable column's `sortValue`: paise/quantity/bps as numbers, a date as its YYYY-MM-DD string, text as is, a flag 1/0 (DataTable owns client sorting)
export function rowHref(ref: ReportRef | undefined): ResolvedPathname | undefined; // order → /orders/orders/{id}, bill → /purchase/bills/{id}, debit_note → /purchase/returns/{id} (the existing `purchase/returns/[[id=uuid]]` route)
// catalogue.ts
export type ReportKey = 'sales-register' | 'day-book' | 'gstr-1' | 'gstr-3b' | 'purchase-register' | 'purchase-lines' | 'itc-summary';
export interface ReportEntry { key: ReportKey; title: string; group: 'sales' | 'gst' | 'purchase' | 'team'; path: ReportPath; route: NavRouteKey; exportAccess: AccessRule; presets: readonly PeriodPresetKey[]; defaultPreset: PeriodPresetKey; filters: readonly FilterBarField[] }
export const REPORTS: Readonly<Record<ReportKey, ReportEntry>>; // day-book = sales-register path with defaultPreset 'today'
```

`ReportPage.svelte` props: `{ entry: ReportEntry; query: ReportQuery; caps; inTenantContext; sellerFilter?: Snippet }`;
renders the header (title, period, generated time), `FilterBar` with the entry's filters and the period field with its
presets, `ExportAction` (CSV, Excel), Print (`window.print()`; the page body carries `data-print-document`, company name,
title, period, filters in words), then: `LoadingState`; error tray with Try again; `report_too_large` →
`ui/alert variant="tray"` "More than {max_rows} rows: narrow the period or export"; `EmptyState` "Nothing in this
period"; else `ReportTotals` (`StatCard`s of the total columns, priority 1 first) and `ReportTable` (desk, tablet) or
`ReportCards` (phone: the priority-1 columns as a `ListRow` each, linked by `rowHref`). `ReportTable` is `DataTable`
with client sorting (`sortable` and `sortValue: sortValueOf(column)` on every column; the rows are complete, so client
sort is honest), the totals row in its `footer` snippet, columns of priority 2 from tablet up and 3 from desktop up
(container queries via the existing width classes, no px). The period field writes `from` / `to` (`urlKeys`).

- [ ] **Step 1: Write the failing tests**

```ts
it('toReportView formats money from paise, rates from bps and dates once');
it('totals come from the envelope, not a client sum'); // rows sum to 10, totals say 11 → 11
it('sortValueOf sorts money numerically and dates chronologically through DataTable');
it('rowHref links orders, bills and debit notes (purchase/returns), nothing else');
it('ReportPage shows the tray, not a table, on report_too_large');
it('ReportPage shows EmptyState for zero rows and still offers Export');
it('phone width renders cards of priority-1 columns, no table');
it('REPORTS: every entry has a nav route, an export rule and presets that exist');
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/features/reports tests/unit/components/report-page.test.ts` → FAIL.
- [ ] **Step 3: Implement**; run `svelte-autofixer` on each component.
- [ ] **Step 4: Run** the files, `npm run lint`, `npm run lint:css`, `npm run arch:check`, `npm run check` → PASS.
- [ ] **Step 5: Commit** `feat(reports): one report envelope, view model and ReportPage`.

---

### Task 9: The Reports app: catalogue, sales register, Day book

**Waits on:** Task 8; Go Task 12.

**Files:** `src/lib/config/nav.ts`, `src/params.ts`, create `src/routes/(app)/reports/+page.{ts,svelte}`,
`src/routes/(app)/reports/[report=reportkey]/+page.{ts,svelte}`, `src/lib/features/reports/{first-screen.ts,components/ReportCatalogue.svelte}`,
`tests/unit/config/nav.test.ts`, `tests/a11y/routes.spec.ts`, `tests/e2e/reports.spec.ts`.

**Interfaces:**

- The `reports` app and `/reports/targets` already exist (`config/nav.ts`, `src/routes/(app)/reports/`): extend them.
- `NAV_ROUTES`: `reportsCatalogue` (`/reports`, access `anyOf(P.reportsSalesView, P.reportsGstView, P.reportsPurchaseView, P.ordersOrdersRead)`),
  `reportsSalesRegister` (`/reports/sales-register`, `anyOf(P.reportsSalesView)`), `reportsDayBook`
  (`/reports/day-book`, same), `reportsGstr1` (`/reports/gstr-1`, `anyOf(P.reportsGstView)`), `reportsGstr3b`,
  `reportsItcSummary` (`anyOf(P.reportsGstView)`: the ITC summary is gated `reports.gst.view`, accounts roles only),
  `reportsPurchaseRegister`, `reportsPurchaseLines` (`anyOf(P.reportsPurchaseView)`); all
  `section: 'crm'`, `context: 'own'`, `hidden: true` but the catalogue. The `reports` app's `routes` start with
  `reportsCatalogue` (so `appHref` lands there) and list the new keys after it, then the targets.
- `params.reportkey = oneOf(['sales-register', 'day-book', 'purchase-register', 'purchase-lines', 'itc-summary'])`
  (the GST pages have their own routes).
- `ReportCatalogue`: cards grouped Sales (Sales register, Day book), GST (GSTR-1, GSTR-3B), Purchase (Purchase register,
  Purchase lines, ITC summary), Team (Targets), each only when `canSee` its nav route; `ui/card` with icon and one line.
- `first-screen.ts`: `reportPlan(entry, query)` reads `reportRead` with the URL's period (else the default preset).
- Sales register filters: period, customer (the existing customer typeahead of Payments), seller (page state:
  `page.state.seller`, the team member picker; rule 10; a `404 member_not_found` clears it with the code's copy), kind
  (Invoice, Credit note: cancellation notes included, the row says which), place of supply
  (`#lib/utils/gst-states.ts`), registered.

- [ ] **Step 1: Write the failing tests**

```ts
it('appHref of the reports app is /reports for a holder of reports.sales.view'); // nav.test.ts
it('a rep without reports.* still reaches Targets from the catalogue');
it('reportkey admits the five keys only');
// e2e
test('sales register: preset Last month sends from/to and shows totals');
test('day book opens on today');
test('the seller filter never appears in the URL');
test("export downloads under Go's name");
```

- [ ] **Step 2: Run** the unit tests and `npx playwright test tests/e2e/reports.spec.ts` → FAIL.
- [ ] **Step 3: Implement**; mock fixtures from the faker over the generated `Report` (override only what each test asserts).
- [ ] **Step 4: Run**, plus fit (`FIT_SCREENS`, `SHORT_SCREENS`) and the a11y checks for `/reports`, `/reports/sales-register`, `/reports/day-book` → PASS.
- [ ] **Step 5: Commit** `feat(reports): the Reports catalogue, sales register and Day book`.

---

### Task 10: GSTR-1 and GSTR-3B pages

**Waits on:** Task 9; Go Tasks 14-16.

**Files:** `src/params.ts` (`gstr1section`), create `src/routes/(app)/reports/gstr-1/[[section=gstr1section]]/+page.{ts,svelte}`,
`src/routes/(app)/reports/gstr-3b/+page.{ts,svelte}`, `src/lib/features/reports/components/{ReturnPeriodField.svelte,Gstr1Downloads.svelte}`,
`src/lib/features/reports/{api.ts,catalogue.ts}`, tests, `tests/a11y/routes.spec.ts`.

**Interfaces:**

- `params.gstr1section = oneOf(Gstr1Section.options)` (the generated `src/lib/api/generated/contract/schema/Gstr1Section.ts`
  enum: Go's one token set, never written here); no section = `summary`. The same token goes to the screen read and to
  the offline CSV (`section=nil` included: Go names that file `exemp`).
- `ReturnPeriodField` props `{ value: ReturnPeriod; onchange }`, `type ReturnPeriod = { kind: 'month' | 'quarter'; from: string; to: string }`;
  `ui/segmented` Month / Quarter + `ui/select` of the FY's months or quarters (from `fyOf` / `quarterOf`), default the
  last complete month; writes `from`/`to` to the URL as the other reports do.
- GSTR-1: `SectionNav` of the sections (from `layouts/`), each `ReportPage` over `?section=`; `Gstr1Downloads` replaces
  the generic Export with: "Portal JSON" (`format=json`, the whole return), "Offline tool CSV, <section>" (only on a
  section page other than summary; `format=csv&section=`), "Excel, every section" (`format=xlsx`); guarded by
  `P.reportsGstExport`. A `409 company_not_gst_registered` renders the tray "This company has no GSTIN on its profile"
  with a link to company settings when the caller may edit them; `409 gstin_mismatch` the tray "This period has
  invoices under more than one GSTIN: file it in parts" with the code's copy.
- GSTR-3B: one `ReportPage` per section 3.1 and 3.2 on one page, fixed order, no client sort.
- First screen: GSTR-1 reads up to 100,000 source lines, so its first-screen seed often runs past the 1.5 s budget;
  that is accepted (the client query takes over, `LoadingState` shows), no special case.

- [ ] **Step 1: Write the failing tests**: `it('the offline CSV is offered only on a section page')`, `it('the nil section offers its offline CSV with section=nil')`, `it('gstr1section admits exactly the generated enum')`, `it('ReturnPeriodField: Q3 of FY 2026-27 is 2026-10-01..2026-12-31')`, `it('a GSTIN-less company sees the tray, not an error')`, `it('a period under two GSTINs sees the mismatch tray')`, e2e `test('GSTR-1 B2B section downloads the offline CSV named by Go')`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** unit, e2e, a11y, fit → PASS.
- [ ] **Step 5: Commit** `feat(reports): GSTR-1 by section with portal and offline files, and GSTR-3B`.

---

### Task 11: Purchase register, purchase lines, ITC summary

**Waits on:** Task 9; Go Tasks 17-18.

**Files:** `src/lib/features/reports/catalogue.ts` (three entries' filters: supplier (the Purchase app's supplier
picker), kind, ITC eligible, rate (`#lib/utils/gst-slabs.ts`); item kind), tests, `tests/a11y/routes.spec.ts`,
`tests/e2e/reports.spec.ts`.

- The routes exist (`[report=reportkey]`); this task is entries, filters, the Held flag column's pill
  (`StatusPill` neutral "Held"), and the ITC summary's FY presets (`this-fy`, `last-fy`, `this-quarter`, `last-quarter`).
- [ ] **Step 1: Tests**: `it('the purchase register links a bill row to its bill')`, `it('ITC summary keeps month order and offers no sort')`, `it('ITC summary entry is guarded by reports.gst.view, its export by reports.gst.export')`, e2e one case per report and `a Purchase Manager opens and exports the purchase register; the catalogue offers no ITC summary` (ruling 2026-12-17).
- [ ] **Steps 2-4** as Task 10. **Step 5: Commit** `feat(reports): the purchase register, purchase lines and the ITC summary`.

---

### Task 12: Wave B list exports

**Waits on:** Task 6; Go Tasks 19-20; w1-documents 0.1 (the receipts list) and w3-lists-daily 3.4 (the follow-ups list)
for those two lists.

**Files:** as Task 6 for: Quotations (`/v1/orders/quotations/export`, `quotations`), every cheque view of Payments
(`/v1/orders/cheques/export` with the view's `view`, `payments`), Deposit slips (`/v1/orders/deposit-slips/export`,
`payments`), Receipts (`/v1/orders/receipts/export`, `payments`), Follow-ups (`/v1/crm/reminders/export`, `leads`),
Purchase Suppliers, Orders, Receipts (goods receipts), Bills, Returns (debit notes), Payments, Materials, Job work
challans (`/v1/purchase/{suppliers,orders,goods-receipts,bills,debit-notes,payments,materials,job-work-challans}/export`,
keys `suppliers`, `purchaseOrders`, `bills`, `purchasePayments`, `materials`, `jobwork`).

- [ ] Steps as Task 6. Re-check at the start which of the Receipts (0.1), Follow-ups (3.4) and Batches (w3 plan 6)
      lists exist on `main`: for each that does, this task adds its gateway and its `ExportAction` itself. For each that
      does not, it adds the gateway only, and the commit names the owning plan's task, which places the `ExportAction`
      when it builds the list (it is a one-line slot fill; the reviewer of that task checks it).
- [ ] **Commit** `feat(lists): Export on every remaining list`.

---

### Task 13: Live specs, heavy run, review

**Files:** create `tests/live/reports.live.spec.ts`; grow `tests/e2e/exports.spec.ts`; `docs/` notes only where the
repo already documents the Reports app.

- Live (real Go, seeded faker company): an Accounts Manager opens the sales register for last month and exports it
  (the file's first line is the header Go's column spec names; the row count matches the screen's); a Sales Executive
  sees no Export on Leads; GSTR-1 portal JSON parses and carries `gstin` and `fp`; an operator inside a company sees
  no Export, nor does an impersonation session; the company activity feed shows "Exported ..."; a large seeded leads
  export (as many rows as the live company holds, the more the better) is prepared and downloads whole through the BFF.
- e2e: one export per wave-A list; a 429 shows the pending-limit toast; a 422 shows the cap toast; refusals save no file.
- [ ] **Step 1:** `npm run verify`, `npm run test` (both projects, coverage floors hold), `npm run build`,
      `npm run size:critical`, full `npm run test:e2e`, `npm run test:a11y`, `npm run test:live` against Go at the merged
      commit, screenshots light / dark / desktop / phone / fit sizes for the catalogue, the sales register and GSTR-1.
- [ ] **Step 2:** one review over the branch (Review Focus above), one fix wave.
- [ ] **Step 3: Commit** `test(reports): live and e2e coverage for reports and exports`.

---

### Task 14: removed

The file is now a stored object fetched after the job finishes, so no response streams a slow export (ADR 0094).
Nothing depends on this task: the proxy's idle limit is already covered by `tests/unit/server/proxy-response-idle.test.ts`.

---

## Self-review

- Spec coverage: calls 1-2 (Tasks 3A, 4: own-company only, impersonation hidden, every export audited and named,
  requests and file downloads), 3 (Tasks 3A, 3B), 5-6 (Task 8: complete rows, DataTable sort,
  envelope totals), 7 (Tasks 5, 10: presets, return period, one `from`/`to` pair), 12 (Tasks 1, 3: permissions,
  `EXPORT_ACCESS`), 13 (Tasks 6, 12: the Batches button on w3's list), 14 (Task 9: Day book), 15 (Task 8: print), 16
  (Task 8: phone cards), 17 (Task 10: generated section enum), 18 (Task 10: mismatch tray), 19-20 (Task 9), 21 (Tasks
  6, 12: `ListToolbar` `export` slot, merge order). Calls 4, 8-11, 22 are Go-only.
- Names other tasks must match are Go's (routes, permissions, codes `export_too_large`, `export_pending_limit`,
  `report_too_large`, `company_not_gst_registered`, `gstin_mismatch`, `invalid_return_period`, `member_not_found`,
  `impersonation_not_allowed`), the generated `Gstr1Section` / `ExportFormat` enums, `caps.impersonation`, the w3
  `ListToolbar` `export` slot, and the files cited above; nothing here is guessed from a screen.
- No placeholders: the lists without a web screen yet (receipts, follow-ups, batches) are re-checked in Task 12 and
  otherwise owned by named tasks of other slices.
- Task count: 1-13 plus 3A and 3B; 14 is removed.

Superseded by ADR 0094 (Tasks 3A, 3B): the pre-flight rulings on the streaming proof, Task 14, `export_busy` and aborted streams.

### Pre-flight amendments (2026-12-17, `D:/tmp/product-audit/preflight-w1-registers-exports.md`)

Applied as ruled: B2/S7 (`SEEDED` follows the spec's grants), B3 (Batches button on w3's list), B5 (controller:
streaming proof in Task 2; the proxy changes only through Task 14), B6 (controller: matcher from the generated
`Gstr1Section` enum), B7 (Task 8 waits only on Task 1), S3 (hidden while impersonating, `caps.impersonation`), S11
(errors.ts, code-copy.ts), S12 (controller: `ListToolbar` `export` slot; merge order and fallback in the header), S14
(Task 12 re-checks and adds the buttons it can), S15 (contract cadence constraint), S16 (`/purchase/returns/{id}`),
S17 (`urlKeys`, one `from`/`to` pair), S18 (`PlatformAccessList` gets presets), N9 (accepted in Task 10), N13
(`/reports/day-book` a11y), N14 (Task 2 merges with Go Task 6), N16 (w4 adds `this-week` to `PeriodPresetKey`; additive,
nothing here), N18 (`member_not_found` handled), N19 (`sortValueOf` feeds DataTable), N20 (kind copy).

Counter-rulings: none on the web side. (The Go plan's Self-review holds the Go counter-rulings; S3's refusal code is
`impersonation_not_allowed`, which the web never matches: it hides Export from `caps.impersonation` instead.)

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Merge order with w4 web-1 (item 3): Tasks 5, 8, 9 first; Tasks 10–12 merging after w4 web-1 Task 2 use its family grouping, this-week, `compareReportRows`, `reportRoute()`.
- Task 1 / 9 / 11: ITC summary guarded by `reports.gst.*`; purchase register and lines by `reports.purchase.*`; Purchase Manager sees purchase reports, not GST (e2e added).

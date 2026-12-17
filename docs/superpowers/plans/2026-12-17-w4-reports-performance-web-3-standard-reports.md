# W4 reports and performance, web 3: the standard reports and the calls list Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every standard report of design §7 opens from the Reports catalogue on web-1's `ReportPage`. Each report brings its filters, group-by, compare, sort, totals, drill-down and export. The two reports whose shape is not a table (funnel, calls by hour) get their own view above the table. Leads gains the Calls list the reports drill into.

**Architecture:**

- **Mostly configuration.** Each report is a `ReportEntry` in w1's grown `REPORTS` record (`src/lib/features/reports/catalogue.ts`, web-1 Task 2). The entry carries its `family`, `view`, `exportAccess`, `description`, `defaultGroup`, `register`, `exportWalks`, `formats`, `page` and `drill` map (web-1 Task 4). Go answers the columns, dimensions and filters.
- **Non-table views.** A keyed view registry `REPORT_VIEWS` (`src/lib/features/reports/views.ts`) maps the entry's `page` value (`'funnel' | 'hour-grid'`) to a lazy component. It is keyed config, never a switch. `ReportPage` renders the view above its table through `LazyComponent`.
- **The Calls list.** It is a Leads section (`/leads/calls`) on w3's list framework (`ListConfig`, `ListPane`, `FilterBar`, `createListState`), with its gateway in `src/lib/features/leads/calls/`.

**Tech Stack:** SvelteKit 2 + Svelte 5 runes, TypeScript, svelte-query, Zod, Vitest, Playwright, axe.

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w4-reports-performance-design.md` §5.3, §7 (rows 1–25), §9.

**Repo:** `leadkart-web`, branch `feat/w4-standard-reports` off `main`. Start after these have merged and `src/lib/api/generated` is regenerated:

- web-1;
- the Go report plans it configures: go-2 Task 14, go-3 and go-4;
- web-2 Task 1, which the funnel's chart needs.

Drill targets from other slices (Invoices 1.12, Follow-ups 3.4, Receipts and Payments 0.3) are linked once their nav entries exist. Until then `drillTo` answers null, so those columns render plain text (web-1 Task 4 rule), and the PR lists them.

## Global Constraints

- **Every report has:**
  - filters and sort (every column);
  - group, where Go offers dimensions;
  - compare, where Go offers it;
  - totals;
  - a drill from every number that has a list showing that number (exceptions below);
  - export CSV / Excel / PDF;
  - its permission: the entry's `view`, with export through `exportAccess`;
  - print, through web-1's `data-print-document`.

  Nothing is hand-coded per report beyond its catalogue entry, its drill map and, for two reports, a view.

- **Drill exceptions** (pre-flight B F-S17; the owner confirms, spec §5.3). A number renders plain text when:
  - its target list lacks the filter: the filter is listed in `PENDING_FILTERS` (web-1 `drill.ts`) with the plan that adds it;
  - it is a calls-by-hour cell or a weekday or hour total;
  - it is the funnel's `reached`, until a leads `reached_stage` filter exists.

  Never a link that opens a list showing a different number.

- **Rule 10.** The seller, owner, logged-by and team-root filters live in page state, and so does the Calls list's `logged_by`.
- **Test data** comes from the seeded faker. e2e mocks are registered through `registerMock` with the generated Zod schemas (the `tests/e2e/targets.spec.ts` pattern).
- **Visual system.** Tokens only, no px. `StatusPill` for states. `EmptyState` for "Nothing in this period".
- Each new route adds an a11y check. English only. Commits follow web-1.

## Review Focus

1. **Each catalogue entry agrees with Go.** The entry's key, module, `view` and `exportAccess` match the route Go serves. Test: Task 1 `catalogue entries match the OpenAPI report routes` (reads the generated paths and their `x-required-permission`).
2. **Drill maps use real filter names.** Every drill filter either exists in its target list's `ListConfig.url` or is in `PENDING_FILTERS`. A pending filter that has landed fails the test. Test: Task 1 `every drill filter is a filter of its target list or pending`.
3. **Calls list scope.** A Team Lead sees their team's calls only, and `logged_by` is page state. Test: Task 3 e2e `calls list keeps the caller in page state`.
4. **Funnel view and table agree.** The bars read the same rows as the table. Test: Task 4 `funnel bars come from the report rows`.
5. **Permissions a rep can hold.** `lead-source-roi` is shown only with `view_team` or company sight; a sales executive never sees a card that answers 403. Test: Task 1 `catalogue for a sales executive has no lead-source-roi`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                        | Responsibility                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `src/lib/features/reports/catalogue.ts`, `drill.ts` (modify: this slice's entries and its `PENDING_FILTERS` entries)                                                                                                                                                                                                        | The 25 entries and their drill maps |
| Create `src/lib/features/reports/views.ts` and `components/views/{FunnelView.svelte,HourGridView.svelte}`. Modify `components/ReportPage.svelte`: it renders `REPORT_VIEWS[entry.page]` above the table.                                                                                                                    | Non-table views                     |
| Modify `src/styles/theme/semantic.css`, `tokens.css` and `scripts/arch/check-token-contrast.mjs` (`--heat-1…5`)                                                                                                                                                                                                             | Hour-grid shades                    |
| Create `src/lib/features/leads/calls/{api.ts,schemas.ts,queries.ts,list-config.ts,view-models.ts,first-screen.ts,index.ts}` and `components/CallsList.svelte`                                                                                                                                                               | Calls list                          |
| Create `src/routes/(app)/leads/calls/{+page.ts,+page.svelte}`. Modify `src/lib/config/nav.ts`: `leadsCalls`, plus the Leads app's routes and section nav.                                                                                                                                                                   | Calls route                         |
| `tests/unit/features/reports/{catalogue-entries.test.ts,drill-maps.test.ts,views.test.ts}`, `tests/unit/features/leads/calls/*.test.ts`, `tests/e2e/{reports-sales,reports-money,reports-stock,reports-crm,reports-analytics,leads-calls}.spec.ts`, `tests/a11y/routes.spec.ts`, `tests/live/standard-reports.live.spec.ts` | Tests                               |

Order: Task 1 first; then Tasks 2, 3 and 4 in parallel; Task 5 last.

---

### Task 1: Catalogue entries and drill maps for all 25 reports

**Files:** `catalogue.ts`, `drill.ts`; tests `catalogue-entries.test.ts`, `drill-maps.test.ts`

**Entries.** Each row gives the key, then family / module / `view` (export is the matching `.export`, same group). Then the default group (`defaultGroup`) and whether it is a register. Drill targets are `{ app, filters, people }` through `drillTo`, or `{ record }`. A target marked **P** is in `PENDING_FILTERS` and renders plain until the named plan lands.

| Key                    | Family / module / view                                                                                 | Default / Reg                                                                  | Drills                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sales-by-party`       | sales / orders / `reportsSalesView`                                                                    |                                                                                | net, invoices → invoices `{customer, from, to}`; credited → invoices `{kind: credit_note}` **P** (Invoices list, w1-documents web: no `kind` filter planned; owner)                                                                                                                                                                                                                                                    |
| `sales-by-product`     | sales / orders / `reportsSalesView`                                                                    |                                                                                | quantity, net → invoices `{product, from, to}` (P if the Invoices list has no `product`)                                                                                                                                                                                                                                                                                                                               |
| `sales-by-rep`         | sales / orders / `reportsSalesView`                                                                    |                                                                                | net → invoices `{from, to}`, people `{seller}`; target → `targets`                                                                                                                                                                                                                                                                                                                                                     |
| `sales-by-territory`   | sales / orders / `reportsSalesView`                                                                    |                                                                                | customers, net → invoices `{state, from, to}`                                                                                                                                                                                                                                                                                                                                                                          |
| `sales-by-hsn`         | sales / orders / `reportsSalesView`                                                                    |                                                                                | taxable → invoices `{hsn}` **P** (Invoices list: no `hsn` filter planned; owner)                                                                                                                                                                                                                                                                                                                                       |
| `sales-by-batch`       | sales / orders / `reportsSalesView`                                                                    |                                                                                | quantity → `{ record }` the batch ledger (stock record route)                                                                                                                                                                                                                                                                                                                                                          |
| `sales-by-scheme`      | sales / orders / `reportsSalesView`                                                                    |                                                                                | free quantity → invoices `{scheme}` **P** (owner). Go answers `404 report_not_available` when the company's schemes are off; the page maps it to `EmptyState` "Schemes are off for this company" (pre-flight B F-N8)                                                                                                                                                                                                   |
| `outstanding-ageing`   | money / orders / `reportsReceivablesView`                                                              |                                                                                | each bucket → payments `{customer, overdue_bucket}` **P** (Payments list, apply-credit plan 0.3 web: no bucket filter; owner); customer total → payments `{customer}`                                                                                                                                                                                                                                                  |
| `collections-register` | money / orders / `reportsReceivablesView`                                                              | reg                                                                            | number → `{ record }` the receipt; amount → receipts `{customer, from, to}`                                                                                                                                                                                                                                                                                                                                            |
| `discounts-write-offs` | money / orders / `reportsReceivablesView`                                                              | reg                                                                            | document → `{ record }` its quotation / order / invoice                                                                                                                                                                                                                                                                                                                                                                |
| `cheque-bounces`       | money / orders / `reportsReceivablesView`                                                              | reg                                                                            | cheque → `{ record }` the cheque (row id `cheque_id`, go-3 Task 8) when the Payments app has a cheque record route, else plain; amount → payments `{customer}` (row id `customer_lead_id`)                                                                                                                                                                                                                             |
| `scheduled-drug-sales` | compliance / orders / `reportsComplianceView`                                                          | reg                                                                            | invoice → `{ record }` the invoice                                                                                                                                                                                                                                                                                                                                                                                     |
| `funnel`               | crm / crm / `reportsCrmView`                                                                           |                                                                                | reached → plain (leads `reached_stage` **P**, unplanned; owner); lost here → leads `{stage: lost, created_from, created_to}`                                                                                                                                                                                                                                                                                           |
| `lost-reasons`         | crm / crm / `reportsCrmView`                                                                           |                                                                                | leads → leads `{stage: lost, lost_reason}` **P** (w3 plan 10 adds the `lost_reason` multi filter over w3 plan 9's codes; the row key becomes the code then)                                                                                                                                                                                                                                                            |
| `lead-ageing`          | crm / crm / `reportsCrmView`                                                                           |                                                                                | open → leads `{stage: new,contacted,interested,negotiation, created_from, created_to}`, with dates from the bucket bounds against the report's business day (basis `created`; under basis `last_contact` it uses `last_contacted_from/_to`, never-contacted leads excluded, so that column is **P**: w3 has no `never_contacted` filter); hot → the same + `temperature: hot`; never called → **P** (unplanned; owner) |
| `calls-by-hour`        | crm / crm / `reportsCrmView`                                                                           |                                                                                | cells, weekday and hour totals → plain; the grand total → calls `{from, to}`                                                                                                                                                                                                                                                                                                                                           |
| `stock-summary`        | stock / inventory / `reportsStockView`                                                                 | Go's product grain (batch under a product or manufacturer filter)              | each quantity → `{ record }` the batch ledger (batch grain) or stock `{product}` (product grain)                                                                                                                                                                                                                                                                                                                       |
| `stock-as-of`          | stock / inventory / `reportsStockView`                                                                 | product grain; preset entry `stock-valuation` = `defaultGroup: 'manufacturer'` | quantity → stock `{product}`                                                                                                                                                                                                                                                                                                                                                                                           |
| `near-expiry`          | stock / inventory / `reportsStockView`                                                                 |                                                                                | quantity → stock `{product, expiring_within_days}` (w3 plan 6's name)                                                                                                                                                                                                                                                                                                                                                  |
| `msme-outstanding`     | purchase / purchase / `reportsPurchaseView`                                                            |                                                                                | outstanding → purchase bills `{supplier}` (`bills`)                                                                                                                                                                                                                                                                                                                                                                    |
| `dispatch-register`    | dispatch / dispatch / `reportsDispatchView`                                                            | reg                                                                            | order → `{ record }` the order; docket → `{ record }` the note                                                                                                                                                                                                                                                                                                                                                         |
| `follow-up-compliance` | performance / analytics / `reportsPerformanceView`                                                     |                                                                                | due, late, missed → follow-ups `{due}`, people `{owner}` (w3's reminder names; P where absent)                                                                                                                                                                                                                                                                                                                         |
| `lead-source-roi`      | performance / analytics / `reportsPerformanceViewTeam` (pre-flight B F-S18; the nav guard is the same) |                                                                                | leads → leads `{source, created_from, created_to}`; revenue → invoices `{from, to}` **P** (no `lead_source` filter; owner)                                                                                                                                                                                                                                                                                             |
| `marketplace-roi`      | marketplace / analytics / `reportsMarketplaceView`                                                     |                                                                                | bought → marketplace purchases `{from, to, tier}`                                                                                                                                                                                                                                                                                                                                                                      |
| `rep-activity`         | performance / analytics / `reportsPerformanceView`                                                     |                                                                                | each metric → web-2 `memberDrills` (the same `drillTo`)                                                                                                                                                                                                                                                                                                                                                                |

- **Descriptions** (pre-flight B F-N1). Each entry's `description` says what it is for, and for an overlap how it differs from the nearest list. Exact copy:
  - Collections register: "Receipts by method and owner with totals; the Receipts list is for working."
  - Cheque bounces: "Returned cheques with charges and totals; the Cheques list is for working."
  - Stock as of: "On hand and value at current batch cost on any day; the Batches list is today's working view."
  - Near expiry: "Stock expiring within a window, valued; the Batches list sorts by expiry for working."
  - Dispatch register: "Every consignment note with transit days and lateness; the Dispatch list is for working."
  - Sales by HSN: "Sales by HSN for analysis; GSTR-1's HSN table is the return."
  - The other entries get one line each in the same voice.
- **Stock value labels.** Value columns read "Value (at current batch cost)" (pre-flight B F-N10). A row with `value_known = false` shows an empty value cell and the footnote "Cost unknown for some batches; left out of the totals" (F-S10).
- `exportWalks` and `formats` follow web-1: registers walk, summaries do not; every entry has `['csv', 'xlsx', 'pdf']`.

- [ ] **Step 1: Write the failing tests:**
  - `catalogue entries match the OpenAPI report routes`
  - `every drill filter is a filter of its target list or pending`, against `PENDING_FILTERS`, which names each list and plan. The test fails when a pending filter appears in its list's `ListConfig.url` and the entry is stale.
  - `presets open with their group` (Stock valuation by manufacturer)
  - `every entry has a description`
  - `catalogue for a sales executive has no lead-source-roi`
  - `lead ageing open drill carries the bucket's created dates`
  - `sales-by-scheme 404 report_not_available shows the schemes-off empty state`
- [ ] **Step 2–4:** run → FAIL, add the entries, run → PASS; `npm run verify`.
- [ ] **Step 5: Commit** `feat(reports): the standard reports in the catalogue with their drill-downs`.

---

### Task 2: e2e per report family

**Files:** `tests/e2e/{reports-sales,reports-money,reports-stock,reports-crm,reports-analytics}.spec.ts`

Each spec registers the family's report answers (faker over the generated report schema, overriding only the asserted cells). Per report, it checks that:

- the report opens from the catalogue;
- a filter, the group (if any), compare (if any) and one sort reach the mock call (`listMockCalls`), with `sort=key:dir`;
- the totals footer is shown;
- one drill lands on its target with the expected URL and page state;
- a pending drill is plain text;
- Export lists CSV, Excel and PDF, and the downloaded request carries `sort`;
- the phone layout shows cards.

- [ ] **Step 1:** the specs fail (routes absent before Task 1 merges, then green). **Step 2–4.** **Step 5: Commit** `test(reports): every standard report end to end`.

---

### Task 3: The Calls list (Leads)

**Files:**

- `src/lib/features/leads/calls/*`, `components/CallsList.svelte`
- `src/routes/(app)/leads/calls/{+page.ts,+page.svelte}`. `+page.ts` runs `loadFirstScreen` with the first page of the URL's period.
- `nav.ts`: `leadsCalls: { href: '/leads/calls', label: 'Calls', section: 'crm', context: 'own', access: anyOf(P.crmLeadsRead) }`, plus the Leads app routes and its `SectionNav`.
- tests

**Interfaces:**

```ts
export function listCalls(
	p: {
		from: string;
		to: string;
		outcome?: string[];
		leadId?: string;
		loggedBy?: string[];
		sort?: 'logged:desc' | 'logged:asc';
		cursor?: string;
	},
	signal?: AbortSignal,
	via?: FirstScreenVia
): Promise<CallsPage>; // GET /api/v1/crm/calls (go-4 Task 7)
export const callsListConfig: ListConfig<CallsUrlFilters, CallsPageFilters>; // key 'crm.calls'; url: from, to, outcome; page: logged_by (member); sort: logged
```

- **Rows:** `ListRow` with the lead name, an outcome `StatusPill`, the logger and the time; notes go in the detail.
- **Opening a row:** the lead opens at `/leads/all/<leadId>` (a business record id is allowed in the URL). A lead outside the caller's CRM scope opens its 404 "Not in your leads" state (go-4 Task 7 note).
- **Empty:** `EmptyState` "No calls in this period".

- [ ] **Step 1: Write the failing tests:**
  - `callsListConfig maps page-state loggers to the gateway`
  - `outcome chips are multi-value`
  - e2e: `calls list keeps the caller in page state`, `calls list pages by cursor`, `drill from the calls-by-hour total opens the period's calls`
- [ ] **Step 2–4.** a11y `/leads/calls`. **Step 5: Commit** `feat(leads): calls list`.

---

### Task 4: Funnel and calls-by-hour views

**Files:**

- `src/lib/features/reports/views.ts`
- `components/views/{FunnelView.svelte,HourGridView.svelte}`
- `components/ReportPage.svelte` (modify)
- heat tokens
- tests

**Interfaces:**

```ts
export const REPORT_VIEWS: Readonly<
	Record<'funnel' | 'hour-grid', () => Promise<{ default: Component<{ view: ReportView }> }>>
> = {
	funnel: () => import('./components/views/FunnelView.svelte'),
	'hour-grid': () => import('./components/views/HourGridView.svelte')
};
```

- **`FunnelView`:** one vertical bar per stage through `TrendChart kind="bars"` (web-2 Task 1; vertical, pre-flight B F-N5: no orientation prop). The to-next % appears as text under each bar.
- **`HourGridView`:** a weekday × hour grid of `connected %` as token-shaded cells.
  - The shade steps are the new tokens `--heat-1…5`, in `theme/semantic.css` with utilities in `tokens.css`. The contrast is checked for the cell text on each step (`RAW_PAIRS`, TEXT 4.5:1).
  - The value is always printed in the cell. Cells are plain text (F-S17).
  - The weekday and hour totals are printed. Only the grand total drills: calls `{from, to}`.

- [ ] **Step 1: Write the failing tests:** `funnel bars come from the report rows`, `hour grid prints every value`, `hour grid cells are not links`, `a report without a view renders only the table`.
- [ ] **Step 2–4.** `svelte-autofixer`. The new views add screenshots: the commit subject carries `[regen-visuals]` (Linux CI). **Step 5: Commit** `feat(reports): funnel and calls-by-hour views [regen-visuals]`.

---

### Task 5: a11y, live, heavy run

**Files:**

- `tests/a11y/routes.spec.ts`: one report per family, plus `/leads/calls`.
- `tests/live/standard-reports.live.spec.ts`: one report per module against Go (the answer, group, compare, export csv), and `sales-by-scheme` either answering or `report_not_available`.

- [ ] **Step 1–4:** the feature's one heavy run: full e2e, `test:a11y`, `test:live`, `size:critical`, `npm run verify`.
- [ ] **Step 5: Commit** `test(reports): standard reports a11y and live`.

---

## Self-review

- **Spec coverage:** §7 rows 1–25 (T1, T2), §5.3 calls list (T3), the funnel and calls-by-hour shapes (T4).
- **Names checked against:**
  - web-1: `ReportEntry` (`family`, `view`, `description`, `defaultGroup`, `register`, `exportWalks`, `formats`, `drill`, `page`), `DrillTarget` (`app` | `record`), `drillTo`, `PENDING_FILTERS`, `REPORTS`;
  - w3: `ListConfig`, `createListState`, `ListPane`, `FilterBar`, the leads filters (`stage`, `temperature`, `source`, `state`, `created_from/_to`, `last_contacted_from/_to`; plan 3 Global Constraints), the w3 plan 10 `lost_reason` filter, the w3 plan 6 `expiring_within_days` filter;
  - go-4: `GET /api/v1/crm/calls` with `sort=logged:desc|logged:asc`, `value_known`, product grain;
  - go-3: `404 report_not_available`;
  - go-2 Task 14: the `lead-source-roi` gate;
  - existing: `LazyComponent`, `ListRow`, `StatusPill`, `registerMock` / `listMockCalls`.
- **Parallel:** T1 → (T2 ‖ T3 ‖ T4) → T5.

### Pre-flight amendments (2026-12-17)

**Applied:**

- **B F-S17:**
  - record drills;
  - `PENDING_FILTERS` naming each list and plan (it lives in web-1's `drill.ts`, so web-2's `memberDrills` reads the same set);
  - funnel `reached` pending;
  - hour cells plain;
  - the owner confirms the exceptions.
- **B F-S18:** `lead-source-roi` view is `P.reportsPerformanceViewTeam`.
- **B F-S10:** product grain by default from Go; Stock valuation `defaultGroup: 'manufacturer'`; `value_known` rendering.
- **B F-N1:** descriptions. **B F-N10:** "at current batch cost".
- **B F-N8:** `report_not_available` → `EmptyState`.
- **B F-N5:** vertical funnel bars.
- **B F-B1:** w1's `family`, `view` and `page` names used. Funnel and hour grid go through `entry.page`.
- **B row 30:** an out-of-scope lead's 404.
- `[regen-visuals]` on Task 4.

**Lead ageing:** the drill uses the existing `created_from/_to` instead of an `age_bucket` filter. This is cheaper, and the numbers agree on basis `created`. It is not a counter (the finding's ruling allowed pending).

**Countered:**

- **B F-S17, calls-by-hour totals.**
  - What: only the grand total drills to calls `{from, to}`. The weekday and hour totals are plain.
  - Why: a weekday's or an hour's total opened as calls `{from, to}` shows the whole period, a different number. The finding's own cost names that as the failure.
  - Cost if wrong: two rows of totals without links, which can be added when the calls list gains `weekday` / `hour` filters.

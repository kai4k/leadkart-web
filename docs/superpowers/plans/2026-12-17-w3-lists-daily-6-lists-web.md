# W3 lists 6: Every other list, the Tasks app, record search and MARG, Web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every list outside Leads adopts the list framework with its complete filter and sort set (rows L3–L22, L25, L27, L28, T1; L23 Team is the people slice's), the register view where design §5 names it, bulk actions for Approvals, Stock and Dispatch through `ListPane.bulkActions`; a Tasks dock app (3.15); record search in the command palette (3.10); and the MARG converter's entry in the workbook import (3.9).

**Architecture:** Each app gains a `list-config.ts` per list (`ListConfig`, plan 2 Task 5; `key` is the Go registry key) and maps it in its view-model to its gateway's params; its first screen reads the same config. Apps with section views keep them (`[view=…]` matchers); a view narrows the sort spec to the view's offered sorts, read from the generated contract's `x-view-sorts` (plan 5), never guessed. Export buttons (w1-registers-exports' `ExportAction`) sit in `ListToolbar`'s `export` slot with params from the same list-config params function plus `sort`. Bulk actions are `BulkAction[]` config arrays on `ListPane` (plan 2 Task 4); no bespoke bulk bar. The Tasks app is a new feature route over the existing `features/tasks` gateway. Record search extends `features/search`. MARG conversion is a step before `BookImport`'s read.

**Tech Stack:** SvelteKit, Svelte 5 runes, svelte-query, zod (generated contract), Vitest, Playwright.

**Spec:** design §5, §6, §7.7 (web), §7.8 (web), §7.9, §7.10; §10 calls 14, 15, 17.

**Repo:** `leadkart-web`. **Four lanes, one branch and `D:/tmp` clone each:** W-A `feat/w3-lists-6a-sales` (Tasks 1–5), W-B `feat/w3-lists-6b-stock-dispatch` (Tasks 6–8), W-C `feat/w3-lists-6c-purchase-admin` (Tasks 9–11), W-D `feat/w3-lists-6d-tasks-search-marg` (Tasks 12–14). Each lane regenerates the contract from Go `main` once its Go lane has merged; `en.json` and `nav.ts` conflicts are resolved at rebase (append-only edits).

**Depends on:** plan 2 merged (Tasks 1–7; Task 8 for the record keys used here). Go: W-A on plan 5 lane A and lane E Task E5 (Approvals' permission-requests list), roadmap 0.3 for Due; W-B on lanes B and C; W-C on lanes D and E (Task E2); W-D on plan 5 Task E4 (after plan 3 Task 8), plan 7 and plan 8. Task 14 also needs the program's shared web task X1 (per-path BFF body caps with streaming for import uploads), built first. w1-registers-exports web (wave 1) has merged: its `ExportAction` and filter builders move into the toolbar slot here.

## Global Constraints

- Plan 2's Global Constraints hold. Orders, Stock (inventory) and Leads are rebuild apps (CLAUDE.md "Page rebuilds" §9): structure follows `AppFrame` / `ListPane` / `DetailPane`; edits beyond the list are out of scope here.
- Every list in this plan ships: toolbar (search, Filters, sort, saved views, export where w1 shipped one, layout switch where a register exists), empty (`EmptyState` with a "Clear filters" action when filters are on), loading (`LoadingState`), error (`QueryState`), phone layout (toolbar wraps, sort and filters in menus, bulk in the tab bar).
- Sort option labels (exact, `en.json` `list.sort.*`): "Newest first", "Oldest first", "Amount high to low", "Amount low to high", "Due soonest first", "Outstanding high to low", "Outstanding low to high", "Recently issued first", "Cheque date (soonest first)", "Cheque date (latest first)", "Oldest due first", "Name A to Z", "Stock high to low", "Stock low to high", "Expiring soonest first", "Stock value high to low", "Recently received first", "Quantity high to low", "Recently dispatched first", "Expected delivery (soonest first)", "Expected soonest first", "Bill date (newest first)", "Bill date (oldest first)", "Payable high to low", "Shortfall high to low", "Return due soonest first", "Highest priority first", "Oldest first (waiting longest)".
- Sort values sent are exactly those of plan 5's table; a view's options are its `x-view-sorts` entry (a view absent from it offers the list's whole enum); a unit test per list config checks its options against the generated enum and `x-view-sorts`.
- Exports (pre-flight B S8): wherever w1 shipped an `ExportAction` (Orders, Due, Customers, Medicines, Batches, Payables), the task moves it into `ListToolbar`'s `export` slot and builds its params from the list config's params function plus `sort`, replacing the old `…FilterQuery` builder (one builder per list); a test per list asserts the export params equal the list params. `exportBatches` gains the register's filters.
- Search boxes send the wire names plan 5 gives each list (not a generic `q` where Go has none): Orders and Quotations: digits or a document-number shape → `number`, else `customer`; Customers: ten digits or a `+91` phone → `phone`, a GSTIN shape → `gstin`, else `customer`. Typed text is page state, never saved in a view.
- Bulk selection caps match Go's: Approvals 50, Medicines 200, Dispatch 100; selecting past the cap shows "Select up to N at a time" and the select-all selects the first N.
- New routes add a11y checks: `/inventory/batches`, `/inventory/movements`, `/tasks/mine`, `/tasks/team`, `/tasks/done`.
- A new dock app (Tasks) gets its `nav.ts` entry, an app colour token `--app-tasks` in `src/styles/theme/*.css` (light and dark, contrast-checked by `check-token-contrast`), and a `scripts/size/key-routes.mjs` entry only if the owner asks (not by default). Its `phonePriority` sits below the four TabBar apps (today's fourth is 70), so Tasks is reached from More on phones (controller ruling 2026-12-17, consolidation item 10).

## Review Focus

1. **Due list in register layout with 3 pages loaded.** Footer "Shown rows: 150 · Total of shown rows ₹…" plus Go's ageing totals labelled as the whole list's. Test: Task 2 `Due register shows shown-rows totals and Go's ageing apart`.
2. **Approvals bulk approve with a decided request in the selection.** Toast "N approved, 1 skipped", skipped stays selected. Test: Task 4 `approvals bulk keeps the skipped selected`.
3. **Dispatch bulk mark dispatched on a phone.** The bar replaces the tab bar; the carrier sheet opens as a bottom sheet. Test: Task 8 e2e at 390 px.
4. **Record search for a 10-digit phone.** Leads, customers and suppliers groups answer; a customer row opens its lead; no person id enters the URL. Test: Task 13 `record search opens a customer through its lead`.
5. **A MARG conversion whose report drops rows.** The person sees the dropped rows and reasons before the workbook review step. Test: Task 14 `MARG report shows dropped rows before review`.
6. **Tasks app shows only non-lead work.** No callback or reorder types in its type filter. Test: Task 12 `task type filter offers only Go's remaining types`.
7. **An export after a sort and a filter change.** The file's params are the list's. Test: per list `export params equal the list params`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                                | Responsibility                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `src/lib/features/orders/{list-config.ts,filter-fields.ts,view-models.ts,api.ts,queries.ts}`, `components/OrdersApp.svelte`                                                                                                                                                                                                         | L3, L4, register, export slot |
| `src/lib/features/payments/{list-config.ts,filter-fields.ts,view-models.ts,api.ts,queries.ts,views.ts}`, `components/PaymentsApp.svelte`, register columns                                                                                                                                                                          | L5–L8                         |
| `src/lib/features/approvals/{list-config.ts,bulk-actions.ts,api.ts,queries.ts}`, `components/ApprovalsApp.svelte`; `src/lib/features/permission-requests/*` (migrates to the same toolbar)                                                                                                                                          | L22                           |
| `src/lib/features/targets/{list-config.ts,view-models.ts}`, `components/TargetsApp.svelte`                                                                                                                                                                                                                                          | L25                           |
| `src/lib/features/inventory/{list-config.ts,bulk-actions.ts,filter-fields.ts,view-models.ts,api.ts,queries.ts,views.ts}`, `components/{StockApp,BatchRegister,MovementRegister}.svelte`, `src/params.ts` (`stockview` gains `batches`, `movements`)                                                                                 | L9, L10a, L10b                |
| `src/lib/features/dispatch/{list-config.ts,bulk-actions.ts,api.ts,queries.ts,view-models.ts}`, `components/{DispatchApp,BulkDispatchSheet}.svelte`                                                                                                                                                                                  | L11                           |
| `src/lib/features/purchase/{list-configs.ts,view-models.ts,api.ts,queries.ts}`, `components/PurchaseApp.svelte`, `components/sections.ts`                                                                                                                                                                                           | L12–L21                       |
| `src/lib/features/audit/*`, `src/lib/features/notifications/*`                                                                                                                                                                                                                                                                      | L28, L27                      |
| `src/lib/features/tasks/{list-config.ts,view-models.ts,api.ts,queries.ts,service.ts}`, `components/{TasksApp,TaskDetail,TaskFormSheet,TaskTiles}.svelte`, `src/routes/(app)/tasks/**`, `src/params.ts` (`taskview`), `src/lib/config/nav.ts`, `src/styles/theme/*.css` (`--app-tasks`), `CLAUDE.md` (path-id apps list gains Tasks) | 3.15                          |
| `src/lib/features/search/{api.ts,schemas.ts,queries.ts,view-models.ts,record-openers.ts}`, `components/CommandPalette.svelte`                                                                                                                                                                                                       | 3.10                          |
| `src/lib/features/imports/{marg/api.ts,marg/report.ts,components/MargConvertStep.svelte}`, `components/BookImport.svelte`                                                                                                                                                                                                           | 3.9                           |
| tests beside each: `tests/unit/features/<x>/list-config.test.ts`, `tests/e2e/<x>-list.spec.ts`, `tests/e2e/{tasks-app,record-search,marg-convert}.spec.ts`, `tests/a11y/routes.spec.ts`, `tests/live/{orders-lists,stock-lists,purchase-lists,tasks,record-search,marg-convert}.live.spec.ts`                                       |                               |

---

## Lane W-A: Sales and money

### Task 1: Quotations and Orders (L3, L4) with the register

**Files:** create `features/orders/list-config.ts` (`QUOTATIONS_LIST` key `orders.quotations`, `ORDERS_LIST` key `orders.orders`: fields `status` multi (wire `status`, repeated), `placed` date-range, `amount` amount-range, `needs_approval` / `invoiced` / `dispatched` boolean; page filters owner, team; search sends `number` or `customer` (Global Constraints); register columns: Quotations = number, customer, placed, status, amount (total); Orders = number, customer, placed, status, invoiced, dispatched, amount (total)); modify `filter-fields.ts`, `view-models.ts` (`orderListParams(kind, state)`), `api.ts`, `queries.ts`, `OrdersApp.svelte` (one `createListState` per kind; layout switch `list` / `register` from `ListToolbar`, `ListRegister` at ≥ 1100 px; `ExportAction` in the `export` slot over `orderListParams` + `sort`).

- [ ] **Step 1:** Tests `orderListParams sends amounts in paise`, `quotations and orders offer four sorts`, `owner filter is page state`, `a number-shaped search sends number`, `orders export params equal the list params`. **Step 2:** fail. **Step 3:** implement. **Step 4:** pass; e2e `tests/e2e/orders-list.spec.ts` (filters, sort, register, export link). **Step 5:** Commit `feat(orders): every filter and sort on quotations and orders, with the register`.

### Task 2: Due and Customers (L5, L6) with the register

**Files:** create `features/payments/list-config.ts` (`DUE_LIST` `orders.receivables` (sorts `due:asc`, `outstanding:desc`, `outstanding:asc`, `issued:desc`; filters `issued` date-range, `outstanding` amount-range, `cheque_in_hand` boolean, search `number` or `customer`), `CUSTOMERS_LIST` `orders.customer_accounts` (one sort `oldest_due:asc`, no sort menu shown; filters `hold`, `over_limit`, `has_overdue`; search sends `phone`, `gstin` or `customer`); register columns: Due = customer, invoice, issued, due, days overdue, outstanding (total); Customers = name, city, limit, outstanding (total of shown), overdue (total of shown), oldest due: the per-page values Go computes, labelled as such); modify `PaymentsApp.svelte` (layout switch, `ListRegister` in the list pane at ≥ 1100 px; under that the list layout only, the switch hidden; `ExportAction` for Due and Customers in the `export` slot), `view-models.ts`, `api.ts`.

- [ ] **Step 1:** Tests `Due register shows shown-rows totals and Go's ageing apart`, `customers search sends phone, gstin or customer by shape`, `the register switch is hidden below the three-pane width`, `Due and Customers export params equal the list params`. **Step 2–4.** e2e `tests/e2e/payments-lists.spec.ts`. **Step 5:** Commit `feat(payments): Due and Customers filters, sorts and register`.

### Task 3: Cheques and deposit slips (L7, L8) — after Task 2

**Files:** `list-config.ts` (`CHEQUES_LIST` across the cheque views (sort per view from `x-view-sorts`), `SLIPS_LIST`; register on cheques: number, customer, bank, date, amount (total), state); `PaymentsApp.svelte`. Runs after Task 2 (same two files).

- [ ] **Step 1–4** (`cheque views share one config and offer their x-view-sorts`, e2e). **Step 5:** Commit `feat(payments): cheques and slips filters and sorts`.

### Task 4: Approvals (L22) and bulk approve — after plan 5 A7, A8, E5

**Files:** create `features/approvals/list-config.ts` (two configs: `orders.approvals` (discounts, write-offs) and `identity.permission_requests` (the `permissions` kind): page filter requester (`member` kind), `created` date range; sorts `created:asc` default, `created:desc`), `bulk-actions.ts` (`approvalBulkActions(access): BulkAction[]`: "Approve selected", only in the queue box for the discount and write-off kinds; cap 50); modify `ApprovalsApp.svelte` (joins `ListToolbar`, `ListPane` `selection` + `bulkActions`), `api.ts` (`bulkApprove(ids, note?)` → `{ approved, skipped: { approval_id, code }[] }`), `queries.ts`; the stable `features/permission-requests` list moves onto the same `ListToolbar` and config in this commit (reuse rule). The requester and date toolbar is hidden for w1-purchase-stock's `stock-changes` kind (its Go list, purchase-stock Go T13, takes no requester or date params; consolidation item 5) until Go adds them; test `stock-changes kind shows no requester or date filter`.

- [ ] **Step 1:** Tests `approvals bulk keeps the skipped selected`, `bulk is offered only in the queue for discounts and write-offs`, `permission requests filter by requester and date`. **Step 2–4.** e2e `tests/e2e/approvals-list.spec.ts` (both kinds). **Step 5:** Commit `feat(approvals): filter by requester and date, approve selected`.

### Task 5: Targets (L25, web only)

**Files:** create `features/targets/list-config.ts` (key `targets.targets` (web-only, registered key-only in Go); page filter team; URL `band` (`below`, `on_track`, `above`); client sorts "Achievement high to low", "Name A to Z" over the loaded period); modify `TargetsApp.svelte` (joins `ListToolbar`), `view-models.ts` (`achievementBand(pct)`: below < 80, on track 80–99, above ≥ 100).

- [ ] **Step 1–4** (`achievementBand edges`, e2e). **Step 5:** Commit `feat(targets): one toolbar with team, band and sort`.

## Lane W-B: Stock and Dispatch

### Task 6: Medicines (L9) and bulk

**Files:** create `features/inventory/list-config.ts` (`MEDICINES_LIST` `inventory.products`: `category`, `dosage_form`, `manufacturer`, `schedule`, `gst_rate` multi; `hsn` text; `out_of_stock`, `quarantined`, `own_brand` boolean; `expiring_within_days` number; sorts per plan 5, narrowed per `stockview` from `x-view-sorts`; register columns SKU, name, on hand (total), nearest expiry, stock value at purchase price (total)), `bulk-actions.ts` (`medicineBulkActions(access): BulkAction[]`: Deactivate, Reactivate, each with a confirm; cap 200); modify `filter-fields.ts` (the web-only filters move to Go params), `view-models.ts`, `StockApp.svelte` (`ExportAction` in the `export` slot), `api.ts`.

- [ ] **Step 1:** Tests `medicine filters that were web-only now send Go params`, `each stock view offers its x-view-sorts`, `medicines export params equal the list params`. **Step 2–4.** e2e `tests/e2e/stock-list.spec.ts` (bulk deactivate with confirm). **Step 5:** Commit `feat(stock): every filter and sort on medicines, bulk deactivate and reactivate`.

### Task 7: Batch and movement registers (L10a, L10b) — after Task 6

**Files:** `src/params.ts` (`stockview` gains `batches`, `movements`); `features/inventory/views.ts` (two section entries "Batches", "Movements"; this file is also edited by w1-purchase-stock web W10 (the Counts view): additive, whichever lands second rebases and keeps both, consolidation item 5); create `BatchRegister.svelte`, `MovementRegister.svelte` (each a `ListRegister` with its `ListConfig`: batches `inventory.batches` (wire `product_id`, `status`, `expiring_within_days`, `has_stock`, `expiry_from/_to`, `maker`, `q`, `replaced` (plan 5 B4); sorts `expiry:asc`, `quantity:desc`, `received:desc`), movements `inventory.movements` (`occurred_from/_to`, `type` multi (labels for purchase-stock's `purchase_reversal`, `customer_return`, `customer_return_quarantine`, `rebatch_out`, `rebatch_in` beside the existing types), `product_id`, `batch_id`; sorts `occurred:desc`, `occurred:asc`)); a batch row opens its product with the batch in view; a movement row opens its product. Under `batches` and `movements`, the route's `[[id]]` is a product id (a business record, allowed in the URL). `api.ts` (`listBatches`, `listMovements`; `exportBatches` gains the register's filters and `sort`, the Batches `ExportAction` moves into this register's `export` slot); `queries.ts`.

- [ ] **Step 1–4** (`batch register opens the product`, `batches export params equal the register params`, e2e, a11y `/inventory/batches`, `/inventory/movements`). **Step 5:** Commit `feat(stock): batch and movement registers`.

### Task 8: Dispatch (L11) and bulk mark dispatched

**Files:** create `features/dispatch/list-config.ts` (`DISPATCH_LIST` `dispatch.consignments`; status from the view, `carrier` and `failure_reason` multi, `created` and `dispatched` date ranges, `docket` search, owner/team page; sorts per plan 5 and `x-view-sorts`), `bulk-actions.ts` (`dispatchBulkActions(access, open): BulkAction[]`: "Mark dispatched", only in the pending view, opens the sheet; cap 100), `BulkDispatchSheet.svelte` (a form: carrier, dispatched at); modify `DispatchApp.svelte` (joins `ListToolbar`, `ListPane` `selection` + `bulkActions`), `api.ts`, `queries.ts`. Bulk challan printing waits for roadmap 1.10.

- [ ] **Step 1–4** (`bulk dispatch offered only in the pending view`, e2e desktop and 390 px). **Step 5:** Commit `feat(dispatch): filters, sorts and bulk mark dispatched`.

## Lane W-C: Purchase and admin

### Task 9: Purchase lists (L12–L21)

**Files:** create `features/purchase/list-configs.ts` (one `ListConfig` per section: orders, receipts, bills, payables, payments, returns (debit notes), suppliers, materials, reorder, job work; register on bills, payables, payments; carrying w1-purchase-stock's filters under Go's names (consolidation item 5): goods in `status` multi (`pending, received, failed, cancelling, cancelled`), bills `status` multi (`live, cancelled`), debit notes `reason` multi (`expired, damaged, short, rate_difference`) and "Supplier credit note received", job work `return_due` multi (`soon, overdue`) with sort `return_due:asc`; purchase-stock web drops its own copies of these filters when this lands second, or this task adopts theirs when it lands second); modify `components/sections.ts` (each section names its config), `PurchaseApp.svelte` (the Payables `ExportAction` in the `export` slot), `view-models.ts`, `api.ts`.

- [ ] **Step 1:** Tests `each purchase section's config matches Go's sorts and x-view-sorts`, `supplier filter stays multi and in the URL (a business record)`, `payables export params equal the list params`. **Step 2–4.** e2e `tests/e2e/purchase-lists.spec.ts` (one flow per section: a filter, a sort, Back). **Step 5:** Commit `feat(purchase): every filter and sort on every purchase list` (split in two commits if the diff is large: money lists, then the rest).

### Task 10: Activity (L28)

**Files:** `features/audit` (Activity: `module` multi, `record_id` from a record link only (chip, not a bar field)); its app. Team (L23) is the people slice's.

- [ ] **Step 1–4.** **Step 5:** Commit `feat(audit): activity filters by module and record`.

### Task 11: Notifications category filter (L27, web)

**Files:** `features/notifications` (`InboxPanel` filter chips by category groups over the loaded pages, key `notifications.inbox` (web-only); no Go change).

- [ ] **Step 1–4** (`category chips filter the loaded notices`). **Step 5:** Commit `feat(notifications): filter the inbox by kind`.

## Lane W-D: Tasks, record search, MARG

### Task 12: Tasks app (3.15, T1) — after plan 5 E4

**Files:** `src/params.ts` (`taskview: oneOf(['mine', 'team', 'done'])`; people P-5 later adds `to_review`); `nav.ts` (app entry `tasks`: label "Tasks", routes `tasks`, access the tasks read permission the Home widget checks, no `phonePriority` among the four TabBar slots: Tasks sits in More on phones (controller ruling 2026-12-17, consolidation item 10); create entry "New task" `/tasks/mine?new=1`); routes `src/routes/(app)/tasks/+page.ts` (redirect to `/tasks/mine`), `tasks/[view=taskview]/[[id=uuid]]/{+page.svelte,+page.ts}` (first screen; Tasks is a path-id app: `CLAUDE.md`'s `createPaneSelection` list gains it in this commit), `+error.svelte` not needed (the `(app)` group's); create `features/tasks/list-config.ts` (T1 key `tasks.work_items`: `state`, `type`, `priority` multi, `due` range, `lead` (record id; the customer a cheque follow-up is about); page filters assignee, team; sorts `due:asc`, `created:desc`, `priority:desc`), `components/TasksApp.svelte` (`AppFrame`, `ListPane`, `DetailPane`, `ActionFooter`), `TaskDetail.svelte` (start, complete, cancel, reassign through the existing gateway's mutations), `TaskFormSheet.svelte` (title, notes, due, priority, assignee), `TaskTiles.svelte` (open, overdue, due today from `GET /tasks/work-items/dashboard`); `src/styles/theme/*.css` (`--app-tasks`).

- [ ] **Step 1:** Tests `task type filter offers only Go's remaining types`, `team view needs the team read`, `New task opens the sheet once from ?new=1`, `Tasks is under More on a phone and the TabBar keeps its four apps`. **Step 2–4.** e2e `tests/e2e/tasks-app.spec.ts` (create, start, complete; phone layout); a11y three routes; live `tests/live/tasks.live.spec.ts`. **Step 5:** Commit `feat(tasks): the Tasks app`.

### Task 13: Record search (3.10)

**Files:** `features/search/api.ts` (`searchRecords(q, signal)` → `GET /v1/search/records`), `schemas.ts` (generated), `queries.ts` (debounced 200 ms, min 2 characters, company users only), `record-openers.ts` (`RECORD_OPENERS: Record<RecordKind, (hit) => { href: string } | { state: … }>`: leads `/leads/all/{id}`, customers → their lead, orders `/orders/orders/{id}`, quotations `/orders/quotations/{id}`, invoices → their order, products `/inventory/medicines/{id}`, batches → product, suppliers `/purchase/suppliers/{id}`, cheques `/payments/post-dated/{id}`), `view-models.ts` (`recordGroups(answer)`), `CommandPalette.svelte` (a "Records" group per kind under the pages group; "Some results may be missing" when `has_partial`; a `400 search_query_too_short` shows nothing).

- [ ] **Step 1:** Tests `record search opens a customer through its lead`, `digits label the phone match`, `operator palette keeps its tenant search`. **Step 2–4.** e2e `tests/e2e/record-search.spec.ts`; live `tests/live/record-search.live.spec.ts`. **Step 5:** Commit `feat(search): find any record from the command palette`.

### Task 14: MARG converter entry (3.9 web) — after program task X1

**Files:** create `features/imports/marg/api.ts` (`convertMarg(files: File[])` → multipart `POST /v1/imports/marg-conversions` → `{ workbook_base64, file_name, report }` (the web reads `workbook_base64` and `report`); through the BFF proxy under X1's per-path cap and streaming for this route; this task does not change `BODY_SIZE_LIMIT` or `api/[...path]`), `marg/report.ts` (`margReportRows(report)`), `components/MargConvertStep.svelte` (file picker for the MARG exports plan 8 Task 1 names, with the per-file and total caps X1 sets for the route shown before upload; the report per sheet: read, written, dropped with reasons; "Continue to review"); modify `BookImport.svelte` (a "Convert from MARG" entry before the upload step; the converted bytes go to the same worker read as an uploaded file, so review, row errors and approve are unchanged).

- [ ] **Step 1:** Tests `MARG report shows dropped rows before review`, `a converted workbook reads as an uploaded one`, `files over the route cap are refused before upload`. **Step 2–4.** e2e `tests/e2e/marg-convert.spec.ts` (mock answers a synthetic workbook); live `tests/live/marg-convert.live.spec.ts` (a synthetic file over 1 MB goes through the BFF to Go). **Step 5:** Commit `feat(imports): convert MARG exports and review them as a workbook`.

### Task 15: One heavy run per lane

- [ ] `npm run verify`, `npm run check`, full e2e (chromium), `test:a11y`, `test:visual` only through CI `[regen-visuals]` if a baseline moves, `test:live` on Go `main`. Fix wave, then hand each branch to the owner.

---

## Self-review

- Coverage: §6 rows L3–L22, L25, L27, L28 and T1 web; L23 is the people slice's; L24, L26, L29 unchanged by design; 3.9, 3.10, 3.13 (register adoption), 3.14 (Approvals, Stock, Dispatch), 3.15; 3.11 "New task" (Task 12).
- Order: lanes in parallel. W-A: 1, 4, 5 independent; 2 then 3 (same files; 2 after roadmap 0.3 web if its Receipts view touches `PaymentsApp`). W-B: 6 → 7; 8 independent. W-C: 9, 10, 11 independent. W-D: 12 after plan 5 E4; 13 after plan 7; 14 after X1 and plan 8. Task 15 last per lane.
- Ruled (controller, 2026-12-17): the Tasks app sits in More on phones; no TabBar slot changes (Task 12).

### Pre-flight amendments (2026-12-17)

Applied (`preflight-w3-lists-b.md`, controller pins):

- B-B1: batch register wire names and sorts as plan 5 B4; the Batches export attaches to it.
- B-B2: Customers shows one fixed order, per-page outstanding and overdue.
- B-B3: list keys are Go's registry keys; web-only lists (`targets.targets`, `notifications.inbox`) registered key-only.
- B-B4: Team removed from Task 10 (people slice).
- B-B5 (pinned): Task 14 depends on program task X1 (per-path caps, streaming); no `BODY_SIZE_LIMIT` change here; a live upload over 1 MB.
- B-S2: view sorts read from `x-view-sorts`. B-S3: `status` multi. B-S8 (pinned): `ExportAction` in the `export` slot for Tasks 1, 2, 6, 7, 9, params from the list config + `sort`, `exportBatches` filters. B-S11: movements `occurred_*` / `type`. B-S17: Approvals configures both lists, depends on E5, permission-requests migrates. B-S18 (pinned): `bulkActions` arrays, no bulk bars; `BulkDispatchSheet` stays. B-S19: Orders and Quotations register.
- Notes: B-N6 (path-id app noted in CLAUDE.md, `to_review` later, `phonePriority` to the owner), B-N7 (Task 2 → Task 3), B-N10 (selection caps), B-N11 (Task 12 after E4 after plan 3 Task 8), B-N12 (bulk print waits for 1.10), B-N15 (`[[id]]` is a product id under batches and movements).
- Search wire names per list (follows B-S4 / S5 in plan 5); `search_query_too_short` (B-S21).

Countered: none.

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Tasks 7 / 9 carry the purchase-stock filters (replaced, movement type labels, goods-in and bill status, debit-note reason and credit note received, job work return due); `views.ts` merges with purchase-stock web W10.
- Task 12 (item 10, ruling): Tasks has no TabBar slot; it sits under More on phones; test `Tasks is under More on a phone and the TabBar keeps its four apps`.

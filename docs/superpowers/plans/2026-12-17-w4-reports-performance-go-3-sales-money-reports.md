# W4 reports and performance, Go 3: sales and money reports (Orders) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Orders answers twelve standard reports on the report contract v1: sales by party, product, rep, territory, HSN, batch and scheme; outstanding ageing by customer and rep; the collections register; discounts and write-offs; cheque bounces; and the scheduled-drug (Schedule H, H1, X) sale register for Rule 65, each with filters, group-by, compare, sort, totals, drill-down ids and export; plus the growth dashboard's top movers, computed in Go.

**Architecture:** Extends w1-registers-exports' Orders report surface (`internal/orders/ports/reports_http.go`, `adapters/sql/reports.sql`, `adapters/reports_pg.go`, `app/query/report_period.go` `ReportPeriod` / `PeriodOf`, `cmd/api/orders_reports_e2e_test.go`, all created by w1 Task 12) and go-1 Task 6's registration: each report is a `tablehttp.ReportDef` in `orderReportDefs` (w1's sales register is already one, moved by go-1 Task 6), registered by `tablehttp.RegisterReports` and listed by `ports.ListSpecs()` through `tablehttp.ReportListSpecs`, to a query handler per report family in `internal/orders/app/query/reports_*.go` over a `SalesReportReadModel` port; adapters in `internal/orders/adapters/reports_pg.go` with sqlc statements in `adapters/sql/reports.sql`. Summaries: one SQL statement per window (`GROUP BY` the row dimension and the chosen group, inside the orders lead restriction), then `tablehttp.WriteReportV1` (go-1 Task 1). Registers: `tablehttp.WriteRegister` (go-1 Task 2) over w3's `listquery` sort options and cursor v2, a composite index and a `pgtest.SortGate` per sort. The sales ledger (`orders.sales_ledger`, migration `20261130020002`, with apply credit plan 2's author pair `20261215010005`) gains the line dimension columns, filled at issue from the invoice snapshot (w1-documents 1.8); a child projection `orders.sales_ledger_batches` holds one row per line × batch (1.8 lets one line ship several batches). Names: customers through the existing `LeadDirectory.Contacts` port (`internal/orders/app/query/ports.go:25`), products through the existing Inventory names bridge, members through the targets people bridge (`cmd/internal/bridges/targets.go`), current owners through orders' existing `LeadSource` port widened with a batch read bound to CRM's `LeadOwnerHandler` (`cmd/internal/bridges/lead_owner.go`).

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 + pgx/v5, goose, testify + go-cmp, testcontainers, pgtest.

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w4-reports-performance-design.md` §5, §7 rows 1–12, §8 (growth movers), §10 calls 3, 4, 6, 13, 24.

**Repo:** `leadkart-go`, branch `feat/w4-sales-reports` off `main` after go-1 (incl. Task 6) and the 1.8 invoice snapshot (w1-documents) are merged and on top of apply credit plan 2 (receipts, cheque returns, the ledger author pair); `sales-by-scheme` needs 1.23 (w1-sales-rules) and is skipped (its task step says so) until then.

## Global Constraints

- Row scope: every report reads inside the orders lead restriction of the caller (`orders.orders.read`, `read_team`, `read_all`; a `leadscope.Scope` narrowed through `leadIDsInScope` in `internal/orders/app/query/lead_scope.go`, exactly as w1's `SalesRegisterQuery`); the report permission (design §5.2: `reports.sales.view`, `reports.receivables.view`, `reports.compliance.view`, `reports.growth.view`; export adds `.export`) only opens the route. A `seller` / `owner` filter outside the caller's reach answers 404 `member_not_found` (ADR 0075 opacity).
- Money in paise (int64), percentages in basis points, quantities int64; pre-tax "net" = invoices' taxable minus credit notes' taxable (the sales-ledger measure, the one targets use). Tax columns on the ledger are copied from the invoice's (or credit note's) computed line tax, never recomputed, so the ledger and w1's GST reads (`orders.invoices` / `credit_notes` / tax lines) agree by construction; Task 9 cross-checks them.
- Business days and the FY from the orders policy replica's offset (`expiry.BusinessDay`); periods parsed only by `tablehttp.ParsePeriod`, converted to instants once per request (`query.PeriodOf`).
- Summaries: complete rows, ≤ `reportperiod.MaxReportRows` per window or w1's 422 `report_too_large` (statements read `LIMIT MaxReportRows+1`); sorts are each def's `tablehttp.SummarySpec` (w3's `key:dir`); registers: keyset per sort (w3: `listquery.SortOption` per sort, cursor v2, `sort=` values in the OpenAPI enum and `ports.ListSpecs()`), composite index + `pgtest.SortGate` per sort.
- Exports follow go-1's shapes: summaries export `SortedRows` through `tablehttp.ExportV1` + `Run`; registers walk their keyset through `Run` (`ExportPageSize`, `MaxExportRows`); `format=pdf` through the orders `ReportPDF` port (go-1 Task 4); audited by `authn.NoteExport`.
- Plan gates (canon 1214e847): beside `pgtest.SeedTail` (5 companies, 2 000 customers, 300 products, 60 000 invoice lines a year each, a third of lines split over two batches), `pgtest.ShippedStatement(...).PlanBoth`, exact index names asserted, no Seq Scan, no Sort over a multi-page set, the gate runs its own `ANALYZE`.
- Drill-down ids per row exactly as design §5.1 names them (`customer_lead_id`, `product_id`, `batch_id`, `membership_id`, `invoice_id`, `receipt_id`, `cheque_id`, `cheque_return_id`, `approval_request_id`, `order_id`, `quotation_id`).
- No write here.
- Migrations `migrations/20261224xxxxxx_orders_reports_*.sql` are working names; versions are assigned at merge, monotonic on main; `go tool sqlc generate`; `task sqlc:check` clean; every route in `api/openapi.yaml`; `docs/BFF_API_CHANGES.md` one section.
- Commits: Conventional Commits, `git add <paths>` only, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; verify-green before every commit.

## Review Focus

1. **A rep asks for the company's sales by party.** Rows are their own customers only, totals too; asking `seller=<another rep>` is 404. Test: Task 2 `TestE2E_SalesByParty_RepSeesOwnCustomersOnly`.
2. **Credit notes in a later month than their invoice.** Net for the later month is negative for that customer; both windows of a compare show the true month. Test: Task 2 `TestSalesByParty_CreditNoteInALaterMonth`.
3. **Outstanding by rep after a customer is reassigned.** The customer's whole outstanding moves to the new owner (current-owner rule), while sales by rep stay with the seller. Test: Task 5 `TestOutstandingAgeing_GroupRepFollowsTheCurrentOwner`.
4. **The collections register paged by amount with equal amounts.** Keyset `(amount desc, id desc)` returns every receipt once across pages. Test: Task 6 `TestCollectionsRegister_AmountKeysetIsStable`.
5. **A Schedule H1 line shipped from two batches, whose product was later re-scheduled.** Two register rows (one per batch, each with its expiry), each with the schedule stored when the invoice was issued, not today's. Tests: Task 7 `TestScheduledDrugSales_OneRowPerBatch`, `TestScheduledDrugSales_UsesTheScheduleAtInvoice`.
6. **Two "net sales" for one month.** `sales-by-hsn` equals GSTR-1's HSN totals and `sales-by-party` equals the sales register's taxable net for the same month, with a cancellation note and a discounted line in the fixture. Test: Task 9 `TestOrdersReports_AgreeWithTheGSTReads`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                 | Responsibility                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| `migrations/20261224000001_orders_sales_ledger_dimensions.sql` (create)                                                                                                                                                                                                              | Ledger columns, `sales_ledger_batches`, report indexes    |
| `internal/orders/domain/invoice` snapshot line (modify: `DrugSchedule`, `Manufacturer`) and its issue-time builder                                                                                                                                                                   | The schedule and manufacturer at invoice time             |
| `internal/orders/adapters/sql/sales_ledger.sql` (modify); `adapters/sql/reports.sql`, `adapters/reports_pg.go`, `adapters/reports_explain_integration_test.go` (modify: w1 Task 12 created them); `adapters/reports_integration_test.go` (create)                                    | Ledger fill, report statements, plan gates                |
| `internal/orders/app/query/{reports_sales.go,reports_money.go,reports_registers.go,sales_movers.go}` + tests (create); `app/query/ports.go` (modify: `SalesReportReadModel`; `LeadSource` gains `AssigneesOf`); `app/app.go` (modify: `Queries.SalesReports`, `Queries.SalesMovers`) | Report handlers                                           |
| `internal/orders/ports/reports_defs.go` + test (create: `orderReportDefs`); `ports/reports_http.go`, `reports_http_test.go`, `ports/listspecs.go` (modify)                                                                                                                           | Report defs, routes through `RegisterReports`, list specs |
| `internal/crm/app/query/lead_owner.go` (modify: `LeadOwnerHandler.Owners`) + test; `cmd/internal/bridges/lead_owner.go` (modify)                                                                                                                                                     | Batched current-owner read                                |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` (modify)                                                                                                                                                                                                                               | Contract                                                  |
| `cmd/api/orders_reports_e2e_test.go` (modify: w1's)                                                                                                                                                                                                                                  | Scope, export, conformance, cross-checks end to end       |

---

### Task 1: Sales ledger dimensions, batches and the schedule at invoice time

**Files:**

- Create: `migrations/20261224000001_orders_sales_ledger_dimensions.sql`
- Modify: the invoice snapshot line type and its issue-time builder (`internal/orders/domain/invoice` and the issue command that builds the snapshot from the quotation lines and the inventory names/pricing bridge), the inventory bridge answer (`DrugSchedule`, `Manufacturer` per product); `internal/orders/adapters/sql/sales_ledger.sql` (both inserts as apply credit plan 2 left them, author pair included; plus the batch insert), regenerate `adapters/db`; the invoice and credit-note issue integration tests

**Interfaces:**

- Step 0 (pre-flight B F-S6; 1.8's line has no schedule): the invoice snapshot line gains `DrugSchedule string` (`""`, `H`, `H1`, `X`, the product's `drugschedule` class) and `Manufacturer string` (`coalesce(batch manufacturer, product manufacturer)`), both read when the invoice is **issued** (Rule 65 records the sale), never at quote time; a quotation's line is not changed. The schedule comes through the one inventory read w3-lists-daily plan 9 Task 9 also uses (`internal/inventory/app/query/product_prices.go` answering the product's `drugschedule` class, mapped by `cmd/internal/bridges/catalog_prices.go`): whichever of the two tasks lands first adds the field, the second reuses it (one schedule read; consolidation sweep).
- Ledger columns (nullable where the snapshot may lack them; pre-launch, no backfill): `hsn text`, `gst_rate_bps int`, `cgst_paise bigint`, `sgst_paise bigint`, `igst_paise bigint`, `free_quantity bigint NOT NULL DEFAULT 0`, `scheme_id uuid`, `scheme_discount_paise bigint NOT NULL DEFAULT 0`, `buyer_state_code varchar(2)`, `buyer_city text`, `buyer_district text`, `drug_schedule text`. No batch columns on the ledger (one row per document line for money). Credit-note rows copy the invoice line's dimensions through the credit-note line's `line` key (`(l.line->>'line')::int`, the invoice line's 0-based position, `creditnote.Line.Line`), and their tax from the note's own line tax.
- `orders.sales_ledger_batches (tenant_id, source_id, line_no, batch_seq, product_id, customer_lead_id, occurred_at, batch_id, batch_number, expiry_month date, manufacturer text, quantity bigint, drug_schedule text, PRIMARY KEY (tenant_id, source_id, line_no, batch_seq))`, written in the same transaction as the invoice's ledger rows from `line_items[].batches` (pre-flight B F-B2); FORCE RLS with the ledger's four policies; SELECT + INSERT only (append-only projection, `pg.TablePrivilegeExceptions`). Credit notes write batch rows from w1-purchase-stock Go T9's `lines[].returns[]` (`batch_id`, `qty`, negative quantity, the invoice line's schedule and expiry): whichever of this task and purchase-stock T9 lands second adds that insert and its test `TestSalesLedger_ReturnedGoodsWriteNegativeBatchRows` (consolidation sweep); a value-only note writes none.
- Indexes: ledger `(tenant_id, customer_lead_id, occurred_at)`, `(tenant_id, product_id, occurred_at)`, `(tenant_id, buyer_state_code, occurred_at)`, `(tenant_id, hsn, occurred_at)`, each `INCLUDE (paise, quantity, …the columns its reports sum)`; batches `(tenant_id, product_id, occurred_at) INCLUDE (batch_id, quantity, customer_lead_id)` and `(tenant_id, occurred_at, source_id, line_no, batch_seq) WHERE drug_schedule IS NOT NULL` (the register keyset). Check w1-registers-exports' migrations first: if 1.14 already added a column or index here, reuse it and drop it from this migration.

- [ ] **Step 1: Write the failing tests**

```go
func TestIssueInvoice_SnapshotTakesTheScheduleAndManufacturerAtIssue(t *testing.T) // product H at quote, re-scheduled H1 before issue → line "H1"
func TestSalesLedger_InvoiceLineCarriesItsDimensions(t *testing.T) // integration: issue an invoice, HSN 3004, 12%, intra-state buyer in Rajasthan → one ledger row with hsn, rate, cgst=sgst, state "08", city
func TestSalesLedger_TaxIsTheInvoicesNotRecomputed(t *testing.T)    // a line whose rounding differs from rate × taxable keeps the invoice's tax
func TestSalesLedger_SplitLineWritesOneBatchRowPerBatch(t *testing.T) // one line, two batches (FEFO split) → one ledger row, two batch rows with their own expiry and quantity
func TestSalesLedger_CreditNoteCopiesTheLinesDimensions(t *testing.T) // through the note line's "line" key
func TestSalesLedger_ScheduledLineKeepsItsSchedule(t *testing.T)    // snapshot "H1" → ledger and batch rows "H1"
func TestSalesLedgerBatches_AppendOnly(t *testing.T)                 // leadkart_app UPDATE/DELETE → 42501
```

- [ ] **Step 2: Run** `go test ./internal/orders/domain/... && go test -tags=integration -run 'SalesLedger|IssueInvoice_Snapshot' ./internal/orders/...` → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(orders): sales ledger carries HSN, tax, scheme, buyer territory and the schedule at invoice; batches per line`.

---

### Task 2: Report defs, sales by party and by territory

**Files:**

- Create: `internal/orders/ports/reports_defs.go` + test; `app/query/reports_sales.go` + test
- Modify: w1's `internal/orders/ports/reports_http.go` (+ test), `ports/listspecs.go`, `app/query/ports.go`, `app/app.go`, `adapters/reports_pg.go`, `adapters/sql/reports.sql`, `cmd/api/orders_reports_e2e_test.go`, `api/openapi.yaml` (each route's `sort` enum and `x-list-key`, so w3's spec gate holds)

**Interfaces:**

- `orderReportDefs []tablehttp.ReportDef` (go-1 Task 6; w1's `sales-register`, `gstr-1`, `gstr-3b` are already entries): each new entry builds its `Spec` with `tablehttp.SummarySpec` (summaries) or its own `listquery.ListSpec` (registers: written in `ports/listspecs.go` as a function the def calls, never a package variable or a literal in `reports_defs.go`; w3 plan 1 review I-4), its `Serve` parses `ReportRequest` and calls the family handler, its `ServeExport` runs `tablehttp.Run`. `ports.ListSpecs()` returns `tablehttp.ReportListSpecs(orderReportDefs)` beside the module's lists, so every key is a saved-view list key (`reports.<key>`, pre-flight B F-B3). A key absent from the defs is the mux's 404.
- `ReportRequest{ TenantID tenant.ID; Scope leadscope.Scope; Period query.ReportPeriod /* w1: query.PeriodOf */; Params tablehttp.ReportParams; Filters SalesFilters }`; `SalesFilters{ Customers, Products, Sellers, States, HSNs []string; ExpiryFrom, ExpiryTo *time.Time; Schedule []string; Overdue bool; MinPaise int64 }` parsed with `listquery.Multi` (≤ `listquery.MaxValues`, `= ANY`); sellers / owners are membership ids in the API query only (the web sends them from page state; the defs declare `PageKeys: ["seller"]` / `["owner"]`).
- `SalesReportReadModel.ByParty(ctx, tenantID, r, from, to, filters, group string) ([]PartyRow, error)` and `.ByTerritory(...)`; `PartyRow{ CustomerLeadID, GroupKey, GroupLabel string; Invoices, Quantity, TaxablePaise, TaxPaise, TotalPaise, CreditedPaise int64 }`. Ungrouped: one row per customer (`key` = customer lead id). Grouped (`group=state|city|rep`): one row per group value, the first column the group's label (go-1's grouped shape), `key` = the group value (state code, city text, membership id), ids `membership_id` for `rep`.
- `sales-by-party`: columns `customer, invoices, quantity, taxable_paise, tax_paise, total_paise, credited_paise, net_paise, share_bps`; dimensions `state, city, rep`; ids `customer_lead_id`; customer names through `LeadDirectory.Contacts` (one call for the page's ids). `sales-by-territory`: rows state; dimensions `city, district`; columns `customers, invoices, net_paise, share_bps`.

- [ ] **Step 1: Write the failing tests**

```go
func TestSalesByParty_NetIsInvoicesLessCreditNotes(t *testing.T) // unit over a fake read model
func TestSalesByParty_CreditNoteInALaterMonth(t *testing.T) // integration
func TestSalesByParty_GroupByStateTotalsMatchUngrouped(t *testing.T)
func TestSalesByParty_GroupedRowKeyIsTheGroupValue(t *testing.T)
func TestSalesByTerritory_DistrictFallsBackToCity(t *testing.T) // a row with no district groups under its city
func TestReportsHTTP_UnknownKeyIs404(t *testing.T)
func TestReportsHTTP_EachKeyNeedsItsViewPermission(t *testing.T) // 403 without the def's View; export also needs Export
func TestReportsHTTP_KeysAreListSpecs(t *testing.T) // ListSpecs() holds reports.sales-by-party, reports.sales-by-territory
func TestE2E_SalesByParty_RepSeesOwnCustomersOnly(t *testing.T)
func TestExplain_SalesByPartyUsesTheOccurredIndex(t *testing.T) // and the customer index when filtered by customer
```

- [ ] **Step 2–4:** run → FAIL, implement, run → PASS.
- [ ] **Step 5: Commit** `feat(orders): sales by party and by territory`.

---

### Task 3: Sales by product, HSN and batch

**Files:** `app/query/reports_sales.go`, `adapters/sql/reports.sql`, `adapters/reports_pg.go`, `ports/reports_defs.go` + tests (modify)

**Interfaces:**

- `sales-by-product`: rows product; columns `product, quantity, free_quantity, taxable_paise, net_paise, customers, avg_rate_paise` (`net / quantity`, a `rate`-kind column with `Ratio{Num: net_paise, Den: quantity}` so its total is recomputed); dimensions `hsn, gst_rate`; ids `product_id`.
- `sales-by-hsn`: rows `hsn × gst_rate_bps`; columns `quantity, taxable_paise, cgst_paise, sgst_paise, igst_paise, total_tax_paise`; no dimensions; compare allowed.
- `sales-by-batch`: reads `orders.sales_ledger_batches` (Task 1); rows `product × batch`; columns `product, batch_number, expiry_month, quantity, customers, first_sale_on, last_sale_on` (no money: a split line's paise are never divided across batches); dimension `product`; filters product, batch, expiry range (`expiry_month`); ids `product_id, batch_id`.

- [ ] **Step 1: Write the failing tests**

```go
func TestSalesByProduct_AvgRateIsNetOverQuantity(t *testing.T)
func TestSalesByHSN_IntraAndInterStateSplit(t *testing.T)
func TestSalesByBatch_SplitLineCountsEachBatchsQuantity(t *testing.T)
func TestSalesByBatch_FirstAndLastSaleAndExpiryFilter(t *testing.T)
func TestExplain_SalesByProductFilteredUsesTheProductIndex(t *testing.T)
func TestExplain_SalesByBatchUsesTheBatchesProductIndex(t *testing.T)
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(orders): sales by product, HSN and batch`.

---

### Task 4: Sales by rep (with targets) and by scheme

**Files:** `app/query/reports_sales.go`, `adapters/sql/reports.sql`, `ports/reports_defs.go` + tests (modify)

**Interfaces:**

- `sales-by-rep`: rows seller; columns `member, invoices, customers, net_paise, target_paise, achieved_bps` (targets from `orders.target_plans` for the months the period covers, summed; achieved = net / target, a ratio column); dimension `team` (the member's manager, via the people bridge); filters seller (multi), state; ids `membership_id`; names via the targets people bridge (leavers keep their name).
- `sales-by-scheme`: registered only when 1.23's `scheme_id` / free quantity columns exist (build time); per company, when the orders policy replica's `pricing.scheme_enabled` is off the route answers `404 report_not_available` (the web shows its EmptyState; pre-flight B F-N8). Rows scheme; columns `scheme, paid_quantity, free_quantity, value_given_paise`: under `pricing.scheme_valuation = discount_equivalent` the value given is the lines' `scheme_discount_paise` (already on the line, never added twice), otherwise free quantity × the line's unit sale price. If 1.23 is not merged, this step is deferred and recorded in the PR.

- [ ] **Step 1: Write the failing tests**

```go
func TestSalesByRep_TargetSumsTheMonthsInThePeriod(t *testing.T) // Oct+Nov+Dec targets for a quarter
func TestSalesByRep_LeaverKeepsTheirNameAndRow(t *testing.T)
func TestSalesByRep_TeamDimensionGroupsUnderTheManager(t *testing.T)
func TestSalesByScheme_ValueGivenFollowsTheValuationMode(t *testing.T) // free_goods: free qty × sale price; discount_equivalent: scheme_discount_paise; t.Skip("1.23 not merged") only when the column is absent
func TestSalesByScheme_SchemesOffIsReportNotAvailable(t *testing.T)
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(orders): sales by rep against target; sales by scheme`.

---

### Task 5: Outstanding ageing by customer and by current owner

**Files:**

- Modify: `internal/crm/app/query/lead_owner.go` (`LeadOwnerHandler.Owners(ctx, tenantID, leadIDs []string) (map[string]string, error)`, ≤ 5 000 ids, one `= ANY` read on the PK, through the handler's existing `LeadAssigneeReader` port widened with the batch method) + test + its sqlc statement and plan gate; `cmd/internal/bridges/lead_owner.go` (the bridge that already binds `LeadOwnerHandler` to orders' `LeadSource` binds the new method); `internal/orders/app/query/ports.go` (`LeadSource` gains `AssigneesOf(ctx, tenantID tenancy.ID, leadIDs []string) (map[string]string, error)`; pre-flight B F-N2: no new port)
- Create/modify: `app/query/reports_money.go`, `adapters/sql/reports.sql` + tests

**Interfaces:**

- `outstanding-ageing` (as of the business day today; no as-of date, design §10): rows customer; columns `customer, not_due_paise, d1_30_paise, d31_60_paise, d61_90_paise, over_90_paise, total_paise, oldest_due_on, credit_to_apply_paise`; dimensions `rep` (current owner via `LeadSource.AssigneesOf`), `state`; filters owner (multi), state, `min_paise`, `overdue`; read from `orders.receivables` and the opening receivables (the existing ageing statements behind `homefacts.Receivables`, generalised to group by customer); credit to apply from apply credit plan 2's on-account read; ids `customer_lead_id`.

- [ ] **Step 1: Write the failing tests**

```go
func TestLeadOwners_UnknownLeadsAreAbsent(t *testing.T) // crm, integration
func TestExplain_LeadOwnersProbesThePK(t *testing.T) // pgtest.UniqueKeysWith(...).RequireProbes
func TestOutstandingAgeing_BucketsByDaysPastDue(t *testing.T)
func TestOutstandingAgeing_GroupRepFollowsTheCurrentOwner(t *testing.T)
func TestOutstandingAgeing_OpeningBillsIncluded(t *testing.T)
func TestOutstandingAgeing_UnassignedCustomersGroupAsUnassigned(t *testing.T) // group key "" labelled by the web
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(orders,crm): outstanding ageing by customer and by current owner`.

---

### Task 6: Collections register

**Files:** `migrations/20261224000002_orders_receipts_register_indexes.sql`; `app/query/reports_registers.go`, `adapters/sql/reports.sql` + tests (create/modify)

**Interfaces:**

- `collections-register` (register): one row per receipt of apply credit plan 2's `orders.receipts` (`number_seq, customer_lead_id, amount_paise, method, received_on, on_account_paise, refunded_paise, created_by_membership_id, cancelled_at`), transfers (`method = 'order_transfer'`) excluded; columns `number, received_on, customer, method, amount_paise, applied_paise (amount - on_account - refunded), on_account_paise, refunded_paise, recorded_by`; sorts `received_on:desc` (default), `received_on:asc`, `amount:desc` — keysets `(received_on, created_at, id)` and `(amount_paise, id)`; filters date range, customer (multi), method (multi), owner (current owner via `LeadSource.AssigneesOf` → the customers' ids, bounded), `state=active|cancelled` (default `active`, pre-flight B F-S5; never a mixed walk); totals over the filtered set (one aggregate statement); per-method totals as go-1's `RegisterPage.Subtotals` (`dimension: "method"`, one `GROUP BY method` aggregate), never a nested `totals` member; ids `receipt_id, customer_lead_id`.
- Indexes: `state=active` reuses plan 2's partial `idx_orders_receipts_tenant_received` / `idx_orders_receipts_customer_received` (`WHERE cancelled_at IS NULL`); `state=cancelled` reads its own partial `(tenant_id, received_on DESC, created_at DESC, id DESC) WHERE cancelled_at IS NOT NULL`; the amount sort gets the same split: `(tenant_id, amount_paise DESC, id DESC) WHERE cancelled_at IS NULL AND method <> 'order_transfer'` and `… WHERE cancelled_at IS NOT NULL AND method <> 'order_transfer'`. The receipts register's received-day sort follows plan 2's index column order exactly (read it before writing the statement; if it is `(tenant_id, received_on, id)` without `created_at`, the keyset is `(received_on, id)`).

- [ ] **Step 1: Write the failing tests**

```go
func TestCollectionsRegister_DefaultIsActive(t *testing.T)
func TestCollectionsRegister_CancelledIsItsOwnState(t *testing.T)
func TestCollectionsRegister_AmountKeysetIsStable(t *testing.T) // 3 pages over equal amounts, no row twice or missing
func TestCollectionsRegister_SubtotalsByMethodSumToTotals(t *testing.T)
func TestCollectionsRegister_TransfersAbsent(t *testing.T)
func TestExplain_CollectionsRegisterEachSortAndState(t *testing.T) // three sorts × two states, each its partial index, no Sort node
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(orders): collections register`.

---

### Task 7: Scheduled-drug sale register (Rule 65; H, H1, X)

**Files:** `app/query/reports_registers.go`, `adapters/sql/reports.sql` + tests (create/modify)

**Interfaces:**

- `scheduled-drug-sales` (register, `reports.compliance.view`): one row per invoice line × batch from `orders.sales_ledger_batches` with `drug_schedule IN (filter)` (Task 1; pre-flight B F-B2); the buyer block (name, address, drug licence numbers) read by PK from `orders.invoices`' snapshot, never today's CRM data. Columns (Rule 65(5)(1)(b) wholesale record: date of sale, purchaser's name, address and licence number, drug name, batch number, expiry, quantity, manufacturer's name): `invoice_date, invoice_number, buyer_name, buyer_address, buyer_dl_numbers, product, manufacturer, batch_number, expiry, quantity, drug_schedule`. Before pinning the columns, the implementer checks the field list against the current Drugs Rules, 1945 text and records the check in the PR. Sort `invoice_date:asc` (default, statutory order) and `:desc`; keyset `(occurred_at, source_id, line_no, batch_seq)` on Task 1's partial batches index; filters schedule (H, H1, X; default all three), date range, product; ids `invoice_id, product_id, batch_id, customer_lead_id`.

- [ ] **Step 1: Write the failing tests**

```go
func TestScheduledDrugSales_UsesTheScheduleAtInvoice(t *testing.T)
func TestScheduledDrugSales_OneRowPerBatch(t *testing.T)            // a split line → two rows, each with its batch, expiry and quantity
func TestScheduledDrugSales_BuyerBlockIsTheSnapshot(t *testing.T)    // buyer address changed in CRM later; register shows the invoice's
func TestScheduledDrugSales_UnscheduledLinesAbsent(t *testing.T)
func TestExplain_ScheduledDrugSalesUsesThePartialIndex(t *testing.T) // both directions seek
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(orders): scheduled-drug sale register (Rule 65), one row per batch`.

---

### Task 8: Discounts and write-offs; cheque bounces

**Files:** `migrations/20261224000003_orders_register_indexes.sql`; `app/query/reports_registers.go`, `adapters/sql/reports.sql` + tests

**Interfaces:**

- `discounts-write-offs` (register, `reports.receivables.view`): one row per `orders.approval_requests` row of either kind (`discount`: quotation, requested bps, value; `write_off`: the receivable and amount); a posted write-off is the request's `write_off_id` shown on its row, never a second row from `orders.write_offs` (pre-flight B F-S8); columns `on, kind, customer, document, value_paise, requested_bps, requested_by, decided_by, state, posted`; sorts `on:desc|asc`, `value:desc`; filters kind, state, requester (multi), date; ids `approval_request_id`, `quotation_id|order_id|invoice_id`, `customer_lead_id`.
- `cheque-bounces` (register): one row per bounced presentation in `orders.cheque_returns` (`presentation`, bounced on = `memo_received_on`, `s138_eligible`, `notice_sent_on` stored; notice due derived from `memo_received_on` and today); cheque number and amount read by PK from `orders.cheques`; columns `cheque_number, customer, amount_paise, presentation, bounced_on, reason, s138_eligible, notice_due_by, notice_sent_on, state`; sorts `bounced_on:desc|asc`, `amount:desc`; keyset index `orders.cheque_returns (tenant_id, memo_received_on DESC, id DESC)` (and the amount sort's index on the return's stored amount if the table has one, else the amount sort is dropped from the spec and recorded in the PR); filters date, customer, state, s138 only; ids `cheque_id, cheque_return_id, customer_lead_id`.

- [ ] **Step 1: Write the failing tests**

```go
func TestDiscountsWriteOffs_BothKindsInOneRegister(t *testing.T)
func TestDiscountsWriteOffs_PostedWriteOffIsOneRow(t *testing.T)
func TestChequeBounces_RepresentedChequeShowsEachBounce(t *testing.T) // two presentations bounced → two rows
func TestExplain_DiscountsWriteOffsEachSort(t *testing.T)
func TestExplain_ChequeBouncesEachSort(t *testing.T)
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(orders): discounts and write-offs register; cheque bounce register`.

---

### Task 9: Conformance, export, cross-checks and contract

**Files:** `cmd/api/orders_reports_e2e_test.go`, `internal/orders/adapters/reports_integration_test.go` (modify), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

- [ ] **Step 1: Write the failing tests**

```go
func TestOrdersReports_Conform(t *testing.T) // tablehttp/reporttest.Conform for every key in orderReportDefs over a seeded tenant (screen, every sort, export order)
func TestOrdersReports_AgreeWithTheGSTReads(t *testing.T) // pre-flight B F-S7: one month with an invoice, a cancellation note and a discounted line: sales-by-hsn totals = GSTR-1 HSN B2B + B2C totals (w1 Task 14); sales-by-party net per customer = the sales register's taxable net (w1 Task 12)
func TestE2E_OrdersReports_ExportCSVAndPDFAudited(t *testing.T) // sales-by-party csv and pdf: 200, one audit row each with the key and filters; a compared export has "(prev)" and "Change"
func TestE2E_OrdersReports_PermissionPerFamily(t *testing.T) // reports.sales.view opens sales-*, not outstanding-ageing; reports.compliance.view opens the drug register only
```

- [ ] **Step 2–4:** the heavy run once: `task test:arch`, `task test:int` (orders, crm), `task lint`, `task sqlc:check`.
- [ ] **Step 5: Commit** `test(orders): every report conforms and agrees with the GST reads; exports audited; permissions per family`.

---

### Task 10: Growth movers (top rising and falling products and territories)

**Files:** create `internal/orders/app/query/sales_movers.go` + test; modify `app/app.go`, `ports/reports_http.go` (one plain route, not a report def), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:**

- `SalesMoversHandler.Handle(ctx, SalesMoversQuery{TenantID; Period query.ReportPeriod; Dimension string /* product | territory */}) (Movers, error)`: runs Task 3's product statement (or Task 2's territory statement) for the period and for `tablehttp.ComparePeriod(p, ComparePreviousYear)`, company scope (the route is `reports.growth.view`, tenant.admin only), merges by key with go-1's merge, and answers the 5 largest positive `delta` (net) and the 5 most negative, ties by key ascending; a key in one window only counts (new or gone). `Movers{ Rising, Falling []Mover }`, `Mover{ Key, Label string; NetPaise, CompareNetPaise, DeltaPaise int64; DeltaBps *int64 }`.
- `GET /api/v1/orders/reports/sales-movers?dimension=product|territory&from&to` gated `reports.growth.view`, `RejectTenantScope`; `tablehttp.ParsePeriod`; unknown dimension → 400 `invalid_filter`; answer `{ dimension, from, to, compare_period, rising: [...], falling: [...] }` (no export: the growth page exports nothing). No `delta` sort and no `limit` on any report (go-1 Global Constraints; pre-flight A S11, B F-S19 as the controller ruled).

- [ ] **Step 1: Write the failing tests**

```go
func TestSalesMovers_TopFiveEachWayByDelta(t *testing.T)
func TestSalesMovers_NewAndGoneKeysCount(t *testing.T)
func TestSalesMovers_TiesByKey(t *testing.T)
func TestE2E_SalesMovers_OnlyGrowthPermission(t *testing.T) // a sales manager → 403
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(orders): growth movers by product and territory, computed in Go`.

---

## Self-review

- Spec coverage: §7 rows 1–12 (T2–T8), §5 contract (T2, T9), §8 growth movers (T10), §10 calls 4 (T4 vs T5), 13 (T7), 24 (T10).
- Parallel: T1 then T2; T3, T4, T5, T6, T7, T8 in parallel (distinct statements; migrations numbered as listed); T10 after T3; T9 last.

### Pre-flight amendments (scan B, 2026-12-17; scan A S11)

- F-B2 applied: `orders.sales_ledger_batches` (line × batch, with expiry, manufacturer and schedule); `sales-by-batch` and the Rule 65 register read it; no batch columns on the ledger (T1, T3, T7).
- F-S1 / F-B3 applied: defs are `tablehttp.ReportDef` registered by go-1's `RegisterReports`; keys in `ListSpecs()` (T2).
- F-S2 applied: grouped row shape and export shapes are go-1's (T2, Global Constraints).
- F-S5 applied: `state=active|cancelled`, partial index split, by-method `Subtotals` (T6).
- F-S6 applied: schedule and manufacturer snapshot at invoice issue as T1 Step 0; Rule 65 field list with manufacturer's name, implementer re-checks the current rule text (T1, T7).
- F-S7 applied: ledger tax copied, cross-check test (Global Constraints, T9).
- F-S8 applied: `cheque_returns` source; write-offs one row per approval request (T8).
- F-N2 applied: `LeadDirectory.Contacts`; `LeadSource.AssigneesOf` bound to `LeadOwnerHandler` (T2, T5).
- F-N7 applied: T1 rebases on plan 2's ledger inserts (author pair); stamps provisional.
- F-N8 applied: scheme valuation mode; per-company `404 report_not_available` (T4).
- Row 11 note applied: credit-note lines carry `line` (the invoice line position, `creditnote.Line.Line`, checked on main), used to copy dimensions.
- F-N12 applied in go-1 Task 3 (`TestDefaultRoleCatalog_ComplianceOnlyWithCompanyWideSight`).
- A-S11 / F-S19 (controller ruling): movers computed in Go (T10); no delta sort, no limit.
- Assumption to verify at T6: plan 2's received-index column order decides the keyset tie-breaker (stated in T6).

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Task 1 reads the drug schedule through the one inventory read shared with w3 plan 9 Task 9 (`product_prices.go` `DrugSchedule`), never a second query.
- Task 1: credit notes with goods returned (w1-purchase-stock Task 9 `lines[].returns[]`) write negative batch rows; whichever lands second adds `TestSalesLedger_ReturnedGoodsWriteNegativeBatchRows`.
- w3 plan 1 code review (I-2, I-4, M-3), 2026-12-17: a register's own spec is a function in `ports/listspecs.go`, never a package variable or a literal in `reports_defs.go`.

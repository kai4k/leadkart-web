# W4 reports and performance, Go 4: stock, purchase, dispatch and CRM reports Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Inventory, Purchase, Dispatch and CRM answer the remaining standard reports on the report contract v1: stock summary, stock as of a date (the valuation), near expiry, MSME outstanding, the dispatch register, the CRM funnel, lost reasons, lead ageing and calls by hour; and CRM gains the one drill-down list no slice has, the company calls list.

**Architecture:** Each module registers its reports with go-1 Task 6's `tablehttp.RegisterReports(mux, <module>ReportDefs, gates)` (`GET /api/v1/<module>/reports/<key>` and `/export`; one shared `tablehttp.ReportDef`, pre-flight B F-S1) and lists their specs in its `ports.ListSpecs()` (`tablehttp.ReportListSpecs`, so every key is a saved-view list key, F-B3); summaries through `tablehttp.WriteReportV1`, registers through `tablehttp.WriteRegister` (go-1), files through w1's `tablehttp.Run` with go-1's export shapes, PDF through the module's `ReportPDF` port (go-1 Task 4). Stock reports read the append-only ledger `inventory.stock_movements` directly (signed quantities, `quantity_on_hand_after` per row; `internal/inventory/domain/stockmovement/stockmovement.go:20-24`), no projection. CRM's funnel reads stage-reached timestamps the CRM aggregate now records on its own row. Every read keeps its module's row scope: Dispatch inside the orders lead scope (`internal/dispatch/app/query/list.go` `notesLeadFilter`), CRM inside the CRM lead scope (`internal/crm/ports/http.go` `resolveScope`); Inventory and Purchase are company-wide behind their read permissions.

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 + pgx/v5, goose, testify + go-cmp, testcontainers, pgtest.

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w4-reports-performance-design.md` §5, §7 rows 13–21, §5.3 (calls list), §10 calls 3, 6, 9, 19, 20.

**Repo:** `leadkart-go`, branch `feat/w4-module-reports` off `main` after go-1 (incl. Task 6) and apply credit plan 2 (its dispatch note columns `packed_at`, `withdrawn_at` and statuses, `20261215010010`) are merged. Lead ageing's "since last contact" needs w3's `crm_leads.last_contacted_at` (w3-lists-daily plan `2026-12-17-w3-lists-daily-3-crm-go.md` Task 1); w3's `listquery` and cursor v2 (`2026-12-17-w3-lists-daily-1-framework-go.md` Tasks 2–3) for the registers and the calls list. If w1-purchase-stock is on main, Task 1 buckets its movement types; if w3 plan 9 (merge leads) is on main, Tasks 5–6 exclude `merged`. Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md`.

## Global Constraints

- Report permissions (go-1 Task 3, w1 Task 5): Inventory reports `reports.stock.view|export`; MSME outstanding `reports.purchase.view|export` (w1's group); dispatch register `reports.dispatch.view|export`; CRM reports `reports.crm.view|export`; the calls list is not a report: `crm.leads.read` (the CRM closed set, `permission.go:122`, has no per-aggregate permission).
- Row scope never widened by a report permission (design §10 call 3). Dispatch: `notesLeadFilter(ctx, scope, leads, tenantID)` exactly as the notes list. CRM: `resolveScope` → `scopeAssignees`, the leads list's rule (own, team, all, unassigned pool). A member filter (`owner`, `logged_by`) outside the scope answers 404 `member_not_found`.
- Business days: Inventory and Purchase from their policy replicas (`migrations/20261123000003_inventory_policy_replica.sql`, `20261203010002_purchase_policy_replica.sql`); CRM and Dispatch have none, so each gains one read port `BusinessOffset{ OffsetMinutes(ctx, tenantID) (int, error) }` bound in a new `cmd/internal/bridges/business_offset.go` to `companysettingsquery.GetSettingsHandler` (`Policy.Expiry.BusinessDayUTCOffsetMinutes`, `internal/common/commercepolicy/policy.go:69`; ADR 0085, the `bank_account.go` pattern), read once per request (Task 4 creates the bridge, Task 5 reuses it). Periods parse only through `tablehttp.ParsePeriod` (`reportperiod.Period`), then `Period.Instants(offset)`, `expiry.BusinessDay`; FY halves for MSME from `reportperiod.FinancialYearOf` (w1-registers-exports Go Task 2; `common/indianfy` was deleted on main b03919a0, consolidation item 9).
- Summaries: complete rows, `LIMIT MaxReportRows+1` per window, w1's 422 `report_too_large` above; sorts are each def's `tablehttp.SummarySpec` (w3's `key:dir`). Registers: one `listquery.SortOption` per offered sort, its composite index, its `pgtest.SortGate` row, sort values in the OpenAPI enum (the operation carries `x-list-key: reports.<key>`) and the module's `ports.ListSpecs()` (w3); a register's spec is written in `ports/listspecs.go` as a function its def calls, never a package variable or a literal elsewhere (w3 plan 1 review I-4); its page keys are snake_case and among its own `Filters`.
- Plan gates (canon 1214e847): beside `pgtest.SeedTail`, `pgtest.ShippedStatement(...).PlanBoth`, exact index names asserted, no Seq Scan on a tenant table, no Sort over a multi-page set, gates run their own `ANALYZE`, no hints.
- Money in paise, rates in bps, quantities int64. No business record deleted; no write except the CRM stage timestamps (Task 5), which ride the existing stage-change write.
- Merged leads (w3 plan 9 stage `merged`) are never counted by a CRM report (pre-flight B F-S14): every CRM report statement has `stage <> 'merged'` once that stage exists (this plan adds it if w3 plan 9 is on main; otherwise w3 plan 9's "every leads statement" task covers these statements, named in both PRs).
- Migrations `migrations/20261225xxxxxx_*.sql` are working names; versions are assigned at merge, monotonic on main; `go tool sqlc generate`; `task sqlc:check` clean; every route in `api/openapi.yaml`; one `docs/BFF_API_CHANGES.md` section.
- Commits: Conventional Commits, `git add <paths>` only, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; verify-green before every commit; never `--no-verify`, amend or push.

## Review Focus

1. **Every movement type classified.** A ledger type without a stock-summary bucket would vanish from in / out and break opening + in − out + adjusted = closing. Test: Task 1 `TestStockBucket_EveryMovementTypeHasABucket` (iterates the catalogue; whichever of this plan and w1-purchase-stock merges second adds the other's types with this test, buckets as Task 1 states).
2. **Closing equals the batch's on hand.** For a period ending today, `closing` per batch equals `inventory.batches.quantity_on_hand`. Test: Task 1 `TestStockSummary_ClosingTodayEqualsOnHand`.
3. **MSME 45-day rule, micro and small only.** No agreed terms → 15 days; terms over 45 → 45; a medium supplier is not listed. Tests: Task 3 `TestMSMEDue_Cases`, `TestMSMEOutstanding_MicroAndSmallOnly`.
4. **A dispatch register row once across pages when two notes dispatch in the same second.** Test: Task 4 `TestDispatchRegister_KeysetIsStableOnTies`.
5. **A lead converted straight from `new`.** It counts as reached at every stage (monotone rule); a lost lead counts every stage up to the last it reached and is "lost here" at that stage. Tests: Task 5 `TestFunnel_ReachedIsMonotone`, `TestFunnel_LostLeadCountsTheStagesItReached`.
6. **Calls of a member outside the scope.** A Team Lead asking `logged_by=<a rep of another team>` gets 404, not an empty list. Test: Task 7 `TestE2E_Calls_OutOfScopeLoggerIs404`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                            | Responsibility                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `migrations/20261225000001_inventory_report_indexes.sql` (create)                                                                                                                                                                                                                                                               | Ledger period index with the summed columns      |
| `internal/inventory/domain/batch/stock_bucket.go` + test (create)                                                                                                                                                                                                                                                               | Movement type → stock-summary bucket             |
| `internal/inventory/app/query/{stock_reports.go,stock_reports_test.go}` (create: declares its own `StockReportReadModel` port, the per-file pattern of `batch.go` `BatchReadModel`); `app/app.go` (modify)                                                                                                                      | Stock summary, as-of, near expiry                |
| `internal/inventory/adapters/{stock_reports_pg.go,stock_reports_integration_test.go,stock_reports_explain_integration_test.go}`, `adapters/sql/stock_reports.sql` (create)                                                                                                                                                      | Statements and gates                             |
| `internal/inventory/ports/{reports_defs.go,reports_defs_test.go}` (create); `ports/http.go`, `ports/listspecs.go` (modify)                                                                                                                                                                                                      | Report defs through `RegisterReports`            |
| `internal/purchase/app/query/{msme.go,msme_test.go}`, `adapters/{msme_pg.go,msme_explain_integration_test.go}`, `adapters/sql/msme.sql` (create); `purchase/app/query/read_models.go`, w1's `ports/reports_http.go` (its defs) (modify)                                                                                         | MSME outstanding                                 |
| `migrations/20261225000002_dispatch_register_indexes.sql`; `internal/dispatch/app/query/{register.go,register_test.go}`, `adapters/{register_pg.go,register_explain_integration_test.go}`, `adapters/sql/register.sql`, `ports/{reports_defs.go,reports_defs_test.go}` (create); `ports/http.go`, `ports/listspecs.go` (modify) | Dispatch register                                |
| `migrations/20261225000003_crm_lead_stage_reached.sql`; `internal/crm/domain/crmlead/crmlead.go` (modify) + test; `adapters/sql/crm_leads.sql`, `adapters/crm_lead_repository_pg.go` (modify)                                                                                                                                   | Stage-reached timestamps                         |
| `migrations/20261225000004_crm_report_indexes.sql`; `internal/crm/app/query/{crm_reports.go,crm_reports_test.go}`, `adapters/{crm_reports_pg.go,crm_reports_explain_integration_test.go}`, `adapters/sql/crm_reports.sql`, `ports/{reports_defs.go,reports_defs_test.go}` (create)                                              | Funnel, lost reasons, lead ageing, calls by hour |
| `internal/crm/app/query/{calls.go,calls_test.go}`, `adapters/{calls_pg.go,calls_explain_integration_test.go}`, `adapters/sql/calls.sql`, `ports/calls_http.go` + test (create); `ports/http.go`, `ports/listspecs.go`, `ports/dto.go` (modify)                                                                                  | Company calls list                               |
| `cmd/api/module_reports_e2e_test.go` (create); `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` (modify)                                                                                                                                                                                                                           | Contract, scope, export, conformance             |

Order: Task 1 → Task 2 (same files); Task 3; Task 4 (creates the offset bridge) → Task 5 → 6 → 7; the inventory, purchase and dispatch/CRM lanes in parallel; Task 8 last.

---

### Task 1: Stock summary and stock as of a date (valuation)

**Files:**

- Create: `migrations/20261225000001_inventory_report_indexes.sql` (`CREATE INDEX idx_movements_tenant_occurred_report ON inventory.stock_movements (tenant_id, occurred_at, id) INCLUDE (batch_id, product_id, type, quantity)`; keep `idx_movements_tenant_occurred`: the ledger page reads it), `internal/inventory/domain/batch/stock_bucket.go` + test, `app/query/stock_reports.go` + test (with its `StockReportReadModel` port), `adapters/stock_reports_pg.go`, `adapters/sql/stock_reports.sql`, `adapters/stock_reports_explain_integration_test.go`, `ports/reports_defs.go` + test
- Modify: `internal/inventory/app/app.go` (`Queries.StockReports`), `ports/http.go` (`RegisterReports(mux, inventoryReportDefs, gates)`), `ports/listspecs.go`, the `cmd/api` inventory wiring

**Interfaces:**

```go
// domain/batch
type StockBucket string // BucketIn "in", BucketOut "out", BucketAdjusted "adjusted", BucketNone "none"
var stockBuckets = map[MovementType]StockBucket{ // config, no switch
	MovementInbound: BucketIn, MovementOutbound: BucketOut, MovementAdjustment: BucketAdjusted,
	MovementWriteOff: BucketOut, MovementReturnToMaker: BucketOut,
	MovementReservation: BucketNone, MovementRelease: BucketNone, // reserved units, not on hand
	MovementQuarantine: BucketNone, MovementReleaseQuarantine: BucketNone, // quarantined units stay on hand
	// w1-purchase-stock's types (pre-flight B F-S9), added by whichever plan merges second:
	// MovementPurchaseReversal ("purchase_reversal"): BucketOut; customer_return, customer_return_quarantine: BucketIn;
	// rebatch_out, rebatch_in: BucketAdjusted (net zero for a product under group=product). A count posting writes `adjustment` movements (purchase-stock T14): there is no `stock_count` movement type (it is a stock-request kind), so no entry (consolidation sweep)
}
func (t MovementType) Bucket() StockBucket // panics on a type absent from the map (the test makes that impossible)
func BucketTypes(b StockBucket) []MovementType // the SQL arrays: type = ANY($in_types)
```

- `stock-summary`: default rows **product** (pre-flight B F-S10: a distributor's batch grain would pass 5,000 rows; the catalogue entry opens grouped by product), batch rows when a product or manufacturer filter is set (`grain=batch`, or `group=batch` explicit); columns `product, batch_number (batch grain), expiry (batch grain), opening, in, out, adjusted, closing` in units, plus `opening_value_paise, closing_value_paise` at the batch's `purchase_price_paise` and `value_known` (flag: false when any batch in the row has a NULL `purchase_price_paise`, imported batches since `20261210010001`; unknown cost leaves the value cell empty and the batch out of the value totals, never 0); dimensions `manufacturer` (`coalesce(batches.manufacturer_name, products.manufacturer)`), `product`; filters product (multi), manufacturer (multi), schedule class (`drug_schedule_class_id`, multi), `with_movement` (default true: batches with no movement in the period and zero opening are left out); ids `product_id`, `batch_id` (batch grain); compare not offered. Valuation is "at current batch cost" (a rebatch re-weights the target's cost, w1-purchase-stock), the column label says so (pre-flight B F-N10). One statement per request: the period's movements summed per batch and bucket over `idx_movements_tenant_occurred_report` (`occurred_at >= $start AND occurred_at < $end`), and the opening per batch through `LEFT JOIN LATERAL (SELECT quantity_on_hand_after FROM inventory.stock_movements m WHERE m.batch_id = b.id AND m.occurred_at < $start ORDER BY occurred_at DESC, id DESC LIMIT 1)` over `idx_movements_batch_keyset`, the batches driven by their PK or the batch expiry index (`idx_batches_tenant_expiry` on today's main; w3 plan 5 Task B4 drops it for `idx_inventory_batches_tenant_expiry (tenant_id, expiry_date, id) WHERE expiry_date IS NOT NULL` + `idx_inventory_batches_tenant_undated`, so the gate names whichever is on `main` at merge and the second lander re-runs it; consolidation sweep); closing = opening + in + out + adjusted (out is negative in the ledger, shown positive); product rows sum their batches in Go.
- `stock-as-of` (its catalogue preset "Stock valuation" groups by manufacturer, design §7 row 18): `as_of` (one business day, default today; parsed by `tablehttp.ParsePeriod` with `from = to`, so `period_too_long` cannot arise); default rows product (batch rows under a product or manufacturer filter, as above) with on hand at the end of `as_of` (the same LATERAL probe with `occurred_at < end`), `value_cost_paise` (× `purchase_price_paise`), `value_mrp_paise` (× `mrp_paise`), `value_known`, `expiry` (batch grain); NULL costs as above; zero rows left out; dimensions `product`, `manufacturer`; filters product, manufacturer, expiry range; compare `previous_period` / `previous_year` allowed (the as-of day one day / one year earlier, `tablehttp.ComparePeriod` on the one-day period). A past as-of day is valued at today's batch cost (call 9; labelled).

- [ ] **Step 1: Write the failing tests**

```go
func TestStockBucket_EveryMovementTypeHasABucket(t *testing.T) // every value IsValid accepts has a bucket; BucketTypes partitions the catalogue
func TestStockSummary_OpeningPlusMovementsIsClosing(t *testing.T) // unit over a fake read model
func TestStockSummary_ClosingTodayEqualsOnHand(t *testing.T) // integration: receive 100, sell 30, adjust -2, write off 5, reserve 10 → closing 63 == batches.quantity_on_hand
func TestStockSummary_ReservationAndQuarantineDoNotMove(t *testing.T)
func TestStockSummary_OpeningIsTheLastRowBeforeTheStart(t *testing.T) // movements on 31 Mar and 1 Apr, period from 1 Apr (offset 330: the 31 Mar 23:00 IST row is the opening)
func TestStockSummary_DefaultGrainIsProduct(t *testing.T)            // 6,000 batches over 300 products → 300 rows, not report_too_large
func TestStockSummary_UnknownCostIsEmptyAndOutOfTotals(t *testing.T)
func TestStockAsOf_ValueAtCostAndMRP(t *testing.T)
func TestStockAsOf_CompareYearAgo(t *testing.T)
func TestExplain_StockSummaryMovementsUseTheReportIndex(t *testing.T) // 5 companies × 120 000 movements a year; [idx_movements_tenant_occurred_report] for the range, [idx_movements_batch_keyset] for the LATERAL, and the batches driver; no Seq Scan
func TestExplain_StockAsOfProbesEachBatch(t *testing.T) // batches by their driver index, the LATERAL on idx_movements_batch_keyset (Limit over an Index Scan)
func TestReportsHTTP_StockReportsNeedReportsStockView(t *testing.T)
```

- [ ] **Step 2: Run** `go test ./internal/inventory/... && go test -tags=integration -run 'Stock(Summary|AsOf)|Explain_Stock' ./internal/inventory/...` → FAIL.
- [ ] **Step 3: Implement.** The bucket arrays are passed from `BucketTypes`, never literal in SQL (a new type changes one map).
- [ ] **Step 4: Run** → PASS; `task sqlc:check`, `task test:arch`.
- [ ] **Step 5: Commit** `feat(inventory): stock summary and stock as of a date, read from the ledger`.

---

### Task 2: Near expiry

**Files:** `internal/inventory/app/query/stock_reports.go`, `adapters/sql/stock_reports.sql`, `adapters/stock_reports_pg.go`, `ports/reports_defs.go` + tests (modify)

**Interfaces:**

- `near-expiry`: rows batch with stock and `expiry_date <= business day + within_days` (filter `within_days` 0..365, default 90; `include_expired` default true); columns `product, batch_number, expiry, days_left` (negative when expired), `quantity, quarantined, value_cost_paise, value_mrp_paise, value_known`; dimensions `expiry_month`, `manufacturer`; filters product, manufacturer; sort default `days_left:asc`; ids `product_id, batch_id`.
- Index (pre-flight B F-S11): the read walks only batches that still hold units: the existing partial `idx_batches_tenant_expiry_stocked (tenant_id, expiry_date, id) WHERE quantity_on_hand - quantity_quarantined > 0` UNION ALL the existing partial `idx_batches_tenant_held` (`WHERE quantity_quarantined > 0`) restricted to batches with no free stock (so no batch twice), merged by `(expiry_date, id)` (Merge Append, no Sort); so `include_expired` never walks every expired empty batch since the start of time. No w1 Task 9 index (dropped; w3 plan 5 Task B4 owns the batch register and its `idx_inventory_batches_tenant_expiry`, not needed here). The gate asserts both partial index names.

- [ ] **Step 1: Write the failing tests**

```go
func TestNearExpiry_DaysLeftFromTheBusinessDay(t *testing.T)
func TestNearExpiry_ExpiredIncludedOnlyWhenAsked(t *testing.T)
func TestNearExpiry_HeldOnlyBatchListedOnce(t *testing.T)
func TestNearExpiry_GroupByExpiryMonthTotals(t *testing.T)
func TestExplain_NearExpiryWalksOnlyStockedBatches(t *testing.T) // [idx_batches_tenant_expiry_stocked, idx_batches_tenant_held], Merge Append, no Sort; 5 companies × 20 000 empty expired batches do not enter the plan's rows estimate
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(inventory): near-expiry report`.

---

### Task 3: MSME outstanding (Purchase)

**Files:** create `internal/purchase/app/query/msme.go` + test, `adapters/msme_pg.go`, `adapters/sql/msme.sql`, `adapters/msme_explain_integration_test.go`; modify w1's `internal/purchase/ports/reports_http.go` (its `purchaseReportDefs`, go-1 Task 6) (+ test), `app/app.go`, `app/query/read_models.go`

**Interfaces:**

```go
// app/query
const MSMEMaxDays = 45      // MSMED Act s.15: the agreed period may not exceed 45 days
const MSMENoAgreementDays = 15
func MSMEDue(billDate time.Time, termsDays int) time.Time // terms 0 → +15; terms > 45 → +45; else +terms
```

- `msme-outstanding`: rows one per open bill and opening payable (`purchase.bills` and `purchase.opening_payables` with `outstanding_paise > 0`) of a supplier whose `msme_category IN ('micro','small')` (pre-flight B F-S12: MSMED Act s.15–16 and Income-tax Act s.43B(h) cover micro and small enterprises only; medium is never listed); columns `supplier, msme_category, udyam (msme_udyam), bill_number, bill_date, agreed_due, msme_due, days_past_msme_due, outstanding_paise, disallowed_43bh_paise` (the outstanding when `msme_due` falls on or before the FY end of `as_of`: unpaid at the year end beyond the MSMED period); dimensions `supplier`, `msme_category`; filters supplier (multi), category (`micro`, `small`), `half` (`H1` Apr–Sep, `H2` Oct–Mar of an FY, from `reportperiod.FinancialYearOf` (w1-registers-exports Go Task 2; `indianfy` was deleted on main): the MSME Form 1 half-years, bills dated in it), `overdue_only`; `as_of` default today; sort default `days_past_msme_due:desc`; ids `supplier_id`, `bill_id` (opening payables carry `supplier_id` only). Terms come from the supplier's `payment_terms_days` (`migrations/20261130060001_purchase_init.sql:45`). Reads the payables partial indexes `idx_purchase_bills_payables` and `idx_purchase_opening_payables_payables`; suppliers by PK on the result's ids.

- [ ] **Step 1: Write the failing tests**

```go
func TestMSMEDue_Cases(t *testing.T) // terms 0 → 15 days; 30 → 30; 60 → 45; across 29 Feb
func TestMSMEOutstanding_MicroAndSmallOnly(t *testing.T) // a medium and an unregistered supplier's bills absent
func TestMSMEOutstanding_43BhAtTheFYEnd(t *testing.T) // bill 2027-02-20, terms 45 → msme due 2027-04-06: not disallowed for FY 2026-27; bill 2027-01-10 → due 2027-02-24: disallowed
func TestMSMEOutstanding_OpeningPayablesIncluded(t *testing.T)
func TestExplain_MSMEOutstandingUsesThePayablesIndexes(t *testing.T)
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(purchase): MSME outstanding (micro and small) with the 43B(h) year-end view`.

---

### Task 4: Dispatch register

**Files:** create `cmd/internal/bridges/business_offset.go` + test (binds Dispatch's and CRM's `BusinessOffset`), `migrations/20261225000002_dispatch_register_indexes.sql`, `internal/dispatch/app/query/register.go` + test, `adapters/register_pg.go`, `adapters/sql/register.sql`, `adapters/register_explain_integration_test.go`, `ports/reports_defs.go` + test; modify `ports/http.go`, `ports/listspecs.go` (w3), `app/app.go`, the `cmd/api` dispatch wiring

**Interfaces:**

- `dispatch-register` (register; `reports.dispatch.view`): one row per consignment note (`dispatch.consignment_notes`, with apply credit plan 2's `packed_at`, `withdrawn_at` and statuses) created in the period; columns `order_number` (Orders' `NumberReader`), `customer` and `city` (CRM's `ContactReader`), `carrier, docket, boxes, weight_grams, packed_at` (the note's `packed_at`: a re-pack moves it; pre-flight B F-S13), `dispatched_at, delivered_at, days_in_transit` (delivered − dispatched, business days), `late` (delivered after `expected_delivery_at`, or still not delivered past it; never for `withdrawn`), `status`; filters date range (`created_at`), carrier (multi, exact text), status (multi, all eight statuses of the note including `dispatching`, `dispatch_failed`, `withdrawn`), `late_only`; withdrawn notes are listed and left out of the totals and of `late`; ids `order_id, customer_lead_id`.
- Sorts (`listquery.SortOption`, w3): `created:desc` (default), `created:asc`, `dispatched:desc` (`coalesce(dispatched_at,'-infinity')`); the created sorts reuse the existing `idx_cn_tenant_created_keyset` and, scoped, `idx_cn_tenant_lead_created`; the migration adds only the dispatched-sort pair `(tenant_id, coalesce(dispatched_at,'-infinity') DESC, id DESC)` and its scoped twin `(tenant_id, customer_lead_id, coalesce(dispatched_at,'-infinity') DESC, id DESC)`; scoped reads through `LeadFilter.IDs` (`= ANY`), each in the `pgtest.SortGate` table.
- Totals over the filtered set (one aggregate statement): notes, boxes, weight, late count (withdrawn excluded).

- [ ] **Step 1: Write the failing tests**

```go
func TestBusinessOffset_ReadsTheSettingsOffset(t *testing.T) // bridges: a stored policy with 330 → 330; no stored policy → the commercepolicy default
func TestDispatchRegister_DaysInTransitInBusinessDays(t *testing.T)
func TestDispatchRegister_LateWhenPastExpectedAndNotDelivered(t *testing.T)
func TestDispatchRegister_PackedIsTheNotesPackedAtAfterARepack(t *testing.T)
func TestDispatchRegister_WithdrawnListedNotTotalledNeverLate(t *testing.T)
func TestDispatchRegister_KeysetIsStableOnTies(t *testing.T) // 3 pages over equal created_at
func TestDispatchRegister_RepSeesOwnCustomersOnly(t *testing.T) // orders scope through notesLeadFilter
func TestSortGate_DispatchRegister(t *testing.T) // every offered sort, company and scoped, its index, no Sort node
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(dispatch): dispatch register`.

---

### Task 5: Stage-reached timestamps and the CRM funnel

**Files:**

- Create: `migrations/20261225000003_crm_lead_stage_reached.sql` (`crm.crm_leads` + `contacted_at`, `interested_at`, `negotiation_at timestamptz NULL`; pre-launch, no backfill), `internal/crm/app/query/crm_reports.go` + test, `adapters/crm_reports_pg.go`, `adapters/sql/crm_reports.sql`, `adapters/crm_reports_explain_integration_test.go`, `ports/reports_defs.go` + test
- Modify: `internal/crm/domain/crmlead/crmlead.go` (`ChangeStage` sets the reached time of the new stage once, never moves it; `UnmarshalFromDB` carries them), its test, `adapters/sql/crm_leads.sql` (`UpdateCrmLead` writes them; rebased on w3 plan 3's edits to the same statement), `adapters/crm_lead_repository_pg.go`, `ports/http.go`, `ports/dto.go` (lead DTO `stage_reached {contacted_at, interested_at, negotiation_at}`)

**Interfaces:**

```go
// domain/crmlead
func (l *CrmLead) StageReachedAt(s Stage) (time.Time, bool) // new: created_at; contacted / interested / negotiation: the column; converted: converted_at; lost: lost_at
```

- `funnel` (`reports.crm.view`): leads created in the period, inside the CRM lead scope, `stage <> 'merged'`, and not created already converted by an import (`source_key` set and `converted_at <= created_at`: imported customers are not pipeline); rows the stages in order `new, contacted, interested, negotiation, converted`; columns `reached` (pre-flight B F-S15, monotone: a lead has reached a stage when it has a timestamp for that stage **or any later stage**, so a lead converted from `new` counts at every stage and no stage-to-stage rate passes 100 %), `to_next_bps` (ratio: next stage's reached / this stage's reached), `median_days_to_next` (`percentile_cont(0.5)` over reached→next reached where both timestamps exist, in business days), `lost_here` (a lost lead is lost at the last stage it reached); dimensions `source` (`source_purchase_id IS NOT NULL` → purchased, `source_key` set → import, else manual: the rule of design §7 row 23), `rep` (current assignee), `state`, `district`, `business_type`; filters created range (the period), source, rep (multi, page state on the web), state; compare allowed.
- Index: `(tenant_id, created_at)` exists or w3 Task 3 adds `idx_crm_leads_tenant_created_id`; the gate names whichever the PR finds; scoped reads use the assignee twins.

- [ ] **Step 1: Write the failing tests**

```go
func TestChangeStage_RecordsReachedOnceAndKeepsIt(t *testing.T) // domain: contacted at t1; a replayed same-stage change at t2 keeps t1
func TestUnmarshalFromDB_CarriesStageReached(t *testing.T)
func TestFunnel_ReachedIsMonotone(t *testing.T)                // converted from new → reached 1 at every stage; to_next ≤ 10000 everywhere
func TestFunnel_LostLeadCountsTheStagesItReached(t *testing.T) // lost at interested: reached new, contacted, interested; lost_here at interested
func TestFunnel_ImportedConvertedLeadsLeftOut(t *testing.T)
func TestFunnel_MergedLeadsLeftOut(t *testing.T)               // only when stage merged exists (w3 plan 9); else t.Skip naming it
func TestFunnel_ToNextIsARatioOfTotals(t *testing.T) // group by rep: total to_next is Σnext/Σthis, not a mean
func TestFunnel_ScopeIsTheLeadScope(t *testing.T) // a rep's funnel counts their leads only
func TestExplain_FunnelUsesTheCreatedIndex(t *testing.T)
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(crm): stage-reached times on the lead; funnel report`.

---

### Task 6: Lost reasons, lead ageing, calls by hour

**Files:** `migrations/20261225000004_crm_report_indexes.sql` (`crm.crm_leads (tenant_id, lost_at) INCLUDE (lost_reason, lost_by_membership_id) WHERE lost_at IS NOT NULL`; `crm.call_logs (tenant_id, logged_at DESC, id DESC) INCLUDE (outcome, logged_by_membership_id)`: serves calls by hour and the calls list's company keyset; pre-flight B F-S16); `internal/crm/app/query/crm_reports.go`, `adapters/sql/crm_reports.sql`, `adapters/crm_reports_pg.go`, `ports/reports_defs.go` + tests (modify)

**Interfaces:**

- `lost-reasons`: leads lost in the period (`stage <> 'merged'`); rows the normalised reason (`lower(btrim(lost_reason))`, empty → "No reason given") until w3 plan 9 Task 2 (coded lost reasons, `lost_reason_code`) is on `main`; whichever of the two lands second groups rows by `lost_reason_code` (labels from plan 9's closed set `price, competitor, no_requirement, not_reachable, wrong_contact, credit_terms, product_not_available, duplicate, other`; null → "No reason given"), adds the code to this task's index INCLUDE, and names it in its PR (consolidation item 2); columns `leads, share_bps, median_days_to_lose` (created → lost); dimensions `rep` (who recorded it, `lost_by_membership_id`), `source`; compare allowed.
- `lead-ageing`: open leads (`stage NOT IN ('converted','lost','merged')`) as of today inside the lead scope; rows the age bucket `0-7`, `8-30`, `31-90`, `90+`; `basis` filter `created` (default) or `last_contact` (`coalesce(last_contacted_at, created_at)`, w3 Task 1; the filter answers 400 `invalid_filter` until that column exists, the step records which); columns `open_leads, hot, never_called` (`last_contacted_at IS NULL`); dimensions `rep`, `stage`; filters rep, stage, temperature, source; no compare.
- `calls-by-hour`: calls logged in the period inside the scope (Task 7's rule: the logger is in the scope's members); rows `weekday × hour` in the company's business time (`extract` over `logged_at AT TIME ZONE` the policy offset as a fixed `interval`, never a named zone); columns `calls, connected` (`activity` connected set: `connected, interested, not_interested, callback_requested, converted`, kept as a CRM constant beside `calllog.Outcome` and asserted equal to analytics' set by a test in `internal/architecture`), `connected_bps`; filters rep (multi), outcome (multi); no dimension (the grid is the shape). A grid cell has no drill (the calls list has no weekday / hour filter and one indexed walk cannot serve a 1-in-168 residual); the row and column totals carry `ids` for the calls list `{from, to}` drill (pre-flight B F-S17).

- [ ] **Step 1: Write the failing tests**

```go
func TestLostReasons_NormalisesText(t *testing.T) // "Price ", "price" → one row
func TestLeadAgeing_Buckets(t *testing.T)
func TestLeadAgeing_LastContactBasis(t *testing.T)
func TestCallsByHour_UsesTheBusinessOffset(t *testing.T) // 2026-12-01T03:45Z with offset 330 → Tuesday 09
func TestArch_ConnectedOutcomesAgreeAcrossCRMAndAnalytics(t *testing.T)
func TestExplain_LostReasonsUsesThePartialIndex(t *testing.T)   // index-only on lost_by_membership_id under group=rep
func TestExplain_CallsByHourUsesTheLoggedIndex(t *testing.T)
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(crm): lost reasons, lead ageing and calls by hour`.

---

### Task 7: The company calls list (drill-down target)

**Files:** create `internal/crm/app/query/calls.go` + test, `adapters/calls_pg.go`, `adapters/sql/calls.sql`, `adapters/calls_explain_integration_test.go`, `ports/calls_http.go` + test; modify `ports/http.go`, `ports/listspecs.go` (`crm.calls`), `ports/dto.go`, `api/openapi.yaml`

**Interfaces:**

- `GET /api/v1/crm/calls?from&to[&logged_by=<id>…][&outcome=…][&lead_id=][&sort=logged:desc|logged:asc][&cursor][&limit]` (`crm.leads.read`): calls whose `logged_by_membership_id` is in the caller's CRM scope members (`Scope.Members()`; unrestricted = company); `logged_by` outside → 404 `member_not_found`; answer `{items: [{id, lead_id, lead_name, outcome, notes, logged_by_membership_id, logged_by_name, logged_at}], has_more, next_cursor}`; names through the existing lead directory and the people bridge; cursor v2 (w3) over `(logged_at, id)`. A call on a lead outside the caller's CRM lead scope still lists (the logger is in scope; design §10 call 20) and its lead name shows; opening that lead answers 404 as any out-of-scope lead.
- Indexes: the existing `idx_call_logs_tenant_logger_logged (tenant_id, logged_by_membership_id, logged_at DESC, id DESC)` for the scoped and `logged_by` reads (one LATERAL per member, w3's scoped pattern), Task 6's `(tenant_id, logged_at DESC, id DESC)` index for the company read (both directions seek); `pgtest.SortGate` rows for both sorts × company / scoped.

- [ ] **Step 1: Write the failing tests**

```go
func TestCalls_ScopeIsTheLoggerInScope(t *testing.T)
func TestCalls_FiltersOutcomeAndLead(t *testing.T)
func TestSortGate_Calls(t *testing.T)
func TestE2E_Calls_OutOfScopeLoggerIs404(t *testing.T)
func TestRouteSpec_CallsListed(t *testing.T) // the route-spec test lists the new route with its permission
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(crm): company calls list for report drill-down`.

---

### Task 8: Conformance, export and contract

**Files:** create `cmd/api/module_reports_e2e_test.go`; modify `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

- [ ] **Step 1: Write the failing tests**

```go
func TestModuleReports_Conform(t *testing.T) // tablehttp/reporttest.Conform for every def of inventoryReportDefs, the purchase msme def, dispatchReportDefs, crmReportDefs
func TestModuleReports_KeysAreListSpecs(t *testing.T) // every key in its module's ListSpecs()
func TestE2E_ModuleReports_ExportAudited(t *testing.T) // stock-summary xlsx and dispatch-register csv: one api.export audit row each with key and filters
func TestE2E_ModuleReports_PermissionPerGroup(t *testing.T) // reports.stock.view opens the stock keys only; reports.crm.view the CRM keys only
```

- [ ] **Step 2–4:** the heavy run once: `task test:arch`, `task test:int` (inventory, purchase, dispatch, crm), `task lint`, `task sqlc:check`.
- [ ] **Step 5: Commit** `test(reports): module reports conform; exports audited; permissions per group`.

---

## Self-review

- Spec coverage: §7 rows 13–16 (T5, T6), 17–18 (T1), 19 (T2), 20 (T3), 21 (T4); §5.3 calls list (T7); §10 calls 9 (T1 batch cost), 19 (T1 ledger, no projection), 20 (T7 calls scope).
- Names: `tablehttp.ReportDef` / `RegisterReports` / `ReportListSpecs` / `WriteReportV1` / `WriteRegister` / `reporttest.Conform` (go-1), `reports.<group>.view|export` (go-1 Task 3, w1 Task 5), `listquery.SortOption`, cursor v2, `pgtest.SortGate`, `ports.ListSpecs()` (w3), `notesLeadFilter`, `resolveScope`, `UnmarshalFromDB`, `idx_movements_batch_keyset`, `idx_batches_tenant_expiry_stocked`, `idx_batches_tenant_held`, `idx_cn_tenant_created_keyset`, `idx_cn_tenant_lead_created`, `idx_call_logs_tenant_logger_logged`, `idx_purchase_bills_payables`, `idx_purchase_opening_payables_payables`, `msme_udyam` (read in the code or plan 2).
- Parallel: T1 → T2 (inventory); T3 (purchase); T4 → T5 → T6 → T7 (dispatch, then crm: the offset bridge); three lanes; T8 last.

### Pre-flight amendments (scan B, 2026-12-17)

- F-S1 / F-B3 applied: every module registers through `tablehttp.RegisterReports` and lists keys in `ListSpecs()`.
- F-S9 applied: buckets for w1-purchase-stock's types, owned by whichever plan merges second (T1, Review Focus 1).
- F-S10 applied: product grain by default, batch grain under a filter, NULL costs empty and out of totals with `value_known`, manufacturer coalesce stated, batches driver in the gate (T1).
- F-S11 applied, with a cheaper index choice: no w1 Task 9 index; near expiry walks the existing partial `idx_batches_tenant_expiry_stocked` + `idx_batches_tenant_held` (F-S11's partial-index suggestion, already on main) instead of w3 B4's whole-history index. Counter on the index name only: B4's index walks every expired empty batch, which F-S11 itself flags; the existing partial pair does not. Cost if wrong: none for correctness; if the Merge Append plan fails the gate, fall back to B4's index with a `quantity_on_hand > 0` residual and record it.
- F-S12 applied: micro and small only (T3).
- F-S13 applied: `packed_at`, eight statuses, withdrawn handling, reuse the existing indexes (T4).
- F-S14 applied: `merged` excluded (Global Constraints, T5, T6).
- F-S15 applied: monotone reached, lost at the last reached stage, imported converted leads out, `UnmarshalFromDB` (T5).
- F-S16 applied: `(tenant_id, logged_at DESC, id DESC)` calls index; lost-reasons INCLUDE `lost_by_membership_id` (T6, T7).
- F-S17 (Go half) applied: calls-by-hour cells carry no drill; totals drill to calls `{from, to}` (T6).
- F-N10 applied: "at current batch cost" label (T1). Row 30 note applied (T7). `read_models.go` path fixed to the per-file port pattern (T1). `msme_udyam` named (T3). Stamps provisional.

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Lost reasons (item 2): symmetric with w3 plan 9 Task 2; the second lander switches to `lost_reason_code` and adds it to the index INCLUDE.
- Stock buckets (item 8): symmetric with w1-purchase-stock movement types; the phantom `stock_count` type is removed (a count posts `adjustment`).
- Stock summary index: w3 plan 5 B4 drops `idx_batches_tenant_expiry` for `idx_inventory_batches_tenant_expiry` / `_undated`; the gate names whichever is on main.
- MSME halves use `reportperiod.FinancialYearOf` (indianfy deleted).
- w3 plan 1 code review (I-2, I-4, M-3), 2026-12-17: register specs in `ports/listspecs.go` as functions; `x-list-key: reports.<key>` on each operation with a `sort`; page keys among the spec's own `Filters`.

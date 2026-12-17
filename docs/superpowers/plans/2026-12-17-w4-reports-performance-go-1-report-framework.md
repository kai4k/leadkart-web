# W4 reports and performance, Go 1: report framework v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every report can group by one dimension, compare with the previous period or year, sort by any offered column (screen, export and PDF, one comparator), carry the record ids a drill-down needs, page a register by keyset, and export as CSV, Excel or PDF through one registration that owns the gates and the audit; every report key is a saved-view list key; the `reports.*` groups wave 4 needs exist and are seeded; a conformance harness proves each report keeps the contract.

**Architecture:** Extends w1-registers-exports' kernel leaf `internal/common/reportperiod` (`Period`, `Parse`, `Instants`, `ReturnPeriod`, `MaxPeriodDays`, `MaxReportRows`) and ports-only kernel `internal/common/tablehttp` (`ColumnMeta`, `Column[T]`, `Cell`, `CheckColumns`, `ParsePeriod`, `Refusal`, `ReportMeta`, `WriteReport`, `Exporter`, `Export[T]`, `Run`, `Probe`, `Walk`, `Outcome`, `Note`, `ParseFormat`; plan `2026-12-17-w1-registers-exports-go.md` Tasks 2–3) with a v1 writer beside v0: `WriteReportV1` for summaries (complete rows, ≤ `reportperiod.MaxReportRows`, merged with a compare window, sorted, totalled, ids per row) and `WriteRegister` for one-row-per-document reports paged by the w3 cursor v2 (`listquery`, plan `2026-12-17-w3-lists-daily-1-framework-go.md` Tasks 2–3, 6). Sorts use w3's grammar only (`key:dir`, `listquery.ListSpec.ParseSort`): each report builds a `listquery.ListSpec` whose `Key` is `reports.<key>`, which is also its saved-view list key. One `tablehttp.ReportDef` + `RegisterReports` registers every report route pair of every module (gates, tenant-scope and impersonation refusal, export audit) and feeds the module's `ports.ListSpecs()`. PDF: `Export[T]` gains `PDF ReportPDF`; the documents module (w1-documents) answers a `RenderReportHandler` query that renders without archiving; each reporting module binds the port in `cmd/internal/bridges` (ADR 0085).

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 + pgx/v5, testify + go-cmp, testcontainers (`//go:build integration`, pgtest).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w4-reports-performance-design.md` §5 (contract v1, catalogue, permissions, saved views), §10 calls 3, 6, 7, 8, 10, 11.

**Repo:** `leadkart-go`, branch `feat/w4-report-framework` off `main` after w1-registers-exports Tasks 1–6 and w3-lists-daily plan 1 (incl. Task 6, `ListSpecs()` and `cmd/internal/listregistry`) are merged; Task 4 also after w1-documents Go Tasks 4 and 11 (`render.Kit` with `OrientationLandscape` and `a4-landscape.css`, `app.PDFRenderer`, `query.RenderUnarchivedHandler`). Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md`; invoke tdl-discipline before touching `domain/ app/ ports/ adapters/`.

**Merge order with w1-registers-exports (consolidation item 3, written in both plans):** w1-registers-exports Go lane F (Tasks 1–6) merges first; this plan amends w1's `tablehttp`, `reportperiod`-consuming writers and `authn` export audit in place (additive: `Export[T].PDF`, `FormatPDF`, the `CheckColumns` ratio rule, `pdf` in the refused-export allow-list, v1 members). Task 6 moves into `[]tablehttp.ReportDef` only the w1 report routes already on `main` when it merges (sales register, GSTR-1, GSTR-3B, purchase register, purchase lines, ITC summary, whichever have landed; the golden test covers exactly those); a w1 report task merging after Task 6 registers through `ReportDef` itself (w1-registers-exports-go header). w1's lanes O, C and P rebase over this plan; this plan renames none of w1's names.

**Order:** first of the W4 Go plans; go-3, go-4 and go-2 Task 14 use it. Tasks 1 → 2 → 6 → 5 in order; Tasks 3 and 4 beside Task 2.

## Global Constraints

- Extend, never fork: v0's envelope (`key, title, period {from,to}, generated_at, columns [{key,label,kind,total,priority}], rows, totals, row_count, has_more`), kinds (`text | date | money | quantity | rate | flag`), refusals (`invalid_period`, `period_too_long`, `report_too_large`, `invalid_format`) and limits (`reportperiod.MaxPeriodDays = 366`, `reportperiod.MaxReportRows = 5_000`, `tablehttp.MaxExportRows = 100_000`, `ExportPageSize = 200`) are w1's and stay byte-identical for a report that asks for nothing new. v1 only adds members. Periods are parsed only by `tablehttp.ParsePeriod` (one refusal family for every report, scorecard and growth read).
- v1 adds to the envelope: `dimensions [{key,label}]`, `group`, `sort {key, dir}` (w3's `listquery.Sort`, wire `key:dir`), `compare_period {from,to}`, `compare_totals`, per column `sortable` (bool), `ratio {num, den}` (a `rate` column whose total is recomputed), `compare` (bool); per row `key`, `ids {name: id}` (names: `customer_lead_id, product_id, batch_id, membership_id, invoice_id, order_id, receipt_id, cheque_id, cheque_return_id, quotation_id, consignment_note_id, supplier_id, bill_id, lead_id, approval_request_id, call_id`), `compare {col: value}`, `delta {col: int}`, `delta_bps {col: int|null}`; registers set `has_more`, `next_cursor` and optional `subtotals [{dimension, key, label, totals}]`.
- Sort grammar: w3's only. Each report's offered sorts are a `listquery.ListSpec` (`Key: "reports.<key>"`, `Route: "GET <path>"`, `Sorts`), built for summaries by `SummarySpec` from the sortable columns, so `invalid_sort` (with w3's detail listing the offered values) and `sort_not_offered` are listquery's codes, and w3's `TestListSpecs_MatchOpenAPISortEnums` ties every report's `sort` enum to its spec. No `delta:` sort and no `limit` on summaries: anything that needs "top N by change" is computed in Go by its own read (go-3 Task 10 movers).
- New refusals (400, RFC 9457 `error`, `errors[<param>]`): `invalid_group`, `invalid_compare`, `compare_not_supported`. A summary over `reportperiod.MaxReportRows` rows in either window answers w1's `422 report_too_large` with `max_rows`.
- Compare windows (exact): `previous_period` = the same number of days ending the day before `from`; `previous_year` = the same dates one year earlier, 29 Feb → 28 Feb. The compare window itself obeys `MaxPeriodDays`.
- Totals over all rows; a `ratio` column's total = `Σnum / Σden` in basis points, null on a zero denominator. `delta = cur − compare`; `delta_bps = delta × 10000 / compare`, null when compare is 0. Sorting (the one comparator; web-1 mirrors it as `compareReportRows`): stable, by the column's value then `key` ascending; empties last in both directions; text lower-cased and compared by code point (no locale, no natural order).
- Grouped rows: under `group=<d>` one row per value of `d`; the first column is the dimension's label column, the row `key` is the dimension value (an id, or the text value for a text dimension).
- Export shapes (one for every report): a summary exports `SortedRows` (≤ 5,000) through `tablehttp.Run`; a compared export adds "<label> (prev)" and "Change" after every `compare` column, in CSV, XLSX and PDF; a register's export walks its keyset through `tablehttp.Run` (`ExportPageSize`, `MaxExportRows`, `422 export_too_large`), never the 5,000 screen cap. Subtotals are written after the rows as labelled rows in XLSX and PDF, never in CSV.
- Permissions: w1's family shape exactly (`type reportsGroupPermissions struct{ View, Export string }`, names `reports.<group>.view` / `.export`); this plan adds groups, never renames w1's.
- PDF is an export: same route (`/export?format=pdf`), same gates (read + export permission, `RejectTenantScope`, `ImpersonationRefused`), same `authn.NoteExport` audit as csv / xlsx; reports PDFs are rendered, not archived (design §10 call 8).
- Every route in `api/openapi.yaml`; `docs/BFF_API_CHANGES.md` one section "Report contract v1".
- Migration versions and ADR numbers are assigned at merge, monotonic on main (this plan adds no migration and no ADR: w1's ADR-EXPORT is amended by one paragraph "Report contract v1").
- Commits: Conventional Commits, `git add <paths>` only, message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; verify-green before every commit; never `--no-verify`, amend or push.

## Review Focus

1. **Compare windows across month ends and leap years.** `previous_year` of 2028-02-29..2028-03-31 is 2027-02-28..2027-03-31; `previous_period` of a 31-day month is the 31 days before. Test: Task 1 `TestComparePeriod_Cases`.
2. **A ratio column's total.** Connected % over 3 reps is Σconnected / Σcalls, not the mean of the percentages. Test: Task 1 `TestWriteReportV1_RatioTotalIsRecomputed`.
3. **A key present in one window only.** A customer with sales only last year shows 0, compare > 0, delta negative, `delta_bps` −10000; a new customer's `delta_bps` is null. Test: Task 1 `TestWriteReportV1_KeyInOneWindowOnly`.
4. **A v0 report untouched by v1.** A report that sends no v1 parameters answers byte-identical JSON to v0's `WriteReport`. Test: Task 1 `TestWriteReportV1_NoParamsEqualsV0`.
5. **An unknown or non-sortable column in `sort`.** 400 `invalid_sort` (listquery's, detail lists the offered values), never a silent default. Test: Task 1 `TestParseReportParams_RefusesUnknownOrUnsortable`.
6. **The gate order on every report route.** `/export` is `RejectTenantScope` → `ImpersonationRefused` → view → export → handler, and every route pair is audited; one registration for every module. Test: Task 6 `TestRegisterReports_GatesInOrder`, `TestRegisterReports_EveryExportIsAudited`.
7. **A report key saved as a view.** `reports.sales-by-party` is a list key Identity accepts. Test: Task 6 `TestReportListSpecs_AreSavedViewKeys`.

---

## File Structure

| Path                                                                                                                                                                                                                                                | Responsibility                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `internal/common/tablehttp/{report_v1.go,compare.go,register.go,export_v1.go,reportdef.go}` + `report_v1_test.go`, `compare_test.go`, `register_test.go`, `export_v1_test.go`, `reportdef_test.go` (create)                                         | v1 params, compare, merge, sort, ratio totals, ids; the register page writer; v1 export shapes; one report registration |
| `internal/common/tablehttp/{column.go,export.go,format.go}` (modify, w1's files)                                                                                                                                                                    | `ColumnMeta` gains v1 members; `CheckColumns` ratio rule; `Export[T].PDF`, `FormatPDF`                                  |
| `internal/common/tablehttp/reporttest/conform.go` + `conform_test.go` (create)                                                                                                                                                                      | Conformance harness every report test calls                                                                             |
| `internal/identity/ports/authn/export_audit.go` + test (modify, w1's)                                                                                                                                                                               | A refused export records `pdf` as a format                                                                              |
| `internal/identity/domain/permission/{permission.go,implication.go}` + tests; `internal/identity/app/seed/role_catalog.go` + test (modify)                                                                                                          | The wave 4 report groups and `analytics.activity_targets.manage`                                                        |
| `internal/documents/app/query/render_report.go` + test, `internal/documents/templates/report.gohtml` (create, in w1-documents' module layout; `a4-landscape.css` is w1-documents Go Task 4's); `cmd/internal/bridges/report_pdf.go` + test (create) | PDF through the documents module, rendered, not archived                                                                |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, the ADR-EXPORT file (modify)                                                                                                                                                                         | Contract v1                                                                                                             |

---

### Task 1: Report v1 parameters, compare, merge, sort, totals

**Files:**

- Create: `internal/common/tablehttp/report_v1.go`, `compare.go`, `report_v1_test.go`, `compare_test.go`
- Modify: `internal/common/tablehttp/column.go` (`ColumnMeta` gains `Sortable bool`, `Ratio *Ratio`, `Compare bool`, serialised as `sortable`, `ratio`, `compare` only when set; `CheckColumns` allows `Total` on a `rate` column only when `Ratio` is set, refuses `Ratio` on a non-`rate` column and a ratio naming an unknown or non-`Total` column)

**Interfaces:**

- Produces (go-2, go-3, go-4):

```go
type Dimension struct{ Key, Label string }
type CompareMode string // CompareNone "", ComparePreviousPeriod "previous_period", ComparePreviousYear "previous_year"
type Ratio struct{ Num, Den string }                       // column keys
type ReportOptions struct {
	Dimensions []Dimension
	Compare    bool
	Spec       listquery.ListSpec // Key "reports.<key>", Route, Sorts (the first is the default), Filters, PageKeys
}
type ReportParams struct{ Group string; Compare CompareMode; Sort listquery.Sort }
// SummarySpec offers every Sortable column: money/quantity/rate as "<k>:desc" then "<k>:asc", text/date as "<k>:asc" then "<k>:desc";
// the default (first) is defaultSort. Filters are the report's query keys; pageKeys are the member keys a saved view may store, snake_case, and each must be one of filters (w3 registry rule; no closed set).
func SummarySpec[T any](key, path string, cols []Column[T], defaultSort listquery.Sort, filters, pageKeys []string) listquery.ListSpec
// SummarySpec is the one ListSpec builder outside a module's ports/listspecs.go: its result reaches the registry only through the module's ListSpecs() (ReportListSpecs); if w3's arch scan refuses ListSpec literals outside ports/listspecs.go (plan 1 review I-4), this package is the exemption it names (follow-up to w3 plan 1).
func ParseReportParams(q url.Values, o ReportOptions) (ReportParams, *Refusal) // sort via o.Spec.ParseSort; listquery errors mapped to 400 with errors["sort"]
func ComparePeriod(p reportperiod.Period, m CompareMode) (reportperiod.Period, bool)
type RowIDs map[string]string
type ReportV1[T any] struct {
	Meta    ReportMeta
	Columns []Column[T]
	Options ReportOptions
	Params  ReportParams
	Rows    []T          // the current window, complete
	Prev    []T          // the compare window, complete (nil when not compared)
	Key     func(T) string
	IDs     func(T) RowIDs // may be nil
	Ref     func(T) *Ref   // v0's, may be nil
}
func WriteReportV1[T any](w http.ResponseWriter, r ReportV1[T]) // caps, merge, sort, totals, compare totals, envelope
func SortedRows[T any](r ReportV1[T]) []T                       // the same order, for the exporter
```

- [ ] **Step 1: Write the failing tests**

```go
func TestComparePeriod_Cases(t *testing.T) // 2026-12-01..31 → prev period 2026-10-31..11-30, prev year 2025-12-01..31; 2028-02-29..03-31 → prev year 2027-02-28..03-31; one day 2026-04-01 → 2026-03-31; CompareNone → ok false
func TestCheckColumns_RateTotalOnlyWithRatio(t *testing.T)            // rate+Total without Ratio refused; with Ratio{Num,Den} over two Total columns ok; Ratio on money refused
func TestSummarySpec_OffersSortableColumnsBothWays(t *testing.T)      // order and default as documented; Key "reports.sales-by-party"
func TestParseReportParams_EmptyIsDefaults(t *testing.T)
func TestParseReportParams_RefusesUnknownGroup(t *testing.T)            // invalid_group, errors["group"]
func TestParseReportParams_CompareOnAReportWithoutIt(t *testing.T)      // compare_not_supported
func TestParseReportParams_RefusesUnknownOrUnsortable(t *testing.T)     // invalid_sort, errors["sort"], detail = the offered values in spec order
func TestParseReportParams_SortGrammarIsListquerys(t *testing.T)        // "net:desc"; bare "net" → the key's first offered direction; "net:sideways" refused; "delta:net" refused
func TestWriteReportV1_NoParamsEqualsV0(t *testing.T)                   // same JSON as WriteReport for the same rows (generated_at fixed)
func TestWriteReportV1_KeyInOneWindowOnly(t *testing.T)
func TestWriteReportV1_RatioTotalIsRecomputed(t *testing.T)             // (10,5),(90,9) → 1400 bps
func TestWriteReportV1_SortsByColumnThenKey(t *testing.T)               // equal values by key asc; empties last asc and desc; "item 10" before "item 9" (code point); "B" and "a" lower-cased
func TestWriteReportV1_CapAppliesToEachWindow(t *testing.T)             // prev over MaxReportRows → 422 report_too_large
func TestWriteReportV1_IDsAndKeyPerRow(t *testing.T)
func TestWriteReportV1_GroupedFirstColumnIsTheDimensionLabel(t *testing.T)
```

- [ ] **Step 2: Run** `go test ./internal/common/tablehttp/...` → FAIL.
- [ ] **Step 3: Implement.** Merge by `Key`; a row only in `Prev` is rendered from the prev row with every current money / quantity value 0 (its text columns from the prev row). `rate` columns with `Ratio` are recomputed per merged row as well. `ParseReportParams` calls `o.Spec.ParseSort(q.Get("sort"))` and maps `*listquery.Error` (`invalid_sort`, `sort_not_offered`) to a 400 `Refusal` with `errors["sort"]`.
- [ ] **Step 4: Run** → PASS; `task test:arch` (ports-only kernel rules; `tablehttp` may import `listquery` and `reportperiod`, both kernel leaves) → PASS.
- [ ] **Step 5: Commit** `feat(tablehttp): report v1: group, compare, sort, ratio totals and drill ids`.

---

### Task 2: Registers paged by keyset

**Files:**

- Create: `internal/common/tablehttp/register.go`, `register_test.go`

**Interfaces:**

```go
type Subtotal struct{ Dimension, Key, Label string; Totals map[string]int64 } // one GROUP BY aggregate by the caller, e.g. method
type RegisterPage[T any] struct {
	Meta       ReportMeta
	Columns    []Column[T]
	Sort       listquery.SortOption
	Rows       []T
	NextCursor string           // "" on the last page
	Totals     map[string]int64 // over the whole filtered set (one aggregate statement by the caller), Total columns only
	Subtotals  []Subtotal       // optional; each Totals has the same keys as Totals
	RowCount   int64            // the whole filtered set
	IDs        func(T) RowIDs
}
func WriteRegister[T any](w http.ResponseWriter, p RegisterPage[T]) // envelope with has_more = NextCursor != "", next_cursor, row_count = RowCount, subtotals when set
```

- A register's sorts are its own `listquery.ListSpec` (`Key: "reports.<key>"`, route `GET /api/v1/<module>/reports/<key>`), returned by the module's `ports.ListSpecs()` (through Task 6), so w3's `TestListSpecs_MatchOpenAPISortEnums` ties them to the OpenAPI `sort` enum; each sort gets a composite index and a `pgtest.SortGate` row in its module. A register also answers listquery's `sort_not_offered` when a filter excludes a sort (`ParseSortFor`).

- [ ] **Step 1: Write the failing tests**

```go
func TestWriteRegister_HasMoreFollowsTheCursor(t *testing.T)
func TestWriteRegister_TotalsAreTheCallersNotThePage(t *testing.T) // totals given 900 over a page summing 100 → 900
func TestWriteRegister_SubtotalsCarryTheTotalKeysOnly(t *testing.T)
func TestWriteRegister_NoCompareNoGroup(t *testing.T)               // the envelope has no v1 compare / group members
```

- [ ] **Step 2–4:** run → FAIL, implement, run → PASS.
- [ ] **Step 5: Commit** `feat(tablehttp): keyset-paged register reports with subtotals`.

---

### Task 3: Report permission groups

**Files:**

- Modify: `internal/identity/domain/permission/permission.go` (`reportsPermissions` gains `Receivables, Stock, Dispatch, Crm, Compliance, Marketplace, Growth, Leaderboard reportsGroupPermissions` and `Performance reportsPerformancePermissions{ View, ViewTeam, Export string }`; new group `Analytics analyticsPermissions{ ActivityTargets analyticsActivityTargetsPermissions{ Manage string } }`), `allNames()`, `implication.go` (tenant.admin implies each); `internal/identity/app/seed/role_catalog.go` (bundles below)
- Test: `permission_test.go`, `implication_test.go`, `role_catalog_test.go`

**Interfaces (names exact):** `reports.receivables.view|export`, `reports.stock.view|export`, `reports.dispatch.view|export`, `reports.crm.view|export`, `reports.compliance.view|export`, `reports.marketplace.view|export`, `reports.growth.view|export`, `reports.leaderboard.view`, `reports.leaderboard.export`, `reports.performance.view`, `reports.performance.view_team`, `reports.performance.export`, `analytics.activity_targets.manage`.

Grants (beside w1's; design §5.2): Sales Executive: `reports.performance.view` (their own scorecard, their own rank and numbers on the leaderboard); Team Lead: + `reports.performance.view_team`, `reports.leaderboard.view`, `reports.crm.view`, `reports.receivables.view`; Sales and Senior Manager: Team Lead's + every `.export` of those groups (`reports.leaderboard.export` included) + `reports.marketplace.view|export`; Accounts Manager: `reports.receivables.*`, `reports.compliance.*`, `reports.stock.view`; Accounts Executive: `reports.receivables.view`, `reports.compliance.view`; Purchase Manager: `reports.stock.*`; Dispatch Manager: `reports.dispatch.*`, `reports.stock.view`; Dispatch Executive: `reports.dispatch.view`; Office Administrator: `reports.stock.view`, `reports.compliance.view`, `reports.dispatch.view`; `analytics.activity_targets.manage` exactly where `orders.targets.manage` is granted; `reports.growth.*` only through tenant.admin; the Owner holds everything through tenant.admin. `reports.leaderboard.view` (other members' names and numbers) is a manager permission (owner decision 2026-12-17): never on a role without `reports.performance.view_team` or tenant.admin.

- [ ] **Step 1: Write the failing tests**

```go
func TestIdentityPermissions_Wave4ReportGroups(t *testing.T)          // known, unique, implied by tenant.admin, requestable, not platform-reserved
func TestDefaultRoleCatalog_Wave4ReportGrants(t *testing.T)          // table role → exactly these names among reports.* (w1's included)
func TestDefaultRoleCatalog_ActivityTargetsFollowSalesTargets(t *testing.T)
func TestDefaultRoleCatalog_GrowthOnlyThroughTenantAdmin(t *testing.T)
func TestDefaultRoleCatalog_LeaderboardOnlyForManagers(t *testing.T)  // every role with reports.leaderboard.view also holds reports.performance.view_team or tenant.admin
func TestDefaultRoleCatalog_ComplianceOnlyWithCompanyWideSight(t *testing.T) // every holder of reports.compliance.view holds orders.orders.read_all or tenant.admin (w1's GST invariant, mirrored)
```

- [ ] **Step 2–4:** run → FAIL, implement (keep w1's invariants green), run → PASS; `task test:arch`.
- [ ] **Step 5: Commit** `feat(identity): wave 4 report groups and analytics.activity_targets.manage, with their grants`.

---

### Task 4: PDF through the documents module

**Files:**

- Create: `internal/documents/app/query/render_report.go`, `render_report_test.go`, `internal/documents/templates/report.gohtml` (declared landscape in the kit's template table; `a4-landscape.css` and the orientation are w1-documents Go Task 4's, consolidation item 6); `cmd/internal/bridges/report_pdf.go` + test
- Modify: `internal/common/tablehttp/export.go` (`Export[T]` gains `PDF ReportPDF`), `format.go` (`FormatPDF Format = "pdf"`; `ParseFormat` admits `pdf` only when the caller lists it, and `Run` lists it only when `spec.PDF != nil`; otherwise `400 invalid_format` as today), `Run` (renders a PDF from the same walk: `ReportDocument` built from the rows, totals, subtotals and compare columns); `internal/identity/ports/authn/export_audit.go` (the refused-export format allow-list becomes `csv`, `xlsx`, `json`, `pdf`); the w1 export handlers of Orders and Purchase set `PDF` from their bound port (registers keep csv/xlsx only unless their spec sets it)

**Interfaces:**

```go
// tablehttp (consumer side)
type ReportDocument struct {
	Title, Period, ComparePeriod string
	Filters    [][2]string           // label, value as shown
	Columns    []ReportDocColumn     // Label, Align ("start" | "end")
	Rows       [][]string            // Cell.CSV()-style text, money as "₹1,234.50"
	Subtotals  [][]string
	Totals     []string
	GeneratedAt time.Time
	GeneratedBy string
}
type ReportPDF interface{ RenderReport(ctx context.Context, tenantID tenant.ID, doc ReportDocument) ([]byte, error) }
// documents (owner side)
type RenderReportQuery struct{ TenantID tenant.ID; Doc ReportDoc } // its own mirror type; the bridge converts
type RenderReportHandler struct{ /* sources.LetterheadReader, *render.Kit, app.PDFRenderer */ }
func (h RenderReportHandler) Handle(ctx context.Context, q RenderReportQuery) ([]byte, error)
```

- `RenderReportHandler` maps `ReportDoc` to the template data and calls w1-documents Go Task 11's `query.RenderUnarchivedHandler` with `report.gohtml` (letterhead, kit page in landscape, Gotenberg convert, bytes back: no rendition row, no object stored; reports are not archived business documents). It owns no render, letterhead or paper logic of its own (consolidation item 6). `app.ErrRendererUnavailable` → `503 renderer_unavailable` + `Retry-After: 5` before any byte (the exporter probes the renderer by rendering first, then sets the headers).
- A PDF over 2,000 rows answers `422 export_too_large` with `max_rows: 2000` (`tablehttp.MaxPDFRows`); CSV and XLSX keep `MaxExportRows`.
- File name `<key>-<from>-<to>.pdf`; `Content-Type: application/pdf`; the export audit note carries `format: "pdf"`.

- [ ] **Step 1: Write the failing tests**

```go
func TestExportPDF_RendersTheSortedWholeReport(t *testing.T)   // tablehttp with a fake ReportPDF: every row in the asked order, totals, subtotals, "(prev)" and "Change" columns when compared
func TestExportPDF_WithoutARendererIsInvalidFormat(t *testing.T)
func TestExportPDF_OverMaxPDFRowsIsTooLarge(t *testing.T)
func TestExportPDF_RendererDownIs503BeforeAnyByte(t *testing.T)
func TestExportPDF_IsAuditedLikeCSV(t *testing.T)              // NoteExport called once with format pdf
func TestExportAudit_ARefusedPDFExportRecordsItsFormat(t *testing.T)
func TestRenderReport_LetterheadAndPageNumbers(t *testing.T)   // documents: the page passed to the fake PDFRenderer holds the company name, the title and the page counter element
func TestRenderReport_StoresNoRendition(t *testing.T)          // the fake rendition repository and object store see no call
func TestBridge_ReportPDFConvertsTypes(t *testing.T)
```

- [ ] **Step 2–4:** run → FAIL, implement, run → PASS.
- [ ] **Step 5: Commit** `feat(report): PDF export through the documents module, rendered not archived`.

---

### Task 5: Conformance harness and the contract

**Files:**

- Create: `internal/common/tablehttp/reporttest/conform.go`, `conform_test.go`
- Modify: `api/openapi.yaml` (`components/schemas/Report` gains the v1 members; `ReportRegister` with `subtotals`; the refusal codes; `format` enum `csv | xlsx | pdf`), `docs/BFF_API_CHANGES.md`, the ADR-EXPORT file ("Report contract v1" paragraph: v1 members, sort grammar = listquery, export shapes, PDF not archived, one registration)

**Interfaces:**

```go
type ConformOptions struct {
	Path       string           // "/api/v1/orders/reports/sales-by-party?from=…&to=…"
	Register   bool
	Dimensions []string
	Spec       listquery.ListSpec // every offered sort is asked
	Compare    bool
}
func Conform(t *testing.T, h http.Handler, auth func(*http.Request), o ConformOptions)
```

It asks the report plain, per dimension, with `compare=previous_period` (if `Compare`), and every `Spec.Sorts` value; requires 200; `totals` equal its own recomputation over the rows (ratio columns from their parts); rows in the asked order (the one comparator); `ids` names from the documented set; for a register, walks `next_cursor` to the end and requires the union equal to one walk with the default sort, `row_count` equal to the union's length, and each subtotal's totals summing to `totals`; then asks `/export?format=csv` (and `pdf` with a fake renderer when the def has one) and requires the file's rows in the screen's order.

- [ ] **Step 1: Write the failing tests**

```go
func TestConform_PassesAWellBehavedFake(t *testing.T)
func TestConform_CatchesPageTotals(t *testing.T)     // fails naming "totals"
func TestConform_CatchesIgnoredSort(t *testing.T)    // fails naming the sort value
func TestConform_CatchesALostRegisterRow(t *testing.T)
func TestConform_CatchesAnExportOutOfScreenOrder(t *testing.T)
func TestOpenAPI_ReportSchemaHasV1Members(t *testing.T)
```

- [ ] **Step 2–4:** run → FAIL, implement, run → PASS; `task test:arch`, `task lint`.
- [ ] **Step 5: Commit** `feat(report): conformance harness and report contract v1 in OpenAPI`.

---

### Task 6: One report registration, and report keys as list keys

**Files:**

- Create: `internal/common/tablehttp/reportdef.go`, `reportdef_test.go`, `export_v1.go`, `export_v1_test.go`
- Modify: w1's orders and purchase report wiring (`internal/orders/ports/reports_http.go`, `internal/purchase/ports/reports_http.go`: the w1 report routes on `main` at this task's merge move into `[]tablehttp.ReportDef` with no behaviour change (header: merge order with w1); a golden test pins each route's status, gates and body), `internal/orders/ports/listspecs.go` and `internal/purchase/ports/listspecs.go` (w3 plan 1 Task 6 files: append `tablehttp.ReportListSpecs(defs)`)

**Interfaces:**

```go
type ReportDef struct {
	Key, Title  string
	Path        string               // "/api/v1/orders/reports/sales-by-party"
	View, Export string              // permission names
	Register    bool
	Spec        listquery.ListSpec   // Key "reports.<Key>", Route "GET <Path>"
	Serve       http.HandlerFunc     // the JSON report
	ServeExport http.HandlerFunc     // calls tablehttp.Run with the def's Export[T] (and PDF)
}
type Gates struct {
	Require              func(permission string, next http.Handler) http.Handler // authn.RequirePermission
	RejectTenantScope    func(next http.Handler) http.Handler
	ImpersonationRefused func(next http.Handler) http.Handler
}
func RegisterReports(mux *http.ServeMux, defs []ReportDef, g Gates)  // GET Path: RejectTenantScope → Require(View) → Serve; GET Path+"/export": RejectTenantScope → ImpersonationRefused → Require(View) → Require(Export) → ServeExport
func ReportKeys(defs []ReportDef) []string                          // "reports.<key>", in def order
func ReportListSpecs(defs []ReportDef) []listquery.ListSpec          // each def's Spec
// v1 export shapes (Global Constraints)
type V1Row[T any] struct{ Cur, Prev T; HasCur, HasPrev bool }
func ExportV1[T any](r ReportV1[T], base Export[T]) (Export[V1Row[T]], Walk[V1Row[T]], Probe) // the sorted merged rows; "(prev)" and "Change" per compare column
```

- Each module's `ports.ListSpecs()` returns its list specs plus `tablehttp.ReportListSpecs(<module>ReportDefs)`, so `cmd/internal/listregistry.All()` and `PageKeys()` (w3 plan 1 Task 6) carry every report key and Identity's saved views (w3 plan 5 Task E3) accept `reports.<key>` with its page keys (`seller`, `member`, `owner`: member UUIDs only, checked by w3 plan 5 E3's value check). A page key is snake_case and must be one of that report's own `Filters` (w3's registry has no closed key set), so a report storing `seller`, `member` or `owner` declares it as a filter. Report keys are kebab-case (`reports.sales-by-party`): w3's registry admits `<module>.<snake_case>` and `reports.<kebab-case>` only (w3 plan 1 Task 6). No `ListSpec` literal or package-level spec outside a module's `ports/listspecs.go` / `tablehttp.ReportListSpecs` (`TestArch_EveryListSpecsIsRegistered`); every report operation with a `sort` parameter carries `x-list-key: reports.<key>` (refused without it).
- `tablehttp` imports no `authn`: `cmd/api` builds `Gates` from `authn.RequirePermission`, `authn.RejectTenantScope`, `authn.ImpersonationRefused` once and hands them to every module's HTTP server; `authn.NoteExport` is the `Note` each `ServeExport` passes to `Run`.

- [ ] **Step 1: Write the failing tests**

```go
func TestRegisterReports_GatesInOrder(t *testing.T)            // fake gates record their order for both routes
func TestRegisterReports_EveryExportIsAudited(t *testing.T)     // the export route pattern ends in /export (IsExportRoute) for every def
func TestReportListSpecs_AreSavedViewKeys(t *testing.T)          // keys "reports.<key>", unique, Route "GET <Path>"
func TestExportV1_ComparedFileAddsPrevAndChange(t *testing.T)
func TestExportV1_GroupedFileStartsWithTheDimension(t *testing.T)
func TestOrdersReports_W1RoutesUnchanged(t *testing.T)           // golden: sales-register, gstr-1, gstr-3b status, gates and body as before the move
```

- [ ] **Step 2–4:** run → FAIL, implement, run → PASS; `task test:arch` (w3's `TestListSpecs_MatchOpenAPISortEnums` now covers w1's report routes: add their `sort` enums, `x-list-key` to `api/openapi.yaml` in this commit).
- [ ] **Step 5: Commit** `feat(tablehttp): one report registration; report keys are list keys`.

---

## Self-review

- Spec coverage: §5.1 (Tasks 1, 2, 4, 5, 6), §5.2 (Task 3), §5.3 drill ids (Task 1, harness), §5.4 saved views (Task 6 registers the keys; Go is w3's `/v1/saved-views`), §10 calls 3, 6, 7, 8, 10, 11.
- Names bound to w1 (`reportperiod.Period`, `MaxReportRows`, `ColumnMeta`, `Column[T]`, `CheckColumns`, `ParsePeriod`, `Export[T]`, `Run(ex, w, r, spec, probe, walk, offsetMinutes, note)`, `ParseFormat`, `Outcome`, `authn.NoteExport`, `IsExportRoute`, `RejectTenantScope`, `ImpersonationRefused`, `reports.<group>.view|export`, `report_too_large`) and w3 (`listquery.Sort`, `ListSpec.ParseSort`, `ParseSortFor`, `invalid_sort`, `sort_not_offered`, cursor v2, `pgtest.SortGate`, `ports.ListSpecs()`, `cmd/internal/listregistry`), w1-documents (`render.Kit.Page`, `app.PDFRenderer.Convert`, `sources.Letterhead`, `templates/*.gohtml`).
- Parallel: 1 → 2 → 6 → 5; 3 and 4 beside 2.

### Pre-flight amendments (scans A and B, 2026-12-17)

- A-S10 applied: PDF is `Export[T].PDF` + `FormatPDF`; `ParseFormat` admits pdf only with a renderer; the refused-export allow-list gains `pdf`; `CheckColumns` allows `Total` on `rate` only with `Ratio` (Tasks 1, 4).
- A-S11 / A-S12 / B-F-S19 applied as the controller pinned them: w3's `key:dir` grammar through `ListSpec.ParseSort`; no `delta:` sort and no `limit` on summaries (counter to F-S19's `delta:<col>` proposal, on the controller's ruling); top movers are a Go read (go-3 Task 10); periods only through `tablehttp.ParsePeriod`.
- A note 5 applied: `sort_not_offered` named (Task 2).
- B-F-S1 applied: `ReportDef` + `RegisterReports` (Task 6); go-2 T14, go-3, go-4 register through it.
- B-F-S2 applied: grouped first column, compared export columns, register export walk, summary export cap (Global Constraints, Task 6 `ExportV1`).
- B-F-S5 applied (contract half): `RegisterPage.Subtotals` (Task 2).
- B-F-B3 applied: `ReportKeys`, `ReportListSpecs` feed `ports.ListSpecs()` (Task 6).
- B-F-N4 applied: `templates/report.gohtml` over w1-documents' `RenderUnarchivedHandler` (which owns `a4-landscape.css`, orientation and the no-rendition path since consolidation item 6), no rendition (Task 4).
- B-F-N12 applied: `TestDefaultRoleCatalog_ComplianceOnlyWithCompanyWideSight` (Task 3).
- Owner decision (leaderboard, 2026-12-17) applied: `reports.leaderboard.view` to Team Lead, Sales and Senior Manager and the Owner; reps keep `reports.performance.view` only (Task 3). Team Lead counts as a manager for the leaderboard (controller ruling D5, consolidation 2026-12-17): the grant stays, and `TestDefaultRoleCatalog_LeaderboardOnlyForManagers` holds because Team Lead also holds `reports.performance.view_team`.
- A-N13 note: `permission.go` / `role_catalog.go` are edited by w1 T5, w2 T1, people T1 and this Task 3: additive; the second lander rebases and re-pins the web mirrors.
- Added `MaxPDFRows = 2_000` (Task 4): a 100,000-row PDF is not a usable document and would hold the renderer for minutes; CSV/XLSX keep w1's cap. Cost if wrong: a user who wants a 5,000-row PDF must use Excel.

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Merge order with w1-registers-exports (item 3): w1 lane F Tasks 1–6 land first; this plan amends `tablehttp` / authn in place; w1 report tasks merging after Task 6 register through `tablehttp.ReportDef`; Task 6 moves only the w1 routes on main at merge.
- Task 4 (item 6): `a4-landscape.css` and the landscape `render.Page` orientation now belong to w1-documents Go Task 4; the report PDF renders through documents' `query.RenderUnarchivedHandler` (w1-documents Go Task 11), which stores nothing. Task 4 waits documents Tasks 4 and 11.
- PDF over `MaxPDFRows` is `422 export_too_large` with `max_rows` (one spelling; spec updated).
- w3 plan 1 code review (I-2, I-4, M-3), 2026-12-17: Interfaces (`SummarySpec` page keys must be among its filters; `SummarySpec` is the one builder outside `ports/listspecs.go`) and Task 6 (key forms are `<module>.<snake_case>` and `reports.<kebab-case>`; page keys `seller`, `member`, `owner` are declared as filters of the reports that store them; `x-list-key` on every report operation with a `sort`).
- Controller ruling D5 (2026-12-17): Team Lead counts as a manager for the leaderboard; Task 3's grant stays (self-review note).

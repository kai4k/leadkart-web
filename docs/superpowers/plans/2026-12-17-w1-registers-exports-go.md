# W1 registers and exports: Go Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One shared exporter and one report contract in Go: every business list exports to CSV / XLSX with the list's own filters and scope, every file export is built by a background job (ADR 0094) and announced to its requester, every export request and download leaves one `api.export` audit row, and the sales register, GSTR-1 (with the portal JSON and the offline-tool CSVs), GSTR-3B outward, the purchase register, the purchase lines register (Rule 65) and the ITC summary are served on `GET /api/v1/{module}/reports/{key}` (screen) and `POST /api/v1/{module}/reports/{key}/export` (file), under a new `reports.*` permission family and one `<module>.<group>.export` per exported list group.

**Architecture:** A kernel leaf `internal/common/reportperiod` holds the period values (IST business days, return periods, report caps) that app queries take. A ports-only package `internal/common/tablehttp` holds the column spec (`Column[T]`), the refusals, the report envelope writer and the file writers. A `POST …/export` route (owning module) checks permission, parses with the list's own function, probes the row cap and asks the new module `internal/exports` for the file; `exports` stores the request, a River job on the `exports` queue calls the owning module's builder, uploads the whole file and publishes `export.ready` or `export.failed` (ADR 0094 has the mechanics; Tasks 6A-6F). A list export declares its list's `listquery.ListSpec` (w3 plan 1), parses with the list's own function and walks the list's own query handler 200 rows at a time; a report is one period-bounded statement per source with its own plan gate, shaped by a pure builder in the module's `app/query`. The edge write audit (`authn.AuditWrites`, ADR 0087) records every request routed to a pattern ending in `/export` as `api.export` (the action chosen from the pattern, refusals included); the handler adds format, rows and params through `authn.NoteExport`. Events: only the three of `internal/exports` (Task 6D); no business writes.

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 (`go tool sqlc generate`) + pgx/v5, goose, excelize v2.11.1 (already in `go.mod`), testify + go-cmp, testcontainers (`//go:build integration`, pgtest).

**Spec:** `leadkart-web/docs/superpowers/specs/2026-12-17-w1-registers-exports-design.md` and `leadkart-go/docs/adr/0094-exports-are-built-by-a-job.md` (its "Calls made in writing this" are settled; its "Facts to verify" block lists every external fact and its pinned value). Roadmap D12, D13, features 1.13, 1.14, 1.15, 1.19.

**Repo:** `leadkart-go` (Tasks 1-6 are merged; branch from `main`, one branch per lane below, merged by PR). Paths are relative to it. Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md` first; invoke tdl-discipline before touching `domain/ app/ ports/ adapters/`.

**Depends on (other slices, by name):**

- **w3-lists-daily plan 1** (`internal/common/listquery`, `ListSpec`, cursor v2): merged before Task 3 (the exporter imports `listquery.ListSpec`).
- **w3-lists-daily plan 5 Task B4** (the batch register `GET /api/v1/inventory/batches`, its statements, index and parser): merged before Task 9's Batches export. This slice builds no batch register.
- **w3-lists-daily plans 3 and 5** (each list's `ListSpec`, sorts, filters): per list, whichever lands second does the parser hand-over step named in Tasks 7-11, 19, 20. Every spec this plan declares lives in its module's `ports/listspecs.go` and is returned from that module's `ListSpecs()` (no package-level spec variable, no `ListSpec` literal elsewhere: w3 plan 1 review I-4); keys `<module>.<snake_case>`, report keys `reports.<kebab-case>`; page-state keys are snake_case and among the spec's own `Filters`; every operation with a `sort` parameter carries `x-list-key`.
- **w1-documents 1.8** (invoice snapshot: `buyer_gstin`, `customer_lead_id` columns, `buyer` / `seller` jsonb; Tasks 12-16), **1.12** (`GET /api/v1/orders/invoices` and its parser; Task 11; its "Cancelled" status means reversed by a cancellation note), **1.10/1.11** (`internal/documents/ports`, the second package the files gate admits).
- Wave 0 **0.1** (`GET /api/v1/orders/receipts`; Task 19 receipts row). w1-purchase-stock **1.17** (bill cancelled state and header charges / TCS; Task 17). **1.1** (number format; Task 14 docs table reads `number_display` whatever its format).

- **Merge order with w4-reports-performance go-1 (consolidation item 3, written in both plans):** this plan's lane F (Tasks 1–6) merges first; w4 go-1 branches from that `main` and amends this plan's files in place: `tablehttp` gains `Export[T].PDF`, `FormatPDF` (pdf admitted only with a renderer), the `ratio` rule in `CheckColumns` (a `rate` column may carry `Total` only with its `Ratio`), the v1 envelope members and `WriteReportV1` / `WriteRegister`; `authn`'s refused-export format allow-list gains `pdf`; and its Task 6 moves this plan's report routes (`internal/orders/ports/reports_http.go`, `internal/purchase/ports/reports_http.go`) into `[]tablehttp.ReportDef` registered by `tablehttp.RegisterReports`, with a golden test pinning status, gates and body. Lanes O, C and P (Tasks 7–20) rebase over those changes (additive; this plan's names never change). **Any report task of this plan (12, 14–18) that merges after w4 go-1 Task 6 registers its routes as a `tablehttp.ReportDef` in its module's defs (and so in `ports.ListSpecs()`), never through a hand-written route pair; one that merges before is moved by w4 go-1 Task 6.** Neither plan renames the other's names.

**Order and lanes:**

- Lane F (foundation, sequential): 1 → 2 → 3 → 4, with 5 in parallel to 2-4; then 6 (all done). Then, sequentially: 6A → 6B → 6D → 6C → 6E (6C needs the job, so it follows 6D; 6F is folded into 6C). No lane starts before 6E.
- After 6E, three lanes in parallel (one branch each): **O** (orders: 7, 12, 13 (13 may start after Task 2, it is pure), 14, 15, 16, 11, 19; 11, 12 and the GST return tasks start after PBI-01 (Invoice snapshot, branch `feat/pbi-01-invoice-snapshot`) has merged: it adds `orders.invoices.seller_gstin`), **C** (crm + inventory: 8, 9 (its Batches half after w3 plan 5 Task B4)), **P** (purchase: 10, 17, 18, 20). Task 21 last, on the merged result.
- Shared files touched by several lanes (`api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, `internal/host/bridges/member_names.go`, the `internal/host` and `cmd/worker` wiring): each lane edits only its own operations / section / lines; rebase, never reorder another lane's text.

## Global Constraints

- Go is the contract: every new route is in `api/openapi.yaml` in the same commit (`TestArch_RouteHasSpecOperation`, each module's `route_spec_test.go`), with `x-required-permissions`, its query parameters and its refusal codes; `docs/BFF_API_CHANGES.md` gains one section with the next free id (`5ae` is taken; Tasks 1-6 are `5bm`), "Exports as jobs, reports and registers", that each lane appends to. `components/schemas/Report`, `ReportColumn`, `Gstr1Section` and the shared refusal responses land in Task 2; later tasks only reference them.
- Module boundaries: each module reads only its own schema. Member names come through the module's `MemberNameReader` port bound to `identityquery.ResolveMemberNamesHandler` by `internal/host/bridges/member_names.go`; the company GSTIN through an orders port bound to `identityquery.CompanyGSTHandler` (ADR 0085). No cross-schema SQL, no cross-module import outside `internal/host/bridges`. No cross-module transaction; events leave through the outbox and every subscriber is idempotent. Infra tests call the real sqlc-backed methods, no hand-written SQL.
- Kernel placement: values app queries take live in the kernel leaf `reportperiod`; HTTP writers in the ports-only `tablehttp` (`TestArch_PortsOnlyHelpersImportedFromPorts`). No app or adapter imports `tablehttp`.
- No business writes. The only new table is `exports.requests` and the only new events are those of `internal/exports` (Tasks 6B, 6D). Never delete a business record (ADR 0071); an export request is not one and is deleted after 7 days.
- **A file export is `POST …/export` (ADR 0094),** wrapped `authn.RejectTenantScope` (own company only), refused to impersonation tokens by `authn.ImpersonationRefused`, gated by the list's read permission AND its export permission (two nested `authn.RequirePermission`; no all-of gate is added). It parses with the list's own function, probes the row cap and hands the request to the injected `tablehttp.Requests` port (Task 6B), answering `202 {"id": …}`. The file is downloaded from `GET /api/v1/exports/{id}/file`. Report screens stay direct `GET`. Only `internal/common/tablehttp` and `internal/documents/ports` set `Content-Disposition` (`TestArch_OnlyTheExporterWritesFiles`).
- Export limits, exactly: `tablehttp.ExportPageSize = 200` (= `pagination.MaxPageSize`), `MaxExportRows = 100_000` (CSV and portal JSON: the rows of the one file), `MaxXLSXRows = 50_000` (XLSX: summed over its sheets); over the cap → `422 export_too_large` (`max_rows`) on the `POST`, from a capped count probe (`LIMIT cap+1`). The same member asking for the same export while it is pending gets the pending id; at most 10 pending per member, the 11th → `429 export_pending_limit`. `exports` queue: 4 jobs per worker process. Report limits: `reportperiod.MaxReportRows = 5_000` (rows of the screen answer) → `422 report_too_large` with `max_rows`; `MaxPeriodDays = 366` → `422 period_too_long`; GST source rows `MaxGSTSourceRows = 100_000` → `422 report_too_large`.
- Refusal codes (RFC 9457 `error`), exactly: `invalid_period` 400 (`errors.from` / `errors.to` = `[invalid_period]`), `period_too_long` 422, `invalid_return_period` 422, `report_too_large` 422, `export_too_large` 422, `export_pending_limit` 429, `export_not_found` 404, `export_not_ready` 409, `export_expired` 410, `invalid_format` 400, `invalid_filter` 400 (existing per-module codes for a list's own filters stay as the list answers them), `company_not_gst_registered` 409, `gstin_mismatch` 409, `member_not_found` 404 (a `seller_id` outside reach), `impersonation_not_allowed` 403 and `tenant_scope_not_supported` 403 (existing).
- Files: CSV = UTF-8 with BOM, CRLF, header row of the column labels, every text cell through `csvsafe.Cell`, money as rupees `1234.50`, dates `YYYY-MM-DD`, rates as percent (`18`, `2.5`), flags `Yes` / `No`. XLSX = one sheet named after the export (several for a book), typed cells (strings with `SetCellStr`, never a formula), header bold and frozen, money `#,##0.00`, dates `dd-mm-yyyy`, a bold `Total` row on reports. File name `<stem>-<YYYY-MM-DD>.<csv|xlsx>` (the IST business day of the export). Headers: `Content-Type`, `Content-Disposition: attachment; filename="…"`, `Cache-Control: no-store`, on `GET /api/v1/exports/{id}/file`. GST offline files keep the offline tool's formats (Task 15).
- Report envelope (`components/schemas/Report`), exactly: `key`, `title`, `period {from, to}`, `generated_at`, `columns [{key, label, kind, total, priority}]`, `rows [object]` (each row's members are its columns' keys, plus optional `ref {kind, id}`), `totals {key: integer}` (only columns with `total`), `row_count`, `has_more` (always `false` in v0). Kinds `text | date | money | quantity | rate | flag`; money integer paise; dates `YYYY-MM-DD`; rates basis points.
- Period: `from`, `to` are `YYYY-MM-DD`, inclusive, IST business days, turned into `[start, end)` instants with `expiry.DayStart` and the company's `business_day_utc_offset_minutes` from the module's policy replica. FY and FY-quarter arithmetic live once, in `reportperiod` (`FinancialYearOf`, `ParseFinancialYear`, `QuarterOf`, over business-day dates only), pinned equal to `invoicenumber.FromDate` / `ParseFinancialYear` by a parity test in `internal/orders/domain/invoicenumber` (`internal/common/indianfy` was deleted on main b03919a0; consolidation item 9). Never `time.Now().UTC()` dates; ports take `now func() time.Time` (ADR 0085 M2).
- Plan-gate canon for every new statement (`internal/orders/adapters/credit_notes_explain_integration_test.go` is the pattern): five seeded companies plus `pgtest.SeedTail` (≥ 5,000 small companies) on every table read, `sharedPG.GiveBack`, `pgtest.ShippedStatement(...).Plan` AND `.GenericPlan` under `rlstest.SetSessionTenant`, exact `pgtest.IndexNames`, no `Seq Scan` on the business table, no `Sort` over a multi-page set (a period read sorts at most one company-month, stated in the test), keyset walks proven with `pgtest.RequireSeekWalk`. A capped count statement (`Count<List>Capped`) reads the list's own index under a `Limit` node, no Sort, with the list's scope predicate. Gates own their statistics; no hints, no `enable_*`, no statistics-only fixes. Fixtures build only reachable states.
- Permissions: added to the closed catalogue (`permission.go` struct, values and `allNames`), never platform-reserved, no platform equivalent; tenant.admin implies them. The web mirror (`permissions-catalogue.ts`) follows in the web plan.
- **Migrations:** goose; versions are assigned at merge time, monotonic on `main`. Names below carry a provisional version; a lane that rebases renumbers its unmerged migrations (never an applied one). `go tool sqlc generate`; `task sqlc:check` clean.
- TDD per task; gates before each commit: `gofmt -l`, `go build ./...`, `go vet ./...`, `task test:arch`, `task test:int:compile`, `task lint`, `task sqlc:check`, the task's targeted `go test` (and `-tags=integration -run` for its gates). One heavy run for the feature (Task 21).
- Commits: Conventional Commits, `git add <paths>` only, message ends with the attribution line of the session that makes it; verify-green before every commit; never `--no-verify` or amend; work reaches `main` by PR.

## Review Focus

1. **A rep exports more than the list shows them.** The `POST` parses with the list's own function and the job runs the list's own query handler as the requester (stored query string plus verified claims), so the scope (ADR 0075) and the `?assignee=` probe refusal (crm H8) are the list's. Test: Task 8 `TestLeadsExport_FollowsTheListScope` (a sales executive's file holds only their leads; `?assignee=<another member>` answers 403 and leaves a refused `api.export` row).
2. **An export that fails or is refused offers no file.** Over the cap, over the pending limit, a forbidden caller, operator scope, impersonation: one RFC 9457 answer on the `POST`. A job that fails its last attempt marks the request `failed` and publishes `export.failed`; a half-written file is never uploaded as ready; another member or company gets `404`; a revoked permission refuses the download. `POST` and file `GET` each leave exactly one `api.export` row. Tests: Tasks 6B, 6D; Task 4 `TestExportAudit_EveryExportRouteIsAudited`, `TestAuditWrites_ARefusedExportIsAPIExport`, `TestExportAudit_ASearchTextIsNeverRecorded`.
3. **A 100,000-row export.** The `POST` answers at once and the job builds the file within River's job timeout; nothing depends on a proxy or server write timeout. Test: Task 8 `TestLeadsExport_BuildsAHundredThousandRows`.
4. **A spreadsheet runs a customer's name.** `=HYPERLINK(...)` as a lead name is `'=HYPERLINK(...)` in CSV and a plain string cell in XLSX. Test: Task 3 `TestRun_NeutralisesFormulaCells`.
5. **An invoice at 23:30 IST on the 30th.** It is in that month's register and GSTR-1, not the next (UTC 18:00 the same day; 00:30 IST on the 1st is 19:00 UTC the day before and belongs to the 1st). Test: Task 12 `TestSalesRegister_TheDayIsTheIndianBusinessDay`.
6. **A credit note for a B2C invoice of an earlier month.** Against a B2CL invoice: CDNUR in the note's month; against a B2CS invoice of any month: netted into B2CS of the note's month by place of supply and rate (a net may go negative and is kept); against a registered buyer: CDNR. Tests: Task 13 shared cases `credit note against an earlier B2CL invoice`, `credit note nets B2CS of its own month`.
7. **GSTR-1 on a company without a GSTIN, a period mixing GSTINs, or a quarter typed as 45 days.** `409 company_not_gst_registered`; `409 gstin_mismatch`; `422 invalid_return_period`. Tests: Task 14 `TestGstr1_RefusesAnUnregisteredCompany`, `TestGstr1_RefusesAPeriodUnderTwoGSTINs`; Task 2 `TestReturnPeriod_MonthOrFYQuarterOnly`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                             | Responsibility                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `docs/adr/00NN-exports-and-reports-are-audited-reads.md` (create; next free number at merge, monotonic on main: no plan holds a number in advance (program rule), called ADR-EXPORT below), `docs/adr/0087-*.md`, `docs/adr/0051-*.md` (one amendment line each)                                                                 | The decision record                                                                                               |
| `internal/common/reportperiod/{doc.go,period.go,return_period.go}` + tests (create)                                                                                                                                                                                                                                              | Period values, return periods, report caps (kernel leaf)                                                          |
| `internal/common/tablehttp/{doc.go,column.go,refusal.go,report.go,exporter.go,export.go,book.go,file.go}` + `*_test.go` (create)                                                                                                                                                                                                 | Column spec, refusals, report envelope, exporter (writers to a file, builders, the request port)                  |
| `internal/architecture/kernel_arch_test.go` (modify), `internal/architecture/export_files_arch_test.go`, `internal/architecture/export_routes_arch_test.go` (create)                                                                                                                                                             | Classify the two packages; only two packages write `Content-Disposition`; export routes take their list's filters |
| `internal/common/httpmw/requestlog.go` (modify: `Unwrap`)                                                                                                                                                                                                                                                                        | Flush and write deadlines reach the connection                                                                    |
| `internal/identity/ports/authn/{write_audit.go,write_audit_prerouting.go,session_policy.go,export_audit.go,export_audit_test.go}` (modify/create)                                                                                                                                                                                | The edge records `/export` routes; impersonation refused; `NoteExport`                                            |
| `internal/common/audit/reader.go`, `internal/host/write_audit.go`, `internal/host/export_audit_gate_test.go`, `internal/host/export_stream_test.go` (modify/create)                                                                                                                                                              | `api.export` rows, the fitness functions, the served chain serves a download                                      |
| `internal/host/{server.go,wire_exports.go,bridges/}`, `cmd/worker/wire_exports.go`                                                                                                                                                                                                                                               | The request port passed to every module's export routes; builders bound to the job                                |
| `internal/identity/domain/permission/{permission.go,permission_test.go}`, `internal/identity/app/seed/{role_catalog.go,role_catalog_test.go}` (modify)                                                                                                                                                                           | The new permissions and their grants                                                                              |
| `internal/identity/app/query/company_gst.go` and Identity's company reader adapter (modify), `internal/host/bridges/{member_names.go,company_gstin.go}` (modify/create)                                                                                                                                                          | Cross-module reads through bridges                                                                                |
| `internal/purchase/ports/{jobwork_http.go,itc04_csv.go,exports_http.go,export_columns.go,reports_http.go,listspecs.go}` (modify/create)                                                                                                                                                                                          | ITC-04 to `/export`, purchase exports and reports                                                                 |
| `internal/purchase/app/query/{purchase_register.go,itc_summary.go,purchase_lines.go}` + tests, `adapters/sql/{reports.sql,export_counts.sql}`, `adapters/reports_pg.go`, `adapters/reports_explain_integration_test.go` (create)                                                                                                 | Purchase reports and counts                                                                                       |
| `internal/orders/ports/{exports_http.go,export_columns.go,reports_http.go,gstr1_files.go,listspecs.go}` + tests, `ports/testdata/gstr1/*` (create); `ports/{list_http.go,receivables_http.go,customer_accounts_http.go,cheques_http.go,deposit_slips_http.go}` (modify: request parsers extracted)                               | Orders exports and reports                                                                                        |
| `internal/orders/app/query/{report_period.go,sales_register.go,gstr1.go,gstr1_build.go,gstr1_sections.go,gstr3b.go,company_gstin.go}` + tests, `app/query/testdata/gstr1_cases.json` (create); `adapters/sql/{reports.sql,export_counts.sql}`, `adapters/reports_pg.go`, `adapters/reports_explain_integration_test.go` (create) | Orders reports and counts                                                                                         |
| `internal/crm/ports/{http.go,exports_http.go,listspecs.go}`, `internal/crm/app/query/member_names.go`, `adapters/sql/export_counts.sql` (modify/create)                                                                                                                                                                          | Leads and follow-ups exports                                                                                      |
| `internal/inventory/ports/{http.go,exports_http.go,listspecs.go}`, `adapters/sql/export_counts.sql` (create/modify)                                                                                                                                                                                                              | Medicines and Batches exports (over w3's batch register)                                                          |
| `internal/common/objectstore/` (moved from `internal/documents/adapters`), `internal/exports/{domain,app,adapters,ports,integrationevents}` (create)                                                                                                                                                                             | Object store; export requests, job, routes, events (Tasks 6A-6E)                                                  |
| `migrations/<v>_orders_credit_notes_issued_index.sql`, `<v>_purchase_bills_bill_date_index.sql` (create; versions at merge; `orders.invoices.seller_gstin` comes from PBI-01)                                                                                                                                                    | Indexes and generated columns                                                                                     |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, `docs/MODULES.md` (modify)                                                                                                                                                                                                                                                        | Contract, change log, module map                                                                                  |

---

### Task 1: ADR-EXPORT, the decision record

**Files:** Create `docs/adr/00NN-exports-and-reports-are-audited-reads.md`; modify ADR 0087 (one amendment line under Decision 5: "Exports: a request routed to a GET pattern ending in `/export` is recorded like a write, as `api.export`, refusals and pre-routing refusals included (ADR-EXPORT)") and ADR 0051 (two lines: "`reportperiod`: kernel leaf; report periods and caps (ADR-EXPORT)"; "`tablehttp`: ports-only; the column spec, report envelope and exporter (ADR-EXPORT)").

- [ ] **Step 1:** Write the ADR: Context (D12, D13, PA-R5, PAQ8: exports are GETs, ADR 0087 skips reads; the BFF's 10 s time to first byte and the server's 30 s write timeout); Decision (the export rule; own company only, impersonation refused; probe then stream with the exact limits, the deadline extension through `http.ResponseController`, aborting after the headers with `http.ErrAbortHandler`; the injected exporter; walk the list's handler with its `ListSpec`; the column spec drives JSON/CSV/XLSX; the report envelope v0 and its limits; the period rule; report and export permissions; the audit payload and what is never recorded; the two packages that may set `Content-Disposition`: `internal/common/tablehttp` and `internal/documents/ports`, the latter because an archived business document under its own read permission is not a data export); Consequences (one row per export; at most 4 streaming exports per process, memory bounded by a page per export plus excelize's spill file; v0 reports capped at 5,000 rows; async export jobs are a follow-up); Fitness functions (the tests named in Tasks 3 and 4).
- [ ] **Step 2:** `task lint` (markdown) → PASS. **Commit** `docs(adr): exports and reports are audited reads (ADR-EXPORT)`.

---

### Task 2: `reportperiod`, `tablehttp` columns, refusals, the report envelope and its schema

**Files:**

- Create: `internal/common/reportperiod/{doc.go,period.go,return_period.go}`, `period_test.go`, `return_period_test.go`; `internal/common/tablehttp/{doc.go,column.go,refusal.go,report.go}`, `column_test.go`, `refusal_test.go`, `report_test.go`
- Modify: `internal/architecture/kernel_arch_test.go` (`kernelLeaves["reportperiod"] = "report periods, return periods and report caps (ADR-EXPORT)"`, `kernelPortsOnly["tablehttp"] = "the column spec, report envelope and exporter (ADR-EXPORT)"`); `api/openapi.yaml` (`components/schemas/Report`, `ReportColumn`, `ReportRef`, `Gstr1Section` enum `[summary, b2b, b2cl, b2cs, cdnr, cdnur, nil, hsn-b2b, hsn-b2c, docs]`, `ExportFormat` enum `[csv, xlsx, json]`; `components/responses` for the shared refusals with `max_rows`); `docs/BFF_API_CHANGES.md` (open `5ae`)

**Interfaces (produced, used by every later task and by 4.1):**

```go
// reportperiod (kernel leaf: stdlib, expiry)
type Period struct{ From, To time.Time }                         // date-only, inclusive
func Parse(fromRaw, toRaw string) (Period, *Error)               // both required, YYYY-MM-DD, to >= from, span <= MaxPeriodDays
func (p Period) Instants(offsetMinutes int) (start, end time.Time) // [DayStart(From), DayStart(To+1))
func ReturnPeriod(p Period) (fp string, err *Error)              // "MMYYYY" of the last month; a calendar month or an FY quarter (QuarterOf) only
func FinancialYearOf(day time.Time) (start, end time.Time, label string) // business day → Indian FY [1 Apr, 31 Mar], label "YYYY-YY" (equal to invoicenumber.FromDate)
func ParseFinancialYear(raw string) (start, end time.Time, err *Error)   // "YYYY-YY", tail = start+1 mod 100; else CodeInvalidPeriod (w4 go-2 growth `fy`)
func QuarterOf(day time.Time) (start, end time.Time, n int)          // Indian FY quarter of a business day: Q1 Apr–Jun … Q4 Jan–Mar (w4 go-5 Home clock)
type Error struct{ Code string; Fields map[string][]string }     // CodeInvalidPeriod, CodePeriodTooLong, CodeInvalidReturnPeriod
const MaxPeriodDays = 366; const MaxReportRows = 5_000; const MaxGSTSourceRows = 100_000

// tablehttp (ports-only)
type Kind string // KindText "text", KindDate "date", KindMoney "money", KindQuantity "quantity", KindRate "rate", KindFlag "flag"
type Cell struct{ /* unexported: kind, text, n int64, date time.Time, flag bool, empty bool */ }
func Text(s string) Cell; func Date(t time.Time) Cell /* zero → empty */; func Money(paise int64) Cell
func Quantity(n int64) Cell; func Rate(bps int) Cell; func Flag(b bool) Cell; func Empty(k Kind) Cell
func (c Cell) JSON() any      // string | int64 | bool | nil
func (c Cell) CSV() string    // rupees "1234.50", ISO date, percent "2.5", "Yes"/"No", text as is (csvsafe applied by the writer)
type ColumnMeta struct{ Key, Label string; Kind Kind; Total bool; Priority int }
type Column[T any] struct { ColumnMeta; Value func(T) Cell }
func CheckColumns[T any](cols []Column[T]) error // keys unique and snake_case, Priority 1..3, Total only on money/quantity, Value non-nil
type Ref struct{ Kind, ID string } // Kind: "order" | "bill" | "debit_note"
func ParsePeriod(q url.Values) (reportperiod.Period, *Refusal)   // maps reportperiod.Error to a Refusal (400 / 422)
type Refusal struct{ Status int; Code, Message string; Fields map[string][]string; MaxRows int }
func (r *Refusal) Write(w http.ResponseWriter) // httpanswer.Problem shape + "max_rows" when MaxRows > 0
type ReportMeta struct{ Key, Title string; Period reportperiod.Period; GeneratedAt time.Time }
func WriteReport[T any](w http.ResponseWriter, meta ReportMeta, cols []Column[T], rows []T, ref func(T) *Ref) // rows > MaxReportRows → report_too_large; totals summed per Total column
// codes: CodeReportTooLarge, CodeInvalidFormat
```

- [ ] **Step 1: Write the failing tests**

```go
// reportperiod
func TestParse_ValidatesEachSide(t *testing.T) // table: missing from → Fields{"from":["invalid_period"]}; "2026-02-30" → invalid on its side; to before from → both; 367 days → period_too_long; 2026-04-01..2027-03-31 (365) ok; 2027-04-01..2028-03-31 (366, leap) ok
func TestPeriod_InstantsAreTheIndianBusinessDays(t *testing.T) // offset 330: From 2026-11-01 → 2026-10-31T18:30:00Z; To 2026-11-30 → end 2026-11-30T18:30:00Z
func TestReturnPeriod_MonthOrFYQuarterOnly(t *testing.T) // 2026-11-01..30 → "112026"; 2026-10-01..2026-12-31 → "122026"; 2027-01-01..2027-03-31 → "032027"; 2026-11-01..2026-12-31 → invalid_return_period; 2026-11-02..30 → invalid; 2026-05-01..2026-07-31 (not an FY quarter) → invalid
func TestQuarterOf_EachQuarterAndBoundaries(t *testing.T) // 2026-04-01 Q1; 2026-06-30 Q1; 2026-12-31 Q3; 2027-01-01 Q4; 2027-03-31 Q4
func TestFinancialYearOf_AndParse(t *testing.T)             // 2027-03-31 → 2026-27; 2027-04-01 → 2027-28; "2026-27" ok; "2026-28", "26-27" → invalid_period
// tablehttp
func TestCell_FormatsEachKindForJSONAndCSV(t *testing.T) // Money(123450).CSV()=="1234.50", Money(-5).CSV()=="-0.05", Rate(250).CSV()=="2.5", Rate(1800).CSV()=="18", Date(zero).JSON()==nil, Date(d).JSON()=="2026-11-03", Flag(true).CSV()=="Yes", Money(7).JSON()==int64(7)
func TestCheckColumns_RefusesDuplicateKeysTotalsOnTextAndMissingValues(t *testing.T)
func TestParsePeriod_MapsTheLeafsErrors(t *testing.T) // invalid_period 400 with errors.from; period_too_long 422
func TestWriteReport_EnvelopeAndTotals(t *testing.T) // decode: key/title/period/columns as given; rows keyed by column keys; totals only for Total columns and equal the sums; row_count; has_more false; ref present only when ref(t) != nil
func TestWriteReport_OverTheCapRefuses(t *testing.T) // MaxReportRows+1 rows → 422, error "report_too_large", max_rows 5000, no "rows" member
func TestReportSchema_MatchesTheEnvelope(t *testing.T) // the envelope WriteReport emits validates against components/schemas/Report in api/openapi.yaml
```

- [ ] **Step 2: Run** `go test ./internal/common/reportperiod/... ./internal/common/tablehttp/...` → FAIL (packages missing).
- [ ] **Step 3: Implement.** `Parse` uses `time.Parse(time.DateOnly, …)`; `Instants` calls `expiry.DayStart`; `FinancialYearOf` (month < April → the previous year starts the FY), `ParseFinancialYear` and `QuarterOf` (Apr-Jun, Jul-Sep, Oct-Dec, Jan-Mar) with stdlib only over business-day dates (never an instant: callers pass `expiry.BusinessDay(at, offset)`); add `TestFinancialYear_MatchesInvoiceNumbering` in `internal/orders/domain/invoicenumber/invoicenumber_test.go` (orders may import a kernel leaf; the leaf never imports orders) pinning `reportperiod.FinancialYearOf(d).label == invoicenumber.FromDate(d)` on 31 Mar / 1 Apr of three years and both parsers equal on valid and invalid strings; check `leafImportRefused` admits `expiry`; if it does not, `Instants` takes the offset and computes with stdlib only. Money and rate rendering mirror `purchase/ports/itc04_csv.go` (`rupees`, `ratePercent`), which Task 6 then deletes in favour of these.
- [ ] **Step 4: Run** the tests, `task test:arch` (classification, purity, ports-only) → PASS.
- [ ] **Step 5: Commit** `feat(reports): the report period leaf, the column spec and the report envelope with its schema (ADR-EXPORT)`.

---

### Task 3: The exporter: probe, stream, slots and the files gate

**Waits on:** w3-lists-daily plan 1 merged (`listquery.ListSpec`).

**Files:**

- Create: `internal/common/tablehttp/{exporter.go,export.go,book.go,file.go}`, `exporter_test.go`, `export_test.go`, `book_test.go`, `file_test.go`; `internal/architecture/export_files_arch_test.go` (+ `testdata/export_files/` plants); `cmd/api/export_stream_test.go`
- Modify: `internal/common/httpmw/requestlog.go` (`func (w *statusCapture) Unwrap() http.ResponseWriter`), the `cmd/api` composition root (build one exporter; pass it to each module's HTTP server dependencies as `Exporter *tablehttp.Exporter`)

**Interfaces:**

```go
type Exporter struct{ /* unexported: slots chan struct{}, deadline time.Duration, now func() time.Time */ }
func NewExporter(slots int, deadline time.Duration, now func() time.Time) *Exporter // built once in cmd/api; tests build their own
const ExportPageSize = 200; const MaxExportRows = 100_000; const ExportSlots = 4; const ExportDeadline = 5 * time.Minute
type Format string // FormatCSV "csv", FormatXLSX "xlsx", FormatJSON "json" (SendFile only)
func ParseFormat(raw string, allowed ...Format) (Format, *Refusal) // "" or other → invalid_format 400
// Probe counts the export's rows up to limit (the list's Count<List>Capped with the same query).
type Probe func(ctx context.Context, limit int) (int, error)
type Export[T any] struct {
	Stem       string             // file name stem: "leads", "sales-register"
	Sheet      string             // XLSX sheet name
	List       listquery.ListSpec // the list's (or report's) route and filter keys: what the audit records
	Columns    []Column[T]
	TextParams []string           // filter keys recorded "set" whatever their value (search, phone, names)
	Totals     bool               // XLSX totals row (reports)
}
type Outcome struct{ Format Format; Rows int; Params map[string]string; Refused, Aborted bool }
type Note func(ctx context.Context, o Outcome)
// Walk yields rows in order until it returns or yield answers false; an error aborts the export.
type Walk[T any] func(ctx context.Context, yield func(T) bool) error
func Run[T any](ex *Exporter, w http.ResponseWriter, r *http.Request, spec Export[T], probe Probe, walk Walk[T], offsetMinutes int, note Note)
type BookSheet struct{ Name string; Columns []ColumnMeta; Rows [][]Cell; Totals bool }
type Book struct{ Stem string; List listquery.ListSpec; TextParams []string; Sheets []BookSheet }
func RunBook(ex *Exporter, w http.ResponseWriter, r *http.Request, book Book, probe Probe, offsetMinutes int, note Note) // one XLSX, a sheet each (GSTR-1)
type File struct{ Name, ContentType string; Format Format; List listquery.ListSpec; TextParams []string }
func SendFile(ex *Exporter, w http.ResponseWriter, r *http.Request, f File, probe Probe, write func(ctx context.Context, w io.Writer) (rows int, err error), note Note) // raw formats: ITC-04 CSV, GSTR-1 JSON / offline CSV
func AuditParams(q url.Values, list listquery.ListSpec, text []string) map[string]string // keys of list.Filters plus "sort" present on q: canonical UUID, YYYY-MM-DD or ^[a-z0-9_.-]{1,32}$ kept, else "set"; a text key always "set"
// codes: CodeExportTooLarge, CodeExportBusy; audit code CodeExportAborted
```

`Run` (and the other two the same way): parse `format` → take a slot (none → 429 `export_busy`, `Retry-After: 5`) → `probe(ctx, MaxExportRows+1)` (over → 422 `export_too_large`, `max_rows`; error → 500 problem) → `http.NewResponseController(w).SetWriteDeadline(now + deadline)` → headers (`Content-Type` `text/csv; charset=utf-8` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `Content-Disposition: attachment; filename="<Stem>-<business day>.<ext>"`, `Cache-Control: no-store`), `WriteHeader(200)`, `Flush` → CSV: BOM and header row, then each page's rows (`csv.Writer` over `csvsafe.Row`) with a `Flush` after every `ExportPageSize` rows; XLSX: rows into an excelize `StreamWriter` (which spills to a temp file), the workbook written at the end → stop at `MaxExportRows` rows whatever the walk yields. A walk error or a write error after the headers: `note(Outcome{Aborted: true, Rows: n})`, then `panic(http.ErrAbortHandler)` (the chunked body never ends; `httpmw.Recover` propagates it unchanged). `note` is called exactly once on every path (refusals `Refused: true`, rows 0). The slot is held until the last byte.

- [ ] **Step 1: Write the failing tests**

```go
func TestRun_CSVHasBOMHeaderAndFormattedCells(t *testing.T) // body starts "\uFEFF"; first line = labels; a money cell "1234.50"; a date "2026-11-03"; CRLF
func TestRun_XLSXHasTypedCellsFrozenHeaderAndTotals(t *testing.T) // open with excelize: A1 bold label; B2 numeric 1234.5 with format "#,##0.00"; date cell typed; with Totals a last row "Total" summing the Total columns; pane frozen at row 2
func TestRun_NeutralisesFormulaCells(t *testing.T) // Text(`=HYPERLINK("x")`) → CSV `'=HYPERLINK(""x"")` quoted; XLSX cell type string, value unchanged, no formula (GetCellFormula == "")
func TestRun_OverTheCapRefusesBeforeAnyByte(t *testing.T) // probe answers MaxExportRows+1 → 422 export_too_large, max_rows 100000, no Content-Disposition, the walk never called, note(Refused, Rows 0)
func TestRun_HeadersLeaveBeforeTheWalk(t *testing.T) // a walk blocked on a channel: the recorder has status 200, the Content-Disposition and one Flush before the walk yields its first row
func TestRun_FlushesEveryPage(t *testing.T) // 450 rows → at least 3 flushes after the header flush
func TestRun_AFailureAfterTheHeadersAbortsTheConnection(t *testing.T) // walk errors after 3 rows → panics http.ErrAbortHandler; note called once with Aborted, Rows 3
func TestRun_BusyWhenEverySlotIsTaken(t *testing.T) // NewExporter(2, …): 2 walks blocked, the 3rd → 429 export_busy, Retry-After "5"; releasing one lets a 4th run (the test's own exporter: no shared state)
func TestRun_ExtendsTheWriteDeadline(t *testing.T) // httptest.Server with WriteTimeout 1s; exporter deadline 5s; a walk of 2s completes and the client reads every row
func TestRun_FileNameIsTheBusinessDay(t *testing.T) // now 2026-11-30T19:00:00Z, offset 330 → filename="leads-2026-12-01.csv"
func TestRun_NotesFormatRowsAndParams(t *testing.T) // List.Filters [q status assignee], TextParams [q]; q=ram&status=open&assignee=<uuid>&foo=1 → Params{q:"set", status:"open", assignee:<uuid>}, Rows 2, Format csv
func TestRun_InvalidFormat(t *testing.T) // format=pdf → 400 invalid_format, note Refused
func TestRunBook_OneSheetEach(t *testing.T) // two sheets of different columns: both present, each with its header and totals
func TestSendFile_ProbesThenStreamsTheWriter(t *testing.T)
func TestAuditParams_NeverKeepsFreeText(t *testing.T) // a text key is "set" whatever its value ("9876543210", "ram"); a key outside List.Filters is absent; a declared key with "Ram Kumar" (space, capitals) is "set"
// cmd/api
func TestExport_StreamsThroughTheServedChain(t *testing.T) // the real middleware chain main builds (request log, recover, authn, audit) around a test export route on an httptest.Server: SetWriteDeadline and Flush reach the connection (no http.ErrNotSupported), the client sees the headers before the body ends
```

```go
// arch gate
func TestArch_OnlyTheExporterWritesFiles(t *testing.T) // no production .go file outside internal/common/tablehttp and internal/documents/ports contains "content-disposition" (case-insensitive); plants in testdata, one per spelling ("Content-Disposition", "content-disposition"), each named as the offender
```

- [ ] **Step 2: Run** `go test ./internal/common/tablehttp/... ./cmd/api/... -run 'Run|Book|SendFile|AuditParams|StreamsThrough' && go test -run TestArch_OnlyTheExporterWritesFiles ./internal/architecture/...` → FAIL (the arch gate also fails on `purchase/ports/itc04_csv.go`: expected until Task 6; add it to the gate's `pendingUntilTask6` list with a comment; Task 6 removes the entry and the list. `internal/documents/ports` is admitted by name even before 1.10 creates it).
- [ ] **Step 3: Implement.** Every `http.ResponseWriter` wrapper on the export path exposes `Unwrap()` (`authn`'s two already do; `httpmw.statusCapture` gains it); `TestExport_StreamsThroughTheServedChain` is what proves it.
- [ ] **Step 4: Run** the tests, `task test:arch`, `go vet ./internal/common/... ./cmd/api/...` → PASS.
- [ ] **Step 5: Commit** `feat(tablehttp): the exporter (count probe, streamed CSV and XLSX, injected slots, deadline) and the files gate`.

---

### Task 4: The edge records every export; impersonation is refused

**Files:**

- Create: `internal/identity/ports/authn/export_audit.go`, `export_audit_test.go`; `cmd/api/export_audit_gate_test.go`
- Modify: `internal/identity/ports/authn/write_audit.go` (`AuditWrites` stashes the record holder on GET too; after routing it stamps `IsExport: IsExportRoute(routed.Pattern)` and records a routed export; the record is written in a `defer` that re-panics `http.ErrAbortHandler` after recording, so an aborted stream still leaves its row; `WriteRecord` gains `IsExport bool` and `Export *ExportRecord`), `write_audit_prerouting.go` (a refusal whose resolved route `IsExportRoute` is treated as a write: its row, with `IsExport`), `session_policy.go` (`ImpersonationRefused` answers true for every export pattern; the doc comment's list gains "every export route (ADR-EXPORT)"), `internal/common/audit/reader.go` (`ActionAPIExport = "api.export"`), `cmd/api/write_audit.go` (`rowEntry`: action `api.export` when `rec.IsExport`, whatever `rec.Export`; the export members when `rec.Export != nil`; an operator's attempt (`rec.Scoped`) is one `api.export` row with `is_platform: true`), `internal/architecture/audit_arch_test.go` only if its writer count changes (it should not: the edge recorder is the same writer)

**Interfaces:**

- `type ExportRecord struct{ Format string; Rows int; Params map[string]string; Aborted bool }`
- `func NoteExport(ctx context.Context, o tablehttp.Outcome)` (a `tablehttp.Note`): fills `Export` on the request's record; outside an export route it does nothing.
- `func IsExportRoute(pattern string) bool` (`GET ` prefix and `/export` suffix).
- Payload members on `api.export` rows: `format`, `rows`, `params` (omitted when empty), `code: "export_aborted"` when `Aborted`; everything else as `api.write` (`method`, `route`, `path_ids`, `status`, `code`, `membership_id`, `is_super_user`, `is_platform`, `client_supplied`). A refused export without a handler note records `format` from the query only when it is `csv`, `xlsx` or `json`.

- [ ] **Step 1: Write the failing tests**

```go
// authn unit
func TestAuditWrites_RecordsAnExportRouteOnce(t *testing.T) // mux GET /api/v1/x/export handler calls NoteExport(csv, 3) → one record, Method GET, IsExport, Export{csv,3}
func TestAuditWrites_LeavesOrdinaryReadsAlone(t *testing.T) // GET /api/v1/x and GET /api/v1/x/{id} → no record
func TestAuditWrites_ARefusedExportIsAPIExport(t *testing.T) // gate answers 403 before the handler → one record, Status 403, Code "forbidden", IsExport, Export nil
func TestAuditWrites_AnAbortedStreamStillRecords(t *testing.T) // handler notes Aborted then panics http.ErrAbortHandler → one record (status 200, Export.Aborted), and the panic propagates
func TestAuditRefusalsBeforeRouting_RecordsARefusedExport(t *testing.T) // a verified caller's 429 on GET /api/v1/x/export before the mux → one row, IsExport
func TestImpersonationRefused_EveryExportRoute(t *testing.T) // "GET /api/v1/crm/leads/export" → true; "GET /api/v1/crm/leads" → false (unchanged)
func TestNoteExport_OutsideAnExportDoesNothing(t *testing.T)
// cmd/api
func TestWriteAudit_AnExportRowIsAPIExportWithItsMembers(t *testing.T) // rowEntry: Action "api.export", payload format/rows/params, succeeded on 200; Aborted → code export_aborted
func TestWriteAudit_AnOperatorsExportAttemptIsOneRow(t *testing.T) // rec.Scoped refused export → exactly one row of any action, api.export, is_platform true
func TestExportAudit_EveryExportRouteIsAudited(t *testing.T) // builds the tree main serves (as TestWriteAudit_EveryWriteRouteIsAudited does); every spec GET whose path ends in /export, sent with no session, leaves exactly one api.export row naming its pattern; the scan must find at least 1 (Task 21 pins the exact count)
func TestExportAudit_ImpersonationIsRefusedAndRecorded(t *testing.T) // an impersonation token on an export route → 403 impersonation_not_allowed, one api.export row
func TestExportAudit_GateNamesAnUnauditedExport(t *testing.T) // a GET /api/v1/sneaky/export served outside the audited mux is named
func TestExportAudit_ASearchTextIsNeverRecorded(t *testing.T) // e2e-level: an export with q=<a phone> stores params.q == "set"
```

- [ ] **Step 2: Run** `go test ./internal/identity/ports/authn/... ./cmd/api/... -run 'Export|AuditWrites|AuditRefusals|ImpersonationRefused'` → FAIL.
- [ ] **Step 3: Implement.** Keep `isReadMethod` as the scope gate's partition; the audit decides by the routed pattern after `next.ServeHTTP` (as it already does with `routed.Pattern`). The record path, deadline (`AuditWriteTimeout`), failure counter and "never a body" are the write path's own. The arch test that checks the impersonation list against registered routes keeps passing (the export rule is a rule, not list entries).
- [ ] **Step 4: Run** the tests, `TestWriteAudit_*` and the impersonation policy tests (unchanged and green), `task test:arch` → PASS.
- [ ] **Step 5: Commit** `feat(audit): every export route leaves one api.export row at the edge, refusals and aborts included; impersonation never exports (ADR-EXPORT, amends ADR 0087)`.

---

### Task 5: The report and export permissions and their grants

**Files:**

- Modify: `internal/identity/domain/permission/permission.go` (struct fields, values, `allNames`), `permission_test.go`; `internal/identity/app/seed/role_catalog.go`, `role_catalog_test.go`; `api/openapi.yaml` (the permission list in `info.description` if it enumerates them); `docs/BFF_API_CHANGES.md` (section `5ae`)

**Interfaces (names, exactly):**

- New group `Reports reportsPermissions` with `type reportsGroupPermissions struct{ View, Export string }` and `type reportsPermissions struct{ Sales, GST, Purchase reportsGroupPermissions }`: `reports.sales.view`, `reports.sales.export`, `reports.gst.view`, `reports.gst.export`, `reports.purchase.view`, `reports.purchase.export`.
- `Export` field added to: `crmLeadsPermissions` (`crm.leads.export`), `ordersQuotationsPermissions` (`orders.quotations.export`), `ordersOrdersPermissions` (`orders.orders.export`), `ordersPaymentsPermissions` (`orders.payments.export`), `ordersInvoicesPermissions` (`orders.invoices.export`), `inventoryCatalogPermissions` (`inventory.catalog.export`), `inventoryStockPermissions` (`inventory.stock.export`), `purchaseSuppliersPermissions` (`purchase.suppliers.export`), `purchaseBillsPermissions` (`purchase.bills.export`), `purchasePaymentsPermissions` (`purchase.payments.export`), `purchaseReadManagePermissions` (gives `purchase.orders.export`, `purchase.materials.export`, `purchase.jobwork.export`).
- Seed bundles: `reportsSalesView`, `reportsSalesFull` (view + export), `reportsGSTFull`, `reportsPurchaseFull`, `exportsSalesChain` (`crm.leads.export`, `orders.quotations.export`, `orders.orders.export`, `orders.payments.export`), `exportsAccounts` (`orders.orders.export`, `orders.invoices.export`, `orders.payments.export`, `inventory.stock.export`, `purchase.suppliers.export`, `purchase.bills.export`, `purchase.payments.export`, `purchase.jobwork.export`), `exportsPurchase` (`inventory.catalog.export`, `inventory.stock.export`, every `purchase.*.export`), `exportsDispatch` (`orders.orders.export`, `inventory.stock.export`).
- Grants (spec call 12, exactly): Senior Manager and Sales Manager: `reportsSalesFull` + `exportsSalesChain`; Team Lead and Sales Executive: `reportsSalesView`; Accounts Manager: `reportsSalesFull` + `reportsGSTFull` + `reportsPurchaseFull` + `exportsAccounts`; Accounts Executive: `reportsSalesView` + `reportsGSTFull` + `reportsPurchaseFull` (no list export: it is `HierarchyLevelDefault`, role_catalog.go:276); Purchase Manager: `exportsPurchase` + `reportsPurchaseFull` (the purchase register and purchase lines, view and export; not the ITC summary, which is gated `reports.gst.*` and stays with the accounts roles: controller ruling 2026-12-17, spec call 12, consolidation item 10); Dispatch Manager: `exportsDispatch`; Office Administrator and the Owner through tenant.admin.

- [ ] **Step 1: Write the failing tests**

```go
func TestIdentityPermissions_Catalogue(t *testing.T) // (extended) the 19 names are known, unique, not platform-reserved, implied by tenant.admin, requestable
func TestDefaultRoleCatalog_ReportAndExportGrants(t *testing.T) // table: role → exactly the report/export names above (and no other *.export / reports.*)
func TestDefaultRoleCatalog_GSTReportsOnlyAccountsRoles(t *testing.T) // the roles holding any reports.gst.* (GSTR-1, GSTR-3B, ITC summary) are exactly Accounts Manager and Accounts Executive (tenant.admin aside); each holds orders.orders.read_all
func TestDefaultRoleCatalog_PurchaseReportsAccountsAndPurchaseManager(t *testing.T) // the roles holding reports.purchase.* are exactly Accounts Manager, Accounts Executive and Purchase Manager (tenant.admin aside); the Purchase Manager holds no reports.gst.*
func TestDefaultRoleCatalog_NoExecutiveExportsAList(t *testing.T) // HierarchyLevelDefault roles hold no "<module>.<group>.export" whose module is not "reports"; a plant role holding crm.leads.export at Default level fails it, one holding only reports.gst.export does not
```

- [ ] **Step 2: Run** `go test ./internal/identity/domain/permission/... ./internal/identity/app/seed/...` → FAIL.
- [ ] **Step 3: Implement.** Keep the existing invariants green (`TestDefaultRoleCatalog_NoCompanyWideSightBelowAdminTier`, `TestDefaultRoleCatalog_OnlyKnownTenantPermissions`). Pre-launch: no migration rewrites existing roles (dev data is re-seeded).
- [ ] **Step 4: Run** the tests, `task test:arch` → PASS.
- [ ] **Step 5: Commit** `feat(identity): reports.{sales,gst,purchase}.{view,export} and one export permission per list group, granted as the spec says`.

---

### Task 6: ITC-04 moves to `/export` (the first export route, end to end)

**Files:**

- Modify: `internal/purchase/ports/jobwork_http.go` (`GET /api/v1/purchase/job-work-returns` answers JSON only: `format` and `table` are refused `invalid_filter` if present; new `GET /api/v1/purchase/job-work-returns/export?from&to&table=4|5A` wrapped `RejectTenantScope`, `read` + `purchase.jobwork.export`), `itc04_csv.go` (writes the table rows to an `io.Writer`; sent through `ex.SendFile` with `File{Name: "itc-04-table-<t>-<from>-to-<to>.csv", Format: csv, List: {Route, Filters: [from, to, table]}}` and `authn.NoteExport`; the probe is the existing read, already capped by `period_too_large` at 10,000 rows, run before the headers; `rupees` / `ratePercent` replaced by `tablehttp` cells' CSV), `internal/purchase/ports` HTTP server dependencies (`Exporter`), `internal/architecture/export_files_arch_test.go` (remove the pending list), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`
- Test: `internal/purchase/ports/jobwork_http_test.go` (or the file holding the ITC-04 port tests), `cmd/api/purchase_itc04_export_e2e_test.go`

- [ ] **Step 1: Write the failing tests**

```go
func TestITC04_CSVIsServedOnlyOnTheExportRoute(t *testing.T) // GET job-work-returns?format=csv → 400 invalid_filter; GET …/export?table=4 → 200 text/csv, attachment filename "itc-04-table-4-<from>-to-<to>.csv", the same header as before
func TestE2E_ITC04Export_LeavesOneExportRow(t *testing.T) // an accounts member exports table 5A: one api.export row, format csv, rows = the table's rows, params {from,to,table}
func TestE2E_ITC04Export_NeedsTheExportPermission(t *testing.T) // jobwork.read without jobwork.export → 403, one refused api.export row
func TestE2E_ITC04Export_RefusedInsideOperatorScope(t *testing.T) // X-Tenant-Id → 403 tenant_scope_not_supported
func TestE2E_ITC04Export_RefusedToImpersonation(t *testing.T) // an impersonation token → 403 impersonation_not_allowed, one api.export row
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the tests, `task test:arch` (files gate now strict, `TestExportAudit_EveryExportRouteIsAudited` finds 1), `task test:int:compile` → PASS.
- [ ] **Step 5: Commit** `feat(purchase): the ITC-04 file is an audited export at job-work-returns/export`. Merge together with the web plan's Task 2 (no shim; the old `?format=csv` download stops working at this merge).

---

### Task 6A: Object store in the kernel, and an exports bucket

**Files:**

- Create: `internal/common/objectstore/{objectstore.go,s3.go,s3_integration_test.go}` (moved from `internal/documents/adapters/objectstore_s3.go` and `objectstore_s3_integration_test.go`)
- Create: `internal/common/objectstore/kernel.go` (`//lk:kernel substrate the S3 object store (documents, exports)`), with its line under "Substrate" in `docs/adr/0051-single-module-types-move-to-identity.md`; `internal/common/objectstore/errors.go` (`ErrObjectExists`, `ErrObjectNotFound`, `ErrRetentionNotConfigured`)
- Modify: `internal/documents/app/ports.go` and `app/query/shared_document.go` alias the three sentinels (`var ErrObjectNotFound = objectstore.ErrObjectNotFound`), so their users keep compiling; `internal/documents/adapters/render_archive_integration_test.go` and every other constructor call of the moved store
- Modify: the documents imports of it (`internal/host/wire_documents.go` `wireObjectStore`, `cmd/worker/wire_documents.go` `wireObjectStore`); `internal/common/config/config.go` (`ObjectStoreConfig` gains `ExportsBucket string` `koanf:"exports_bucket"`, env `LEADKART_OBJECT_STORE__EXPORTS_BUCKET`, beside `Bucket` in the struct, the known-key map and the validation cases of `common/config/documents_test.go`); `docker/compose.yml` (api and worker env, default `leadkart-dev-exports`; the minio bucket init creates that bucket without Object Lock with a 1-day lifecycle expiry); `docker/compose.prod.yml` (required for api AND worker as `${LEADKART_OBJECT_STORE__EXPORTS_BUCKET:?...}`; header bucket note)

**Interfaces:** `objectstore.NewS3(cfg config.ObjectStoreConfig)` keeps `Put([]byte)`, `Get`, `CheckRetention`; add `PutFile(ctx, key, path, contentType string) error` for a streamed upload with no retention. The unconfigured store moves with it. Documents keeps its own consumer interface; no behaviour changes there.

- [ ] **Step 1: Write the failing test** `TestS3_PutFileThenGetRoundTrips` (integration; the exports bucket has no Object Lock).
- [ ] **Step 2: Run** → FAIL. **Step 3: Move and implement.** **Step 4: Run** the moved documents tests, `go build ./...`, `task test:arch`, `task test:int:compile` → PASS.
- [ ] **Step 5: Commit** `refactor(objectstore): the S3 client is common; an exports bucket beside documents`.

---

### Task 6B: Module `internal/exports`: requests, events, status and download

**Files:**

- Create: `internal/exports/domain/exportrequest/{exportrequest.go,repository.go}`, `app/{application.go,command/request_export.go,query/{get_export.go,open_export_file.go},builder.go}`, `adapters/{exportrequest_pg.go,sql/requests.sql}`, `ports/{http.go,routes.go,http_test.go,route_spec_test.go}`, `integrationevents/{event.go,catalogue.go,registry.go,mapping.go,arch_test.go}`; `internal/common/tablehttp/{requests.go,download.go}`; `internal/host/{wire_exports.go,bridges/export_builders.go}`; `migrations/<v>_exports_requests.sql` (schema `exports`, table, RLS), `<v>_exports_grants.sql`
- Modify, to register the module (the arch tests fail until each lists it): `sqlc.yaml`; `internal/common/pg/privileges.go` (schema list, table privileges, grants migration list, its error text); `internal/architecture/multi_tenancy_arch_test.go` (module map), `route_gate_table_arch_test.go` (rows), `session_policy_arch_test.go` (import of `ports.AddRoutes`), `event_schema_arch_test.go` (`"exports": eventsOf(exportsevents.Catalogue())`); `internal/common/audit/reader.go` (`Modules`), `internal/identity/ports/listspecs.go` (activity module enum), `api/openapi.yaml` (module enum, tag, routes); `.github/workflows/ci.yml` (matrix `{ name: exports, pkg: ./internal/exports/... }`); `internal/host/server.go` (wiring, object store on `ExportsBucket`); `CLAUDE.md` (13 bounded contexts)
- Modify, for the audit wrap: `internal/common/authn/export_audit.go` (`IsExportRoute` accepts `GET …/export`, `POST …/export` and `GET /api/v1/exports/{id}/file`; `mayBeExport`, used by `write_audit.go` and `write_audit_prerouting.go`, also matches a path `/api/v1/exports/…/file`, which its `/export` suffix check never does; `ExportRecord` gains `Route`) and `export_audit_test.go` (`POST …/export` is now true); `internal/host/write_audit.go` (payload `export_route`); `internal/host/export_audit_gate_test.go` (`specExports` also lists `POST …/export` and the file route)

**Interfaces:**

- `exports.requests`: `id`, `tenant_id`, `membership_id`, `route`, `name`, `format`, `query`, `claims jsonb` (verified claims, never the token), `status` (`pending|ready|failed`), `row_count`, `file_name`, `object_key`, `created_at`, `ready_at`. RLS on the tenant plane, through the Transactor.
- `exports/app` owns the builder type (it may not import `tablehttp`, a ports-only helper), and `internal/host/bridges` adapts the module's one to it:

```go
// exports/app/builder.go
type Builder struct {
	Name        string   // in the notification: "ITC-04"
	Route       string   // the POST route's r.Pattern, verbatim
	Permissions []string // the download re-checks all of them
	Build       func(ctx context.Context, format string, q url.Values, w io.Writer) (Built, error)
}
type Built struct {
	FileName, ContentType string
	Rows                  int
}

// common/tablehttp/requests.go: what a module's ports offers and consumes
type Builder struct {
	Name, Route string
	Permissions []string
	Build       func(ctx context.Context, format Format, q url.Values, w io.Writer) (Built, error)
}
type Built struct {
	FileName, ContentType string
	Rows                  int
}
type Requests interface {
	Request(ctx context.Context, route, name string, format Format, q url.Values) (id string, err error)
}
var ErrPendingLimit = errors.New("tablehttp: too many pending exports") // Accept answers 429 export_pending_limit

// common/tablehttp/download.go
func Download(w http.ResponseWriter, r *http.Request, name, contentType string, body io.Reader)
```

- `Requests` is bound in `host/bridges` to `command.RequestExport`: it returns the pending id for the same member, route, format and query; refuses the 11th pending (the bridge maps the domain error to `tablehttp.ErrPendingLimit`); in one transaction stores the row and publishes `exports.export_requested.v1` to the outbox.
- Events (`Topic = "exports.events"`): `exports.export_requested.v1` `{tenant_id, export_id}`; `exports.export_ready.v1` `{tenant_id, export_id, membership_id, name, format, file_name, row_count, ready_at}`; `exports.export_failed.v1` `{tenant_id, export_id, membership_id, name, format}` (the ADR's `export.requested / ready / failed`).
- `GET /api/v1/exports/{id}` → `{status, format, file_name, rows, ready_at, expires_at}`; `GET /api/v1/exports/{id}/file` → the file. Requester only, else `404 export_not_found`; pending or failed → `409 export_not_ready`; 24 h after `ready_at` → `410 export_expired`; the download re-checks the builder's permissions against the live token and notes one `api.export` row with the row count and `export_route`.

- [ ] **Step 1: Write the failing tests** (`internal/exports/ports`, harness `internal/host/hosttest`). No job exists yet: seed `ready` and `failed` rows through the repository and the file through a fake object store, with a fake builder.

```go
func TestRequestExport_SameAskWhilePendingReturnsTheSameID(t *testing.T)
func TestRequestExport_EleventhPendingIsRefused(t *testing.T)
func TestGetExport_AnotherMemberOrCompanyGets404(t *testing.T)
func TestExportFile_UnfinishedOrFailedOffersNoFile(t *testing.T)
func TestExportFile_ExpiredIsRefused(t *testing.T)
func TestExportFile_ARevokedPermissionRefusesTheDownload(t *testing.T)
func TestExportFile_LeavesOneExportRow(t *testing.T) // through the real mux: proves the /file route is audit-wrapped
func TestExportFile_ImpersonationIsRefusedAndRecorded(t *testing.T) // through the real mux
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (tdl-discipline; add-migration skill for the two files). **Step 4: Run** the tests, `go build ./...`, `task test:arch`, `task sqlc:check`, `task test:int:compile` → PASS.
- [ ] **Step 5: Commit** `feat(exports): export requests, events, status and requester-only download`.

---

### Task 6C: `tablehttp` writes files, not responses; ITC-04 moves to the job path

**Waits on:** Tasks 6B and 6D.

**Files:**

- Modify: `internal/common/tablehttp/{exporter.go,export.go,book.go,file.go,limits.go}` and their tests
- Modify: `internal/host/write_audit.go` (drop the aborted row), `internal/host/server.go` (`NewExporter`), `internal/common/authn/export_audit.go` (`IsExportRoute` drops `GET …/export`; `ExportCaller`'s doc loses the concurrency cap), `internal/architecture/session_policy_arch_test.go`
- Modify: `internal/purchase/ports/jobwork_http.go` (`exportItc04` becomes `POST /api/v1/purchase/job-work-returns/export?from&to&table=4|5A`, registered with an exported `const ITC04ExportRoute`: same checks, `period.Validate()`, then `Accept`), `itc04_csv.go` (offered as a `tablehttp.Builder` running `query.Itc04` from the query values); `internal/host/bridges/export_builders.go`, `cmd/worker/wire_exports.go`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`
- Tests that assume `GET …/export` or a streamed response: `common/authn/{export_audit_test.go,export_caller_test.go}` (`TestIsExportRoute_IsAGetEndingInExport`, `TestAuditWrites_*` including `AnAbortedStreamStillRecords`, `TestAuditRefusalsBeforeRouting_RecordsARefusedExport`, `TestImpersonationRefused_EveryExportRoute`), `host/{export_audit_test.go,export_audit_gate_test.go}`, `host/export_stream_test.go` (delete), `purchase/ports/{exporter_fakes_test.go,itc04_export_test.go,purchase_integration_test.go,purchase_itc04_export_integration_test.go}`
- Remove: export slots (`ExportSlots`, `TenantExportSlots`, `MemberExportSlots`), `ExportDeadline`, `ExportStall` and the rolling write deadline, the connection abort, `CodeExportBusy`, `Outcome.Aborted`, `export_aborted`

**Interfaces:** `Run`, `RunBook`, `SendFile`, `Book` and `File` are replaced by one acceptance and three writers. `Export[T]`, column specs, `csvsafe`, cell formats and row caps are unchanged; each writer re-applies the cap.

```go
type AcceptSpec struct {
	Route      string // the exported constant the route is registered with (equals r.Pattern)
	Name       string
	Formats    []Format
	List       *listquery.ListSpec
	TextParams []string
	Probe      Probe
	Note       Note
}

// Accept parses the format, probes the cap, calls Requests, answers 202 {"id"} and notes the audit row.
func (ex *Exporter) Accept(w http.ResponseWriter, r *http.Request, req Requests, a AcceptSpec)

func WriteList[T any](ctx context.Context, ex *Exporter, w io.Writer, format Format, spec Export[T], walk Walk[T]) (rows int, err error)
func (ex *Exporter) WriteBook(ctx context.Context, w io.Writer, load BookLoader) (rows int, err error)
func WriteFile[T any](ctx context.Context, ex *Exporter, w io.Writer,
	load func(ctx context.Context, limit int) (T, int, error),
	write func(ctx context.Context, w io.Writer, data T) (int, error)) (rows int, err error)
func (ex *Exporter) FileName(stem string, format Format, offsetMinutes int) string
```

The file name and the company's time offset are decided in the worker at build time: the builder reads the offset for the claims' company, calls `FileName` and returns it in `Built.FileName`, which the job stores on the row.

- [ ] **Step 1: Write the failing tests** `TestAccept_OverTheCapRefusesBeforeARequestIsStored`, `TestWrite_NeutralisesFormulaCells`, `TestDownload_SetsTheFileHeaders`; delete the slot, deadline and abort tests. In `itc04_export_test.go`: `POST` → 202 with an id; after the job the file is `itc-04-table-<t>-<from>-to-<to>.csv` with the same header as before; a bad table or period refuses on the `POST` with one audit row; `GET …/export` is gone.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the tests, `go build ./...`, `task test:arch` (if `route_gate_table_arch_test.go` cannot read a constant route pattern, teach the gate to resolve file-level string constants; do not inline the string), `task test:int:compile` → PASS.
- [ ] **Step 5: Commit** `feat(purchase): ITC-04 is built by the export job; tablehttp writes to a writer`. Merge together with the web plan's export request flow (no shim; the old download stops working at this merge).

---

### Task 6D: The export job, its events and cleanup

**Files:**

- Create: `internal/exports/app/jobs/{build_export.go,purge_requests.go}`, `ports/subscribers/export_requested.go`, `cmd/worker/wire_exports.go`
- Modify: `cmd/worker/wire_host.go` (`wireModules`), `cmd/worker/main.go` (`jobs.Config.Queues`: `river.QueueDefault` 10 AND `exports_build` `MaxWorkers: 4`; the default applies only when `Queues` is empty), `cmd/worker/wire_documents.go` or `wire_exports.go` (object store, exports bucket)

**Interfaces:**

- Subscriber on `export_requested` inserts one River job `{TenantID, RequestID}` on queue `exports_build` (the arch gate's queue names need an underscore), `Timeout` 10 min, `MaxAttempts` 3, unique by request id, with a `// river:idempotent` comment (a `ready` row is skipped).
- The job loads the row under the tenant's RLS scope, puts the stored claims and tenancy on `ctx` (`authn.WithClaims`), runs the builder for the route into a file under `TMPDIR`, uploads it, then in one transaction marks the row `ready` and publishes `export_ready`. On the last failed attempt it marks `failed` and publishes `export_failed`. A redelivered event or a retried job on a `ready` row does nothing.
- A daily periodic job deletes request rows older than 7 days (the file expires by the bucket lifecycle), tenant by tenant in the way the other `cmd/worker` periodics do.

- [ ] **Step 1: Write the failing tests**

```go
func TestBuildExport_ReadyOnlyAfterTheWholeFileIsUploaded(t *testing.T)
func TestBuildExport_LastAttemptFailureMarksFailedAndPublishes(t *testing.T)
func TestBuildExport_AppliesTheRequestersRowScope(t *testing.T)
func TestExportRequested_RedeliveryEnqueuesOneJob(t *testing.T)
func TestPurgeRequests_DeletesOnlyRowsOlderThanSevenDays(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the tests, `task test:arch`, `task test:int:compile` → PASS.
- [ ] **Step 5: Commit** `feat(exports): the job builds the file and announces ready or failed`.

---

### Task 6E: Export notifications

**Waits on:** Task 6D.

**Files:**

- Modify: `internal/notifications/domain/notification/{category.go,target.go}` (category `export`; target kind `export` carrying the export id, listed by `TargetKinds()`; `recordKinds` maps source type `export` to it, so the source key is `export:<uuid>`), `internal/notifications/ports/subscribers/` (new export subscriber for `export_ready` and `export_failed`), `internal/host/wire_notifications.go`, `cmd/worker/wire_notifications.go`, `api/openapi.yaml` (category and target enums)
- Create: `migrations/<v>_notifications_export_category.sql` (widen `notifications_category_check`, as `20261229010008` does)

**Interfaces:** the requester alone is notified; "Your <name> export is ready" (`name` is in the event) targets the export (the web downloads it), "Your <name> export failed" targets the same. One notification per event id.

- [ ] **Step 1: Write the failing tests** `TestExportReady_NotifiesTheRequesterOnce`, `TestExportFailed_NotifiesTheRequester`, and the category constraint through the real repository method.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the tests, `task test:arch`, `task sqlc:check` → PASS.
- [ ] **Step 5: Commit** `feat(notifications): an export tells its requester it is ready or failed`.

---

Task 6F (ITC-04 on the job path) is folded into Task 6C.

---

**Every export task below (Tasks 7-21) follows the job path of 6A-6E:** register `POST …/export` in the owning module's `ports` (an exported route constant, checks, the list's parser, capped probe, `Accept` → `202 {"id"}`); offer a `tablehttp.Builder` that runs the same parser and query over the stored query values with the requester's claims on `ctx`; bind it in `internal/host/bridges/export_builders.go` and `cmd/worker/wire_exports.go`. Where a task says `Run`, `RunBook` or `SendFile`, that is `Accept` on the route and `WriteList`, `WriteBook` or `WriteFile` in the builder. HTTP + DB tests sit in `internal/<module>/ports` on `internal/host/hosttest` and read the file through `GET /api/v1/exports/{id}/file` after running the job.

---

### Task 7 (lane O): Orders, Due and Customers exports (wave A)

**Files:**

- Modify: `internal/orders/ports/list_http.go` (extract `ordersListRequest(r) (query.ListOrdersPageQuery, problem)` used by `handleListOrders`), `receivables_http.go` (`receivablesListRequest`), `customer_accounts_http.go` (`customerAccountsListRequest`), `listspecs.go` (the orders, receivables and customer-accounts specs (functions in this file, never package variables) with `Route` and `Filters` if w3 plan 5 lane A has not, returned from `ListSpecs()` at once; w3 adds their sorts and `x-list-key`), `http.go` (routes), `internal/orders/adapters/sql/export_counts.sql` (`CountOrdersCapped`, `CountReceivablesCapped`, `CountCustomerAccountsCapped`, each the list's default-order predicate with its scope twin, `LIMIT $cap`), the readers, `app/query` (each list query gains `Count(ctx, q, limit int) (int, error)`)
- Create: `internal/orders/ports/exports_http.go` (`handleExportOrders`, `handleExportReceivables`, `handleExportCustomerAccounts`), `export_columns.go` (`orderExportColumns`, `receivableExportColumns`, `customerAccountExportColumns`), `exports_http_test.go`; `adapters/export_counts_explain_integration_test.go`; `internal/orders/ports/export_http_test.go`
- Modify: `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Routes: `POST /api/v1/orders/orders/export` (`orders.orders.read` + `orders.orders.export`), `POST /api/v1/orders/receivables/export` and `POST /api/v1/orders/customer-accounts/export` (`orders.payments.read` + `orders.payments.export`), each `RejectTenantScope`, each taking exactly its list's query parameters (no `cursor`, `page_size`; `sort` once the list offers it) plus `format`.
- The walk calls the list's handler (`a.Queries.ListOrdersPage`, `ListReceivables`, `ListCustomerAccounts`) with `PageSize: tablehttp.ExportPageSize` from the first cursor until `HasMore` is false (or the cursor is empty); a seller name column resolves ids per page through `query.MemberNameReader` (already bound for approvals).
- Columns (labels exactly as the web list shows them): Orders: number, placed on, customer, seller, status, items, total, paid, outstanding. Due: invoice number, invoice date, customer, due on, days overdue, total, paid, outstanding, last reminder. Customers: customer, GSTIN, credit limit, terms (days), on hold (flag), outstanding, overdue, credit to apply. `TextParams`: `q`.
- **Parser hand-over (S13):** if w3 plan 5 lane A (A2 Orders, A3 Due, A4 Customers) lands first, these tasks call its `ListSpec` parse instead of extracting; if this task lands first, A2/A3/A4 replace `ordersListRequest`, `receivablesListRequest`, `customerAccountsListRequest` with the `ListSpec` parse and the export route keeps calling the same function (`TestOrdersListRequest_IsTheListsParser` holds either way).

- [ ] **Step 1: Write the failing tests**

```go
func TestOrdersListRequest_IsTheListsParser(t *testing.T) // the same bad filter answers the same problem from the list and the export
func TestExportReceivables_WalksEveryPage(t *testing.T) // fake handler with 3 pages (200, 200, 7) → 407 data rows, cursor passed through
func TestOrdersCounts_ReadTheListIndexesUnderCustomAndGenericPlans(t *testing.T) // integration: each Count…Capped (company and scoped twin): the list's index, a Limit node, no Seq Scan, no Sort
func TestOrdersExports_FollowTheOrdersScope(t *testing.T) // a sales manager's Due file holds only their team's invoices; an accounts member's holds the company's
func TestOrdersExports_SameFiltersAsTheList(t *testing.T) // ?status=confirmed&placed_from=… → exactly the list's rows, in its order
func TestOrdersExports_AuditRow(t *testing.T) // one api.export row each, params per the ListSpec filters (status, placed_from, placed_to, customer_id; q "set")
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the tests, the orders list tests (unchanged), the gates (`-tags=integration -run OrdersCounts`), `task sqlc:check`, `task test:arch`, `task test:int:compile` → PASS.
- [ ] **Step 5: Commit** `feat(orders): Orders, Due and Customers export with the lists' own filters and scope`.

---

### Task 8 (lane C): Leads export, and the 100,000-row proof

**Files:**

- Modify: `internal/crm/ports/http.go` (extract `listLeadsRequest(ctx, r, a) (query.ListLeadsQuery, problem)` from `handleListLeads`: cursor, page size, `parseListFilter`, scope, `assignee_status`, the H8 probe refusal), routes; `internal/crm/ports/listspecs.go` (the leads spec, Route + Filters, returned from `ListSpecs()`, if w3 plan 3 has not); `internal/crm/adapters/sql/export_counts.sql` (`CountLeadsCapped` + scoped twin), reader, `app/query` (`Count`)
- Create: `internal/crm/app/query/member_names.go` (`type MemberNameReader interface{ MemberNames(ctx context.Context, tenantID tenancy.ID, membershipIDs []string) (map[string]string, error) }`), `internal/crm/ports/exports_http.go`, `exports_http_test.go`, `internal/crm/adapters/export_counts_explain_integration_test.go`; `internal/crm/ports/export_http_test.go`
- Modify: `internal/host/bridges/member_names.go` (`var _ crmquery.MemberNameReader = MemberNames{}`: the same bridge type serves both ports), the `internal/host` and `cmd/worker` crm wiring (names reader to the builder, request port to the route), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:** `POST /api/v1/crm/leads/export` (`crm.leads.read` + `crm.leads.export`, `RejectTenantScope`), the list's parameters + `format`. Columns: name, mobile, city, district, state, pincode, business type, medicine system, stage, temperature, owner (name), assigned on, GSTIN, drug licence numbers, source, created on, converted on, lost reason. `TextParams`: `name`, `q`, `city`, `pincode`. **Parser hand-over:** with w3 plan 3 (CRM lists) as in Task 7 for `listLeadsRequest`.

- [ ] **Step 1: Write the failing tests**

```go
func TestListLeadsRequest_RefusesTheAssigneeProbe(t *testing.T) // the H8 403 from the shared parser, for both routes
func TestLeadsCounts_ReadTheListIndexesUnderCustomAndGenericPlans(t *testing.T)
func TestLeadsExport_FollowsTheListScope(t *testing.T) // Review Focus 1
func TestLeadsExport_OwnerNamesResolve(t *testing.T) // the owner column holds the member's display name, a leaver's too
func TestLeadsExport_NoPhoneIsBlank(t *testing.T) // an imported customer with no phone exports an empty mobile cell
func TestLeadsExport_BuildsAHundredThousandRows(t *testing.T) // integration: one company seeded with 100,000 leads (bulk COPY): POST answers 202 within 2 s; the job finishes within River's job timeout (set one on the worker if the default is too short, and log the elapsed time); the CSV holds 100,000 data rows. 100,001 leads → 422 export_too_large on the POST
```

- [ ] **Step 2-4:** Run → FAIL; implement; run the tests, `go test ./internal/crm/...`, the gates, `task test:arch` (bridge gates: `TestArch_BridgesImportOnlyQueriesAndPorts`) → PASS.
- [ ] **Step 5: Commit** `feat(crm): Leads export with the list's scope, filters and owner names`.

---

### Task 9 (lane C): Medicines and Batches exports

**Waits on (Batches half):** w3-lists-daily plan 5 Task B4 (the batch register route, its query handler in `internal/inventory/app/query/batch_register.go`, its parser and `ListSpec`). The Medicines half does not wait; if B4 has not merged when the lane reaches this task, land Medicines and leave Batches as Task 9b in the same lane once B4 merges.

**Files:**

- Modify: `internal/inventory/ports/http.go` (extract `listProductsRequest` from `handleListProducts`; register `POST /api/v1/inventory/products/export` and `POST /api/v1/inventory/batches/export`), `listspecs.go` (the products spec, Route + Filters, returned from `ListSpecs()`, if w3 plan 5 lane B has not), `internal/inventory/adapters/sql/export_counts.sql` (`CountProductsCapped`; `CountBatchesCapped` over the batch register's predicates and its index), readers, `app/query` (`Count` on each), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`
- Create: `internal/inventory/ports/exports_http.go`, `exports_http_test.go`, `internal/inventory/adapters/export_counts_explain_integration_test.go`; `internal/inventory/ports/export_http_test.go`

**Interfaces:**

- `POST /api/v1/inventory/products/export` (`inventory.catalog.read` + `inventory.catalog.export`; the products list's parameters, so every Stock view: low, expiring, held, inactive). Medicines columns: name, SKU, category, HSN, GST rate, pack, dosage form, schedule, MRP, sale rate, on hand, reorder level, status.
- `POST /api/v1/inventory/batches/export` (the batch register's read permission as B4 ships it + `inventory.stock.export`; the register's parameters). Batches columns: the register item's fields with values in rupees and totals on the two value columns in XLSX.
- **Parser hand-over:** products with w3 plan 5 lane B (B2/B3) as in Task 7 for `listProductsRequest`; batches always use B4's parser.

- [ ] **Step 1: Write the failing tests:** `TestListProductsRequest_IsTheListsParser`, `TestInventoryCounts_ReadTheListIndexesUnderCustomAndGenericPlans` (products; batches after B4), `TestInventoryExports_MedicinesFollowTheView` (low=true export = the Running low list's rows), `TestInventoryExports_BatchesFollowTheRegister` (a register filter → the same rows), `TestInventoryExports_BatchValuesInRupees`.
- [ ] **Step 2-4:** Run → FAIL; implement; `go tool sqlc generate`; run the tests and gates, `task sqlc:check`, `task test:arch` → PASS.
- [ ] **Step 5: Commit** `feat(inventory): Medicines and Batches exports over their lists`.

---

### Task 10 (lane P): Payables export

**Files:** Modify `internal/purchase/ports/payments_http.go` (extract `payablesRequest` from `listPayables`), `listspecs.go` (the payables spec, returned from `ListSpecs()`, if w3 plan 5 lane D has not), `internal/purchase/adapters/sql/export_counts.sql` (`CountPayablesCapped`), reader, `app/query` (`Count`); create `internal/purchase/ports/exports_http.go`, `export_columns.go`, `exports_http_test.go`, `adapters/export_counts_explain_integration_test.go`, `internal/purchase/ports/export_http_test.go`; modify `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`.

**Interfaces:** `POST /api/v1/purchase/payables/export` (`purchase.payments.read` + `purchase.payments.export`, `RejectTenantScope`), the payables list's parameters (supplier, bucket, …) + `format`. Columns: supplier, GSTIN, bill (our number), supplier invoice number, bill date, due on, days overdue, ageing bucket, total, paid, debited, outstanding; opening bills with their own kind label. **Parser hand-over:** with w3 plan 5 Task D4 for `payablesRequest`.

- [ ] **Step 1: Tests:** `TestPayablesRequest_IsTheListsParser`, the count gate, `TestPayablesExport_SameRowsAsTheList` (a bucket filter), `TestPayablesExport_AuditRow`.
- [ ] **Step 2-4:** Run → FAIL; implement; run → PASS (`task test:arch`, `task sqlc:check`).
- [ ] **Step 5: Commit** `feat(purchase): Payables export with the list's filters`.

---

### Task 11 (lane O, after 1.12 and PBI-01 merged): Invoices export

**Files:** Modify the invoices list port `internal/orders/ports` (1.12 has landed: its request parser, extracted if it is inline; its `ListSpec`), `internal/orders/adapters/sql/export_counts.sql` (`CountInvoicesCapped`), `internal/orders/ports/exports_http.go`, `export_columns.go` (`invoiceExportColumns`), tests, `api/openapi.yaml`. The `seller_gstin` column and its write at issue are PBI-01's; this plan adds no migration for it.

**Interfaces:** `POST /api/v1/orders/invoices/export` (`orders.invoices.read` + `orders.invoices.export`). Columns: number, date, customer, GSTIN, place of supply, taxable, CGST, SGST, IGST, round-off, total, due on, outstanding, status. 1.12's page is `{items, next_cursor}` with no `has_more`: the walk stops on an empty cursor.

- [ ] **Step 1: Tests:** the count gate, `TestInvoicesExport_SameRowsAsTheList`, `TestInvoicesExport_HeadsAddUp` (taxable + heads + round-off = total per row).
- [ ] **Step 2-4:** Run → FAIL; implement; run → PASS.
- [ ] **Step 5: Commit** `feat(orders): Invoices export`.

---

### Task 12 (lane O, after 1.8 and PBI-01 merged): The sales register (orders report plumbing)

**Files:**

- Create: `migrations/<v>_orders_credit_notes_issued_index.sql` (`CREATE INDEX idx_orders_credit_notes_tenant_issued ON orders.credit_notes (tenant_id, issued_at, id)`) (`buyer_gstin` and `customer_lead_id` are columns of `orders.invoices`; `seller_gstin` is PBI-01's, so this task needs PBI-01 merged; check `buyer_name` against the current schema and add it here as a plain column only if it is absent), `internal/orders/adapters/sql/reports.sql` (`ListSalesRegisterInvoices`, `ListSalesRegisterNotes`, and their keyset twins `…Page` on `(issued_at, id)` for the export; `CountSalesRegisterCapped`), `internal/orders/adapters/reports_pg.go`, `adapters/reports_explain_integration_test.go`, `internal/orders/app/query/{report_period.go,sales_register.go,sales_register_test.go}`, `internal/orders/ports/{reports_http.go,reports_http_test.go}`, `internal/orders/ports/export_http_test.go`
- Modify: `internal/orders/app/app.go` (`Queries.SalesRegister`), the `internal/host` and `cmd/worker` orders wiring, `internal/orders/ports/http.go` (routes), `api/openapi.yaml` (the two routes, referencing Task 2's components), `docs/BFF_API_CHANGES.md`

**Interfaces:**

- `query.ReportPeriod{Start, End time.Time; Period reportperiod.Period}` built by `query.PeriodOf(ctx, tid, p reportperiod.Period, policy GetPolicyHandler) (ReportPeriod, error)` (the company offset from the policy replica).
- `query.SalesRegisterQuery{TenantID; Period ReportPeriod; Scope leadscope.Scope; CustomerID, SellerID, Kind, PlaceOfSupply string; Registered *bool; Limit int}` → `[]SalesRegisterRow{Kind ("invoice"|"credit_note"|"cancellation_note"); ID, OrderID, Number string; IssuedAt time.Time; Day time.Time; CustomerLeadID, CustomerName, GSTIN, PlaceOfSupply, SellerID, SellerName string; TaxablePaise, CGSTPaise, SGSTPaise, IGSTPaise, RoundOffPaise, TotalPaise int64}` (notes negative), ordered by `(issued_at, id)`, read with `LIMIT Limit+1` per source (`reportperiod.MaxReportRows` on screen) and merged; `Kind=credit_note` includes cancellation notes; scope through `leadIDsInScope` (`lead_scope.go`); a `SellerID` outside the caller's reach → `ErrMemberNotFound` (`404 member_not_found`, as w4's reports).
- `query.SalesRegisterWalk(ctx, q, yield)` for the export: both `…Page` statements in pages of 200, merged in `(issued_at, id)` order; `Count` sums both sources' capped counts.
- Statements read `orders.invoices` (`buyer_gstin`, `customer_lead_id`, `buyer_name`, `seller_gstin` columns; the invoice's own `customer_lead_id` for scope) joined to `orders.orders` on `(tenant_id, id)` only for `seller_membership_id`, and `orders.credit_notes` joined to its invoice; period predicate `issued_at >= $start AND issued_at < $end`; optional filters as `sqlc.narg`; `customer_lead_id = ANY($leads)` when the scope is restricted.
- Routes: `GET /api/v1/orders/reports/sales-register` (screen; `reports.sales.view`, `RejectTenantScope`) and `POST …/sales-register/export` (+ `reports.sales.export`; `Exporter.Accept`, builder running the walk). Columns per the spec's "Sales register"; `ref {kind: "order", id: order_id}`.

- [ ] **Step 1: Write the failing tests**

```go
func TestSalesRegister_TheDayIsTheIndianBusinessDay(t *testing.T) // Review Focus 5 (fake read model + PeriodOf with offset 330)
func TestSalesRegister_NotesAreNegativeAndTotalsNet(t *testing.T)
func TestSalesRegister_ScopeNarrowsToTheLeadsInScope(t *testing.T) // restricted scope with no leads → no rows, no read
func TestSalesRegister_CreditNoteKindIncludesCancellationNotes(t *testing.T)
func TestSalesRegister_ASellerOutOfReachIsNotFound(t *testing.T)
func TestSalesRegisterWalk_MergesBothSourcesInOrder(t *testing.T)
func TestSalesRegisterInvoices_UseTheIssuedIndexUnderCustomAndGenericPlans(t *testing.T) // 5 companies × 30,000 invoices + tail; [idx_orders_invoices_tenant_issued, orders pkey]; no Seq Scan; the Sort, if any, is over one company-month (assert the plan's rows estimate ≤ the month's seeded count); the …Page twin seeks (RequireSeekWalk)
func TestSalesRegisterNotes_UseTheIssuedIndexUnderCustomAndGenericPlans(t *testing.T) // [idx_orders_credit_notes_tenant_issued, invoices key]; the …Page twin seeks
func TestSalesRegister_ReportAndExport(t *testing.T) // an invoice and a credit note in the month: two rows, totals net; export xlsx has a Total row; one api.export row
func TestSalesRegister_RepSeesOwnSales(t *testing.T) // a sales executive with reports.sales.view: only their leads' documents
func TestSalesRegister_Refusals(t *testing.T) // invalid_period (errors.from), period_too_long, 403 without reports.sales.view, 403 tenant_scope_not_supported in operator scope, report_too_large with max_rows when MaxReportRows is exceeded (seeded through the fake in the port test, not e2e)
```

- [ ] **Step 2-4:** Run → FAIL; implement; `go tool sqlc generate`; run the tests, the gates (`-tags=integration -run SalesRegister`), `task sqlc:check`, `task test:arch` → PASS.
- [ ] **Step 5: Commit** `feat(orders): the sales register (Day book is its one-day period) on the report contract v0`.

---

### Task 13 (lane O, pure, may start after Task 2): The GSTR-1 and GSTR-3B builders and their case table

**Files:** Create `internal/orders/app/query/{gstr1_sections.go,gstr1_sections_test.go,gstr1_build.go,gstr1_build_test.go,gstr3b.go,gstr3b_test.go}`, `internal/orders/app/query/testdata/gstr1_cases.json`.

**Interfaces:**

```go
type Gstr1Section string // one constant each, the spec's Gstr1Section enum in order:
// SectionSummary "summary", SectionB2B "b2b", SectionB2CL "b2cl", SectionB2CS "b2cs", SectionCDNR "cdnr",
// SectionCDNUR "cdnur", SectionNil "nil", SectionHSNB2B "hsn-b2b", SectionHSNB2C "hsn-b2c", SectionDocs "docs"
func Gstr1Sections() []Gstr1Section; func ParseGstr1Section(raw string) (Gstr1Section, bool)
type GSTInvoiceLine struct { InvoiceID, Number string; Day time.Time; BuyerGSTIN, BuyerName, PlaceOfSupply, CompanyState string
	InvoiceValuePaise int64; HSN, UQC string; Quantity int64; RateBps int; TaxablePaise, CGSTPaise, SGSTPaise, IGSTPaise int64 }
type GSTNoteLine struct { NoteID, Number, Kind string; Day time.Time; InvoiceID string; OpeningReceivableID string /* set when InvoiceID is empty: a note on an imported opening bill */; OriginalNumber string /* the invoice's number_display, or the opening's number */; InvoiceDay time.Time /* the invoice's day, or the opening's bill_date */; InvoiceValuePaise int64 /* 0 for an opening with no bill_amount_paise */; Quantity int64 /* Σ lines[].returns[].qty, 0 before purchase-stock T9 */
	BuyerGSTIN, BuyerName, PlaceOfSupply, CompanyState string; NoteValuePaise int64; HSN, UQC string; RateBps int; TaxablePaise, CGSTPaise, SGSTPaise, IGSTPaise int64 }
type DocSeries struct { Nature string; FY string; From, To string; Total, Cancelled int64 }
type Gstr1 struct { B2B []B2BRow; B2CL []B2CLRow; B2CS []B2CSRow; CDNR []CDNRRow; CDNUR []CDNURRow; Nil []NilRow; HSNB2B, HSNB2C []HSNRow; Docs []DocRow; Summary []SummaryRow }
const B2CLThresholdPaise int64 = 1_00_000_00 // strictly above; the spec's "Facts to verify"
func BuildGstr1(invoices []GSTInvoiceLine, notes []GSTNoteLine, series []DocSeries) Gstr1
type Gstr3bOutward struct { Rows31 []Row31; Rows32 []Row32 } // 3.1 (a)..(e); 3.2 by place of supply
func BuildGstr3bOutward(g Gstr1) Gstr3bOutward
```

Rules (the case table states each as a named case): registered = GSTIN non-empty; inter-state = place of supply ≠ company state; B2B per invoice per rate (rate > 0); B2CL per invoice per rate (unregistered, inter-state, invoice value > threshold); B2CS by (OE, place of supply, rate), net of every credit note issued in the period against a B2CS invoice, whatever the invoice's month (the net may go negative and is kept); nil (rate 0) by inter/intra × registered/unregistered, a note on a nil line netting there; CDNR per note per rate (registered); CDNUR per note per rate (unregistered and the invoice was B2CL); HSN B2B / B2C by (HSN, UQC, rate) over every line, notes subtracting value and tax from their `(HSN, UQC, rate)` bucket (a note line's UQC is `invoice.UQCPacks`: every sales line is in packs, GOR-M7; a note subtracts its `Quantity` = Σ `lines[].returns[].qty` (w1-purchase-stock Go T9, consolidation item 4) from the bucket's quantity, 0 for a value-only note or before T9 lands); a note on an opening bill (`invoice_id` null, `opening_receivable_id` set, w1-purchase-stock Go T12) is reported against the opening's `number` and `bill_date` as the original document: CDNR when the buyer is registered, else CDNUR when inter-state and the opening's `bill_amount_paise` is above `B2CLThresholdPaise`, else netted into B2CS of its own month (a null `bill_amount_paise` is not above); docs per series (nature `Invoices for outward supply` / `Credit Note`, a cancellation-note series as `Credit Note` too), `cancelled = 0`; summary per section. 3.1(a) = rate > 0 net of notes, (c) = nil, (b)(d)(e) zero rows present; 3.2 = inter-state unregistered (B2CL + inter-state B2CS, net) by place of supply. Rows sorted deterministically (by date, number, rate; aggregates by place of supply, rate). GSTR-3B is net of credit and cancellation notes issued in the period.

- [ ] **Step 1: Write the case table** (names verbatim, each with its inputs and expected sections): `a registered buyer is B2B per rate`, `an unregistered inter-state invoice above the threshold is B2CL`, `exactly the threshold is B2CS`, `intra-state unregistered is B2CS whatever the value`, `a nil-rated line goes to nil, the rest of its invoice to B2B`, `credit note to a registered buyer is CDNR`, `credit note against an earlier B2CL invoice`, `credit note nets B2CS of its own month` (its invoice from an earlier month), `a B2CS net may go negative`, `a credit note on a nil line nets table 8`, `a note nets its invoice line's HSN and UQC bucket`, `HSN splits B2B and B2C and nets notes`, `docs report each series once with no cancellations`, `3.1 sums taxable net of notes and puts nil in (c)`, `3.2 lists inter-state supplies to unregistered persons by place of supply`, `a note on an opening bill to a registered buyer is CDNR against the opening's number and date`, `a note on an opening bill of unknown amount nets B2CS`, `a returned quantity lowers its HSN bucket's quantity`.
- [ ] **Step 2: Write the failing tests:** `TestBuildGstr1_SharedCases` (reads the JSON, `cmp.Diff` per section), `TestBuildGstr3bOutward_SharedCases`, `TestBuildGstr1_IsDeterministic` (shuffled input → same output), `TestGstr1Sections_MatchTheSpecEnum` (the constants equal `components/schemas/Gstr1Section`'s enum in order: the one list the web's types are generated from).
- [ ] **Step 3-4:** Run → FAIL; implement; run → PASS.
- [ ] **Step 5: Commit** `feat(orders): the GSTR-1 and GSTR-3B outward builders on a shared case table`.

---

### Task 14 (lane O, after 12 and 13): GSTR-1 reads and screen sections

**Files:**

- Modify: `internal/orders/adapters/sql/reports.sql` (`ListGSTInvoiceLines`: the period's invoices with `jsonb_to_recordset(tax_lines)` (keys `hsn_code`, `uqc`, `quantity`, `gst_rate_bps`, `taxable_value_paise`, `cgst_paise`, `sgst_paise`, `igst_paise`, `adapters/conversion.go` `jsonTaxLine`), `seller_gstin`, `LIMIT MaxGSTSourceRows+1`; `ListGSTNoteLines`: the period's notes with `jsonb_to_recordset(lines)` (`jsonCreditLine` keys, plus the line's `returns[].qty` summed once w1-purchase-stock Go T9 has landed) LEFT JOIN the invoice and LEFT JOIN `orders.opening_receivables` on `opening_receivable_id` (number, bill_date, bill_amount_paise; same schema), exactly one matching (consolidation item 4); `ListDocSeries`: per `(number_kind, number_financial_year)` of documents issued in the period, `min/max(number_seq)` with their `number_display`, `count(*)`; `CountGSTSourceCapped`), `adapters/reports_pg.go`, `adapters/reports_explain_integration_test.go`, `internal/identity/app/query/company_gst.go` (`CompanyGSTView.GSTIN`) and Identity's company reader adapter (it reads and returns the GSTIN; skip whatever PBI-01 already added), `internal/orders/ports/reports_http.go`, `api/openapi.yaml`
- Create: `internal/orders/app/query/{gstr1.go,gstr1_test.go,company_gstin.go}` (port `CompanyGSTINReader{ CompanyGSTIN(ctx context.Context, tenantID tenant.ID) (string, error) }`), `internal/host/bridges/company_gstin.go` (+ wiring), `internal/orders/ports/export_http_test.go`

**Interfaces:** `query.Gstr1Query{TenantID; Period ReportPeriod}` → `Gstr1View{GSTIN string; FP string; Return Gstr1}`. The GSTIN is the period's invoices' `seller_gstin` when they all agree (`ErrGSTINMismatch` → `409 gstin_mismatch` with the distinct GSTINs when they do not); a period with no invoices takes the company's current GSTIN; empty → `ErrCompanyNotGSTRegistered` (`409 company_not_gst_registered`); the period must pass `reportperiod.ReturnPeriod`. Route `GET /api/v1/orders/reports/gstr-1?from&to&section=` (`reports.gst.view`, `RejectTenantScope`; `section` parsed by `ParseGstr1Section`, default `summary`; unknown → `invalid_filter`) answers the envelope of that section with the offline tool's column labels (spec "GSTR-1 sections"), money in paise, rates in bps.

- [ ] **Step 1: Write the failing tests**

```go
func TestGstr1_RefusesAMonthAndAHalf(t *testing.T) // invalid_return_period
func TestGstr1_RefusesAPeriodUnderTwoGSTINs(t *testing.T) // 409 gstin_mismatch naming both
func TestGstr1_TheReturnCarriesTheInvoicesGSTIN(t *testing.T) // company GSTIN changed after the period: the return keeps the invoices'
func TestGSTInvoiceLines_UseTheIssuedIndexUnderCustomAndGenericPlans(t *testing.T) // plan gate as Task 12, the lateral jsonb unnest on the period's rows only
func TestGSTNoteLines_UseTheIssuedIndexUnderCustomAndGenericPlans(t *testing.T)
func TestDocSeries_UseTheIssuedIndexes(t *testing.T)
func TestGstr1_SectionsMatchTheBuilder(t *testing.T) // a registered and an unregistered inter-state invoice above the threshold, a nil line, a credit note: B2B 1 row, B2CL 1, nil 1, CDNR 1, HSN B2B/B2C rows, docs 2 series
func TestGstr1_RefusesAnUnregisteredCompany(t *testing.T) // 409 company_not_gst_registered
func TestGstr1_NeedsReportsGstView(t *testing.T) // a sales manager → 403
```

- [ ] **Step 2-4:** Run → FAIL; implement; `go tool sqlc generate`; run the tests and gates, `task sqlc:check`, `task test:arch` → PASS.
- [ ] **Step 5: Commit** `feat(orders): GSTR-1 sections for the screen (company-wide, a month or a quarter)`.

---

### Task 15 (lane O, after 14): GSTR-1 files: portal JSON, offline-tool CSV, readable XLSX

**Files:** Create `internal/orders/ports/{gstr1_files.go,gstr1_files_test.go}`, `internal/orders/ports/testdata/gstr1/{return.json,b2b.csv,b2cl.csv,b2cs.csv,cdnr.csv,cdnur.csv,exemp.csv,hsn_b2b.csv,hsn_b2c.csv,docs.csv}` (goldens; `exemp.csv` is the offline tool's name for the `nil` section's file); modify `reports_http.go`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`.

**Interfaces:** `POST /api/v1/orders/reports/gstr-1/export?from&to&format=json|csv|xlsx[&section=]` (`reports.gst.view` + `reports.gst.export`, `RejectTenantScope`; `section` is the `Gstr1Section` enum, one token set with the screen).

- `json`: the portal file: `gstin`, `fp`, `version`, `hash`, `b2b [{ctin, inv [{inum, idt (dd-mm-yyyy), val, pos, rchrg "N", inv_typ "R", itms [{num, itm_det {rt, txval, iamt, camt, samt, csamt}}]}]}]`, `b2cl [{pos, inv [...]}]`, `b2cs [{sply_ty INTER|INTRA, pos, typ "OE", rt, txval, iamt, camt, samt, csamt}]`, `cdnr [{ctin, nt [{ntty "C", nt_num, nt_dt, val, pos, rchrg, inv_typ, itms}]}]`, `cdnur [{typ "B2CL", ntty, nt_num, nt_dt, val, pos, itms}]`, `nil {inv [{sply_ty INTRB2B|INTRAB2B|INTRB2C|INTRAB2C, nil_amt, expt_amt, ngsup_amt}]}`, `hsn {hsn_b2b [...], hsn_b2c [...]}` (`num, hsn_sc, uqc, qty, rt, txval, iamt, camt, samt, csamt`), `doc_issue {doc_det [{doc_num (numeric: 1 invoices for outward supply, 5 credit note), doc_typ, docs [{num, from, to, totnum, cancel, net_issue}]}]}`; money as JSON numbers with two decimals written from paise as exact decimals (never through float64). Each key, enum and code is a "Facts to verify" row: the implementer checks them against the current GSTN schema before pinning the golden and records the version in `version` and in the test's comment.
- `csv` (`section` required, any section but `summary`; `nil` writes the offline tool's `exemp` template): the offline tool's import template headers for that section, no BOM, dates `dd-Mon-yyyy`, place of supply `27-Maharashtra` (`gststate` name), money rupees two decimals, text through `csvsafe`. Checked against the offline tool's current templates before pinning ("Facts to verify"). `section=summary` with `format=csv` is refused `400 invalid_format`.
- `xlsx`: one sheet per section with the screen's columns (readable, not for import), through `ex.RunBook`.
- json and csv through `ex.SendFile` (probe = `CountGSTSourceCapped` over the period, refusing `export_too_large` over `MaxGSTSourceRows`; the GSTIN checks of Task 14 run before the 202 too), note `authn.NoteExport` with params `{from, to, section}`. File names `gstr1-<fp>.json`, `gstr1-<fp>-<section>.csv` (`nil` named `exemp`), `gstr1-<fp>.xlsx`.
- Release gate, not a unit test: the portal JSON and every section CSV import without errors in the GSTN offline tool before the feature ships.

- [ ] **Step 1: Write the failing tests:** `TestGstr1JSON_MatchesTheGolden` (the case-table return → `return.json` byte for byte), `TestGstr1CSV_EachSectionMatchesItsGolden` (including `section=nil` → the `exemp.csv` golden), `TestGstr1JSON_MoneyIsExactDecimal` (paise 1 → `0.01`, 10000000000001 → `100000000000.01`), `TestGstr1CSV_RequiresASectionOtherThanSummary`, `TestGstr1Export_EachFormatLeavesOneRow`.
- [ ] **Step 2-4:** Run → FAIL; implement; run → PASS.
- [ ] **Step 5: Commit** `feat(orders): GSTR-1 portal JSON, offline-tool CSVs and a readable workbook`.

---

### Task 16 (lane O, after 14): GSTR-3B outward

**Files:** Modify `internal/orders/app/query/gstr1.go` (`Gstr3bQuery` reuses the GSTR-1 reads and `BuildGstr3bOutward`), `internal/orders/ports/reports_http.go`, tests, `api/openapi.yaml`.

**Interfaces:** `GET /api/v1/orders/reports/gstr-3b?from&to&section=3.1|3.2` (`reports.gst.view`, `RejectTenantScope`) and `POST …/gstr-3b/export?format=csv|xlsx&section=` (+ `reports.gst.export`; a handful of rows: `ex.SendFile` / `ex.RunBook` with the GSTR-1 source probe). 3.1 rows in statutory order with labels "(a) Outward taxable supplies (other than zero rated, nil rated and exempted)", "(b) Outward taxable supplies (zero rated)", "(c) Other outward supplies (nil rated, exempted)", "(d) Inward supplies (liable to reverse charge)", "(e) Non-GST outward supplies" (a "Facts to verify" row); columns total taxable value, integrated tax, central tax, state/UT tax, cess. 3.2 columns place of supply, taxable value, integrated tax (unregistered persons; the composition and UIN rows are empty: LeadKart records neither).

- [ ] **Step 1: Tests:** `TestGstr3b_OutwardMatchesGstr1` (3.1(a) taxable = B2B + B2CL + B2CS taxable − CDNR − CDNUR in the same month; (c) = nil), `TestGstr3b_InterStateUnregisteredByState`.
- [ ] **Step 2-4:** Run → FAIL; implement; run → PASS.
- [ ] **Step 5: Commit** `feat(orders): GSTR-3B outward (3.1, 3.2) from the same rows as GSTR-1`.

---

### Task 17 (lane P): The purchase register and the ITC summary

**Depends:** w1-purchase-stock Go Task 4 (bill cancel: `purchase.bills.status text NOT NULL DEFAULT 'live' CHECK (status IN ('live','cancelled'))`; there is no `state` column) and Task 8 (`bills.charges jsonb` of `{kind, label, amount_paise, gst_rate_bps|null}`, `charges_taxable_paise`, `charges_exempt_paise`, `tcs_paise`).

**Purchase-stock hand-over (consolidation item 4), exact:** (a) every bill statement of this task and Task 18 filters `status = 'live'` (a cancelled bill is in no register row and no ITC); (b) each taxable header charge (`gst_rate_bps` not null) joins the bill's per-rate rows at its own rate (taxable = its amount, tax CGST+SGST or IGST by the bill's supplier state, ITC per the bill's eligibility), read with `jsonb_to_recordset(charges)` beside `lines`; (c) an exempt charge (`gst_rate_bps` null) is an exempt row (rate 0, tax 0, no ITC); (d) TCS is its own column `tcs` (money, total) on the bill's first row, in the bill total, never in ITC or the ITC summary. If purchase-stock Tasks 4 / 8 have not merged when this task lands, it lands without (a)–(d) and whichever lands second adds them in its PR, recorded in `docs/BFF_API_CHANGES.md` `5ae` (symmetric: purchase-stock Go Tasks 4 and 8 name this task).

**Files:**

- Create: `migrations/<v>_purchase_bills_bill_date_index.sql` (`CREATE INDEX idx_purchase_bills_tenant_bill_date ON purchase.bills (tenant_id, bill_date, id)`; shared with w3-lists-daily plan 5 Task D3's `bill_date` sorts: whichever lands first creates it, the second reuses it, consolidation sweep), `internal/purchase/adapters/sql/reports.sql` (`ListPurchaseRegisterBills`: bills with `status = 'live' AND bill_date BETWEEN $from AND $to`, `jsonb_to_recordset(lines)` UNION ALL `jsonb_to_recordset(charges)` grouped by `gst_rate_bps` (exempt charges at rate 0), `tcs_paise`, the bill's `supplier_state`, joined to `purchase.suppliers` for name and GSTIN; `ListPurchaseRegisterNotes`: `status = 'issued'` debit notes created in `[start, end)` with supplier and per-rate lines; keyset `…Page` twins for the export; `CountPurchaseRegisterCapped`), `adapters/reports_pg.go`, `adapters/reports_explain_integration_test.go`, `internal/purchase/app/query/{purchase_register.go,itc_summary.go}` + tests, `internal/purchase/ports/{reports_http.go,reports_http_test.go}`, `internal/purchase/ports/export_http_test.go`
- Modify: `internal/purchase/app/app.go`, the `internal/host` and `cmd/worker` purchase wiring, `internal/purchase/ports/http.go`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:**

- `query.PurchaseRegisterQuery{TenantID; Period reportperiod.Period; Start, End time.Time; SupplierID, Kind string; ITC *bool; RateBps *int; Limit int}` → `[]PurchaseRegisterRow{Kind ("bill"|"debit_note"); ID, Number, SupplierID, SupplierName, GSTIN, SupplierState, InvoiceNo string; Date time.Time; RateBps int; TaxablePaise, CGSTPaise, SGSTPaise, IGSTPaise, TaxPaise int64; ITCEligible, Held bool; ITCPaise int64; TCSPaise int64 /* first row of a bill only; never in ITC */}` (notes negative; a note's ITC is its tax reversed; supplier state from the bill, name and GSTIN from the supplier master).
- `query.ITCSummaryQuery` → `[]ITCSummaryRow{Month string ("2026-11"); TaxablePaise; EligibleCGST, EligibleSGST, EligibleIGST; ReversedCGST, ReversedSGST, ReversedIGST; NetITCPaise int64}` built in Go from the register rows of the period (≤ 12 rows: its export writes from memory through `ex.SendFile` / `ex.Run` with a constant probe).
- Routes `POST /api/v1/purchase/reports/purchase-register[/export]` (`reports.purchase.view` [+ `.export`], `RejectTenantScope`) and `/itc-summary[/export]` (`reports.gst.view` [+ `reports.gst.export`], `RejectTenantScope`: the ITC summary stays with the accounts roles, controller ruling 2026-12-17); test `TestITCSummary_PurchaseManagerIs403` (the Purchase Manager reads the register, not the summary); `ref {kind: bill | debit_note, id}`.

- [ ] **Step 1: Write the failing tests:** `TestPurchaseRegister_NotesNetAndITCFollowsEligibility`, `TestPurchaseRegister_SupplierStateIsTheBills`, `TestITCSummary_OneRowPerMonth`, `TestPurchaseRegisterBills_UseTheBillDateIndexUnderCustomAndGenericPlans` (5 × 30,000 bills + tail; `[idx_purchase_bills_tenant_bill_date, suppliers pkey]`; the `…Page` twin seeks), `TestPurchaseRegisterNotes_UseTheCreatedIndexUnderCustomAndGenericPlans`, `TestPurchaseRegister_ReportAndExport`, `TestPurchaseRegister_AHeldBillIsListedAndFlagged`, `TestPurchaseRegister_APendingDebitNoteIsNotListed`, `TestPurchaseRegister_ACancelledBillIsNotListed`, `TestPurchaseRegister_TaxableChargeJoinsItsRateRow` (a freight charge at 18 % on a bill of 12 % lines makes an 18 % row), `TestPurchaseRegister_ExemptChargeIsAnExemptRow`, `TestPurchaseRegister_TCSIsAColumnOutsideITC` (ITC summary unchanged by TCS).
- [ ] **Step 2-4:** Run → FAIL; implement; `go tool sqlc generate`; run tests and gates, `task sqlc:check`, `task test:arch` → PASS.
- [ ] **Step 5: Commit** `feat(purchase): the purchase register per bill and rate, debit notes netted, and the ITC summary by month`.

---

### Task 18 (lane P, after 17): The purchase lines register (Rule 65)

**Files:** Modify `internal/purchase/adapters/sql/reports.sql` (`ListPurchaseLines`: the period's live bills (`status = 'live'`, consolidation item 4), `jsonb_to_recordset(lines)` joined to the goods receipt line by `(grn_id, grn_line_no)` for batch number, mfg, expiry, free qty, and to the supplier for its drug licence numbers; `ListPurchaseLinesPage` keyset on `(bill_date, bill id, line)`; `CountPurchaseLinesCapped`), adapter, plan gates, `internal/purchase/app/query/purchase_lines.go` + test, `ports/reports_http.go`, `api/openapi.yaml`.

**Interfaces:** `GET /api/v1/purchase/reports/purchase-lines` and `POST …/purchase-lines/export` (`reports.purchase.view` [+ `.export`], `RejectTenantScope`), filters `supplier_id`, `item_kind` (`product | material`). Columns per the spec's "Purchase lines". Rows ≤ `MaxReportRows` on screen; the export walks `ListPurchaseLinesPage` so a year exports whole.

- [ ] **Step 1: Tests:** `TestPurchaseLines_CarryTheReceiptBatch`, the plan gates (both statements and the count), `TestPurchaseLines_ExportsAYear`.
- [ ] **Step 2-4:** Run → FAIL; implement; run → PASS.
- [ ] **Step 5: Commit** `feat(purchase): the purchase lines register with batch, expiry and the supplier's licence (Rule 65)`.

---

### Task 19 (lane O): Wave B exports in Orders and CRM

**Depends:** 0.1 merged for receipts; the reminders list exists today (3.4 extends it).

**Files:** Modify `internal/orders/ports/{list_http.go,cheques_http.go,deposit_slips_http.go}` and the 0.1 receipts port (request parsers extracted: `quotationsListRequest`, `chequesListRequest`, `depositSlipsListRequest`, `receiptsListRequest`), `listspecs.go`, `export_counts.sql` (a `Count…Capped` each), `exports_http.go`, `export_columns.go`; `internal/crm/ports/http_reminders.go` (`listRemindersRequest`), `crm/ports/exports_http.go`, crm `export_counts.sql`; tests; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`.

**Interfaces:** `POST /api/v1/orders/quotations/export` (`orders.quotations.read` + `.export`), `POST /api/v1/orders/cheques/export` (`orders.payments.read` + `orders.payments.export`; every cheque view through the list's `view` parameter), `POST /api/v1/orders/deposit-slips/export` (`orders.cheques.reconcile` + `orders.payments.export`), `POST /api/v1/orders/receipts/export` (the receipts list's read + `orders.payments.export`), `POST /api/v1/crm/reminders/export` (`crm.leads.read` + `crm.leads.export`). Columns = each list's shown fields with names resolved. **Parser hand-over** as Task 7 with w3 plan 5 lane A (A1 quotations, A5 cheques, A6 deposit slips) and plan 3 (follow-ups) for the extractors named above.

- [ ] **Step 1: Tests:** one `Test<List>Export_SameRowsAsTheList` per route, the count gates, `TestChequesExport_EachViewIsItsList`.
- [ ] **Step 2-4:** Run → FAIL; implement; run → PASS.
- [ ] **Step 5: Commit** `feat(orders,crm): quotations, cheques, deposit slips, receipts and follow-ups export`.

---

### Task 20 (lane P): Wave B exports in Purchase

**Files:** Modify `internal/purchase/ports/{suppliers_http.go,orders_http.go,receipts_http.go,bills_http.go,debit_notes_http.go,payments_http.go,materials_http.go,jobwork_http.go}` (request parsers extracted: `suppliersListRequest`, `purchaseOrdersListRequest`, `goodsReceiptsListRequest`, `billsListRequest`, `debitNotesListRequest`, `supplierPaymentsListRequest`, `materialsListRequest`, `jobWorkChallansListRequest`), `listspecs.go`, `export_counts.sql` (a `Count…Capped` each), `exports_http.go`, `export_columns.go`, tests, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`.

**Interfaces:** `POST /api/v1/purchase/{suppliers,orders,goods-receipts,bills,debit-notes,payments,materials,job-work-challans}/export` with the list's read + respectively `purchase.suppliers.export`, `purchase.orders.export` (orders and goods receipts), `purchase.bills.export` (bills and debit notes), `purchase.payments.export`, `purchase.materials.export`, `purchase.jobwork.export`. No route conflicts with `/{id}` (literal wins; `TestArch_RouteRegistration_NoConflicts`). **Parser hand-over** as Task 7 with w3 plan 5 lane D (D1-D8) for the extractors named above.

- [ ] **Step 1: Tests:** one `Test<List>Export_SameRowsAsTheList` per route; the count gates; `TestRouteRegistration_ExportsDoNotConflict`.
- [ ] **Step 2-4:** Run → FAIL; implement; run → PASS.
- [ ] **Step 5: Commit** `feat(purchase): every purchase list exports`.

---

### Task 21: The feature's heavy run, pins and docs

**Files:** Modify `internal/host/export_audit_gate_test.go` (pin the export count `len(exports) == 28` and list them: ITC-04; orders, receivables, customer-accounts, invoices, quotations, cheques, deposit-slips, receipts; crm leads, reminders; inventory products, batches; purchase payables, suppliers, orders, goods-receipts, bills, debit-notes, payments, materials, job-work-challans; reports sales-register, gstr-1, gstr-3b, purchase-register, purchase-lines, itc-summary), create `internal/architecture/export_routes_arch_test.go` (`TestExportRoutes_TakeTheirListsFilters`: every list export's OpenAPI query parameters equal its list operation's minus `cursor` and `page_size`, plus `format`), `docs/MODULES.md` (reports and exports per module), `docs/BFF_API_CHANGES.md` (section `5ae` complete: every route, permission, code, the ITC-04 move, the parser hand-overs done), `api/openapi.yaml` (lint clean).

- [ ] **Step 1:** Run the full gates: `task ci` equivalent (`gofmt`, build, vet, `task test:arch`, `task test:int:compile`, `task lint`, `task sqlc:check`, `go test ./...`), then `go test -tags=integration ./...` (every plan gate and e2e, the 100,000-row export). Fix inside the owning task's files only. If a lane or a dependency (0.1, 1.12, w3 B4) has not merged, the pin lists only the routes present and names the missing ones in the commit; it reaches 28 with the last of them.
- [ ] **Step 2:** Request one review (superpowers:requesting-code-review) over the merged lanes; one fix wave.
- [ ] **Step 3: Commit** `docs(reports): reports v0 and list export in the module map and the BFF change log`.

---

## Self-review

- Spec coverage: 1.13 (Tasks 2, 5, 12 contract; web plan presets), 1.14 (12-16), 1.15 (3, 4, 6-11, 19, 20), 1.19 (17, 18). D12: Tasks 3, 4, 5. D13: Task 2. PA-R4 / PA-U2 (reports): Task 5. PA-R5 / PAQ8: Task 4.
- No placeholder steps: each task names files, interfaces, test names and assertions; code bodies are left where the signature and tests fix them. The 1.8 jsonb key names in Task 12's generated columns are read from 1.8 as merged.
- Names agree across tasks: `reportperiod.Period`, `ReturnPeriod`, `MaxReportRows`, `Exporter.Accept`, `WriteList`, `WriteBook`, `WriteFile`, `tablehttp.Download`, `Builder`, `Requests`, `Probe`, `Outcome`, `Note`, `authn.NoteExport`, `IsExportRoute`, `ExportPageSize`, `ReportPeriod`, `PeriodOf`, `MemberNameReader`, `CompanyGSTINReader`, `Gstr1Section`, `BuildGstr1`, `BuildGstr3bOutward`, `Count<List>Capped`.
- Risks called out: every external GST fact is in the spec's "Facts to verify" block with its pinned value; the job path is proved end to end in Go (Tasks 6B, 6D, 8).

### Pre-flight amendments (2026-12-17, `D:/tmp/product-audit/preflight-w1-registers-exports.md`)

Superseded by ADR 0094 (Tasks 6A-6E): B5's "probe, then stream" and "async export jobs a follow-up", and every slot, deadline and abort ruling.

Applied as ruled: B1 (leaf `reportperiod`), B2 and S7 (grants exactly per spec call 12; the executive test excludes `reports.`), B3 (controller: the batch register is w3 plan 5 Task B4; Task 9 only exports it), B4 (controller: two named packages, case-insensitive), B5 (controller: probe, then stream with `http.ResponseController`; the proxy unchanged unless the web streaming proof fails; async export jobs a follow-up), B6 (controller: one constant per token, the `Gstr1Section` enum generated into the web types), B7 (schemas in Task 2), S1, S2, S3 (controller), S4 (controller: injected `*Exporter`), S5 (`RunBook`), S6 (generated columns; the GSTIN rule below), S9, S10, S12/S13 (controller: `ListSpec` in `Export`, named extractors, hand-over steps; merge order: w3 plan 1 → Task 3; per list, the second lander swaps the parser), S20 (pin == 28, listed), program-wide migration rule, N4, N5 (spec call 11), N6 (spec "Facts to verify"), N7, N14, N15 (streaming), N17, N18, N20.

Counter-rulings:

- **S3 refusal code.** Ruling: an impersonation token on an export answers `403 impersonation_not_allowed` through `authn.ImpersonationRefused` (the export rule added there), not `tenant_scope_not_supported`. Why: impersonation is already refused per route in one place (`security_stamp.go` → `ImpersonationRefused`, code `impersonation_not_allowed`); `RejectTenantScope` only reads the `X-Tenant-Id` scope (tenant_scope.go:309), so a second mechanism would duplicate the rule. Cost if wrong: a client matching `tenant_scope_not_supported` for impersonation misses it; the web hides Export in both cases and matches neither.
- **S8 credit-note UQC.** Ruling: a credit-note line's UQC is `invoice.UQCPacks` (`PAC`), not looked up from the invoice's `tax_lines` "with the same `line`". Why: `jsonTaxLine` carries no `line` (conversion.go:54-64, tax lines are grouped by HSN and rate), so the proposed join has no key; and every sales line is sold in packs (`invoice.UQCPacks`, invoice.go:60-64, GOR-M7). Cost if wrong: if a later slice sells in another unit, notes would net the `PAC` bucket; that slice must then add a UQC to the credit line (1.20 adds quantity there anyway).
- **S6 "refuses or reports".** Ruling: the return's GSTIN is the period's invoices' `seller_gstin`; refuse `409 gstin_mismatch` only when they disagree; no invoices → the company's current GSTIN. Why: refusing whenever the period's GSTIN differs from today's would lock every past period after a GSTIN change, which the accountant still has to file. Cost if wrong: a period that straddles a GSTIN change needs two returns and gets a refusal it can only resolve by splitting dates (rare; pre-launch).
- **S19 batch filter gates.** Not applicable here after B3: the batch register, its filters and their `SortGate` rows are w3 plan 5 Task B4's. This slice's only batch statement is `CountBatchesCapped`, gated in Task 9.
- **N8 reports in operator scope.** Ruling: report JSON routes are `RejectTenantScope` (own company only), impersonation may read them, never export. Why: the web shows them only `context: 'own'`; one rule for the module's reports. Cost if wrong: support cannot open a company's GST return from operator scope; they can within an impersonation session.
- **N10 supplier master.** Not fixed here: bills snapshot `supplier_state` (used) but no GSTIN or name (purchase_init.sql). Adding a bill snapshot is the purchase slice's aggregate change; recorded as a follow-up in spec call 11.
- **N11 batch costs to dispatch roles.** Moved with B3 to w3 plan 5 Task B4 (its read permission and columns); the Batches export shows what the register shows.
- **N9 (GSTR-1 first-screen seeds time out).** Accepted: the client query takes over (web plan).
- **Cross-slice item for the controller:** w1-sales-rules Go Task 24 (`GET …/einvoice-json`) sets `Content-Disposition` in `internal/orders/ports`. Under the two-package gate it must send through `tablehttp.Download` (Task 6B; one record's file, not a list export, so it stays a `GET`; a ports-only helper `orders/ports` may import; `NoteExport` does nothing outside an export route), or the gate goes red when both land.

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Task 2: `reportperiod` owns `FinancialYearOf`, `ParseFinancialYear`, `QuarterOf` (stdlib only; `internal/common/indianfy` is deleted on Go main); parity with `invoicenumber.FromDate` pinned by `TestFinancialYear_MatchesInvoiceNumbering`. Consumers: w4 go-2 Task 12, go-4, go-5 Task 1.
- Merge order with w4 go-1 (item 3): lane F Tasks 1–6 first; report Tasks 12, 14–18 merging after w4 go-1 Task 6 register through `tablehttp.ReportDef`.
- ADR number assigned at merge (item 7); no slice holds 0088.
- Task 5 grants: `reports.gst.*` (GSTR-1, 3B, ITC summary) accounts roles only; `reports.purchase.*` + `exports.purchase` accounts roles and Purchase Manager. ITC summary routes gated `reports.gst.view`.
- Task 12: no `orders_invoices_report_columns` migration; w1-documents Go Task 12 ships `buyer_name`, `buyer_gstin`, `customer_lead_id` as plain columns. It did not ship `seller_gstin`: PBI-01 adds it.
- Task 13/14: credit notes against opening receivables (w1-documents Task 13) report against the opening number and bill date (CDNR / CDNUR / B2CS rules); HSN quantity lowered by goods returned (w1-purchase-stock Task 9).
- Task 17/18 (item 4): purchase-stock Task 4 `bills.status` (`live` only), Task 8 charges (taxable joins its rate row, exempt is an exempt row, TCS its own column outside ITC); `idx_purchase_bills_tenant_bill_date` shared with w3 plan 5 D3.
- w3 plan 1 code review (I-2, I-4, M-3), 2026-12-17: dependencies note and Tasks 7, 8, 9, 10: every spec declared here is a function in `ports/listspecs.go` returned from `ListSpecs()` at once (no `ordersListSpec`-style package variables registered later by w3); `x-list-key` on every operation with a `sort`; page keys snake_case among the spec's `Filters`.

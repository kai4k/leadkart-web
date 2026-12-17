# W3 lists 8: MARG converter in Go, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A company admin uploads its MARG exports and gets back an import workbook v1 (`docs/import/workbook-v1.md`) plus a report of what was read, written and dropped; the existing whole-workbook import lands it (design §10 call 14: no new landing path).

**Architecture:** A pure transform `internal/imports/domain/marg` (no database, no clock beyond an injected one, no network): MARG readers per export → v1 rows → a workbook written with the v1 layout. The v1 layout tables move from `cmd/import-workbook/workbook/layout.go` to `internal/imports/domain/workbookv1` (second user: the CLI and the converter), the CLI imports them. An HTTP route in the Imports module runs the transform on the uploaded files and answers the bytes.

**Tech Stack:** Go 1.26, excelize/v2 (already a dependency), `encoding/csv`, testify.

**Spec:** design §7.7; §10 call 14.

**Repo:** `leadkart-go`, branch `feat/w3-lists-8-marg` in a `D:/tmp` clone. Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md`, `docs/import/workbook-v1.md`, `cmd/import-workbook/workbook/{layout.go,normalise.go,read.go}`, `cmd/import-workbook/workbooktest/workbooktest.go`.

**Depends on:** `feat/apply-credit-orders` merged before Task 2 (it edits `cmd/import-workbook` and `cmd/api/workbook_import_e2e_test.go`; its credit opening kinds are what Task 4 writes); the program's shared web task X1 (per-path BFF body caps with streaming for import uploads) merged before the route is used from the web (plan 6 Task 14); and **Task 1's input from the controller**: the MARG export layouts (file names, formats, sheet or column headers, value formats, the meaning of each column used) transcribed from the controller-held spike reader. The implementer never opens real MARG files, customer data, `D:/tmp/marg-spike` or `D:/Development/Nemo Data`.

## Global Constraints

- Synthetic fixtures only: every test builds its MARG input in code (seeded generators beside the readers, as `workbooktest.Build`); no file from a customer ever enters the repo.
- The transform is pure and deterministic: the same inputs and cut-over date write byte-identical workbooks (excelize with fixed properties; `Read me` carries `Source system` "MARG", `Financial year`, `Cut-over date` from the request).
- The converter never guesses a value a person must decide: a value it cannot map is left blank and reported (the v1 rule "a row that only lacks data lands" then names the gap), never invented. A row it cannot key (no MARG code) is dropped with reason `no_source_key`.
- Source keys are MARG's own codes, prefixed by kind (`C:`, `S:`, `P:`, `B:`) exactly as `docs/import/marg-exports.md` states, so a second conversion of the same data keys identically (replays land as `already_there`).
- The route is a write for audit purposes (it receives files): audited at the edge (ADR 0087), not a business record; no event. Gate: the caller holds at least one import permission of the v1 kinds (`identity` admin tier), own company only (no operator path without impersonation). `authn` has no any-of gate, so this is a handler-inline authority, registered with its reason in `internal/architecture/authz_arch_test.go`'s inline-authority table.
- Limits follow what the BFF carries for this route (X1's per-path cap; the controller pins the number, 24 MiB unless X1 sets another): at most 6 files, each at most 20 MiB, total at most the route's X1 cap (`http.MaxBytesReader`; one exported constant `MargUploadMaxBytes`, stated in `docs/BFF_API_CHANGES.md` so X1's cap and Go's agree); over → `413 upload_too_large`; this plan never changes the BFF or `BODY_SIZE_LIMIT`; an unrecognised file → `422 marg_file_unknown` naming the file; a recognised file with a missing required header → `422 marg_header_missing` naming file and header.
- Commits as plan 1.

## Review Focus

1. **A party that MARG lists both as customer and supplier.** It is written to both sheets with distinct keys (`C:`, `S:`), reported once as `both_roles`. Test: Task 4 `TestMap_PartyInBothRoles`.
2. **Two conversions of the same exports.** Byte-identical workbooks. Test: Task 5 `TestConvert_IsDeterministic`.
3. **An item with a batch whose expiry is malformed.** The batch row is written with expiry blank and a report line `expiry_unreadable`; the product row is unaffected. Test: Task 4 `TestMap_BatchExpiryUnreadableIsBlank`.
4. **The layout moved without changing a byte of the CLI's behaviour.** Test: the existing `cmd/import-workbook/...` tests and `layout_test.go` (doc-vs-code) pass unchanged.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                                                | Responsibility                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `docs/import/marg-exports.md` (create)                                                                                                                                                                                                                                                                                                              | The MARG export layouts this converter reads                  |
| `internal/imports/domain/workbookv1/{layout.go,layout_test.go,write.go,write_test.go}` (create; `layout.go` moved from `cmd/import-workbook/workbook/layout.go`), `cmd/import-workbook/{workbook/*,run/run.go,client/routes.go,main.go}`, `cmd/api/workbook_import_e2e_test.go` (modify imports: every user of `KindRoute`, `V1`, the sheet tables) | v1 layout shared; a writer                                    |
| `internal/imports/domain/marg/{files.go,read_parties.go,read_items.go,read_batches.go,read_outstanding.go,map.go,report.go,convert.go}` (create), `internal/imports/domain/marg/margtest/gen.go` (create)                                                                                                                                           | Readers, mapping, report, the transform, synthetic generators |
| `internal/imports/app/command/convert_marg.go` (create)                                                                                                                                                                                                                                                                                             | Thin command over the transform                               |
| `internal/imports/ports/{marg_http.go,dto.go}` (create/modify), the route mount                                                                                                                                                                                                                                                                     | Route                                                         |
| `internal/architecture/*` route and audit tables (modify as the route scan requires)                                                                                                                                                                                                                                                                | Gates                                                         |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` (modify)                                                                                                                                                                                                                                                                                              | Contract                                                      |

---

### Task 1: Write down the MARG exports

**Files:** `docs/import/marg-exports.md`.

Content (from the controller's transcription, nothing invented): per export file: how MARG names it, its format (xlsx, xls, csv or fixed-width text) and encoding, header row position, each column used (MARG header → meaning → v1 sheet and column, or "not used"), value formats (dates, amounts, GST rates, Dr/Cr signs), how a party's role (customer, supplier) is told, the source-key rule (`C:`/`S:`/`P:`/`B:` + MARG code), and what is out of scope. A closing table "v1 column ← MARG field" per v1 sheet, each v1 column either mapped or "left blank (gap)".

- [ ] **Step 1:** Write the document; the controller reviews it before Task 3 starts. **Step 2:** Commit `docs(import): the MARG exports the converter reads`.

### Task 2: Move the v1 layout and add a writer

**Runs after `feat/apply-credit-orders` has merged** (it edits `cmd/import-workbook` and the workbook import e2e test).

**Files:** move `cmd/import-workbook/workbook/layout.go` (and `layout_test.go`, the doc-vs-code test) to `internal/imports/domain/workbookv1/`; every caller changes to the new package in the same commit (type aliases are not kept, pre-launch): `cmd/import-workbook/workbook/*` (`read.go`, `normalise.go`), `cmd/import-workbook/run/run.go` and `cmd/import-workbook/client/routes.go` (`KindRoute`), `cmd/import-workbook/main.go`, `cmd/api/workbook_import_e2e_test.go` (`V1`, sheet tables); before editing, `grep -rn "workbook\.\(V1\|KindRoute\|Sheet\)" cmd/ internal/` lists them and the commit touches every hit. Create `workbookv1/write.go`.

**Interface:** `type Out struct { ReadMe ReadMe; Rows map[string][]map[string]string /* sheet name -> rows by column name */ }` (named `Out`, not `Book`, so it never shadows the reader's `workbook.Book`); `type ReadMe struct { Source, FinancialYear string; CutOver time.Time }`; `func WriteBook(w io.Writer, b Out) error` (sheets in `V1()` order, only sheets with rows, headers exactly the sheet's columns, cells as text in the value formats of workbook-v1 §"Value formats", fixed document properties).

- [ ] **Step 1:** Tests in the external package `workbookv1_test` (so importing the CLI reader makes no cycle): `TestWriteBook_ReadsBackThroughTheCLIReader` (write, then `cmd/import-workbook/workbook.Read` returns the same rows), `TestWriteBook_IsDeterministic`. **Step 2–4:** `go build ./...`, `go test ./internal/imports/... ./cmd/import-workbook/...`, `go test ./cmd/api/ -run WorkbookImport`. **Step 5:** Commit `refactor(imports): the workbook v1 layout is shared; a workbook writer`.

### Task 3: MARG readers

**Files:** `marg/files.go` (`func Identify(name string, head []byte) (FileKind, error)`: by the headers Task 1 records, not only by file name), `read_parties.go`, `read_items.go`, `read_batches.go`, `read_outstanding.go` (each `func ReadX(r io.Reader) ([]X, []Issue, error)`; typed records `Party`, `Item`, `Batch`, `Outstanding` with exactly the fields Task 1 maps), `margtest/gen.go` (`Build(seed int64, size Size) map[string][]byte`: synthetic exports in MARG's layouts, Indian-looking but fake names, phones in the reserved test range used by `workbooktest`).

- [ ] **Step 1:** Tests per reader: `TestReadParties_Roles`, `TestReadItems_GSTAndHSN`, `TestReadBatches_ExpiryFormats`, `TestReadOutstanding_DrCrSigns`, `TestIdentify_ByHeaders`, `TestIdentify_UnknownFile`. **Step 2–4.** **Step 5:** Commit `feat(imports): read MARG exports`.

### Task 4: Map to v1 rows with a report

**Files:** `map.go` (`func Map(in Inputs, cutOver time.Time) (workbookv1.Out, Report)`), `report.go` (`Report{ Sheets []SheetReport{ Sheet string; Read, Written int; Dropped []Drop{ Row int; File string; Reason string; Detail string } }; Notes []Note }`, reasons a closed set: `no_source_key`, `duplicate_code`, `both_roles` (note), `expiry_unreadable` (note), `amount_unreadable`, `unknown_party` (an outstanding row naming no party), `not_in_scope`).

- [ ] **Step 1:** Tests `TestMap_PartyInBothRoles`, `TestMap_BatchExpiryUnreadableIsBlank`, `TestMap_OutstandingSplitsByPartyKind` (Customer → receivable, Supplier → payable, the `Party kind` column; a credit balance lands as the opening kinds apply-credit's opening import accepts: `on_account`, or a negative `bill` / `difference`, with `Party kind` set), `TestMap_DuplicateCodeKeepsTheFirst`, `TestMap_EveryV1ColumnIsMappedOrBlank` (against Task 1's table, kept as a Go table in `map.go` and a test that the doc and the table agree, as `layout_test.go` does). **Step 2–4.** **Step 5:** Commit `feat(imports): map MARG exports to the import workbook`.

### Task 5: The transform and its route

**Files:** `convert.go` (`func Convert(files map[string][]byte, readMe workbookv1.ReadMe) ([]byte, Report, error)`), `app/command/convert_marg.go` (`ConvertMargHandler`: the caller, the files; no repository), `ports/marg_http.go` (`POST /api/v1/imports/marg-conversions`, multipart fields `files` (repeated), `financial_year`, `cut_over_date` (`YYYY-MM-DD`); answer `200 { workbook_base64, file_name: "leadkart-import-<cut-over>.xlsx", report }`; errors per Global Constraints); arch tables the route scan names (route gate, the inline authority row with its reason, audit, rate limit as the uploads' existing class).

- [ ] **Step 1:** Tests `TestConvert_IsDeterministic`, `TestConvert_RoundTripsThroughTheImporterDryRun` (integration in `cmd/api`: convert `margtest.Build(1, small)`, then dry-run each v1 sheet through the existing bulk routes: no row `to_fix` other than those the generator planted, each planted one with its expected reason), `TestConvert_AcceptsAFileOverOneMegabyte` (a synthetic export over 1 MiB, under the cap), port tests (`upload_too_large` at `MargUploadMaxBytes + 1`, `marg_file_unknown`, `marg_header_missing`, permission); `task test:arch`. The web's live test (plan 6 Task 14) proves the same file passes the BFF. **Step 2–4.** **Step 5:** Commit `feat(imports): convert MARG exports to an import workbook over HTTP`.

### Task 6: Contract

- [ ] `api/openapi.yaml` (multipart request, `MargConversionResponse`, report schema with the closed reason enum), `docs/BFF_API_CHANGES.md`, `cmd/import-workbook/README.md` (the CLI accepts a converted workbook as any other). Commit `docs(api): MARG conversion in the contract`.

---

## Self-review

- Pure domain: readers and mapping import no adapter, no clock, no database (`pure_domain_arch_test.go`).
- No real data: generators only; Task 1's document is the only place MARG layouts are described.
- Order: 1 → 3 → 4 → 5 → 6; 2 in parallel with 1 and 3, once apply-credit-orders has merged.
- No migration and no ADR in this plan (if one is added, its number is assigned at merge time, monotonic on `main`).

### Pre-flight amendments (2026-12-17)

Applied (`preflight-w3-lists-b.md`, controller pins): B-B5 (pinned: caps follow X1's per-path cap for the route, one Go constant stated in the BFF doc, a test over 1 MiB here and a live one in plan 6; no `BODY_SIZE_LIMIT` change; the scan's 25M raise is superseded by X1), B-S22 (Task 2 after apply-credit-orders, every caller listed, `workbookv1.WriteBook` over `Out`, external test package), B-N4 (credit outstanding lands as apply-credit's opening kinds), B-N5 (inline authority registered in the authz arch table), A-X4 (numbering at merge).

Countered: none.

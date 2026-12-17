# W3 lists 1: sort and filter framework, Go Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every Go list can offer sorts (`sort=key:dir`, keyset per sort), multi-value filters, date and amount ranges, owner/team filters and prefix search through one shared parser, one cursor format and one plan-gate helper, written down as an ADR, so the module rollouts (plans 3 and 5) are mechanical.

**Architecture:** A new kernel leaf `internal/common/listquery` parses a list's query against its declared `ListSpec` (offered sorts, filters) and returns typed values or a `*listquery.Error` carrying its RFC 9457 code. `pagination.Cursor` gains a version byte, the sort key it was issued for and two typed value slots. `leadscope.Scope.Narrow` intersects requested owners with the caller's scope. `pgtest.SortGate` runs a table of (statement, args, plan mode, index set) rows. A spec-check test ties every `ListSpec` to its OpenAPI `sort` enum. No module list changes here.

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1, pgx/v5, testify, testcontainers (`//go:build integration`).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w3-lists-daily-design.md` §4 (the ADR draft) and §10 calls 1–5.

**Repo:** `leadkart-go`, branch `feat/w3-lists-1-framework` off `main` in a `D:/tmp` clone. Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md` first.

**Order:** first of the slice. Plans 3, 5, 7 import what this plan produces; plan 2 (web) reads its contract changes.

## Global Constraints

- Modules are separate schemas; no cross-schema reads or writes; modules talk by events (outbox, typed cqrs handlers, idempotency markers, `released_events.txt`; ADR 0082 new optional fields only; ADR 0083 one event per fact). One aggregate per transaction.
- `internal/common/listquery` is a kernel leaf: stdlib and `internal/common/pagination` only (`TestArch_KernelLeavesArePure`). It does no I/O and knows no module.
- sqlc is the single data access (ADR 0004 amendment 1): one statement per offered sort, never a dynamic `ORDER BY` or `CASE` in one. Nothing in this plan writes SQL for a module.
- ADR numbers and migration versions are assigned at merge time, monotonic on `main` (no reservations): a plan writes `00NN` / `<next>` and the merger picks the next free number and timestamp when the branch lands.
- Cursor: every cursor Go issues carries `"v": 2`; a cursor without it, of another sort, or missing a value its sort needs is `400 invalid_cursor` (pre-launch: no compat shim; the web restarts the list). An empty `cursor` is the first page.
- Nulls are a first-class cursor state (controller, pre-flight A B1): a nullable sort value is never replaced by a `±infinity` or year-0001/9999 placeholder in SQL or in the cursor. A nullable sort walks two segments: the non-null values in key order, then the null rows by id (or the null segment first, when the list's documented end for that direction is the start); the cursor's `z` flag says which segment it is in. Each list documents where its nulls sit for each direction, and its gate set covers both segment statements.
- Error codes (exact): `invalid_sort` (a value not in the list's spec at all), `sort_not_offered` (an offered sort a view or filter excludes), `too_many_values`, `invalid_filter`, `invalid_<f>_from`, `invalid_<f>_to`, `invalid_<f>_range`, `invalid_<f>_min`, `invalid_<f>_max`, `phone_query_too_short`, `search_query_too_short`, `search_query_too_long`, `invalid_cursor`; the existing `customer_query_too_broad` (Orders, `orders/ports/errcodes.go`) is the one code for a name search that resolves too many customers. `detail` of `invalid_sort` lists the offered values comma-separated in spec order.
- Multi-value filters: repeated params, at most `listquery.MaxValues = 25` distinct values after trimming (more: `too_many_values`); blank values dropped; duplicates folded.
- Date ranges are civil dates `YYYY-MM-DD`, inclusive; turned into instants by the caller with the company's business-day offset (orders RW2-3 canon), never here.
- Every new or changed list statement in later plans is gated by `pgtest.SortGate` beside `pgtest.SeedTail`, exact index sets, no Seq Scan, no hints, `enable_*` or statistics-only fixes; fixtures build only reachable states.
- Every write audited at the edge (ADR 0087); this plan adds no write route.
- Commits: Conventional Commits, `git add <paths>` only, message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; verify-green before every commit; never `--no-verify`, amend or push.
- Gates before each commit: `gofmt -l .` empty, `go build ./...`, `go vet ./...`, `task test` (targeted packages while iterating), `task test:arch`, `task test:int:compile`, `task lint`, `task sqlc:check`.

## Review Focus

1. **A cursor from one sort replayed against another sort, or from before the deploy.** Refused `invalid_cursor`, never a page that silently skips rows. Test: Task 2 `TestDecodeFor_RefusesAnotherSortsCursor`, `TestDecodeFor_RefusesAVersionOneCursor`.
2. **A cursor with a tampered value slot** (a number in a text sort, a missing value). Refused, never a 500. Test: Task 2 `TestDecodeFor_RefusesMissingOrForeignValue`.
3. **An owner filter naming someone outside the caller's scope.** `Narrow` drops them; an empty result is restricted with no members (an empty page), never the whole company. Test: Task 4 `TestNarrow_OutsideScopeIsDroppedAndEmptyStaysRestricted`.
4. **A list whose OpenAPI enum drifts from its `ListSpec`.** The spec check fails. Test: Task 6 `TestListSpecs_MatchOpenAPISortEnums`.
5. **A date range given as `to` before `from`, or 26 values of one filter.** `invalid_<f>_range`, `too_many_values`. Test: Task 3 table.

---

## File Structure

| Path                                                                                                                                                                                                     | Responsibility                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `docs/adr/00NN-list-sort-and-filter.md` (create; NN = next free number), `docs/adr/0038-pagination-strategy.md`, `docs/adr/0040-search-strategy-pg-trgm-now-fts-later.md`, `docs/adr/README.md` (modify) | The decision; amendment lines                                                                                    |
| `internal/common/pagination/{pagination.go,pagination_test.go}` (modify)                                                                                                                                 | Cursor v2, `DecodeFor`                                                                                           |
| `internal/common/listquery/{doc.go,spec.go,sort.go,filters.go,search.go,errors.go}` + `*_test.go` (create)                                                                                               | The parser                                                                                                       |
| `internal/architecture/kernel_arch_test.go` (modify), `docs/adr/0051-*.md` (amendment line)                                                                                                              | Classify `listquery`                                                                                             |
| `internal/common/leadscope/{leadscope.go,leadscope_test.go}` (modify)                                                                                                                                    | `Scope.Narrow`                                                                                                   |
| `internal/common/httpanswer/{listquery.go,listquery_test.go}` (create)                                                                                                                                   | `ListQueryProblem(w, err) bool`                                                                                  |
| `internal/common/pgtest/{sortgate.go,sortgate_integration_test.go}` (create)                                                                                                                             | `SortGate`                                                                                                       |
| `internal/architecture/listspec_openapi_test.go`, `internal/*/ports/listspecs.go`, `cmd/internal/listregistry/registry.go` (create)                                                                      | Each module's specs, checked against `api/openapi.yaml`; the one registry of list keys (web-only lists key-only) |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` (modify)                                                                                                                                                   | Shared `sort` response field description, cursor note                                                            |

---

### Task 1: The ADR

**Files:** Create `docs/adr/00NN-list-sort-and-filter.md`. Modify `docs/adr/0038-pagination-strategy.md` (one line under "Non-goals": "`?sort=` shipped by ADR 00NN"), `docs/adr/0040-search-strategy-pg-trgm-now-fts-later.md` (one amendment line: "new list searches are prefix ranges over stored `COLLATE "C"` keys, ADR 00NN §Search"), `docs/adr/README.md` (index row).

- [ ] **Step 1:** Copy design §4.1–§4.10 into the ADR in the house format (Status Accepted (owner, 2026-12-17), Context, Decision, Consequences, Alternatives: dynamic `ORDER BY` with `CASE` (refused: no index order, sqlc only), offset paging (ADR 0038), trigram search behind RLS (measured fallback), one index per filter combination (refused: explosion; residual filters under custom plans are gated instead)), and a "Fitness function" naming `TestListSpecs_MatchOpenAPISortEnums`, `TestDecodeFor_*`, and the per-list `SortGate` gates.
- [ ] **Step 2:** `task test:arch` (the ADR index test, if any) green. Commit `docs(adr): list sort and filter, ADR 0038 phase 2`.

### Task 2: Cursor v2

**Files:** Modify `internal/common/pagination/pagination.go`, `pagination_test.go`.

**Interfaces (produces):**

- `const CursorVersion uint8 = 2`
- `type Cursor struct { V uint8 \`json:"v"\`; Key string \`json:"k,omitempty"\`; SortValue time.Time \`json:"s,omitzero"\`; Num *int64 \`json:"n,omitempty"\`; Text *string \`json:"t,omitempty"\`; Null bool \`json:"z,omitempty"\`; ID string \`json:"i"\` }` (`Null`: the row the cursor stands on has a null sort value, so the walk is in the null segment and only `ID` is compared)
- `type ValueKind uint8` with `ValueTime`, `ValueNum`, `ValueText`, `ValueTimeNum` (rank then time: the two-value keys), `ValueNone` (id only); `func (k ValueKind) Nullable() ValueKind` marks a kind whose value may be null (then `z` with no value is valid; without `Nullable` a `z` cursor is refused)
- `func Encode(c Cursor) string` (sets `V = CursorVersion`; zero cursor still `""`)
- `func DecodeFor(raw, key string, kind ValueKind) (Cursor, error)` (an empty `raw` is the first page: the zero cursor, no error); `func Decode(raw string) (Cursor, error)` = `DecodeFor(raw, "", ValueTime.Nullable())`, which keeps the existing nullable-time rule (an id alone is valid) as the null segment; `DecodeSequence` keeps its id rule and also checks `V`.
- `func FirstPageNum(desc bool) int64` (`math.MaxInt64` for a desc walk, `math.MinInt64` for an asc walk), `func FirstPageText(desc bool) string` (`"\U0010FFFF"` for desc, `""` for asc), `func FirstPageTime(desc bool) time.Time` (the existing `FirstPageSortValue()` for desc, `time.Time{}` for asc, bound with `>=` on the non-null segment's first page only; it never stands for a null), beside the existing `FirstPageID`; and `const FirstPageIDAsc = "00000000-0000-0000-0000-000000000000"` for asc walks. Sorted statements always bind a keyset bound (never a NULL catch-all on the cursor), so the first page is a row comparison too (the receivables canon). A nullable sort has a second statement per direction for the null segment (`WHERE <col> IS NULL AND id <op> $id ORDER BY id <dir>`, served by a partial index `WHERE <col> IS NULL`); the reader fills a short page from the next segment and issues the cursor of the last row it returned.

- [ ] **Step 1: Write the failing tests** (`pagination_test.go`): `TestEncode_WritesVersionTwo` (decoded JSON has `"v":2`); `TestDecodeFor_RoundTripsEachKind` (table: time, num, text, time+num); `TestDecodeFor_RoundTripsANullRow` (a nullable time kind with `Null: true` and an id round-trips; the same cursor under the non-nullable kind is refused); `TestDecodeFor_EmptyIsTheFirstPage`; `TestDecodeFor_RefusesAnotherSortsCursor` (issued for `name:asc`, decoded for `name:desc` → `errors.Is(err, ErrInvalidCursor)`); `TestDecodeFor_RefusesAVersionOneCursor` (base64 of `{"s":"…","i":"<uuid>"}` → invalid); `TestDecodeFor_RefusesMissingOrForeignValue` (a num sort with no `n`; a text sort holding `n`; text over 512 bytes; a `z` cursor that also holds a value); `TestDecode_KeepsTheNullableTimeRule` (the existing "id alone" case passes under v2); every existing test still passes with the version added to its fixtures.
- [ ] **Step 2:** Run `go test ./internal/common/pagination/`: the new tests fail.
- [ ] **Step 3:** Implement. Text values are capped at 512 bytes (a stored key is never longer); `Num`/`Text` present only for their kinds.
- [ ] **Step 4:** Run `go test ./internal/common/pagination/ ./internal/...` (every list that decodes a cursor round-trips its own; the e2e suites that page twice pass): `task test`. Fix any test fixture that hand-wrote a cursor (search `base64` in `*_test.go` under `internal/` and `cmd/api`).
- [ ] **Step 5:** Commit `feat(pagination): cursor v2 carries its version, sort and typed value`.

### Task 3: `listquery`: spec, sort, filters, search

**Files:** Create `internal/common/listquery/{doc.go,spec.go,sort.go,filters.go,search.go,errors.go}` and their tests. Modify `internal/architecture/kernel_arch_test.go` (`kernelLeaves["listquery"] = "list query grammar: sort, multi-value, ranges, search (ADR 00NN)"`), ADR 0051 amendment line.

**Interfaces (produces):**

```go
type Dir string // "asc" | "desc"
type Sort struct{ Key string; Dir Dir }          // String() "key:dir"
type SortOption struct{ Sort Sort; Kind pagination.ValueKind }
type ListSpec struct {
	Key       string              // "<module>.<list>", e.g. "crm.leads", "crm.follow_ups": the one list-key namespace (saved views, web ListConfig.key, exports)
	Route     string              // "GET /api/v1/crm/leads": the OpenAPI operation it is checked against; "" for a web-only list (key-only registration)
	Sorts     []SortOption        // offered, the first is the default
	ViewSorts map[string][]string // a view (path segment or `view=` value) served by its own statement → the sort values it offers; absent = every sort
	Filters   []string            // the query keys the list reads; a range lists both keys (`created_from`, `created_to`)
	PageKeys  []string            // the page-state member keys a saved view may store for this list (`owner`, `team`, `requester`, `assignee`); never text or phone
}
func (s ListSpec) ParseSort(raw string) (SortOption, error)          // "" → default; a value not in Sorts → invalid_sort
func (s ListSpec) ParseSortFor(view, raw string) (SortOption, error) // as ParseSort, then an offered sort the view excludes → sort_not_offered
func Multi(q url.Values, key string, valid func(string) bool) ([]string, error) // nil when off
func ParseDateRange(q url.Values, field string) (DateRange, error)
type DateRange struct{ From, To *time.Time }                           // civil dates (UTC midnight)
func ParseAmountRange(q url.Values, field string) (AmountRange, error)
type AmountRange struct{ Min, Max *int64 }                             // paise
func Flag(q url.Values, key string) (bool, error)                      // "true" | "" | "false"
func Owners(q url.Values) (OwnerQuery, error)
type OwnerQuery struct{ Owners []string; Team string; Unassigned bool } // canonical UUIDs; "none" → Unassigned
func PrefixQuery(raw string, min, max int) (string, error)            // trimmed; codes search_query_too_short/_too_long
func PhoneQuery(raw string) (Phone, error)
type Phone struct{ Digits string; Exact bool }                         // 10 digits exact, 4–9 prefix
const MaxValues = 25
type Error struct{ Code, Detail string }                                // Error() = Detail
```

- [ ] **Step 1: Write the failing tests**, one table per function:
  - `TestParseSort`: `""` → default; `"name"` → the key's first offered direction; `"name:desc"` when offered; `"name:sideways"` and `"nope:asc"` → `invalid_sort` with detail `created:desc, name:asc` (spec order).
  - `TestParseSortFor`: a view with `ViewSorts` refuses an offered sort it excludes with `sort_not_offered`; a value outside `Sorts` stays `invalid_sort`.
  - `TestMulti`: repeated values; blanks dropped; duplicates folded; 26 distinct → `too_many_values`; an invalid value → `invalid_filter` naming the key; absent → nil.
  - `TestParseDateRange`: from only, to only, both; `2026-02-30` → `invalid_due_from`; to before from → `invalid_due_range`.
  - `TestParseAmountRange`: negative min allowed only when the field allows (it never does here: `invalid_<f>_min`), max below min → `invalid_<f>_range`, non-integer → `invalid_<f>_max`.
  - `TestOwners`: repeated owners canonicalised; `team` one value; `owner=none` with other owners → `invalid_filter`; a non-UUID → `invalid_filter`.
  - `TestPhoneQuery`: `+91 98765-43210` → exact `9876543210`; `09876543210` → exact; `98765` → prefix; `987` → `phone_query_too_short`; letters → `invalid_filter`.
  - `TestPrefixQuery`: trims; under min → `search_query_too_short`; over max → `search_query_too_long`.
- [ ] **Step 2:** `go test ./internal/common/listquery/`: fail. **Step 3:** implement. **Step 4:** pass; `task test:arch` (kernel classification and purity) green.
- [ ] **Step 5:** Commit `feat(listquery): the shared list grammar: sorts, multi-value filters, ranges, search`.

### Task 4: `leadscope.Scope.Narrow`

**Files:** Modify `internal/common/leadscope/leadscope.go`, `leadscope_test.go`.

**Interface:** `func (s Scope) Narrow(requested []string, unassigned bool) (members []string, pool bool, restricted bool)`: nothing requested → `s.LeadFilter()` and `pool = false`; else `members` = the canonical requested ids the scope `Allows`, in input order (the caller passes the union of `owner` values and the `team` subtree it read from its `TeamReader`); `pool = unassigned && s.SeesUnassigned()`; `restricted = true` (even when the scope is unrestricted: a filter is a restriction). An empty `members` with `!pool` is an empty page; `owner=none` asked by a caller without `read_unassigned` is therefore an empty page, never the pool.

- [ ] **Step 1:** Tests `TestNarrow_NoRequestIsTheScopesOwnFilter`, `TestNarrow_AllScopeKeepsEveryRequested`, `TestNarrow_OutsideScopeIsDroppedAndEmptyStaysRestricted`, `TestNarrow_LeaverInTheTreeIsKept` (H4), `TestNarrow_PoolOnlyForTheUnassignedReader`, `TestNarrow_OwnerAndTeamAreAUnion`. **Step 2:** fail. **Step 3:** implement. **Step 4:** pass. **Step 5:** Commit `feat(leadscope): narrow a scope to the owners a list filter names`.

### Task 5: `httpanswer.ListQueryProblem` and `pgtest.SortGate`

**Files:** Create `internal/common/httpanswer/listquery.go` (+ test), `internal/common/pgtest/sortgate.go`, `sortgate_integration_test.go`.

**Interfaces:**

- `func ListQueryProblem(w http.ResponseWriter, err error) bool`: a `*listquery.Error` → `400` with its code and detail, `true`; `pagination.ErrInvalidCursor` → `400 invalid_cursor`, `true`; anything else `false` (the caller answers 500).
- `type SortGateRow struct { Name string; Statement Statement; Positional []any; Named map[string]any; Tenant string; Modes []PlanMode; WantIndexes []string; WantSorts int; SortBound string }`, `type PlanMode string` (`Custom`, `Generic`), `func SortGate(t *testing.T, db Beginner, rows []SortGateRow)`: per row and mode, plans under the tenant (`PlanBoth`'s transaction shape), requires `IndexNames(plan) == WantIndexes` (sorted), no `"Seq Scan"`, and exactly `WantSorts` `"Node Type": "Sort"` nodes (default 0; the scoped LATERAL merge sets its exact count, as `requireReadsPerLead(…, wantSorts)` in `dispatch/adapters/consignment_note_reader_integration_test.go` does). A row with `WantSorts > 0` must name its `SortBound` (the rows the Sort can see, e.g. "one page per member", "the open receivables of one page of accounts: GOR-M12"); there is no boolean bypass.
- Modes (owner rule, pre-flight A S8 / B S24): a reader that runs `JoinTxPgxTenantCustomPlans` is gated `Custom`; every other reader, all-tenant scans included, is gated `Custom` and `Generic`. Each later task states its reader's mode.

- [ ] **Step 1:** Tests: `TestListQueryProblem_AnswersCodeAndDetail`, `TestListQueryProblem_CursorIsInvalidCursor`, `TestListQueryProblem_OtherErrorsAreNotMine`; integration `TestSortGate_FailsOnASeqScanAndOnAnotherIndex` (a throwaway table in the test schema with two indexes; a row wanting the wrong index reports through a fake `testing.TB` recorder; the right one passes).
- [ ] **Step 2:** fail. **Step 3:** implement. **Step 4:** `go test ./internal/common/httpanswer/` and `go test -tags integration ./internal/common/pgtest/ -run SortGate`. **Step 5:** Commit `feat(pgtest): SortGate runs a list's per-sort plan gates from one table`.

### Task 6: ListSpecs are the OpenAPI's sort enums

**Files:** Create `internal/{crm,orders,inventory,dispatch,purchase,identity,tasks,notifications,imports,platform}/ports/listspecs.go` (each `func ListSpecs() []listquery.ListSpec`, returning the module's specs; no package-level registry), `internal/architecture/listspec_openapi_test.go`, `internal/architecture/testdata/listspec_openapi.yaml`.

**Interface:** each module's `ports` package gains `func ListSpecs() []listquery.ListSpec` (empty slice for now; plans 3 and 5 fill them). The registry of all lists is assembled once, in `cmd/internal/listregistry/registry.go` (create): `func All() []listquery.ListSpec` = every module's `ListSpecs()` plus `WebOnly` (key-only registrations for lists with no Go list route: `targets.targets`, `notifications.inbox`, each with its `PageKeys`); `func PageKeys() map[string][]string` (list key → allowed page keys), which `cmd/api` injects into Identity's saved views (plan 5 Task E3), so Identity imports no module. The arch test loads `api/openapi.yaml` and for each spec with a `Route` requires: the route exists; its `sort` query parameter's `enum` equals the specs' `Sort.String()` values in order; its `default` is the first; its `x-view-sorts` extension equals `ViewSorts`; its `x-list-key` extension equals `Key`; every key in `Filters` is a declared query parameter of the operation. The document's top-level `x-web-only-lists` array equals the `WebOnly` keys (so the web's generated contract carries every list key). For every spec: `Key` is non-empty, unique across the registry, and of the form `<module>.<list>`.

- [ ] **Step 1:** Write `TestListSpecs_MatchOpenAPISortEnums` and `TestListSpecs_KeysAreUnique` with fixture specs checked against `testdata/listspec_openapi.yaml`, proving they fail on a drifted enum, a drifted `x-view-sorts`, a missing filter parameter and a repeated key. **Step 2:** fail. **Step 3:** implement (every `ListSpecs()` returns an empty slice for now; `WebOnly` holds its two keys). **Step 4:** `task test:arch` green.
- [ ] **Step 5:** In `api/openapi.yaml` add `components/schemas/ListSort` (description of the grammar, a string) and a `components/responses` note for `invalid_sort`, `sort_not_offered`, `too_many_values`; in `docs/BFF_API_CHANGES.md` a section "List sort and filter (ADR 00NN)": the grammar, cursor v2 (`invalid_cursor` after deploy: restart the list), the error codes. **Step 6:** Commit `test(arch): every list's offered sorts are its OpenAPI sort enum`.

---

## Self-review

- Spec coverage: §4.1 (Task 3 `ParseSort`, Task 6 enum), §4.2 (rule in ADR; statements are plans 3/5), §4.3 (Task 2), §4.4 (Task 3), §4.5 (Task 3 `PrefixQuery`/`PhoneQuery`, ADR), §4.6 (Task 4), §4.7 (Task 5), §4.8 (`sort` echo is per list in plans 3/5), §4.10 (ListSpec shared with export).
- No module statement changes here, so no plan gate is owed by this plan beyond `SortGate`'s own test.
- Parallel: Tasks 3, 4, 5 are independent after Task 2; Task 6 after Task 3.

### Pre-flight amendments (2026-12-17)

Applied from `preflight-w3-lists-a.md` and `-b.md` and the controller's pins:

- A-B1 (pinned): nulls are a cursor state (`z`), two-segment walks, no `±infinity` placeholders; `TestDecodeFor_RoundTripsANullRow`. Each list documents where its nulls sit per direction.
- A-S2: `Narrow` gains the pool arm and the owner ∪ team rule.
- A-S9: `SortGateRow.WantSorts` (exact count) with a stated `SortBound`; no boolean bypass. A-S8 / B-S24: gate modes rule.
- A-S12 / B-B3 (pinned): `ListSpec.Key`, `PageKeys`; one registry `cmd/internal/listregistry` with web-only key-only lists; keys unique.
- B-S2: `ListSpec.ViewSorts`, `x-view-sorts`, `ParseSortFor`. B-S1: unknown value is `invalid_sort`, `sort_not_offered` only for a view/filter exclusion. B-S4: `customer_query_too_broad` named. A-N1: `DecodeFor` takes the kind (the spec is amended); an empty cursor is the first page. A-N12: ranges list both keys.
- A-X4 (pinned): ADR and migration numbers assigned at merge time.

Countered: none.

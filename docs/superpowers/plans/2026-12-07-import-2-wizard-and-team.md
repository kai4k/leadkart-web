# Import wizard and team import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One shared bulk-import machinery (a Go contract every module's bulk endpoint uses, an import log, a browser wizard Upload → Columns → Values → Review → Done) and its first kind, team members (`POST /api/v1/users/bulk`), opened from the Team app.

**Architecture:** The browser reads the file in a Web Worker (SheetJS CE), matches columns and values, sends rows in chunks of at most 500 to Go, first as a dry run (Go's own verdict per row), then for real; Go commits each chunk in one transaction (multi-row `INSERT ... SELECT FROM unnest(...)`) with one outbox event per chunk. A new small Go module `imports` owns the import log, fed only by the chunk events of every kind's module, and answers `GET /api/v1/imports`. Team rows create Inactive members (Plan 1's state) with no password until Plan 1's activation.

**Tech Stack:** Go 1.26, net/http ServeMux, sqlc + pgx/v5, goose, Watermill outbox; SvelteKit 3 / Svelte 5 runes, svelte-query, zod, `@tanstack/svelte-table` DataTable (virtua), SheetJS CE 0.20.3 (`xlsx`, official CDN tarball), Playwright, Vitest.

**Spec:** `D:/tmp/lk-import/docs/superpowers/specs/2026-12-07-bulk-import-design.md` (sections "The flow", "Where imports live", "Go: bulk endpoints", "Team members", delivery step 2). Shared names: `D:/tmp/lk-import/.superpowers/sdd/2026-12-07-import/plan-writer-common.md`.

**Repos:** web `D:/tmp/lk-import` (branch `feat/import`), Go `D:/tmp/lkgo-import` (branch `feat/import`). Every task names its repo; paths are relative to it. Go tasks 1-6 come before web tasks 7-13.

**Line numbers (pre-flight F24):** every `file:line` in this plan (`login.go:815-830`, `memberships.sql:342-375`, `config.go:224-253/311-319/413-426`, `main.go:590-608`, `app-server-files.test.ts:132/262`, and the rest) is a pre-Plan-1 line; Plan 1 rewrites or extends those regions. Implementers locate each piece of code by its symbol name, never by the line number.

**Plan 1 dependency:** Plan 1 (account states, multi-company) lands before Tasks 2-4, 6, 12 and 13. They consume: `membership.StatusInactive` (switched off, still with the company), `membership.StatusLeft`, wire status values `active | inactive | left`, the dropped one-active-membership rule (a person may hold memberships in several companies), the manager rule "Active or Inactive, never Left" inside `authority.Actor.MayReplaceManager`, the Team app's `status=inactive` filter and its "Activate selected / all" (`POST /api/v1/users/activations`). Tasks 1, 5 and 7-11 do not depend on Plan 1.

## Global Constraints

- Chunk: at most **500 rows** and under the **1 MiB** body limit (`internal/common/httpmw/bodylimit.go` `DefaultMaxBodyBytes = 1 << 20`; the browser keeps a chunk's JSON at most **960,000 bytes**).
- Request: `{ dry_run: boolean, import_id: uuid, file_name: string, last_chunk: boolean, rows: [...] }` (`last_chunk` is this plan's one addition, see assumptions); answer `{ results: [{ index, ok, id?, errors?: {field: [code]}, warnings?: [code] }] }`.
- Commit is all-or-nothing per chunk: any failing row means **422** `import_chunk_refused` with the per-row results, nothing written. Dry run always answers **200** and writes nothing.
- `X-Command-Id` per chunk (`internal/common/idempotency/middleware.go`, replays 2xx only); a retried chunk reuses its command id.
- One integration event per committed chunk; notifications are one summary per recipient per chunk, never one per record.
- Kinds (closed list): `suppliers, products, users, leads, customer_accounts`. Log endpoints: `GET /api/v1/imports?kind=` and `GET /api/v1/imports/{importId}`.
- Permission `identity.users.import`: closed catalogue, admin-tier only (Company Owner, Administrator, Office Administrator, through `tenant.admin`), platform equivalents `platform.users.create` / `platform.users.manage` (LeadKart staff inside operator scope, existing door).
- Imported members are created `StatusInactive`, person without a credential (activation issues a temporary password, Plan 1 Task 5); duplicate = the email is already a member (any status) of THIS company; an email of a person in another company is no clash (membership only, existing names kept, credential untouched; warning `person_existed` only when that person is Active in another company, the same meaning as Plan 1's `person_existed`; on commit answers only; pre-flight F7).
- File types `.xlsx`, `.xls`, `.csv`; parsing in a Web Worker; parser chunk budgeted on its own; no other app's budget grows. English only. No delete UI.
- Go: modules never write each other's records; migrations are goose files in `migrations/` numbered from `20261207020001` (Plan 1 takes `20261207000001` and `20261207000002`, which sort before these; pre-flight F15); no backfills.
- Web protected files: `src/routes/api/[...path]/+server.ts` changes only in Task 7 with the reviewed rehash; `(app)/+layout.svelte`, `.dependency-cruiser.cjs`, arch gates and size budgets of existing apps untouched; `scripts/arch/allowlists/phase2-rebuild-pending.json` only shrinks; no visual baselines committed.
- Commits: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`; never `--no-verify`, amend or push.

## Review Focus

1. **A retried chunk after a lost answer** (network drop after Go committed): the retry carries the same `X-Command-Id`, Go replays the stored 2xx, nothing is created twice. Test: Task 4 e2e `TestE2E_UsersBulk_ReplayedCommandCreatesOnce`; Task 9 `runner retries a chunk with the same command id`.
2. **A reporting line that spans chunks** (manager row in chunk 1, report in chunk 3) and a cycle (A reports to B, B to A): dry run marks the report ready only through `manager_in_import`, the commit creates the manager first, and a cycle is never split across chunks so Go names it. Tests: Task 3 `TestImportMembers_ManagerFromEarlierChunk`, `TestImportMembers_CycleIsRowError`; Task 12 `orderTeamRows keeps a cycle in one group`.
3. **Data changed between dry run and Approve** (someone added the same email by hand): the chunk is refused whole, the import stops, the Done screen shows what landed, "Re-check and continue" re-verdicts the rest. Tests: Task 3 `TestImportMembers_CommitRefusedWritesNothing`; Task 12 e2e `a refused chunk stops the import`.
4. **A file Excel saved oddly**: blank leading rows, duplicate or empty headers, trailing blank rows, a 10-digit number stored as a number, a `.xls` (BIFF8) file, a UTF-8 CSV with a BOM. Expected: the header row is the first non-blank row, values arrive as the text Excel shows. Test: Task 8 `parseWorkbook` cases.
5. **Probing addresses through the import** (an admin pastes 500 strangers' emails): the dry run never says `person_existed`, the commit does (it really adds them, never deletable), and the per-company bulk budget bounds calls. Tests: Task 3 `TestImportMembers_DryRunHidesPersonExisted`; Task 1 `TestSpend_PerCompanyBucket`.

---

## File Structure

### Go (`D:/tmp/lkgo-import`)

| Path                                                                                                                                                                            | Responsibility                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `internal/common/bulkimport/{contract.go,decode.go,verdicts.go,answer.go,limit.go,facts.go}` (create) + `_test.go`                                                              | The shared contract: kinds, request decode and bounds, per-row verdict builder, 200/422/429 writers, per-company budget, `ChunkFacts` carried by every chunk event |
| `internal/identity/domain/permission/permission.go`, `implication.go`, `authority/admin_tier.go` (modify)                                                                       | `identity.users.import`, admin-tier only, platform equivalents, `Actor.MayImportMembers`                                                                           |
| `internal/identity/domain/person/person.go` (modify)                                                                                                                            | `NewAwaitingActivation`, `HasCredential`                                                                                                                           |
| `internal/identity/domain/membership/{membership.go,imported.go,list_filter.go,repository.go}` (modify/create)                                                                  | `NewImported` (Inactive, roles, manager, import id, no per-record event), `ImportID` filter, `AddMany`, `ListByEmails`                                             |
| `internal/identity/adapters/{person_repository_pg.go,membership_repository_pg.go,reporting_history_pg.go}`, `adapters/sql/{persons,memberships,reporting_history}.sql` (modify) | Multi-row writes (`unnest`), email lookups, import filter                                                                                                          |
| `migrations/20261207020001_identity_import.sql` (create)                                                                                                                        | `persons.password_hash` nullable; `tenant_memberships.import_id` + index                                                                                           |
| `internal/identity/app/command/import_members.go` (create) + tests                                                                                                              | The bulk handler: authority, per-row rules, in-chunk ordering, cycles, dry run, commit, chunk events                                                               |
| `internal/identity/integrationevents/import.go` (create)                                                                                                                        | `MembersImportedV1`, `MemberImportRefusedV1`                                                                                                                       |
| `internal/identity/ports/{http.go,users_http.go,import_http.go}` (modify/create)                                                                                                | `POST /api/v1/users/bulk`, `?import_id=` on `GET /users`                                                                                                           |
| `internal/common/config/{config.go,validate.go}`, `cmd/api/main.go` (modify)                                                                                                    | `rate_limit.bulk_import`, one per-company limiter shared by every bulk route                                                                                       |
| `internal/imports/{doc.go,domain/importlog,app,ports,adapters,integrationevents?}` (create)                                                                                     | The import log module (schema `imports`)                                                                                                                           |
| `migrations/20261207020002_imports_init.sql`, `..._imports_grants.sql` (create)                                                                                                 | Schema, tables, RLS, grants                                                                                                                                        |
| `internal/notifications/...` + `migrations/20261207020004_notifications_members_imported_category.sql`                                                                          | One summary per manager per chunk                                                                                                                                  |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, `docs/adr/00NN-bulk-import.md`, `CLAUDE.md`, `Taskfile.yml`, `sqlc.yaml` (modify/create)                                         | Contract, route-gate table, decision record, module map                                                                                                            |

### Web (`D:/tmp/lk-import`)

| Path                                                                                                                                 | Responsibility                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `src/lib/features/imports/types.ts`                                                                                                  | `ImportKind`, `ImportField`, `ValueSet`, `SourceTable`, `DraftRow`, `RowVerdict`             |
| `src/lib/features/imports/read-sheet.ts`, `read-sheet.worker.ts`, `read-file.ts`                                                     | Pure `parseWorkbook(bytes)`; the worker shell; `readSpreadsheet(file)` main-thread client    |
| `src/lib/features/imports/{columns.ts,values.ts,chunks.ts,templates.ts}`                                                             | Header matching, distinct values, chunking, template data (CSV out: `lib/utils/csv.ts`)      |
| `src/lib/features/imports/{api.ts,schemas.ts,queries.ts,index.ts,app.ts}`                                                            | Gateway (bulk send, log reads), zod, queries, barrel (no components), app entry (components) |
| `src/lib/features/imports/{draft.svelte.ts,checker.svelte.ts,runner.svelte.ts,view-models.ts}`                                       | Wizard state, dry-run orchestration, commit sequencing, pure render shapes                   |
| `src/lib/features/imports/components/{ImportWizard,UploadStep,ColumnsStep,ValuesStep,ReviewStep,DoneStep,PastImports}.svelte`        | The wizard UI                                                                                |
| `src/lib/components/data/EditableCell.svelte` (create), `BulkUploadDrawer.svelte` (delete)                                           | In-place cell edit; retire the old server-preview drawer                                     |
| `src/lib/features/users/{import-kind.ts,api.ts,types.ts,view-models-team.ts,member-permissions.svelte.ts,components/TeamApp.svelte}` | The team kind, its gateway call, the Team app's entry and `import` filter                    |
| `src/routes/(app)/settings/users/import/+page.svelte`, `src/routes/(app)/operator/scope/members/import/+page.svelte`                 | The two entry routes (own company, operator scope)                                           |
| `src/lib/config/nav.ts`, `src/lib/i18n/locales/en.json`                                                                              | `teamImport`, `scopeMembersImport` entries                                                   |
| `src/routes/api/[...path]/+server.ts`, `src/lib/server/command-id.ts` (create)                                                       | Forward `X-Command-Id` on bulk routes only (protected)                                       |
| `static/import-templates/team.xlsx`, `scripts/imports/build-templates.mjs`                                                           | The template file and its generator                                                          |
| `.size-limit.mjs`, `src/service-worker/{precache-filter,index}.ts`, `package.json`                                                   | `imports` area + worker budget, worker not precached, the `xlsx` dependency                  |
| `tests/e2e/team-import.spec.ts`, `tests/a11y/routes.spec.ts`, `tests/live/imports.live.spec.ts`, `tests/unit/features/imports/*`     | Tests                                                                                        |

---

### Task 1: Go shared bulk-import contract (`internal/common/bulkimport`)

Repo: Go. Tier: **capable**.

**Files:**

- Create: `internal/common/bulkimport/contract.go`, `decode.go`, `verdicts.go`, `answer.go`, `limit.go`, `facts.go`
- Test: `internal/common/bulkimport/{decode,verdicts,answer,limit}_test.go`

**Interfaces:**

- Consumes: `httpanswer.NewProblem`, `httpanswer.WriteJSON`, `httpanswer.WriteFieldErrors` (`internal/common/httpanswer/problem.go:46-75`), `httpmw.DefaultMaxBodyBytes`, `humantext.Check`.
- Produces (every later bulk endpoint, this plan and Plans 3-5):
  - `const MaxRows = 500`; `const MaxFileNameRunes = 255`
  - `type Kind string`; `KindSuppliers="suppliers"`, `KindProducts="products"`, `KindUsers="users"`, `KindLeads="leads"`, `KindCustomerAccounts="customer_accounts"`; `func Kinds() []Kind`; `func ParseKind(s string) (Kind, bool)`
  - `type Request[R any] struct { DryRun bool "dry_run"; ImportID uuid.UUID "import_id"; FileName string "file_name"; LastChunk bool "last_chunk"; Rows []R "rows" }`
  - `func Decode[R any](w http.ResponseWriter, r *http.Request) (Request[R], bool)`
  - `type RowResult struct { Index int "index"; OK bool "ok"; ID string "id,omitzero"; Errors map[string][]string "errors,omitzero"; Warnings []string "warnings,omitzero" }`
  - `type Verdicts struct{...}`; `func NewVerdicts(n int) *Verdicts`; methods `Fail(index int, field, code string)`, `Warn(index int, code string)`, `Created(index int, id string)`, `Failed(index int) bool`, `OK() bool`, `FailedCount() int`, `Results() []RowResult`
  - `type RefusedError struct{ Results []RowResult }` (`errors.Is(err, ErrRefused)`); `type RateLimitedError struct{ RetryAfter time.Duration }`; `var ErrConflict` (the company changed under the commit: unique violation)
  - `func WriteResults(w http.ResponseWriter, results []RowResult)` (200); `func WriteError(w http.ResponseWriter, err error) bool`
  - `type Limiter interface{ Allow(key string) (ok bool, retryAfter time.Duration) }`; `func Spend(l Limiter, tenantID string) error`
  - `type ChunkFacts struct { ImportID uuid.UUID "import_id"; ChunkID uuid.UUID "chunk_id"; Kind Kind "kind"; FileName string "file_name"; ActorMembershipID uuid.UUID "actor_membership_id,omitzero"; OperatorPersonID uuid.UUID "operator_person_id,omitzero"; Created int "created"; Failed int "failed"; LastChunk bool "last_chunk"; At time.Time "occurred_at_utc" }`
  - Problem codes: `ErrCodeChunkRefused="import_chunk_refused"` (422), `ErrCodeRateLimited="import_rate_limited"` (429 + `Retry-After`), `ErrCodeTooLarge="import_chunk_too_large"` (413), `ErrCodeInvalidRequest="import_request_invalid"` (400, field errors on `import_id`, `file_name`, `rows`), `ErrCodeConflict="import_conflict"` (409)
  - Row codes shared by kinds: `CodeRequired="required"`, `CodeTooLong="too_long"`, `CodeInvalid="invalid"`, `CodeDuplicateInImport="duplicate_in_import"`

- [ ] **Step 1: Write the failing tests**

```go
func TestDecode_Bounds(t *testing.T)            // table: 0 rows → 400 errors.rows=["required"]; 501 rows → errors.rows=["too_many"];
                                                 // zero import_id → errors.import_id=["required"]; 256-rune file name → errors.file_name=["too_long"];
                                                 // unknown top-level field → 400 import_request_invalid; valid 500 rows → ok, Rows len 500
func TestDecode_BodyOverLimitIs413(t *testing.T) // body wrapped in http.MaxBytesReader(…, 1<<20) of 1<<20+1 bytes → 413 import_chunk_too_large
func TestVerdicts_FailCollectsCodesPerField(t *testing.T) // Fail(2,"email","invalid"); Fail(2,"email","already_member") → Results()[2].Errors["email"] == {"invalid","already_member"}, OK()==false, FailedCount()==1
func TestVerdicts_CreatedAndWarn(t *testing.T)   // Created(0,"m-1"); Warn(0,"person_existed") → {index:0, ok:true, id:"m-1", warnings:["person_existed"]}
func TestWriteError_RefusedIs422WithResults(t *testing.T) // body.error=="import_chunk_refused", body.status==422, body.results[1].errors present, Content-Type JSON
func TestWriteError_RateLimitedIs429WithRetryAfter(t *testing.T) // RetryAfter 1500ms → header "Retry-After: 2", error "import_rate_limited"
func TestSpend_PerCompanyBucket(t *testing.T)    // fake limiter: Spend(l,"t1") passes key "bulk-import:t1"; refusal → *RateLimitedError
func TestKinds_ClosedList(t *testing.T)          // Kinds() == the five values in the spec order; ParseKind("orders") false
```

- [ ] **Step 2: Run to verify they fail**

Run: `go test ./internal/common/bulkimport/...`
Expected: FAIL (package does not exist).

- [ ] **Step 3: Implement the package**

`Decode` uses `json.NewDecoder` with `DisallowUnknownFields` (rows decode into `R`, so each kind's row struct is strict too); detects `*http.MaxBytesError` with `errors.As`. `file_name` is trimmed and checked with `humantext.Check("file_name", …)`. `WriteError` composes `struct{ httpanswer.Problem; Results []RowResult "results" }` for 422 and sets `Retry-After` as whole seconds rounded up (the rule `TestArch_429ResponseHasRetryAfter` enforces). `Spend` keys `"bulk-import:" + tenantID`. No function named `writeError`/`writeJSON` (one-problem-writer arch rule).

- [ ] **Step 4: Run tests and the arch suite**

Run: `go test ./internal/common/bulkimport/... && task test:arch`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add internal/common/bulkimport
git commit -m "feat(bulkimport): the shared bulk-import contract (chunk bounds, verdicts, 422/429 answers, per-company budget, chunk facts)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Identity domain and storage for imported members

Repo: Go. Tier: **capable**. Assumes Plan 1 landed (membership statuses, no one-active-membership index).

**Files:**

- Modify: `internal/identity/domain/permission/permission.go:92-94` (`usersPermissions` gains `Import`), `:377-385` (value `"identity.users.import"`), `:539-541` (`allNames`); `implication.go:78` (add `p.Users.Import: {p.Platform.UsersCreate, p.Platform.UsersManage}`)
- Modify: `internal/identity/domain/authority/admin_tier.go:42-45` (add `p.Users.Import` to `adminTierOnly`), add `MayImportMembers` beside `MayCreateMembers` (`:79-96`)
- Modify: `internal/identity/domain/person/person.go:95-174,253` (new constructor, `HasCredential`, `MaySignIn`)
- Create: `internal/identity/domain/membership/imported.go`; modify `membership.go:207-245` (`Snapshot.ImportID`, accessor), `list_filter.go:28-46` (`ImportID`), `repository.go` (two methods)
- Modify: `internal/identity/domain/person/repository.go` (two methods)
- Do NOT touch `person.HasUsablePassword`: Plan 1 Task 5 no longer writes it (pre-flight F7: activation issues a password to everyone who is not Active in another company, so a credential-less person needs no predicate).
- Modify: `internal/identity/adapters/person_repository_pg.go:124`, `membership_repository_pg.go:61-87`, `reporting_history_pg.go:52-80`, `adapters/sql/persons.sql`, `adapters/sql/memberships.sql:342-375`, `adapters/sql/reporting_history.sql`; regenerate `adapters/db`
- Modify: `internal/identity/app/command/login.go:815-830` (credential-less person)
- Modify: `internal/identity/app/seed/role_catalog.go` only if `role_catalog_admin_tier_test.go` demands it (admin tier holds it through `tenant.admin`; no explicit grant)
- Create: `migrations/20261207020001_identity_import.sql`
- Test: domain `_test.go` files beside each change; `internal/identity/adapters/import_writes_integration_test.go`; `internal/identity/app/command/login_test.go`

**Interfaces:**

- Consumes: Plan 1's `membership.StatusInactive`.
- Produces:
  - `permission.IdentityPermissions.Users.Import` (`"identity.users.import"`); `func (a authority.Actor) MayImportMembers(tenantID tenant.ID) error` (same branches as `MayCreateMembers`, checking `Users.Import`; `ErrAdminTierOnly` below the tier)
  - `func person.NewAwaitingActivation(id ID, e email.Address, firstName, lastName string, now time.Time) (*Person, error)` (same name and email invariants as `New`, no password hash, no must-change flag, no domain event; `isActive = true` exactly as `New` sets it, so `authority`'s `NewPersonState(p.IsActive(), p.IsGloballySuspended())` gives `canAct` and an imported, not yet activated member is an eligible reporting manager, as the spec requires; pre-flight F16); `func (p *Person) HasCredential() bool`; `MaySignIn()` false without a credential
  - `type membership.ImportedMember struct { ID ID; PersonID person.ID; TenantID tenant.ID; CreatedBy ID; ImportID string; RoleIDs []role.ID; ReportsTo ID }`; `func membership.NewImported(in ImportedMember, now time.Time) (*Membership, error)` → `StatusInactive`, roles and manager set, no domain event, `ErrInvalid` on zero ids, non-UUID import id, duplicate role, `ReportsTo == ID`; `func (m *Membership) ImportID() string`
  - `membership.ListFilter.ImportID string` (counted by `Narrowed()`)
  - `person.Repository.AddMany(ctx context.Context, ps []*Person) error` (`ErrEmailTaken` on a unique violation); `person.Repository.GetManyByEmail(ctx context.Context, es []email.Address) ([]*Person, error)` (inside a UoW it reads `FOR SHARE`)
  - `membership.Repository.AddMany(ctx context.Context, tenantID tenant.ID, ms []*Membership) error` (rows, role assignments; `ErrAlreadyMember` on `uq_memberships_person_tenant`); `membership.Repository.ListByEmails(ctx context.Context, tenantID tenant.ID, es []email.Address) ([]MemberByEmail, error)` with `type MemberByEmail struct { Email email.Address; Membership *Membership }`
  - `membership.Repository.ListActiveTenantsForPersons(ctx context.Context, personIDs []person.ID) (map[person.ID][]tenant.ID, error)` (one statement, `person_id = ANY(...)`, `status = 'active'`; tells the import handler which existing persons are Active in another company, so only those get the `person_existed` warning; pre-flight F7)
  - `membership.ReportingHistory.Append` keeps its signature, now one multi-row statement

- [ ] **Step 1: Write the failing tests**

```go
// permission / authority
func TestCatalogue_UsersImportIsKnownAndAdminTierOnly(t *testing.T) // IsKnown("identity.users.import"); authority.IsAdminTierOnly(...); ImpliedByTenantAdmin(...)
func TestPlatformEquivalents_UsersImport(t *testing.T)              // == {"platform.users.create","platform.users.manage"}
func TestMayImportMembers(t *testing.T)  // table like the MayCreateMembers test: owner+import ok; rank 50 holding it → ErrAdminTierOnly;
                                          // operator with platform.users.manage in another tenant ok; member of another tenant → ErrNoAuthority
// person
func TestNewAwaitingActivation_NoCredential(t *testing.T) // HasCredential()==false, MaySignIn()==false, PullEvents() empty, names trimmed; blank first name → ErrInvalid
func TestNewImported_ManagerEligibleBeforeActivation(t *testing.T) // pre-flight F16: a person from NewAwaitingActivation has IsActive() true; authority.NewPersonState(...) gives canAct true, and maySetManager accepts an imported (Inactive, not yet activated) member as manager
                                                                   // (Plan 1's activation test TestActivateUsers_ActiveNowhereGetsAPassword already covers the credential-less person getting a temporary password; no HasUsablePassword predicate exists, pre-flight F7)
// membership
func TestNewImported_StartsInactiveWithRolesManagerAndImport(t *testing.T) // Status()==StatusInactive, RoleAssignments()=={r1,r2}, ReportsTo()==mgr, ImportID()==imp, no events
func TestNewImported_Invariants(t *testing.T) // duplicate role, self manager, bad import id → ErrInvalid
// login
func TestLogin_PersonWithoutCredentialIsInvalidCredentials(t *testing.T) // dummy verify runs once (fake verifier call count), answer ErrInvalidCredentials, failed attempt registered
```

```go
//go:build integration
func TestImportWrites_AddManyRoundTrip(t *testing.T)        // 3 credential-less persons + 3 imported memberships (roles, one manager edge): GetByID reads status inactive,
                                                            // import_id, roles, reports_to; persons.password_hash IS NULL
func TestImportWrites_AddManyIsOneStatementPerTable(t *testing.T) // pgx tracer counts INSERTs: persons 1, tenant_memberships 1, role_assignments 1, reporting_line_history 1 for 300 rows
func TestImportWrites_ListByEmailsInTenantOnly(t *testing.T) // a member of tenant B with the same email is not returned for tenant A. The handler's unit of work is TxScopePlatform, which bypasses RLS, so the isolation comes from the query's explicit `tenant_id = @tenant_id` predicate (pre-flight F16): the test asserts that predicate (a platform-scope read still returns only tenant A's row)
func TestImportWrites_ListActiveTenantsForPersons(t *testing.T) // pre-flight F7: person Active in B, Inactive in C, Left in D → map has only B; a person with no membership is absent
func TestImportWrites_AlreadyMemberViolation(t *testing.T)   // AddMany with a person already in the tenant → membership.ErrAlreadyMember, nothing written
func TestListUsers_ImportIDFilter(t *testing.T)              // ListForTenantPageFiltered with ListFilter{Status: all, ImportID: imp} returns exactly the imported members
```

- [ ] **Step 2: Run to verify they fail**

Run: `go test ./internal/identity/domain/... ./internal/identity/app/command/ -run 'Import|Awaiting|WithoutCredential'` and `go test -tags=integration -run 'TestImportWrites|TestListUsers_ImportIDFilter' ./internal/identity/adapters/`
Expected: FAIL (undefined names).

- [ ] **Step 3: Migration `migrations/20261207020001_identity_import.sql`**

Up: `ALTER TABLE identity.persons ALTER COLUMN password_hash DROP NOT NULL`; `ALTER TABLE identity.tenant_memberships ADD COLUMN import_id uuid NULL`; `CREATE INDEX idx_memberships_tenant_import ON identity.tenant_memberships (tenant_id, import_id) WHERE import_id IS NOT NULL`. Down reverses (password_hash `SET NOT NULL` only after no NULL rows exist: pre-launch, the Down documents that it fails while imported persons exist).

- [ ] **Step 4: Implement domain, then adapters**

Multi-row writes use `INSERT INTO … SELECT * FROM unnest(@ids::uuid[], @emails::text[], …)` sqlc statements, never `CopyFrom`: COPY FROM is refused on tables with row-level security (every identity tenant table has FORCE RLS). Membership `AddMany` writes rows and role assignments in two statements and drains no events (an imported membership has none). The adapters map an empty `PasswordHash` to SQL NULL and back. `login.go`: when `!p.HasCredential()`, run `h.dummyVerify` and return the same refusal as a wrong password (no timing difference from a real check). The `ListByEmails` statement filters on `tenant_id` explicitly (platform scope bypasses RLS). `memberships.sql` filtered statement gains `AND (sqlc.narg('import_id')::uuid IS NULL OR m.import_id = sqlc.narg('import_id')::uuid)`.

- [ ] **Step 5: Regenerate and run**

Run: `go tool sqlc generate && go test ./internal/identity/... && go test -tags=integration -p 1 ./internal/identity/adapters/ && task test:arch`
Expected: PASS (`git diff --exit-code -- 'internal/*/adapters/db/*.go'` after a second `go tool sqlc generate` is clean).

- [ ] **Step 6: Commit**

```bash
git add internal/identity migrations/20261207020001_identity_import.sql
git commit -m "feat(identity): identity.users.import, credential-less persons, imported Inactive memberships and multi-row writes" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: `ImportMembersHandler` (dry run and commit)

Repo: Go. Tier: **capable** (invoke the `tdl-discipline` skill first). Assumes Plan 1 landed.

**Files:**

- Create: `internal/identity/app/command/import_members.go`, `import_members_order.go`
- Create: `internal/identity/integrationevents/import.go`; modify `mapping_test.go` if it enumerates events
- Modify: `internal/identity/app/app.go` (Commands gains `ImportMembers`)
- Test: `internal/identity/app/command/import_members_test.go`, `import_members_order_test.go`

**Interfaces:**

- Consumes: Task 1 (`bulkimport.Request`, `Verdicts`, `RefusedError`, `ErrConflict`, `ChunkFacts`, `Spend`, `Limiter`), Task 2 (everything it produces), `pg.UnitOfWork`, `AuthorityLocker`, `authorityFacts` (`authority_support.go:68-350`: `member`, `rejectManagerCycle`, `rejectTooDeep`, `freshActor`), `memberFrom`, `authority.Actor.MayAssignRole` (`policy.go:239`), `MayReplaceManager` (`policy.go:865`), `hierarchy.MaxReportingDepth`, Plan 1's manager rule inside `MayReplaceManager`.
- Produces:
  - `type ImportMemberRow struct { FirstName string "first_name"; LastName string "last_name"; Email string "email"; RoleIDs []string "role_ids"; ManagerEmail string "manager_email,omitzero"; ManagerInImport bool "manager_in_import,omitzero" }`
  - `type ImportMembersCommand struct { TenantID tenant.ID; Actor authority.Actor; CreatedBy membership.ID; Request bulkimport.Request[ImportMemberRow] }`
  - `type ImportEventEnqueuer interface { EnqueueInTx(ctx context.Context, events ...integrationevents.Event) error }` (the `OutboxEnqueuer` adapter already satisfies it)
  - `func NewImportMembersHandler(uow pg.UnitOfWork, persons person.Repository, memberships membership.Repository, roles role.Repository, history membership.ReportingHistory, lock AuthorityLocker, events ImportEventEnqueuer, budget bulkimport.Limiter, now func() time.Time, newPersonID func() person.ID, newMembershipID func() membership.ID, newChunkID func() uuid.UUID) ImportMembersHandler`
  - `func (h ImportMembersHandler) Handle(ctx context.Context, cmd ImportMembersCommand) ([]bulkimport.RowResult, error)` — dry run: results, nil; commit: results with ids, or `*bulkimport.RefusedError`, `bulkimport.ErrConflict`, `*bulkimport.RateLimitedError`, `authority.ErrNoAuthority` / `ErrAdminTierOnly`
  - Row codes (field → code): `first_name`/`last_name`: `required`, `too_long`, `invalid`; `email`: `required`, `invalid`, `already_member`, `duplicate_in_import`; `role_ids`: `required`, `unknown_role`, `role_not_assignable`; `manager_email`: `invalid`, `manager_not_found`, `manager_left`, `manager_is_self`, `manager_cycle`, `manager_not_eligible`, `manager_row_invalid`. Warning: `person_existed` (commit only, and only for a person Active in another company; pre-flight F7).
  - `integrationevents.MembersImportedV1 { bulkimport.ChunkFacts (embedded); TenantIDClaim uuid.UUID "tenant_id"; MembershipIDs []uuid.UUID "membership_ids"; ManagerReports []ManagerReportCount "manager_reports,omitzero" }`, `ManagerReportCount { ManagerMembershipID uuid.UUID "manager_membership_id"; Count int "count" }`, topic `identity.members_imported.v1`; `MemberImportRefusedV1 { bulkimport.ChunkFacts; TenantIDClaim uuid.UUID "tenant_id" }`, topic `identity.member_import_refused.v1`. Both `TenantScoped`, registered.
  - `func orderByManager(rows []ImportMemberRow) (order []int, cyclic map[int]bool)` (in-chunk, by normalised email; Kahn's algorithm)

- [ ] **Step 1: Write the failing tests** (fakes from `doubles_test.go`; one fixed clock)

```go
func TestImportMembers_DryRunWritesNothing(t *testing.T)            // 3 valid rows: results all ok, no ids, persons/memberships fakes empty, no events
func TestImportMembers_CommitCreatesInactiveMembers(t *testing.T)   // ids returned per index; memberships StatusInactive, ImportID==req.ImportID, roles set; persons without credential;
                                                                    // one MembersImportedV1 with 3 membership ids, Created 3, Kind "users", FileName
func TestImportMembers_RowRules(t *testing.T)                       // table, one bad field per row → exactly that {field:[code]}: blank first name required; "a@" invalid;
                                                                    // role of another tenant unknown_role; owner role by an admin role_not_assignable; same email twice duplicate_in_import (2nd row)
func TestImportMembers_AlreadyMemberOfThisCompany(t *testing.T)     // existing member (any of active/inactive/left) → email:["already_member"]
func TestImportMembers_PersonInAnotherCompanyJoins(t *testing.T)    // commit: no new person, membership for the existing person, credential untouched; person Active in another company → warnings ["person_existed"]; existing names kept
func TestImportMembers_PersonActiveNowhereJoinsWithoutWarning(t *testing.T) // pre-flight F7: existing person with only Left/Inactive memberships elsewhere (or none active): joins, no warning, credential untouched (activation issues them a temporary password later)
func TestImportMembers_DryRunHidesPersonExisted(t *testing.T)       // same input, dry run: ok, no warnings
func TestImportMembers_ManagerInChunkCreatedFirst(t *testing.T)     // report listed before its manager: commit sets report.ReportsTo == manager's new id; history rows appended
func TestImportMembers_ManagerFromEarlierChunk(t *testing.T)        // manager email unknown + manager_in_import true: dry run ok; commit → manager_not_found and RefusedError
func TestImportMembers_ManagerLeftIsRowError(t *testing.T)          // existing Left manager → manager_left; Inactive manager → ok (Plan 1 rule)
func TestImportMembers_CycleIsRowError(t *testing.T)                // A→B, B→A in one chunk → both manager_cycle; their report C → manager_row_invalid
func TestImportMembers_TooDeep(t *testing.T)                        // chain longer than hierarchy.MaxReportingDepth → manager_not_eligible on the row that crosses it
func TestImportMembers_CommitRefusedWritesNothing(t *testing.T)     // one bad row of 3: RefusedError with 3 results (2 ok, 1 errors), no writes,
                                                                    // one MemberImportRefusedV1 enqueued in its own unit of work with Failed 1
func TestImportMembers_UniqueViolationIsConflict(t *testing.T)      // memberships fake AddMany returns ErrAlreadyMember → bulkimport.ErrConflict, refused event enqueued
func TestImportMembers_AuthorityBeforeAnyRead(t *testing.T)         // rank 50 actor → ErrAdminTierOnly; persons fake saw no call; budget not spent
func TestImportMembers_BudgetSpentPerCompany(t *testing.T)          // fake limiter refuses → *RateLimitedError; key "bulk-import:<tenant>"
func TestImportMembers_ManagerReportsCountExistingManagersOnly(t *testing.T) // 2 rows under existing member M, 1 under an in-chunk manager → ManagerReports == [{M,2}]
func TestOrderByManager(t *testing.T)                                // {C→B, B→A, A} → order A,B,C; {X→Y, Y→X} → cyclic {X,Y}
```

- [ ] **Step 2: Run to verify they fail**

Run: `go test ./internal/identity/app/command/ -run 'ImportMembers|OrderByManager'`
Expected: FAIL (undefined).

- [ ] **Step 3: Implement**

Order of `Handle`: `cmd.Actor.MayImportMembers` → `bulkimport.Spend` → normalise every email (`email.Parse`) and decide per-row field rules without I/O → one unit of work (`pg.TxScopePlatform`, as `CreateUserHandler.create`): `LockTenantAuthority`, fresh actor (`freshActor` when `NeedsFreshFacts`), `persons.GetManyByEmail` (row emails plus manager emails), `memberships.ListByEmails`, the tenant's roles once (`role.Repository.ListByTenant`; pre-flight F17), `memberships.ListActiveTenantsForPersons` for the existing persons (commit only; decides `person_existed`; pre-flight F7), then per row in `orderByManager` order: build `person.NewAwaitingActivation` or reuse the existing person, `membership.NewImported`, `memberFrom` for authority, `MayAssignRole` per role, manager resolution (existing member by email → `rejectManagerCycle`/`rejectTooDeep` once per distinct existing manager; in-chunk row → its new id, depth = in-chunk depth + that root's existing depth; `manager_in_import` → dry run accepts, commit ignores it), `MayReplaceManager(sub, mgr, nil)`. A failed row poisons its in-chunk reports (`manager_row_invalid`). Dry run: return results, no write. Commit with failures: return `RefusedError` after a second unit of work that only enqueues `MemberImportRefusedV1`. Commit clean: `persons.AddMany` (new persons only), `memberships.AddMany`, `history.Append(changes...)`, enqueue one `MembersImportedV1`, all in the first unit of work; `person.ErrEmailTaken` or `membership.ErrAlreadyMember` → `bulkimport.ErrConflict` (and the refused event). No argon2 work anywhere.

- [ ] **Step 4: Run tests and arch**

Run: `go test ./internal/identity/... && task test:arch`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add internal/identity
git commit -m "feat(identity): import members in chunks (dry run, all-or-nothing commit, in-chunk reporting order, one event per chunk)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: `POST /api/v1/users/bulk`, the bulk budget and `?import_id=`

Repo: Go. Tier: **standard**. Assumes Plan 1 landed.

**Files:**

- Create: `internal/identity/ports/import_http.go`
- Modify: `internal/identity/ports/http.go:148-201` (gate `usersImport := authn.RequirePermission(verifier, stampValidator, p.Users.Import)`; route `mux.Handle("POST /api/v1/users/bulk", writable(usersImport(handleImportUsers(log, a))))` next to `POST /api/v1/users`)
- Modify: `internal/identity/ports/users_http.go:140-205,214-260` (`?import_id=`, UUID or 400 `invalid_filter`, into `ListUsersPagedQuery.ImportID`), `internal/identity/app/query` list handler (pass `ImportID` into `ListFilter`)
- Modify: `internal/identity/ports/{route_registration_test.go,route_authz_test.go,route_spec_test.go}` tables; `internal/architecture/url_api_arch_test.go:266-270` (`"bulk": true, // verb-as-resource: a chunk of an import (bulk import spec)`)
- Modify: `internal/common/config/config.go:224-253` (`BulkImport RouteLimit koanf:"bulk_import"`, comment: per COMPANY, every bulk route together), `:311-319` (default `{PerMinute: 30, Burst: 60}`: a 10,000-row file is 20 dry-run and 20 commit chunks, plus re-checks), `:413-426` (`"bulk_import"`), `validate.go:271-280`
- Modify: `cmd/api/main.go:590-608` (`bulkImport *httpmw.KeyedLimiter` built once; passed to `NewImportMembersHandler`; later plans pass the same instance), `:947` area (wire the handler with `adapters.NewOutboxEnqueuer()`)
- Modify: `api/openapi.yaml` (path `/api/v1/users/bulk` with `XCommandId` parameter, 200 `BulkImportAnswer`, 422 `ImportChunkRefusedProblem`, 400/403/409/413/429 `ErrorResponse`; schemas `BulkImportUsersRequest`, `BulkImportUserRow`, `BulkImportAnswer`, `BulkImportRowResult`, `ImportChunkRefusedProblem`; `import_id` query parameter on `GET /api/v1/users`)
- Modify: `docs/BFF_API_CHANGES.md` (the route-gates table is generated: `go test ./internal/architecture -run TestArch_BFFRouteGateTable -update-route-gates`, never hand-edited; pre-flight F17; the generated row for `POST /api/v1/users/bulk` reads `identity.users.import` (Owner/Admin tier); operators `platform.users.create` or `platform.users.manage` | allowed (a scoped write, reason required); plus a hand-written numbered entry describing the contract)
- Test: `internal/identity/ports/import_http_test.go`, `cmd/api/team_import_e2e_test.go`

**Interfaces:**

- Consumes: Task 1 `Decode`, `WriteResults`, `WriteError`; Task 3 `ImportMembersHandler.Handle`, `ImportMemberRow`.
- Produces: the HTTP contract the web generates from (`BulkImportUsersRequest`, `BulkImportAnswer`, `ImportChunkRefusedProblem`), `GET /api/v1/users?import_id=`.

- [ ] **Step 1: Write the failing tests**

```go
func TestImportUsersHTTP_MapsAnswers(t *testing.T) // fake app: dry run → 200 {results}; RefusedError → 422 import_chunk_refused + results; ErrConflict → 409 import_conflict;
                                                   // RateLimitedError → 429 + Retry-After; ErrAdminTierOnly → 403 admin_tier_required
```

```go
//go:build integration
func TestE2E_UsersBulk_DryRunThenCommit(t *testing.T)            // owner: dry run 2 rows ok → GET /users?status=inactive&import_id= returns 0; commit → 2 inactive members, ids match
func TestE2E_UsersBulk_ReplayedCommandCreatesOnce(t *testing.T)  // same X-Command-Id twice → second answer has X-Idempotent-Replay: true, member count unchanged
func TestE2E_UsersBulk_RefusedChunkWritesNothing(t *testing.T)   // 1 of 3 rows already a member → 422, no new member
func TestE2E_UsersBulk_OperatorScope(t *testing.T)               // operator with platform.users.manage + X-Tenant-Id + X-Tenant-Scope-Reason → 200; without the reason → tenant_scope_reason_required
func TestE2E_UsersBulk_BelowAdminTier(t *testing.T)              // sales manager → 403
func TestE2E_UsersBulk_BudgetPerCompany(t *testing.T)            // config Burst 2: third call → 429 import_rate_limited with Retry-After; another company still 200
func TestE2E_UsersBulk_PersonInAnotherCompany(t *testing.T)      // email of an Active member of company B: commit 200, warnings ["person_existed"], one person row only, B's password still signs in to B (pre-flight F7)
func TestE2E_UsersBulk_FullChunkFitsTheBudget(t *testing.T)      // controller ruling: 500 valid rows (250 under 5 in-chunk managers) — dry run and commit each answer 200
                                                                 // in under 3 s on testcontainers (log both durations); the BFF's upstream timeout is 10 s
```

- [ ] **Step 2: Run to verify they fail**

Run: `go test ./internal/identity/ports/ -run ImportUsersHTTP` and `go test -tags=integration -run TestE2E_UsersBulk ./cmd/api/`
Expected: FAIL (404 route / undefined).

- [ ] **Step 3: Implement the port, the config, the wiring, the spec and the docs**

`handleImportUsers`: tenant from `tenancy.FromContext`, actor from `authn.AuthorityFrom`, `CreatedBy` from the principal's membership (zero for an operator), `bulkimport.Decode[command.ImportMemberRow]`, `Handle`, then `WriteResults` or `bulkimport.WriteError`, else the identity error mapping already used by `handleCreateUser`.

- [ ] **Step 4: Run**

Run: `go test ./internal/identity/... ./internal/common/config/... && go test -tags=integration -p 1 -run 'TestE2E_UsersBulk|TestRouteRateLimits' ./cmd/api/ && task test:arch && task ci:openapi`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add internal/identity internal/common/config internal/architecture/url_api_arch_test.go cmd/api api/openapi.yaml docs/BFF_API_CHANGES.md
git commit -m "feat(identity): POST /api/v1/users/bulk, a per-company bulk-import budget and ?import_id= on the users list" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: The `imports` module (import log)

Repo: Go. Tier: **capable** (invoke `tdl-discipline`). Template: the purchase module's first two commits (`git show eafc1df4 2b850662 --stat`).

**Decision (record it in the ADR):** the log belongs to a new module `imports`, not Platform (Platform is LeadKart's own lead marketplace) and not each record's module (one log across kinds is one read model, `GET /imports?kind=`). It owns schema `imports`, has no business rules, and is fed only by the chunk events (`*_imported` committed, `*_import_refused` refused) of every kind's module, so no module writes another's records. Later plans add one subscriber line per kind.

**Files:**

- Create: `internal/imports/doc.go`; `domain/importlog/{entry.go,repository.go,entry_test.go}`; `app/{app.go,command/record_chunk.go,query/list_imports.go,query/get_import.go}` + tests; `ports/{http.go,dto.go,subscribers/registration.go,subscribers/identity_chunks.go}` + `route_registration_test.go`, `route_spec_test.go`; `adapters/{importlog_repository_pg.go,sql/import_log.sql,db/*}` + `importlog_repository_pg_integration_test.go`
- Create: `migrations/20261207020002_imports_init.sql`, `migrations/20261207020003_imports_grants.sql` (shape of `20261130060002_purchase_grants.sql`)
- Modify: `sqlc.yaml` (entry like purchase's at `:185-193`), `cmd/api/main.go` (`AddRoutes`), `cmd/worker/main.go` (subscribers, as purchase at `:94-97,423-426`), `Taskfile.yml:40-52` (arch package list if the module ships `integrationevents`; it ships none), `api/openapi.yaml` (`/api/v1/imports`, `/api/v1/imports/{importId}`, schemas `ImportLogEntry`, `ListImportsResponse`, `ImportKind` enum, `ImportStatus` enum), `docs/BFF_API_CHANGES.md` (the two route-gate rows come from regenerating the table with `go test ./internal/architecture -run TestArch_BFFRouteGateTable -update-route-gates`, never by hand; pre-flight F17), `docs/adr/00NN-bulk-import.md` (NN = next free number; Plan 1 takes 0079), `CLAUDE.md` (bounded-context map: the map lists nine contexts today without Purchase; add Purchase and Imports and write the new count, eleven; pre-flight F23)

**Interfaces:**

- Consumes: Task 1 `ChunkFacts`, `Kind`; Task 3 `MembersImportedV1`, `MemberImportRefusedV1`; `authn.RequireAnyPermission`, `authn.Satisfies` (`authorize.go:113`), `permission.IdentityPermissions.Users.Import`.
- Produces:
  - Table `imports.import_log (id uuid PK = import_id, tenant_id uuid NOT NULL, kind text CHECK in the five kinds, file_name text, actor_membership_id uuid NULL, operator_person_id uuid NULL, started_at, updated_at timestamptz, created_count int, failed_count int, status text CHECK in ('running','done','stopped'))` with tenant RLS (FORCE, policy on `tenant_id` like purchase tables) and index `(tenant_id, kind, started_at DESC, id DESC)`; `imports.import_chunks (chunk_id uuid PK, import_id uuid, tenant_id uuid, outcome text CHECK in ('committed','refused'), created int, failed int, recorded_at)` (the natural-key ledger)
  - `importlog.Status` (`running|done|stopped`); `const StaleAfter = 30 * time.Minute`; `func (e *Entry) StatusAt(now time.Time) Status` (a `running` entry idle longer than `StaleAfter` reads `stopped`)
  - `type ChunkOutcome struct { Facts bulkimport.ChunkFacts; TenantID string; Committed bool }`; command `RecordChunkHandler.Handle(ctx, ChunkOutcome) error` (first chunk creates the entry; committed adds `Created`; refused adds `Failed` and sets `stopped`; committed after stopped sets `running` again; committed with `LastChunk` sets `done`; a chunk id already in the ledger is a no-op)
  - `GET /api/v1/imports?kind=&cursor=&page_size=` → `{ imports: ImportLogEntry[], has_more, next_cursor }` newest first; `GET /api/v1/imports/{importId}` → `ImportLogEntry`. `ImportLogEntry { id, kind, file_name, actor_membership_id?, operator_person_id?, started_at, updated_at, created_count, failed_count, status }`
  - Gate: `RequireAnyPermission(p.Users.Import)` now (later plans append theirs); in the handler `kindPermission = map[bulkimport.Kind]string{KindUsers: p.Users.Import}`; missing `kind` → 400 `invalid_filter`; a kind without a permission yet → 400 `import_kind_unavailable`; a kind the caller lacks (`!authn.Satisfies`) → 403; `{importId}` of a kind the caller lacks or of another company → 404
  - Subscribers `HandleMembersImported(ctx, *identityevents.MembersImportedV1)`, `HandleMemberImportRefused(ctx, *identityevents.MemberImportRefusedV1)` (marker `// arch-test:idempotency-via-natural-key-precheck`)

- [ ] **Step 1: Write the failing tests**

```go
func TestEntry_RecordsChunks(t *testing.T)         // committed 500 → created 500 running; refused (failed 3) → stopped; committed last → done, created 900
func TestEntry_StaleRunningReadsStopped(t *testing.T) // updated 31 min before now → StatusAt == stopped; 29 min → running
func TestRecordChunk_SameChunkTwiceIsNoop(t *testing.T) // fake ledger: second Handle with same ChunkID changes nothing
func TestImportsHTTP_KindGate(t *testing.T)        // no kind → 400 invalid_filter; kind=leads → 400 import_kind_unavailable; users without users.import → 403
```

```go
//go:build integration
func TestImportLogRepository_RoundTripAndRLS(t *testing.T) // tenant B cannot read tenant A's entry; list is newest first with keyset cursor
func TestImportLogSubscriber_FromIdentityEvents(t *testing.T) // publish MembersImportedV1 ×2 (one redelivered) + refused → entry created 2×N, failed, status stopped
```

- [ ] **Step 2: Run to verify they fail**

Run: `go test ./internal/imports/...` and `go test -tags=integration -p 1 ./internal/imports/...`
Expected: FAIL.

- [ ] **Step 3: Implement migration, sqlc, domain, app, ports, wiring, spec, ADR**

ADR content: the contract (Task 1), approach B, `last_chunk` and `file_name` (this plan's two additions to the spec's request body, so the log can name the file and close a run; pre-flight F8), the import log module and why, credential-less persons, `X-Command-Id` through the BFF on bulk routes only, the per-company budget sizing, no `COPY` under RLS, dry run hides `person_existed`.

- [ ] **Step 4: Run**

Run: `go tool sqlc generate && go test ./internal/imports/... && go test -tags=integration -p 1 ./internal/imports/... && task test:arch && task ci:openapi && task ci:migrations`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add internal/imports migrations/20261207020002_imports_init.sql migrations/20261207020003_imports_grants.sql sqlc.yaml cmd api/openapi.yaml docs CLAUDE.md Taskfile.yml
git commit -m "feat(imports): the import log module (per-chunk record from each kind's events, GET /api/v1/imports)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Summary notification to existing managers

Repo: Go. Tier: **standard**. Assumes Plan 1 landed.

**Files:**

- Modify: `internal/notifications/domain/notification/category.go:95-106` (`CategoryMembersImported Category = "members_imported"` and in the closed list), `target.go` `pageKinds` (`"members_imported": TargetTeam`)
- Modify: `internal/notifications/ports/subscribers/sources.go` (`SourceMembersImported = "members_imported"`, in `SourceTypes()`), `registration.go`
- Create: `internal/notifications/ports/subscribers/members_imported.go` + `members_imported_test.go`
- Create: `migrations/20261207020004_notifications_members_imported_category.sql` (the CHECK list of `20261203020003` plus `members_imported`, Down `NOT VALID` like it)
- Modify: `cmd/worker/main.go` (register), `api/openapi.yaml` (category enum)

**Interfaces:**

- Consumes: `MembersImportedV1.ManagerReports` (Task 3), `command.CreateNotificationHandler` (as `member_handover.go:59-77`).
- Produces: one notification per `ManagerReports` entry: category `members_imported`, title `"New people in your team"`, body `"<n> people were imported to report to you. They can sign in once an admin activates them."` (`"1 person was imported …"` for one), source `members_imported` with id `<chunk_id>`, deep link `/settings/users`, created by `ActorMembershipID`.

- [ ] **Step 1: Write the failing test**

```go
func TestMembersImportedSubscriber_OneNoticePerManager(t *testing.T) // ManagerReports {M1:2, M2:1} → 2 CreateNotification calls, bodies "2 people were imported…" and "1 person was imported…",
                                                                    // SourceEntityID == chunk id, Category members_imported; empty ManagerReports → 0 calls
```

- [ ] **Step 2: Run to verify it fails** — `go test ./internal/notifications/... -run MembersImported` → FAIL.
- [ ] **Step 3: Implement** (marker `// arch-test:idempotency-via-dedup-window`).
- [ ] **Step 4: Run** — `go test ./internal/notifications/... && task test:arch && task ci:openapi` → PASS (`TestEverySourceTypeHasATarget` included).
- [ ] **Step 5: Commit**

```bash
git add internal/notifications migrations/20261207020004_notifications_members_imported_category.sql cmd/worker api/openapi.yaml
git commit -m "feat(notifications): one summary per manager when people are imported to report to them" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Web contract, permission, refusal error and `X-Command-Id` on bulk routes (protected file)

Repo: web. Tier: **standard**. Protected: `src/routes/api/[...path]/+server.ts` (hash-pinned, `UNGUARDED*` tables).

**Why the protected change:** Go's idempotency needs the browser's per-chunk `X-Command-Id`; today the BFF drops it on every route (`+server.ts:146-148`, `tests/unit/server/client-address.test.ts:73-81`). It is forwarded ONLY on `POST` to a path ending `/bulk` and only when it is a UUID; every other route still drops it (a replay of a stored 2xx elsewhere could show a temporary password twice). Go scopes replays per verified caller, so a browser-chosen id replays only that caller's own answers.

**Files:**

- Regenerate: `src/lib/api/generated/*` (`LEADKART_GO_DIR=D:/tmp/lkgo-import npm run openapi:codegen -- --update`)
- Create: `src/lib/server/command-id.ts` (`export function forwardedCommandId(method: string, path: string, headers: Headers): string | null`)
- Modify: `src/routes/api/[...path]/+server.ts:146-148` (after `setClientAddress`: `const commandId = forwardedCommandId(request.method, path, request.headers); if (commandId) upstreamHeaders.set('x-command-id', commandId);`, comment updated)
- Modify: `tests/unit/server/app-server-files.test.ts:132` (callee `command-id.ts#forwardedCommandId`), `:262` (new reviewed hash, computed from the file after reading it whole)
- Modify: `src/lib/features/auth/permissions.ts:47` (`identityUsersImport: 'identity.users.import'`), `:213` (`userImport: [P.identityUsersImport, P.platformUsersCreate, P.platformUsersManage]`)
- Modify: `src/lib/features/roles/permissions-catalogue.ts:113-120` (`{ name: 'identity.users.import', description: 'Import team members from a file', group: 'identity' }`), `:405-409` (`ADMIN_TIER_ONLY` gains it)
- Modify: `src/lib/api/errors.ts:156-215` (`ImportRefusedError extends ApiError { readonly results: unknown }`, made for status 422 with code `import_chunk_refused`), `src/lib/api/code-copy.ts` (copy for `import_rate_limited`: "Too many import steps at once. Wait a moment, then continue.", `import_chunk_too_large`, `import_conflict`: "The team changed while importing. Re-check the remaining rows.")
- Test: `tests/unit/server/command-id.test.ts`, `tests/unit/server/client-address.test.ts`, `tests/unit/api/errors.test.ts`, `tests/unit/features/auth/permissions.test.ts` (existing Go-parity check)

**Interfaces:**

- Consumes: Tasks 4-6 OpenAPI.
- Produces: generated schemas `BulkImportUsersRequest`, `BulkImportUserRow`, `BulkImportAnswer`, `BulkImportRowResult`, `ImportLogEntry`, `ListImportsResponse`; `P.identityUsersImport`; `ACTION.userImport`; `ImportRefusedError`; `forwardedCommandId`.

- [ ] **Step 1: Write the failing tests**

```ts
describe('forwardedCommandId', () => {
	it.each([['POST', 'v1/users/bulk', UUID, UUID], ['POST', 'v1/users/bulk', 'attacker', null], ['POST', 'v1/users', UUID, null],
	         ['GET', 'v1/users/bulk', UUID, null], ['POST', 'v1/users/u1/reactivate', UUID, null]])('%s %s', …);
});
// client-address.test.ts: FORBIDDEN still includes 'x-command-id' for every non-bulk route; a POST /api/v1/users/bulk with a UUID sends it once, lower-cased
// errors.test.ts: 422 {error:'import_chunk_refused', results:[…]} → instanceof ImportRefusedError, .results deep-equals the body's; 422 without that code → ValidationError
```

- [ ] **Step 2: Run to verify they fail** — `npx vitest run --project server tests/unit/server/command-id.test.ts tests/unit/server/client-address.test.ts` and `npx vitest run --project client tests/unit/api/errors.test.ts` → FAIL.
- [ ] **Step 3: Implement.** Read `+server.ts` whole (every Go call, cookie, import) before editing; update the pins; never take the hash from failure output.
- [ ] **Step 4: Run** — the files above, `tests/unit/server/app-server-files.test.ts`, `tests/unit/features/auth/permissions.test.ts`, `npm run check`, `npm run openapi:check`, `npm run lint:deps` → PASS.
- [ ] **Step 5: Commit** (review in the body)

```bash
git add src/lib/api/generated src/lib/server/command-id.ts "src/routes/api/[...path]/+server.ts" tests/unit/server src/lib/features/auth/permissions.ts src/lib/features/roles/permissions-catalogue.ts src/lib/api/errors.ts src/lib/api/code-copy.ts tests/unit/api/errors.test.ts
git commit -m "feat(api): bulk-import contract, identity.users.import, ImportRefusedError; the proxy forwards X-Command-Id on bulk routes only" -m "Reviewed api/[...path]/+server.ts in full: one new header source, forwardedCommandId (POST, path ending /bulk, UUID only); no new Go call, cookie or import beyond src/lib/server/command-id.ts; every other route still drops X-Command-Id. Pins and hash updated in app-server-files.test.ts." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: File reading, matching and chunking (pure core)

Repo: web. Tier: **capable**.

**Library decision:** SheetJS Community Edition **0.20.3** from its official tarball (`"xlsx": "https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz"`, lockfile integrity `sha512-oLDq3jw7AcLqKWH2AhCpVTZl8mf6X2YReP+Neh0SJUzV/BdZYjth94tG5toiMB1PPrYtxOCfaoUCkvtuH+3AJA==`). It is the only maintained JS reader of legacy `.xls` (BIFF8); it reads `.xlsx` and `.csv` too, so one library covers the concern. The npm-registry `xlsx@0.18.5` carries the high advisories (prototype pollution < 0.19.3, ReDoS < 0.20.2); 0.20.3 passes `npm audit --audit-level=high` (checked 2026-12-07: 0 vulnerabilities). Measured: a worker importing `read` + `utils.sheet_to_json` from `xlsx.mjs`, bundled and minified, is **371 kB min / 123 kB gzip** (the `mini` build is 86 kB gzip but has no BIFF, so no `.xls`). ExcelJS / read-excel-file read no `.xls`.

**Files:**

- Modify: `package.json` (dependency above), `package-lock.json`
- Create: `src/lib/features/imports/types.ts`, `read-sheet.ts`, `read-sheet.worker.ts`, `read-file.ts`, `columns.ts`, `values.ts`, `chunks.ts`, `templates.ts`. No `imports/csv.ts` and no CSV test here (pre-flight F4): the one CSV writer is `src/lib/utils/csv.ts` (`toCsv(header, rows)`, BOM, CRLF, formula-injection guard), created by Plan 1 Task 11 with its own test; `notImportedCsv` (Task 9) and the kind code import `#lib/utils/csv.ts` (utils is a leaf, allowed). Reading CSV stays in `read-sheet.ts`.
- Modify: `.size-limit.mjs:20-38` (no route area change), `:52-68` (`imports: '<measured, rounded up to 5> kB'` for the wizard's own lazy chunks; add a separate entry `{ name: 'JS: import file reader worker (gzip)', path: 'build/client/_app/immutable/workers/*.js', limit: '125 kB' }`, adjusted to the measured value rounded up), `:94-127` (`plan()`: a manifest entry with `isDynamicEntry` whose `src` starts with `src/lib/features/imports/` is walked as its own area `imports`, and a route's walk does not enter it, like `isNode`)
- Modify: `src/service-worker/precache-filter.ts` and `src/service-worker/index.ts` (pre-flight F6): `isPrecached` filters only `assets` (static files), while `APP_SHELL` adds every `immutable` build path unfiltered (`immutable.map(...)`), so a pattern for `_app/immutable/workers/` in `NOT_PRECACHED` alone would not keep the 123 kB-gzip parser out of the install. Add a second predicate `isPrecachedBuildPath(path)` (false for `/(?:^|\/)_app\/immutable\/workers\//`) used in `index.ts` as `immutable.filter(({ path }) => isPrecachedBuildPath(path)).map(...)`, and add `/(?:^|\/)import-templates\//` to `NOT_PRECACHED` (the static `import-templates/team.xlsx` is a static asset; both are fetched on an import view only)
- Test: `tests/unit/features/imports/{read-sheet,columns,values,chunks}.test.ts`, `tests/unit/service-worker/precache.test.ts` (project `built`, run after `npm run build`; it asserts on the built `service-worker.js` precache list, not only on the predicates)

**Interfaces:**

- Produces:
  - `interface SourceTable { sheet: string; headers: string[]; rows: string[][] }` (every row padded to `headers.length`)
  - `type ReadFailure = 'unreadable' | 'empty' | 'too_many_rows'`; `const MAX_FILE_ROWS = 20_000`; `const MAX_FILE_BYTES = 20 * 1024 * 1024`
  - `function parseWorkbook(bytes: ArrayBuffer): SourceTable | ReadFailure` (first sheet with a non-blank cell; header row = first non-blank row; blank and duplicate headers become `Column 3`, `Email (2)`; trailing blank rows dropped; cells as the text Excel shows: `sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: false })`, trimmed)
  - `function readSpreadsheet(file: File): Promise<SourceTable>` (spawns `new Worker(new URL('./read-sheet.worker.ts', import.meta.url), { type: 'module' })`, transfers the bytes, rejects with `ReadFileError { reason: ReadFailure }`, terminates the worker)
  - `interface ImportField { key: string; label: string; required: boolean; aliases: readonly string[]; editor: 'text' | 'email' | 'tags' }`
  - `function suggestColumns(fields: readonly ImportField[], headers: readonly string[]): Record<string, number | null>` (normalise: lower case, strip non-alphanumerics; exact label or alias match first, then contains; one header per field, first wins)
  - `function distinctValues(rows: readonly string[][], column: number, split?: RegExp): Array<{ value: string; count: number }>` (case-insensitive, trimmed, blank skipped, by count desc then value)
  - `function chunkRows<T>(rows: readonly T[], encode: (rows: T[]) => string, opts?: { maxRows?: number; maxBytes?: number; groupOf?: (row: T) => string | undefined }): T[][]` (defaults 500 and 960_000 bytes of UTF-8; rows sharing a `groupOf` key are never split; throws `ChunkTooLargeError` for one row or group over `maxBytes`)
  - CSV out: use `toCsv` from `#lib/utils/csv.ts` (Plan 1 Task 11; pre-flight F4), not a second implementation
  - `const TEMPLATES: Partial<Record<ImportKindKey, { file: string; headers: readonly string[]; example: readonly string[][] }>>` (only `users` today; each later kind adds its entry; `ImportKind.template` is typed per kind, not by indexing the full key set; pre-flight F19) (`users`: file `/import-templates/team.xlsx`, headers `First name, Last name, Email, Role, Reports to (email)`)

- [ ] **Step 1: Write the failing tests**

```ts
// read-sheet.test.ts: build fixtures with xlsx `utils.aoa_to_sheet` + `write` in the test (bookType 'xlsx', 'biff8', 'csv')
it('reads the same table from .xlsx, .xls and .csv'); // headers ['First name','Email'], rows [['Meera','meera@x.in']]
it('skips blank leading rows and trailing blank rows');
it('names blank and repeated headers'); // ['', 'Email', 'Email'] → ['Column 1','Email','Email (2)']
it('keeps a 10-digit number as its digits'); // 9876543210 → '9876543210'
it('reads a UTF-8 CSV with a BOM'); // first header 'First name', not '\uFEFFFirst name'
it('refuses garbage and an empty sheet'); // random bytes → 'unreadable'; no cells → 'empty'
it('refuses more than MAX_FILE_ROWS rows'); // → 'too_many_rows'
// columns.test.ts
it('matches labels and aliases, one header per field'); // headers ['E-mail','Name (first)','Surname'] → email 0, first_name 1, last_name 2
// values.test.ts
it('counts distinct values ignoring case and blanks, split on , and ;'); // ['MR','mr; Area Manager',''] → [{MR,2},{Area Manager,1}]
// chunks.test.ts
it('cuts at 500 rows');
it('cuts before 960,000 bytes');
it('never splits a group');
it('throws for one row over the limit');
// precache.test.ts (project `built`; reads the built service-worker.js after `npm run build`)
it('the precache list contains neither the import worker nor the import templates'); // pre-flight F6
```

- [ ] **Step 2: Run to verify they fail** — `npx vitest run --project client tests/unit/features/imports`, then `npm run build && npx vitest run --project built tests/unit/service-worker/precache.test.ts` → FAIL.
- [ ] **Step 3: Implement.** `npm install "xlsx@https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz"`; `npm audit --audit-level=high` must stay clean. Only `read-sheet.ts` imports `xlsx`; only `read-sheet.worker.ts` imports `read-sheet.ts`, so the parser never joins a main-thread chunk. `read-sheet.test.ts` pins it: `importsOf(source, file)` (`tests/support/module-graph.ts:162`) over every file in `src/` finds `xlsx` imported by `read-sheet.ts` alone and `./read-sheet` by the worker alone.
- [ ] **Step 4: Run** — the tests, `npm run check`, `npm run lint`, `npm run lint:dead`, `npm run arch:check`, then `$env:NODE_ENV='production'; npm run build; npm run size; npm run size:critical` (PowerShell) → PASS; record the measured worker and `imports` sizes in the `.size-limit.mjs` comments (rounded up to the next 5 kB). Delete `build`-side test artefacts.
- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json src/lib/features/imports .size-limit.mjs src/service-worker tests/unit/features/imports tests/unit/service-worker/precache.test.ts
git commit -m "feat(imports): read .xlsx/.xls/.csv in a worker (SheetJS CE 0.20.3), match columns and values, chunk rows, write CSV" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Import gateway, state and the commit runner

Repo: web. Tier: **capable**.

**Files:**

- Create: `src/lib/features/imports/{api.ts,schemas.ts,queries.ts,index.ts,draft.svelte.ts,checker.svelte.ts,runner.svelte.ts,view-models.ts}`
- Test: `tests/unit/features/imports/{api,draft,checker,runner,view-models}.test.ts`

**Interfaces:**

- Consumes: Task 7 generated schemas and `ImportRefusedError`; Task 8 everything; `api.postJson`, `api.get` (`client.ts:336-376`), `createInfiniteList` (`#lib/hooks`), `useLeaveGuard` (`hooks/use-leave-guard.svelte.ts`).
- Produces:
  - `types.ts` additions: `interface ValueSet { key: string; label: string; column: string /* field key */; split?: RegExp; skip?: (value: string) => boolean; target: { kind: 'options'; options: () => ReadonlyArray<{ value: string; label: string }> } | { kind: 'search'; picker: () => PickerLike }; required: boolean }`;
    `interface ImportKind<Row> { key: ImportKindKey; title: string; noun: string; fields: readonly ImportField[]; valueSets: readonly ValueSet[]; template: { file: string; headers: readonly string[]; example: readonly string[][] }; recognise(headers: readonly string[]): Record<string, number> | null; toRow(values: Record<string, string>, maps: ValueMaps): Row; order(rows: readonly DraftRow<Row>[]): { order: number[]; groupOf: (row: DraftRow<Row>) => string | undefined }; context(row: DraftRow<Row>, sentEarlier: ReadonlySet<number>, inRequest: ReadonlySet<number>): Row; recheckSet(index: number, rows: readonly DraftRow<Row>[]): number[]; localChecks(rows: readonly DraftRow<Row>[]): Map<number, Record<string, string[]>>; errorCopy: Record<string, string>; send(body: BulkImportBody<Row>, commandId: string): Promise<ChunkAnswer> }` (pre-flight F20: no `afterImport`; the commit invalidation lives in the runner's mutation, see `runner.svelte.ts`); `type BulkImportBody<Row> = { dry_run: boolean; import_id: string; file_name: string; last_chunk: boolean; rows: Row[] }` (the generated `BulkImportUsersRequest` for the users kind; later kinds' generated requests satisfy it structurally); `type ChunkAnswer = { refused: boolean; results: BulkImportRowResult[] }` (what `sendChunk` answers; the generated `BulkImportAnswer` has `results` only); `PickerLike` is the return type of `createDirectoryPicker` (`ReturnType<typeof createDirectoryPicker>`), imported, not redeclared;
    `type ImportKindKey = 'suppliers' | 'products' | 'users' | 'leads' | 'customer_accounts'`;
    `interface DraftRow<Row> { index: number /* source row, 0-based */; source: readonly string[]; values: Record<string, string>; row: Row; verdict: RowVerdict; excluded: boolean; createdId?: string }`;
    `type RowVerdict = { state: 'unchecked' } | { state: 'ready'; warnings: string[] } | { state: 'fix'; errors: Record<string, string[]> } | { state: 'created'; id: string; warnings: string[] }`
  - `api.ts`: `function sendChunk<Row>(path: '/v1/users/bulk' /* later kinds widen */, body: BulkImportBody<Row>, commandId: string): Promise<ChunkAnswer>` (`X-Command-Id` header; an `ImportRefusedError` becomes `{ refused: true, results }`, parsed with the generated row-result schema; answers `{ refused: false, results }` otherwise; pre-flight F20); `listImportsPage(kind, cursor)`, `getImport(id)`
  - `queries.ts`: `pastImportsList(kind: () => ImportKindKey): InfiniteList<ImportLogEntry>`, `importQuery(id: () => string)`
  - `draft.svelte.ts`: `function createImportDraft<Row>(kind: ImportKind<Row>): ImportDraft<Row>` with getters `step: 'upload' | 'columns' | 'values' | 'review' | 'done'`, `fileName`, `table`, `columns`, `maps`, `rows` (`$state.raw`), `counts: { all; ready; fix; excluded; created }`, `hasDraft`; actions `load(file: File)`, `setColumn(field, column)`, `next()`, `back()`, `setValue(setKey, source, target)`, `edit(index, field, value)`, `exclude(index, on)`, `reset()`; `importId` minted once with `crypto.randomUUID()`
  - `checker.svelte.ts`: `function createChecker<Row>(draft: ImportDraft<Row>): { checkAll(): Promise<void>; recheck(index: number): void; readonly progress: { done: number; total: number } }` (dry runs in `kind.order` chunks, one request at a time, `manager_in_import` via `kind.context`; `recheck` sends `kind.recheckSet(index)` as one dry run, queued, latest edit wins)
  - `runner.svelte.ts`: `function createRunner<Row>(draft, checker): { approve(): Promise<void>; retry(): Promise<void>; recheckAndContinue(): Promise<void>; readonly state: 'idle' | 'sending' | 'stopped' | 'offline' | 'done'; readonly sent: { chunks: number; of: number } }` (ready, non-excluded rows in kind order; one `commandId` per chunk, kept until that chunk has an answer; `last_chunk` on the final one; refused → rows get their verdicts, state `stopped`; network/timeout/5xx → state `offline`, `retry()` resends the same chunk with the same id; `import_conflict` → `stopped`; `recheckAndContinue` re-dry-runs every row not `created` and returns to Review)
  - `view-models.ts`: `reviewRows(draft)`, `rowErrorText(kind, verdict): string` (first error copy; generic copy for `required`, `invalid`, `too_long`, `duplicate_in_import`), `doneSummary(draft): { created; joined; skipped; failed }`, `notImportedCsv(draft): string` (built with `toCsv` from `#lib/utils/csv.ts`, pre-flight F4; `table.headers` + `Error`, rows not `created`, error copy joined with `; `), `pastImportRow(entry, names)`

- [ ] **Step 1: Write the failing tests** (gateway via stubbed `fetch`; state via fake kind `fakeKind()` in the test file)

```ts
it('sendChunk posts the body with X-Command-Id and parses the results');
it('sendChunk turns a 422 import_chunk_refused into { refused: true, results }');
it('draft: recognised headers skip Columns'); // kind.recognise returns a map → after load, step 'values' (or 'review' with no value set)
it('draft: Next is blocked until every required field has a column');
it('checker: dry-runs in kind order, 500 per call, one call at a time, marks verdicts');
it('checker: recheck sends the recheck set and only updates those rows');
it('runner: commits chunks in order with last_chunk on the final one');
it('runner: stops on the first refused chunk; later chunks are not sent');
it('runner retries a chunk with the same command id'); // first fetch rejects (network) → state offline → retry() → same X-Command-Id header
it('runner: recheckAndContinue re-dry-runs every row that was not created');
it("runner: invalidates the kind's list only after the last committed chunk"); // pre-flight F5: createResourceMutation `invalidate`, no `writes`
it('view-models: notImportedCsv keeps the source columns and adds Error');
```

- [ ] **Step 2: Run to verify they fail** — `npx vitest run --project client tests/unit/features/imports` → FAIL.
- [ ] **Step 3: Implement.** The commit sends each chunk through `createResourceMutation` (web CLAUDE.md hard rule 11; pre-flight F5), modelled on `reactivateUserMutation` (`src/lib/features/users/queries.ts`): `fn` = `sendChunk` for the chunk, no `writes` (a chunk answers per-row results, not a resource to cache), `invalidate` = the kind's list prefix (for users `usersKeys.list()`, `usersKeys.names()`, `usersKeys.membershipSearches()`) returned only for the last committed chunk (`last_chunk` true) and for a `stopped` run, `successToast: ''`, `inlineErrors: true`, `gcTime: 0`. The runner drives it with `mutateAsync` and its own command id per chunk, kept until that chunk has an answer; `kind.afterImport` does not exist. Never `await mutate(); await refetch()`.
- [ ] **Step 4: Run** — tests, `npm run check`, `npm run lint`, `npm run lint:deps`, `npm run arch:check` → PASS.
- [ ] **Step 5: Commit**

```bash
git add src/lib/features/imports tests/unit/features/imports
git commit -m "feat(imports): the import draft, dry-run checker and chunk runner (stop on a refused chunk, retry with the same command id)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: `EditableCell` and retiring `BulkUploadDrawer`

Repo: web. Tier: **standard**.

**Files:**

- Create: `src/lib/components/data/EditableCell.svelte`; modify `src/lib/components/data/index.ts:28-34` (export it; drop `BulkUploadDrawer` and its types)
- Delete: `src/lib/components/data/BulkUploadDrawer.svelte` (`git rm`)
- Modify: `scripts/arch/allowlists/phase2-rebuild-pending.json` (remove its three entries: the list shrinks), `scripts/arch/check-raw-elements.mjs:75`, `tests/unit/contract/arch-phase2-gates.test.ts:138,323`, `tests/unit/contract/arch-class-rules-round-f.test.ts:142` (fixture names another component)
- Modify: `src/routes/(dev)/styleguide/Patterns.svelte` (an `EditableCell` example in a `DataTable` row)
- Test: `tests/unit/components/editable-cell.test.ts`

**Interfaces:**

- Produces: `EditableCell` props `{ label: string /* accessible name: "Edit email, row 17" */; value: string; error?: string | null; onSave: (next: string) => void; editor: Snippet<[{ value: string; set: (v: string) => void }]>; disabled?: boolean }`; renders the value as a ghost button (with the error state as `aria-invalid` and the `destructive` text token), opens `ui/popover` (milk) holding the editor snippet and Save / Cancel; Enter saves, Escape cancels and returns focus to the cell.

- [ ] **Step 1: Write the failing test** — `it('opens, saves on Enter, cancels on Escape and returns focus')`, `it('names the cell for assistive tech')`, `it('shows the error state')`.
- [ ] **Step 2: Run** — `npx vitest run --project client tests/unit/components/editable-cell.test.ts tests/unit/contract` → FAIL.
- [ ] **Step 3: Implement** (Svelte MCP `svelte-autofixer` on the component).
- [ ] **Step 4: Run** — the tests above, `tests/unit/contract/styleguide-coverage.test.ts`, `npm run arch:check`, `npm run lint:dead`, `npm run check` → PASS.
- [ ] **Step 5: Commit**

```bash
git add -A src/lib/components/data scripts/arch tests/unit/contract tests/unit/components/editable-cell.test.ts "src/routes/(dev)/styleguide/Patterns.svelte"
git commit -m "feat(data): EditableCell (in-place edit in a table cell); retire BulkUploadDrawer, the import wizard replaces it" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: The wizard UI

Repo: web. Tier: **capable**. Read `docs/svelte-canon-prompt.md` and the Pebble World reference first.

**Files:**

- Create: `src/lib/features/imports/components/{ImportWizard,UploadStep,ColumnsStep,ValuesStep,ReviewStep,DoneStep,PastImports}.svelte`, `src/lib/features/imports/app.ts` (`export { default as ImportWizard } from './components/ImportWizard.svelte'`)
- Test: `tests/unit/components/import-wizard.test.ts`

**Interfaces:**

- Consumes: Tasks 8-10; primitives `FileDropZone`, `Select`, `Combobox`, `TagInput`, `TextField` (`components/form`), `DataTable` (virtualised above 100 rows), `StatusChips`, `ListPane`/`DataTable` for past imports, `StatCard`, `StatusPill`, `EmptyState`, `ui/stepper` `variant="stones"`, `ui/progress` `variant="meter"`, `ui/alert` `variant="tray"`, `ActionFooter`, `ConfirmDialog`, `PageHeader`, `BackLink`, `saveFile`.
- Produces: `ImportWizard` props `{ kind: ImportKind<Row>; back: { href: string; label: string }; onDone?: (importId: string) => void; afterLinks?: Snippet<[{ importId: string }]> }`.

Screens (English copy fixed here):

- Header: `PageHeader` "Import <kind.title>", Stepper stones Upload · Columns · Values · Review · Done; one primary button per step in `ActionFooter`.
- Upload: `FileDropZone` (accept `.xlsx,.xls,.csv`, `maxSize` 20 MB), hint "Excel or CSV, up to 20,000 rows", link "Download the template" (`kind.template.file`); read failures: unreadable "This file could not be read. Save it as .xlsx or .csv and try again.", empty "The file has no rows.", too many "This file has more than 20,000 rows. Split it into smaller files."; below, `PastImports` (when, file, by, created, failed, status pill; empty `EmptyState` "No imports yet").
- Columns: one `Select` per field (label, required mark), options = the file's headers plus "Not in this file"; a `tray` with the first 3 source rows; primary "Next" disabled with "Match a column for every required field" until done.
- Values: one section per value set with rows: source value, count ("312 rows"), target `Select` / `Combobox`; values not matched keep rows "needs a fix" (Go decides); primary "Check rows".
- Review: meter while the dry run runs ("Checking rows… 1,000 of 2,400"); toolbar "<n> rows · <ready> ready · <fix> need a fix", `StatusChips` All / Ready / Needs a fix; `DataTable` columns Row, the kind's fields (each an `EditableCell` with the field's editor), Result (`StatusPill` + `rowErrorText`), row action "Leave out" / "Put back"; footer "Cancel import" (ConfirmDialog "Discard this import? Nothing has been saved.") and primary "Approve <ready>" (disabled at 0).
- Done: per-chunk meter while sending ("Importing… chunk 3 of 6"); then `StatCard`s Created, Joined from another company, Left out, Not imported; `stopped` shows `alert tray` "The import stopped at chunk <n>: <reason>. Rows before it were imported." with primary "Re-check and continue"; `offline` shows "Connection lost while importing." with "Try again"; "Download rows not imported" (CSV `<file>-not-imported.csv`) when any; `afterLinks` (the kind's "Open the team").
- Leave guard: `useLeaveGuard(() => draft.hasDraft && runner.state !== 'done')`.
- The wizard root is the page's fit container (`data-app-fit`): the Review table is the only scrolling region.

- [ ] **Step 1: Write the failing tests** (mount with a fake kind and stubbed gateway)

```ts
it('walks Upload → Columns → Values → Review with a fake file');
it('Approve is disabled until at least one row is ready, and names the count');
it('editing a cell rechecks that row');
it('Leave out removes a row from the Approve count');
it('a stopped import offers Re-check and continue');
it('Download rows not imported saves a CSV with the Error column');
```

- [ ] **Step 2: Run** — `npx vitest run --project client tests/unit/components/import-wizard.test.ts` → FAIL.
- [ ] **Step 3: Implement** (`svelte-autofixer` on each component; tokens and spacing tokens only; no raw `<input>`/`<select>`/`<table>`).
- [ ] **Step 4: Run** — test, `npm run check`, `npm run lint`, `npm run lint:css`, `npm run arch:check`, `npm run lint:dead` → PASS.
- [ ] **Step 5: Commit**

```bash
git add src/lib/features/imports tests/unit/components/import-wizard.test.ts
git commit -m "feat(imports): the import wizard (Upload, Columns, Values, Review with in-place edits, Done with rows not imported)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Team kind, routes and the Team app entry

Repo: web. Tier: **capable**. Assumes Plan 1 landed (Team status chips, Inactive filter, Activate).

**Files:**

- Create: `src/lib/features/users/import-kind.ts`; modify `src/lib/features/users/api.ts` (`bulkImportUsers(body, commandId)` over `imports` `sendChunk('/v1/users/bulk', …)`), `types.ts:46-52` (`UserFilters.import_id?: string`), `api.ts` `listUsersPage` (send `import_id`), `view-models-team.ts:11-46` (`TeamUrlFilters.import?: string` → `filters.import_id` when a UUID), `member-permissions.svelte.ts:10-15` (`get import() { return may(ACTION.userImport); }`), `components/TeamApp.svelte:65-69` (filter `import`), `:145-160` (button "Import team" linking to the kind's route, beside "Add member", when `may.import`), FilterBar field `import` (label "Import", options from `pastImportsList(() => 'users')` first page: "<file name> · <date>")
- Create: `src/routes/(app)/settings/users/import/+page.svelte`, `src/routes/(app)/operator/scope/members/import/+page.svelte` (`<LazyComponent load={() => import('#lib/features/imports/app.ts').then((m) => ({ default: m.ImportWizard }))} props={{ kind: teamImportKind(scope), back, afterLinks }} />`)
- Modify: `src/lib/config/nav.ts:189-202` (`teamImport: { href: '/settings/users/import', label: 'Import team', section: 'administration', context: 'own', access: anyOf(P.identityUsersImport), hidden: true }`; `scopeMembersImport: { href: '/operator/scope/members/import', label: 'Import team', section: 'tenantContext', context: 'scope', access: anyOf(P.platformUsersCreate, P.platformUsersManage), hidden: true }`), `src/lib/i18n/locales/en.json` `nav.items` (both keys)
- Create: `static/import-templates/team.xlsx`, `scripts/imports/build-templates.mjs` (writes each `TEMPLATES` entry with `xlsx`: header row, two example rows, column widths)
- Test: `tests/unit/features/users/import-kind.test.ts`, `tests/unit/features/imports/templates.test.ts`, `tests/unit/config/nav.test.ts`, `tests/unit/components/team-app.test.ts`, `tests/e2e/team-import.spec.ts`, `tests/a11y/routes.spec.ts`

**Interfaces:**

- Consumes: Tasks 7-11; `rolesListQuery`, `createDirectoryPicker`, `isUuid`.
- Produces: `function teamImportKind(scope: 'own' | 'operator'): ImportKind<BulkImportUserRow>` with
  - fields `first_name` ("First name", aliases `first, given name, name`), `last_name` ("Last name", `surname, family name`), `email` ("Email", `e-mail, mail, email address`, editor `email`), `roles` ("Role", `roles, designation role, access`, editor `tags`), `manager` ("Reports to (email)", optional, `reports to, manager, manager email, reporting manager`)
  - value sets: `roles` (split `/[,;]/`, target options = the company's active roles, required) and `manager` (values that are not an email of a file row or an address, `skip` for emails, target = file rows by name plus `createDirectoryPicker(() => ({ status: 'all', keep: (m) => m.status !== 'left' }))`: it takes a thunk returning the options, not an options object; pre-flight F20; output an email)
  - `recognise` = the template headers exactly (case-insensitive)
  - `order` = `orderTeamRows(rows)`: managers before reports by in-file email (Kahn), each cycle one group at the end (`groupOf` = the cycle's key)
  - `context` = `manager_in_import: true` when the row's manager email is a file row sent in an earlier request and not in this one
  - `recheckSet(i)` = row i plus its in-file manager chain (stop at a repeat)
  - `localChecks` = second and later rows of a normalised email → `{ email: ['duplicate_in_import'] }` (they are never sent)
  - `errorCopy` (`already_member`: "Already in your team. Reactivate them from the Team page.", `unknown_role`: "No such role in your company.", `role_not_assignable`: "You cannot give this role.", `manager_not_found`: "No member or row with this email.", `manager_left`: "This person has left the company.", `manager_is_self`: "A person cannot report to themselves.", `manager_cycle`: "These people report to each other.", `manager_not_eligible`: "This person cannot be their manager.", `manager_row_invalid`: "Their manager's row needs a fix first.")
  - `afterLinks`: "Open the team" → `/settings/users?status=inactive&import=<id>` (own) or `/operator/scope/members?status=inactive&import=<id>` (scope), text "Imported people stay inactive until you activate them."

- [ ] **Step 1: Write the failing tests**

```ts
// import-kind.test.ts
it('recognises its own template');
it('maps a row with roles by name and a manager by email');
it('orderTeamRows puts managers first');
it('orderTeamRows keeps a cycle in one group');
it('context marks manager_in_import only for a manager sent earlier');
it('flags repeated emails locally');
// templates.test.ts: reading static/import-templates/team.xlsx with xlsx gives exactly TEMPLATES.users.headers
// nav.test.ts: routeForPath('/settings/users/import') is teamImport; '/operator/scope/members/import' is scopeMembersImport
// team-app.test.ts: "Import team" shows only with identity.users.import; ?import=<uuid> sends import_id
```

```ts
// tests/e2e/team-import.spec.ts (mock fixtures from the faker; port bases from the dispatch)
test('imports a CSV end to end'); // upload 3 rows → columns recognised → roles matched → dry run → Approve 3 → Done Created 3; calls: dry_run true then false, X-Command-Id present, last_chunk true
test('a row that needs a fix is edited in place'); // dry run errors.email ['invalid'] on row 2 → edit cell → recheck call with 1 row → Ready
test('a refused chunk stops the import'); // 600 rows; chunk 2 commit 422 → alert "stopped at chunk 2", Created 500, Re-check and continue re-dry-runs 100
test('leaving with a draft asks first'); // dialog on a link click while in Review
test('Download rows not imported'); // download event, file name ends -not-imported.csv, contains the Error header
test('the Review step fits from 1280 x 585'); // expectScreenFits over FIT_SCREENS with 2,000 rows (virtualised)
test('operator scope imports through the scope route');
```

a11y: `tests/a11y/routes.spec.ts` gains `/settings/users/import` at Upload and at Review (zero serious/critical).

- [ ] **Step 2: Run to verify they fail** — vitest files above → FAIL; `npm run build` then `$env:E2E_MOCK_PORT_BASE=<base>; $env:E2E_APP_PORT_BASE=<base>; npx playwright test tests/e2e/team-import.spec.ts --project=chromium` → FAIL.
- [ ] **Step 3: Implement**; generate the template with `node scripts/imports/build-templates.mjs`.
- [ ] **Step 4: Run** — vitest files, `npm run verify`, `npm test`, production build, `npm run size`, `npm run size:critical`, the e2e spec in chromium and firefox, the a11y spec; then remove `test-results/`, `playwright-report/`, `coverage/` and confirm no server of yours is listening → PASS (Team's budget unchanged: the wizard is the `imports` area; pre-flight F21: Team is `10 kB` at 5.89 after Plan 1's additions and the shared entry `480 kB` at 478.94, limits only ratchet down, so the Team route page, `import-kind.ts` and the `import` filter code stay inside the lazy `imports` area or the measured Team size is confirmed with `npm run size` before the commit; the "Import team" button and the `import` filter are the only additions Team's own chunk may carry).
- [ ] **Step 5: Commit**

```bash
git add src/lib/features/users "src/routes/(app)/settings/users/import" "src/routes/(app)/operator/scope/members/import" src/lib/config/nav.ts src/lib/i18n/locales/en.json static/import-templates scripts/imports tests
git commit -m "feat(team): import team members from a file (template, role and manager matching, Inactive members, Team import filter)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Live test against real Go

Repo: web. Tier: **standard**. Assumes Plan 1 and Tasks 1-12 landed and Go runs (`task docker:up:full`).

**Files:**

- Create: `tests/live/imports.live.spec.ts`
- Modify: `tests/live/people.ts:75-82` (`FILE_PERSON.imports = 'members'`: `platform.users.manage` covers `identity.users.import` inside a company through its platform equivalent)
- Test: `tests/unit/live/*` only if a helper changes

**Interfaces:**

- Consumes: `flows.ts` enter-scope helpers, `COMPANY` (`Acme Pharma`), the run prefix `live-<run>`.

- [ ] **Step 1: Write the test**

```ts
test('imports two people into the company and lists them as Inactive');
// enter Acme Pharma (reason dialog) → /operator/scope/members/import → upload a CSV of
// live-<run>-imp-a@leadkart.local (reports to b) and live-<run>-imp-b@leadkart.local, role by name →
// Review shows 2 ready (Go's dry run) → Approve → Done "Created 2" → "Open the team" shows both under Inactive
test('a second import of the same emails is refused row by row'); // dry run: both rows "Already in your team"
test('the past imports list names the file'); // /operator/scope/members/import lists live-<run>.csv, created 2, done
```

- [ ] **Step 2: Run** — `npm run build`; `LK_LIVE_EMAIL=… LK_LIVE_PASSWORD=… npx playwright test -c playwright.live.config.ts tests/live/imports.live.spec.ts` → PASS (records stay: imported people are never deleted, only Inactive).
- [ ] **Step 3: Delete `test-results/live`.**
- [ ] **Step 4: Commit**

```bash
git add tests/live/imports.live.spec.ts tests/live/people.ts
git commit -m "test(live): team import against real Go inside operator scope" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

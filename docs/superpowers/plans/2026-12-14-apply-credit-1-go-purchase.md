# Apply credit 1: Go purchase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Supplier credit is set against supplier bills through one audited, append-only, reversible entry (`purchase.credit_applications`): payments, imported opening credits and bill-less debit notes as sources, bills and opening bills as targets, with payment cancellation and the reads the web needs.

**Architecture:** A new purchase aggregate `creditapplication` (a batch of applications from one source, or one reversal) is written in ONE tenant transaction with the source and every target it moves: the source is locked first, then the targets (bills, then opening payables, each in id order: the existing `settlement` order). The stored settlement columns (`bills.paid_paise / debited_paise / outstanding_paise`, `opening_payables.paid_paise / applied_paise / outstanding_paise`, `supplier_payments.on_account_paise`, `debit_notes.unapplied_paise`) are moved by their aggregates under row lock. `supplier_payments.allocations` (jsonb) and `POST /purchase/payments/{id}/allocations` are dropped; `POST /purchase/payments` takes `applications`. The one oldest-first rule and its case table land in a new kernel leaf `internal/common/settlement`, read by Go here and by the web in plan 4.

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 (`go tool sqlc generate`) + pgx/v5, goose, Watermill outbox, testify + go-cmp, testcontainers (`//go:build integration`, pgtest).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-14-apply-credit-design.md` (sections "Terms", "Data", "Outstanding" (supplier lines), "Writes (Go)", "Oldest first", "Correcting a receipt"). Owner decisions and "Calls made in writing this" are settled.

**Repo:** `leadkart-go` (the checkout you were given; branch `feat/apply-credit-1-purchase` off `main`). Paths are relative to it. Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md` first; invoke tdl-discipline before touching `domain/ app/ ports/ adapters/`.

**Order:** this plan lands first. Plan 2 (orders) and plan 3 (import apply) consume `internal/common/settlement`.

## Global Constraints

- Append-only: the application role gets SELECT and INSERT only on `purchase.credit_applications` (RLS policies SELECT + INSERT; REVOKE UPDATE, DELETE; `pg.TablePrivilegeExceptions` pins it). Never delete a business record (ADR 0071); undo = a reversal row.
- An application's net effect is `+amount`, a reversal's `-amount`. A reversal names `reverses_id` (unique: one reversal per application), has the same party, source, target and amount, carries a non-empty `reason`, and is never reversed itself.
- Source kinds `payment | opening | debit_note`; target kinds `bill | opening`. Same supplier on both sides; a source never applies to itself.
- Sources (credit): a payment's `on_account_paise` (not cancelled); an opening payable with `outstanding_paise < 0` (kind `on_account`, or a negative `bill`/`difference`); an `issued` debit note with no bill (`unapplied_paise`). Targets (open): a bill with `review = 'ok'` and `outstanding_paise > 0`; an opening payable of kind `bill`/`difference` with `outstanding_paise > 0`.
- An application from a debit note counts as **debited** on a bill (`Bill.ApplyDebit`); from a payment or an opening credit as **paid** (`ApplyPayment`).
- At most `settlement.MaxApplications = 100` lines per write; distinct targets; each `amount_paise > 0`; sum ≤ the source's credit.
- `applied_on`: optional, defaults to the company's business day; never after it (`date_in_future`, existing); never before the source's or any target's document date (`applied_before_document`). Document dates: payment `paid_on`, opening `bill_date`, debit note `created_at` on the business day, bill `bill_date`.
- Refusal codes (RFC 9457 `error`), exactly: `exceeds_credit` 409, `exceeds_outstanding` 409, `not_same_party` 422, `target_not_open` 409 (a `needs_review` bill and an opening that is not open answer this; the old `bill_needs_review` / `on_account_not_payable` / `supplier_mismatch` codes no longer answer an application), `source_not_credit` 409, `already_reversed` 409, `reversal_not_reversible` 409, `applied_before_document` 422, `already_cancelled` 409. A refusal of one line adds `errors["applications[i].amount_paise"]` (or `.target_id`) = `[code]`.
- Permissions: `purchase.payments.record` for every write here; reads `purchase.payments.read`.
- Writes answer per ADR 0074 through `httpanswer.Answer`: applying and reversing answer `200` the **source** as its `GET` (payment, opening payable or debit note), cancellation `200` the payment; `POST /purchase/payments` stays `201 {id, number, warnings}`.
- `X-Command-Id` idempotency (ADR 0031) is the middleware's; every write route gets an e2e replay test. Audit is the edge middleware's (ADR 0087): every new write route must appear in `api/openapi.yaml` (`TestArch_RouteHasSpecOperation`, `TestWriteAudit_EveryWriteRouteIsAudited`).
- Events, one per fact (ADR 0083): `purchase.credit_applied.v1`, `purchase.credit_application_reversed.v1`, `purchase.payment_cancelled.v1` (and `purchase.bill_payment_reversed.v1`, the bill's own fact when a reversal raises it); `purchase.advance_applied.v1` is retired by the ADR 0082 process (topic and golden lines deleted in the same commit, one line added to ADR 0082).
- Pre-launch: `supplier_payments.allocations` is dropped, no backfill, no compat shim (dev data re-imported).
- Migrations: goose files `migrations/20261215000001_...` onward. sqlc: `go tool sqlc generate`; `task sqlc:check` clean.
- Every new list/read statement has a plan gate (1214e847 canon): realistic small-company tails (5 companies, thousands of rows each, 40-200 suppliers), `sharedPG.GiveBack`, `pgtest.ShippedStatement(...).Plan` AND `.GenericPlan`, `pgtest.UniqueKeysWith(...).RequireProbes` for key reads, no Seq Scan but the supplier master.
- Commits: Conventional Commits, `git add <paths>` only, message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; verify-green before every commit; never `--no-verify`, amend or push.

## Review Focus

1. **Two people apply the same payment's on-account at once.** The second waits on the payment row lock and is refused `exceeds_credit`; on-account never goes below 0. Test: Task 5 `TestApplyCredit_ConcurrentWritersOfOneSourceQueue` (integration, `pgtest.RequireQueued`).
2. **Undo after the bill was settled by something else.** Reversing an application whose bill was since paid in full by another payment puts the amount back on the bill (outstanding rises) and never refuses. Test: Task 3 `TestBill_ReversePaymentRaisesOutstandingWhateverWasPaidSince`.
3. **Cancelling a payment some of whose applications were already undone.** Only live applications are reversed; a second cancel is `already_cancelled`; a cancelled payment is no source (`source_not_credit`) and leaves `supplier_on_account_paise`. Test: Task 6 `TestCancelPayment_ReversesOnlyLiveApplications`, `TestCancelPayment_Twice`.
4. **A debit note that is pending, failed or names a bill offered as a source.** `source_not_credit`; a bill-less note gains `unapplied_paise` only when it is issued. Test: Task 3 `TestDebitNote_UnappliedOnlyWhenIssuedWithoutBill`; Task 5 `TestApplyCredit_PendingDebitNoteIsNoSource`.
5. **A retried apply after a lost answer.** The same `X-Command-Id` replays the stored 200; one set of rows. Test: Task 7 `TestE2E_PurchaseCreditApplications_ReplayWritesOnce`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                           | Responsibility                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `internal/common/settlement/{settlement.go,codes.go}` + `settlement_test.go`, `testdata/oldest_first_cases.json` (create)                                                                                                                                                      | Kernel leaf: the oldest-first rule, refusal codes, `LineError`, `MaxApplications`; the shared case table                                                 |
| `internal/architecture/kernel_arch_test.go`, `docs/adr/0051-*.md` (modify)                                                                                                                                                                                                     | Classify `settlement` as a kernel leaf, ADR 0051 amendment line                                                                                          |
| `migrations/20261215000001_purchase_credit_applications.sql`, `20261215000002_purchase_credit_applications_kept.sql` (create)                                                                                                                                                  | Table, RLS, indexes; drop `allocations`; cancellation, `unapplied_paise`, `applied_paise`; `supplier_on_account_paise()` rewritten; revoke UPDATE/DELETE |
| `internal/common/pg/{privileges.go,migrations_test.go}` (modify; the file that holds `TablePrivilegeExceptions`)                                                                                                                                                               | Pin `purchase.credit_applications` to SELECT, INSERT                                                                                                     |
| `internal/purchase/domain/creditapplication/{creditapplication.go,events.go,repository.go}` + `creditapplicationtest/fake_repository.go` (create)                                                                                                                              | The aggregate (batch / reversal), its events, its repository                                                                                             |
| `internal/purchase/domain/{payment,bill,openingpayable,debitnote}/*.go` (modify)                                                                                                                                                                                               | Credit use / restore, reversal of a payment, cancellation, `unapplied`                                                                                   |
| `internal/purchase/adapters/{credit_application_repository_pg.go,payment_repository_pg.go,debit_note_repository_pg.go,opening_payable_repository_pg.go}`, `adapters/sql/{credit_applications.sql,payments.sql,opening_payables.sql}` (create/modify); regenerate `adapters/db` | Persistence                                                                                                                                              |
| `internal/purchase/integrationevents/{events.go,mapping.go,event.go}`, `internal/architecture/testdata/released_events.txt`, `docs/adr/0082-event-schemas-are-pinned.md`                                                                                                       | New topics, retired topic                                                                                                                                |
| `internal/purchase/app/command/{credit_settlement.go,apply_credit.go,reverse_credit_application.go,cancel_payment.go,record_payment.go}` (create/modify); delete `apply_advance.go`                                                                                            | Orchestration                                                                                                                                            |
| `internal/purchase/app/query/{credit_applications.go,supplier_credits.go,queries.go,read_models.go}` (create/modify)                                                                                                                                                           | Reads                                                                                                                                                    |
| `internal/purchase/app/app.go`, `cmd/api` wiring (modify)                                                                                                                                                                                                                      | Handlers wired                                                                                                                                           |
| `internal/purchase/ports/{credit_applications_http.go,payments_http.go,dto.go,refusals.go,convert.go}` (create/modify)                                                                                                                                                         | Routes, DTOs, refusal table                                                                                                                              |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` (modify)                                                                                                                                                                                                                         | Contract and the BFF change log                                                                                                                          |
| Tests: beside each file; `internal/purchase/adapters/credit_applications_integration_test.go`, `credit_applications_explain_integration_test.go`; `cmd/api/purchase_credit_e2e_test.go`; `internal/common/pg/purchase_credit_applications_migration_integration_test.go`       |                                                                                                                                                          |

---

### Task 1: The oldest-first rule and its shared case table (`internal/common/settlement`)

**Files:**

- Create: `internal/common/settlement/settlement.go`, `codes.go`, `settlement_test.go`, `testdata/oldest_first_cases.json`
- Modify: `internal/architecture/kernel_arch_test.go` (`kernelLeaves` gains `"settlement"`), ADR 0051 (one amendment line: "settlement: the oldest-first settlement rule and the apply-credit refusal vocabulary, co-used by Orders and Purchase (apply-credit spec 2026-12-14)")

**Interfaces:**

- Produces (plans 2, 3 and the web's case reader in plan 4):
  - `const MaxApplications = 100`
  - `type OpenBill struct { ID string; DueOn time.Time; BillDate time.Time; OutstandingPaise int64 }`
  - `type Take struct { ID string; AmountPaise int64 }`
  - `func OldestFirst(creditPaise int64, bills []OpenBill) (takes []Take, leftPaise int64)`
  - codes: `CodeExceedsCredit = "exceeds_credit"`, `CodeExceedsOutstanding = "exceeds_outstanding"`, `CodeNotSameParty = "not_same_party"`, `CodeTargetNotOpen = "target_not_open"`, `CodeSourceNotCredit = "source_not_credit"`, `CodeAlreadyReversed = "already_reversed"`, `CodeReversalNotReversible = "reversal_not_reversible"`, `CodeAppliedBeforeDocument = "applied_before_document"`, `CodeAlreadyCancelled = "already_cancelled"`, `CodeNothingToApply = "nothing_to_apply"`
  - `type LineError struct { Index int; Field string; Err error }` with `Error()` and `Unwrap() error` (ports answer the wrapped error's code and `errors["applications[Index].Field"] = [code]`)
  - **The case table** lives at `internal/common/settlement/testdata/oldest_first_cases.json`, format:

```json
{
	"rule": "open bills by due_on, then bill_date, then id; each takes min(left, outstanding); the rest stays on account",
	"cases": [
		{
			"name": "credit covers the older bill whole and part of the next",
			"credit_paise": 100000,
			"bills": [
				{
					"id": "b2",
					"due_on": "2026-02-10",
					"bill_date": "2026-01-10",
					"outstanding_paise": 80000
				},
				{
					"id": "b1",
					"due_on": "2026-01-10",
					"bill_date": "2025-12-10",
					"outstanding_paise": 60000
				}
			],
			"want": [
				{ "id": "b1", "amount_paise": 60000 },
				{ "id": "b2", "amount_paise": 40000 }
			],
			"left_paise": 0
		}
	]
}
```

Dates are `YYYY-MM-DD`; `want` lists only bills that take more than 0, in settlement order; ids are opaque strings compared bytewise. Both repos read this one file: Go here; the web through `npm run openapi:codegen -- --update`, which copies it at the pinned commit (plan 4 Task 1).

- [ ] **Step 1: Write the case table** with at least these cases (names verbatim): `credit covers the older bill whole and part of the next` (above); `same due date: the older bill date first` (due equal, bill dates 2026-01-05 vs 2026-01-01, credit 50000, bills 30000 each → the 01-01 bill 30000, the 01-05 bill 20000); `same due and bill date: id order` (ids `a`, `b`, credit 15000, 10000 each → a 10000, b 5000); `credit beyond every bill: the rest on account` (credit 500000, bills 100000 + 80000 → left 320000); `no credit takes nothing` (credit 0 → want `[]`, left 0); `negative credit takes nothing` (credit -5 → want `[]`, left 0); `a bill owing nothing is skipped` (outstanding 0 and -100 skipped); `no bills` (credit 1000 → left 1000).

- [ ] **Step 2: Write the failing test**

```go
func TestOldestFirst_SharedCases(t *testing.T) // reads testdata/oldest_first_cases.json; for each case t.Run(c.Name): takes, left := OldestFirst(...); cmp.Diff(c.Want, takes) == ""; left == c.LeftPaise; also sum(takes)+left == max(credit,0) when credit >= 0
func TestOldestFirst_DoesNotReorderTheCallersSlice(t *testing.T) // input slice order unchanged after the call
func TestLineError_UnwrapsAndNamesTheLine(t *testing.T) // errors.Is(&LineError{2,"amount_paise",errX}, errX); Error() contains "applications[2].amount_paise"
```

- [ ] **Step 3: Run:** `go test ./internal/common/settlement/...` → FAIL (package missing).

- [ ] **Step 4: Implement.** Copy the bills, sort with `slices.SortStableFunc` by `cmp.Or(DueOn.Compare, BillDate.Compare, strings.Compare(ID))`:

```go
left := max(creditPaise, 0)
for _, b := range sorted {
	if left == 0 { break }
	if b.OutstandingPaise <= 0 { continue }
	take := min(left, b.OutstandingPaise)
	takes = append(takes, Take{ID: b.ID, AmountPaise: take})
	left -= take
}
return takes, left // takes is a non-nil empty slice when nothing is taken
```

- [ ] **Step 5: Run** `go test ./internal/common/settlement/... && go test -run "^Test(Arch|Meta)_" ./internal/architecture/...` → PASS (the leaf is classified and pure).

- [ ] **Step 6: Commit** `feat(settlement): the oldest-first rule and the apply-credit refusal vocabulary, with the case table both repos read`.

---

### Task 2: Schema: `purchase.credit_applications` and the stored settlement columns

**Files:**

- Create: `migrations/20261215000001_purchase_credit_applications.sql`, `migrations/20261215000002_purchase_credit_applications_kept.sql`
- Modify: the `pg.TablePrivilegeExceptions` source in `internal/common/pg` and `internal/common/pg/migrations_test.go` (`wantTableExceptions` gains `"purchase.credit_applications": {"SELECT", "INSERT"}`); `internal/architecture/testdata/released_migrations.txt` if the migration-order gate asks
- Modify: `internal/purchase/adapters/sql/payments.sql` (drop `allocations` from every statement, delete `UpdateSupplierPaymentAllocations`); regenerate `adapters/db` (later tasks add queries)
- Test: `internal/common/pg/purchase_credit_applications_migration_integration_test.go`

**Interfaces:**

- Produces (tables later tasks read and write):
  - `purchase.credit_applications (id uuid, tenant_id uuid, party_id uuid NOT NULL REFERENCES purchase.suppliers(id), source_kind text CHECK IN ('payment','opening','debit_note'), source_id uuid, target_kind text CHECK IN ('bill','opening'), target_id uuid, amount_paise bigint CHECK > 0, reverses_id uuid NULL, reason text NOT NULL DEFAULT '' CHECK length(reason) <= 500, applied_on date, created_at timestamptz, created_by_membership_id uuid NULL, operator_person_id uuid NULL)`; PK `id` (the purchase module's convention: every purchase table keys on `id`; `tenant_id` NOT NULL under row security, as `purchase.supplier_payments`); `CHECK (num_nonnulls(created_by_membership_id, operator_person_id) = 1)`; `CHECK (source_id <> target_id)`; `CHECK ((reverses_id IS NULL) = (reason = ''))`; `UNIQUE (tenant_id, reverses_id)`; FK `(tenant_id, reverses_id) REFERENCES purchase.credit_applications (tenant_id, id)`.
  - Indexes `idx_purchase_credit_apps_party (tenant_id, party_id, created_at DESC, id DESC)`, `idx_purchase_credit_apps_source (tenant_id, source_id, created_at DESC, id DESC)`, `idx_purchase_credit_apps_target (tenant_id, target_id, created_at DESC, id DESC)`.
  - RLS ENABLE + FORCE; policies `_select` and `_insert` only (the purchase init loop's predicates).
  - `purchase.supplier_payments`: DROP `allocations`; ADD `cancelled_at timestamptz NULL`, `cancel_reason text NOT NULL DEFAULT '' CHECK (length(cancel_reason) <= 500)`, `cancelled_by_membership_id uuid NULL`; `CHECK ((cancelled_at IS NULL) = (cancelled_by_membership_id IS NULL) AND (cancelled_at IS NULL) = (cancel_reason = ''))`; `CHECK (cancelled_at IS NULL OR on_account_paise = amount_paise)`; partial index `idx_purchase_payments_supplier_on_account (tenant_id, supplier_id) INCLUDE (on_account_paise) WHERE on_account_paise > 0 AND cancelled_at IS NULL`.
  - `purchase.debit_notes`: ADD `unapplied_paise bigint NOT NULL DEFAULT 0 CHECK (unapplied_paise >= 0 AND unapplied_paise <= amount_paise)`; `CHECK (unapplied_paise = 0 OR (bill_id IS NULL AND status = 'issued'))`; partial index `idx_purchase_dn_supplier_unapplied (tenant_id, supplier_id) INCLUDE (unapplied_paise) WHERE unapplied_paise > 0`.
  - `purchase.opening_payables`: ADD `applied_paise bigint NOT NULL DEFAULT 0 CHECK (applied_paise >= 0)`; replace `purchase_opening_payables_adds_up_check` with `outstanding_paise = open_paise - paid_paise + applied_paise`; ADD `purchase_opening_payables_applied_check CHECK (applied_paise = 0 OR (open_paise < 0 AND outstanding_paise <= 0))`; partial index `idx_purchase_opening_payables_supplier_credit (tenant_id, supplier_id) INCLUDE (outstanding_paise) WHERE outstanding_paise < 0`.
  - `CREATE OR REPLACE FUNCTION purchase.supplier_on_account_paise(p_tenant uuid, p_supplier uuid)` (same signature, STABLE PARALLEL SAFE SECURITY INVOKER): `sum(on_account_paise)` of the supplier's payments `WHERE cancelled_at IS NULL` + `-sum(outstanding_paise)` of its opening payables `WHERE outstanding_paise < 0` + `sum(unapplied_paise)` of its debit notes `WHERE unapplied_paise > 0`; each sum through its partial index above.
  - Down: a `$guard$` block (as `20261210040001`) refusing while `purchase.credit_applications` holds rows, then reverses everything (re-adds `allocations jsonb NOT NULL DEFAULT '[]'`).
  - `_kept`: `REVOKE UPDATE, DELETE ON purchase.credit_applications FROM leadkart_app` (idempotent, a no-op without the role; the `20261210040003_opening_balances_kept.sql` shape).

- [ ] **Step 1: Write the failing integration test**

```go
func TestPurchaseCreditApplicationsMigration_AppendOnlyAndChecks(t *testing.T)
// as the app role inside a tenant tx: INSERT one application ok; UPDATE ... → permission denied (42501); DELETE → 42501;
// a second row with the same reverses_id → unique_violation (23505) on the (tenant_id, reverses_id) key;
// source_id = target_id → check_violation; reason '' with reverses_id set → check_violation; both author columns set → check_violation
func TestPurchaseCreditApplicationsMigration_OpeningAppliedAddsUp(t *testing.T)
// an opening payable open -10000: UPDATE applied_paise=4000, outstanding_paise=-6000 ok; applied_paise=4000 on open +10000 → check_violation
func TestPurchaseCreditApplicationsMigration_SupplierOnAccountReadsStoredCredit(t *testing.T)
// payment on_account 3000 + cancelled payment (on_account = amount 5000) + opening outstanding -2000 + issued bill-less note unapplied 700
// → supplier_on_account_paise == 5700
func TestPurchaseCreditApplicationsMigration_DownRefusesWithRows(t *testing.T)
```

and update `TestMigrations_TablePrivilegeExceptions` (the test owning `wantTableExceptions`).

- [ ] **Step 2: Run** `go test -tags=integration -run "TestPurchaseCreditApplicationsMigration|TablePrivilege" ./internal/common/pg/...` → FAIL.
- [ ] **Step 3: Write both migrations**, drop `allocations` from `payments.sql`, `go tool sqlc generate`. Every commit keeps `go build ./...` green: the payment adapter stops writing and reading the column (snapshot `Allocations: nil` until Task 3 deletes the field).
- [ ] **Step 4: Run** the tests above + `task test:int:compile` + arch → PASS.
- [ ] **Step 5: Commit** `feat(purchase): credit_applications table (append-only), stored credit columns, supplier_on_account_paise over them; drop payment allocations jsonb`.

---

### Task 3: Domain: the application aggregate and the credit moves of payment, bill, opening payable, debit note

**Files:**

- Create: `internal/purchase/domain/creditapplication/creditapplication.go`, `events.go`, `repository.go`, `creditapplicationtest/fake_repository.go`, `creditapplication_test.go`
- Modify: `internal/purchase/domain/payment/{payment.go,events.go,repository.go}` (+ tests), `bill/bill.go` (+ test), `openingpayable/openingpayable.go` (+ test), `debitnote/debitnote.go` (+ test); fakes in each `*test/` package

**Interfaces:**

- Consumes: `settlement.MaxApplications`.
- Produces:
  - `creditapplication`: `type ID string`; `type SourceKind string` (`SourcePayment="payment"`, `SourceOpening="opening"`, `SourceDebitNote="debit_note"`); `type TargetKind string` (`TargetBill="bill"`, `TargetOpening="opening"`); `type Line struct { TargetKind TargetKind; TargetID string; AmountPaise int64 }`; `type Author struct { MembershipID membership.ID; OperatorPersonID string }` (exactly one);
  - `type Application struct` with getters `ID, TenantID, PartyID, SourceKind, SourceID, TargetKind, TargetID, AmountPaise, ReversesID, Reason, AppliedOn, CreatedAt, Author, ReversedByID` (`ReversedByID` is rehydrated by the repository: the reversal's id or "")
  - `type NewInput struct { TenantID tenant.ID; PartyID string; SourceKind SourceKind; SourceID string; AppliedOn time.Time; Lines []Line; Author Author; Now time.Time; NewID func() ID }`
  - `func NewBatch(in NewInput) (*Batch, error)`: 1..`MaxApplications` lines, distinct `(TargetKind, TargetID)`, each amount > 0, `TargetID != SourceID`, valid kinds and UUIDs, author exactly one → else `ErrInvalid`; records `Applied`
  - `func NewReversal(of *Application, reason string, author Author, now time.Time, id ID) (*Batch, error)`: `of.ReversesID() != ""` → `ErrNotReversible`; `of.ReversedByID() != ""` → `ErrAlreadyReversed`; reason trimmed, 1..500 runes; same party, source, target, amount, `AppliedOn` = the business day the caller passes in `now`'s date; records `Reversed`
  - `func (b *Batch) Applications() []*Application`; `func (b *Batch) TotalPaise() int64`; `func (b *Batch) PullEvents() []Event`
  - Events: `Applied{ TenantID tenant.ID; PartyID, SourceKind, SourceID string; Items []AppliedItem{ ApplicationID ID; TargetKind TargetKind; TargetID string; AmountPaise int64 }; At time.Time }`; `Reversed{ TenantID; ApplicationID, ReversalID ID; PartyID string; SourceKind; SourceID string; TargetKind; TargetID string; AmountPaise int64; Reason string; At time.Time }`
  - Sentinels: `ErrInvalid`, `ErrNotFound`, `ErrExceedsCredit`, `ErrExceedsOutstanding`, `ErrNotSameParty`, `ErrTargetNotOpen`, `ErrSourceNotCredit`, `ErrAlreadyReversed`, `ErrNotReversible`, `ErrAppliedBeforeDocument`
  - `type Repository interface { Add(ctx context.Context, b *Batch) error; GetByID(ctx context.Context, tenantID tenant.ID, id ID) (*Application, error); ListLiveBySource(ctx context.Context, tenantID tenant.ID, sourceID string) ([]*Application, error) }` (live = not a reversal and not reversed; `arch-test:append-only table=purchase.credit_applications` marker on the interface; `Add` maps the `(tenant_id, reverses_id)` unique violation to `ErrAlreadyReversed`)
  - `payment.Payment`: `Allocation`, `Allocations()`, `ApplyAdvance`, `AdvanceApplied`, `ErrExceedsOnAccount`, `MaxAllocations` are deleted. `NewInput` loses `Allocations`, gains `AppliedPaise int64` (the sum of the entry's applications; `0..AmountPaise`, else `ErrInvalid`; `onAccount = AmountPaise - AppliedPaise`). New: `func (p *Payment) UseCredit(amount int64, now time.Time) error` (cancelled → `creditapplication.ErrSourceNotCredit`; `amount > onAccount` → `creditapplication.ErrExceedsCredit`); `func (p *Payment) RestoreCredit(amount int64, now time.Time) error` (`onAccount+amount > amount` → `ErrInvalid`); `func (p *Payment) Cancel(reason string, by membership.ID, now time.Time) error` (cancelled → `ErrAlreadyCancelled`; `onAccount != amount` → `ErrInvalid` "reverse its applications first"; records `Cancelled{PaymentID, TenantID, SupplierID, AmountPaise, Reason, At}`); getters `CancelledAt() *time.Time`, `CancelReason() string`, `CancelledBy() membership.ID`; `var ErrAlreadyCancelled`. `Snapshot` gains the three cancellation fields, loses `Allocations`.
  - `bill.Bill`: `func (b *Bill) ReversePayment(amount int64, now time.Time) error` (`amount <= 0 || amount > b.paid` → `ErrInvalid`; `paid -= amount; outstanding += amount`; records `PaymentReversed{BillID, TenantID, SupplierID, AmountPaise, At}`). `ReverseDebit` exists and is reused.
  - `openingpayable.OpeningPayable`: `ApplyPayment` now refuses a target that is not open (`kind == on_account` or `outstanding <= 0`) with `creditapplication.ErrTargetNotOpen` (replacing `ErrOnAccount` there; `ErrOnAccount` is deleted if nothing else uses it); `func (o *OpeningPayable) ReversePayment(amount int64, now time.Time) error` (`amount > paid` → `ErrInvalid`); `func (o *OpeningPayable) UseCredit(amount int64, now time.Time) error` (`!IsCredit()` or `outstanding >= 0` → `creditapplication.ErrSourceNotCredit`; `amount > -outstanding` → `creditapplication.ErrExceedsCredit`; `applied += amount; outstanding += amount`); `func (o *OpeningPayable) RestoreCredit(amount int64, now time.Time) error` (`amount > applied` → `ErrInvalid`); getter `AppliedPaise()`; `Snapshot.AppliedPaise`.
  - `debitnote.DebitNote`: `Issue(now)` sets `unapplied = Amount()` when `billID == ""`; `func (d *DebitNote) UseCredit(amount int64, now time.Time) error` (status not issued or bill set → `creditapplication.ErrSourceNotCredit`; `amount > unapplied` → `ErrExceedsCredit`); `func (d *DebitNote) RestoreCredit(amount int64, now time.Time) error`; getter `UnappliedPaise()`; `Snapshot.UnappliedPaise`. `DocumentDate` of a note is `CreatedAt()`.

  `domain/creditapplication` must not import `payment`, `bill`, `openingpayable` or `debitnote` (they import its sentinels). If the arch gate refuses a domain package importing a sibling's sentinels, put the sentinels in `creditapplication` and have the siblings return their own and the handler translate; choose whichever `task test:arch` accepts, and keep the codes in the refusal table identical.

- [ ] **Step 1: Write the failing tests**

```go
func TestNewBatch_Invariants(t *testing.T) // table: 0 lines, 101 lines, a target twice, amount 0, target == source, both author fields → ErrInvalid; ok batch TotalPaise == sum
func TestNewBatch_RecordsOneAppliedEvent(t *testing.T) // 3 lines → exactly one Applied with 3 Items in line order
func TestNewReversal_RefusesAReversalAndASecondReversal(t *testing.T) // of a reversal → ErrNotReversible; ReversedByID set → ErrAlreadyReversed; blank reason → ErrInvalid; ok → same party/source/target/amount, ReversesID == of.ID()
func TestPayment_NewKeepsTheRestOnAccount(t *testing.T) // amount 10000, applied 6000 → OnAccountPaise 4000; applied 10001 → ErrInvalid
func TestPayment_UseAndRestoreCredit(t *testing.T) // use 4001 of 4000 → ErrExceedsCredit; use 4000 → 0; restore 4000 → 4000; restore 1 more → ErrInvalid
func TestPayment_Cancel(t *testing.T) // on account < amount → ErrInvalid; all restored → Cancelled event, CancelledAt set; again → ErrAlreadyCancelled; UseCredit after → ErrSourceNotCredit
func TestBill_ReversePaymentRaisesOutstandingWhateverWasPaidSince(t *testing.T) // total 10000; paid 4000 (A) + 6000 (B) → outstanding 0; ReversePayment(4000) → outstanding 4000, paid 6000; ReversePayment(7000) → ErrInvalid
func TestOpeningPayable_CreditUseAndRestore(t *testing.T) // open -10000: UseCredit 4000 → outstanding -6000, applied 4000; UseCredit 6001 → ErrExceedsCredit; RestoreCredit 4000 → -10000; open +5000 UseCredit → ErrSourceNotCredit
func TestOpeningPayable_ApplyPaymentRefusesWhatIsNotOpen(t *testing.T) // on_account kind, negative bill, outstanding 0 → ErrTargetNotOpen
func TestDebitNote_UnappliedOnlyWhenIssuedWithoutBill(t *testing.T) // pending bill-less: UseCredit → ErrSourceNotCredit; Issue → UnappliedPaise == Amount(); with bill: Issue → 0, UseCredit → ErrSourceNotCredit; failed → ErrSourceNotCredit
```

- [ ] **Step 2: Run** `go test ./internal/purchase/domain/...` → FAIL.
- [ ] **Step 3: Implement** per the Interfaces block (behaviour methods only, no setters; rehydration via `UnmarshalFromDB` does not validate). Update the fakes (`creditapplicationtest.FakeRepository` keeps rows in a map and enforces the reverses_id uniqueness).
- [ ] **Step 4: Keep the build green.** In this commit: delete `apply_advance.go`, its route, `AdvanceAllocationRequest` and the two `/allocations` calls in `cmd/api/purchase_e2e_test.go` (Task 7 replaces them); `RecordPaymentCommand.Allocations` becomes `Applications []creditapplication.Line`, settled by the existing loop on the new type with `AppliedPaise = sum` and no batch yet (Task 5 replaces the loop and adds the batch; Task 7 changes the wire, which maps `AllocationDto` onto the new type meanwhile).
- [ ] **Step 5: Run** `go build ./... && go test ./internal/purchase/... && task test:arch` → PASS.
- [ ] **Step 6: Commit** `feat(purchase): credit application aggregate; payments, bills, opening payables and debit notes move credit under their own rules; payment cancellation`.

---

### Task 4: Persistence and integration events

**Files:**

- Create: `internal/purchase/adapters/sql/credit_applications.sql`, `internal/purchase/adapters/credit_application_repository_pg.go`
- Modify: `adapters/{payment_repository_pg.go,debit_note_repository_pg.go,opening_payable_repository_pg.go,bill_repository_pg.go}`, `adapters/sql/{payments.sql,opening_payables.sql,bills.sql}`; regenerate `adapters/db`
- Modify: `internal/purchase/integrationevents/{events.go,mapping.go,event.go}`; delete `AdvanceAppliedV1`; `internal/architecture/testdata/released_events.txt` (record mode); `docs/adr/0082-event-schemas-are-pinned.md` (one line under Decision: "2026-12-15: `purchase.advance_applied.v1` deleted with its golden lines; its fact is now `purchase.credit_applied.v1` (apply-credit spec 2026-12-14)")
- Test: `internal/purchase/adapters/credit_applications_integration_test.go`, `internal/purchase/integrationevents/mapping_test.go` (extend)

**Interfaces:**

- Consumes: Task 3 domain.
- Produces:
  - SQL `InsertCreditApplications :copyfrom` or a multi-row `INSERT ... SELECT FROM unnest(...)` (one statement per batch); `GetCreditApplication :one` (with `reversed_by_id` via `LEFT JOIN credit_applications r ON r.tenant_id = a.tenant_id AND r.reverses_id = a.id`); `ListLiveCreditApplicationsBySource :many` (`source_id = $ AND reverses_id IS NULL AND NOT EXISTS (reversal)` through `idx_purchase_credit_apps_source`)
  - `UpdateSupplierPayment :exec` (`on_account_paise, version, cancelled_at, cancel_reason, cancelled_by_membership_id`) replacing the allocations update; debit note `UpdateDebitNote` gains `unapplied_paise`; opening payable update gains `applied_paise`
  - `integrationevents.CreditAppliedV1{ TenantIDClaim uuid.UUID "tenant_id"; SupplierID string "supplier_id"; SourceKind string "source_kind"; SourceID string "source_id"; Items []CreditAppliedItem "items" (ApplicationID "application_id", TargetKind "target_kind", TargetID "target_id", AmountPaise "amount_paise"); OccurredAtUTC time.Time "occurred_at_utc" }`, topic `purchase.credit_applied.v1`
  - `CreditApplicationReversedV1{ tenant_id, supplier_id, application_id, reversal_id, source_kind, source_id, target_kind, target_id, amount_paise, reason, occurred_at_utc }`, topic `purchase.credit_application_reversed.v1`
  - `PaymentCancelledV1{ tenant_id, payment_id, supplier_id, amount_paise, reason, occurred_at_utc }`, topic `purchase.payment_cancelled.v1`
  - `bill.PaymentReversed` is its own fact (ADR 0083), not `purchase.bill_paid.v1`: new `BillPaymentReversedV1`, topic `purchase.bill_payment_reversed.v1{ tenant_id, bill_id, supplier_id, amount_paise, occurred_at_utc }`.

- [ ] **Step 1: Write the failing tests**

```go
func TestCreditApplicationRepo_AddReadAndLive(t *testing.T) // Add batch of 2 → GetByID round-trips every field; ListLiveBySource == both; Add reversal of #1 → ListLiveBySource == [#2], GetByID(#1).ReversedByID() == reversal id
func TestCreditApplicationRepo_SecondReversalIsAlreadyReversed(t *testing.T) // two reversals of one application → second Add errors.Is ErrAlreadyReversed, nothing written
func TestCreditApplicationRepo_AddDrainsOneOutboxRow(t *testing.T) // one batch of 3 → one purchase.credit_applied.v1 row with 3 items
func TestPaymentRepo_CancellationRoundTrips(t *testing.T)
func TestDebitNoteRepo_UnappliedRoundTrips(t *testing.T)
func TestOpeningPayableRepo_AppliedRoundTrips(t *testing.T)
func TestMapping_CreditEvents(t *testing.T) // each new domain event maps to its topic and fields; AdvanceApplied no longer exists (compile)
```

- [ ] **Step 2: Run** `go test -tags=integration -run "CreditApplicationRepo|PaymentRepo_Cancel|DebitNoteRepo_Unapplied|OpeningPayableRepo_Applied" ./internal/purchase/adapters/...` → FAIL.
- [ ] **Step 3: Implement.** The repository joins the ambient UoW tx via `pg.TxFromContext`, else opens its own; events drain in the same tx through the module's outbox writer. Then `LK_RECORD_EVENTS=1 go test -run '^TestArch_ReleasedEventSchemasAreStable$' ./internal/architecture` (the advance_applied lines are deleted by hand first: record mode refuses a removal).
- [ ] **Step 4: Run** the tests, `go test -run "^Test(Arch|Meta)_" ./internal/architecture/...`, `task sqlc:check` → PASS.
- [ ] **Step 5: Commit** `feat(purchase): persist credit applications and the credit columns; credit_applied, credit_application_reversed, payment_cancelled, bill_payment_reversed events; retire advance_applied (ADR 0082)`.

---

### Task 5: Applying credit (and recording a payment with applications)

**Files:**

- Create: `internal/purchase/app/command/credit_settlement.go`, `apply_credit.go` (+ `_test.go` each)
- Modify: `internal/purchase/app/command/record_payment.go` (+ test); delete the old `settlement` type from it; `internal/purchase/app/app.go`; the composition root that wires purchase commands
- Test: `internal/purchase/adapters/credit_applications_integration_test.go` (the race), unit tests vs fakes

**Interfaces:**

- Consumes: Tasks 1, 3, 4; `pg.TenantUnitOfWork`; the business-day clock the purchase ports use (`s.today`), passed as `Today time.Time` in commands.
- Produces:
  - `type ApplyCreditCommand struct { TenantID tenant.ID; Author creditapplication.Author; PartyID string; SourceKind creditapplication.SourceKind; SourceID string; AppliedOn time.Time /* zero = Today */; Today time.Time; Lines []creditapplication.Line }`
  - `type ApplyCreditHandler struct{...}`; `func NewApplyCreditHandler(uow pg.TenantUnitOfWork, apps creditapplication.Repository, payments payment.Repository, bills bill.Repository, openings openingpayable.Repository, notes debitnote.Repository, now func() time.Time, newID func() creditapplication.ID) ApplyCreditHandler`; `func (h ApplyCreditHandler) Handle(ctx context.Context, cmd ApplyCreditCommand) error`
  - `type creditSettlement struct { bills bill.Repository; openings openingpayable.Repository }` with `func (s creditSettlement) apply(ctx context.Context, tid tenant.ID, partyID string, fromDebitNote bool, appliedOn time.Time, lines []creditapplication.Line, now time.Time) error` (targets) and `func (s creditSettlement) reverse(ctx, tid, app *creditapplication.Application, now time.Time) error` (Task 6)
  - `RecordPaymentCommand.Allocations` → `Applications []creditapplication.Line`; the handler builds `payment.New` with `AppliedPaise = sum`, settles the targets, adds the payment, then adds one `creditapplication.Batch` (source `payment`, the new payment's id, `AppliedOn = PaidOn`, author the actor) in the same tx. Zero applications writes no batch.

  Lock order (the body the tests do not determine):

```go
// one tenant tx:
// 1. the source, row-locked by its UpdateByID: payment | opening payable | debit note.
//    Inside the mutator: party check (source supplier == cmd.PartyID, else ErrNotSameParty),
//    document date check (AppliedOn before the source's date → ErrAppliedBeforeDocument),
//    UseCredit(sum(lines)).
// 2. the targets: lines sorted by (kind rank: bill 0, opening 1, then TargetID bytewise);
//    each by its UpdateByID: supplier mismatch → LineError{i, "target_id", ErrNotSameParty};
//    not open (bill review needs_review, outstanding <= 0; opening not open) → LineError{i, "target_id", ErrTargetNotOpen};
//    AppliedOn before the target's bill_date → LineError{i, "target_id", ErrAppliedBeforeDocument};
//    amount > outstanding → LineError{i, "amount_paise", ErrExceedsOutstanding};
//    bill: ApplyDebit when the source is a debit note, else ApplyPayment; opening: ApplyPayment.
//    i is the line's index in the REQUEST, not the sorted order.
// 3. apps.Add(batch).
// A document is a source only while it holds credit and a target only while it owes, so no row is a
// source of one write and a target of another: source-first then sorted targets cannot deadlock.
```

A `bill.ErrNotFound` / `openingpayable.ErrNotFound` on a target is `LineError{i, "target_id", err}` (404 by its own code).

- [ ] **Step 1: Write the failing tests**

```go
func TestApplyCredit_PaymentToTwoBills(t *testing.T) // fakes: payment on account 10000; bills 6000 + 8000; lines 6000 + 4000 → payment on account 0, bill1 outstanding 0, bill2 4000 (paid 4000), one batch of 2 in the fake repo
func TestApplyCredit_DebitNoteCountsAsDebited(t *testing.T) // bill-less issued note 3000 → bill Debited() == 3000, Paid() == 0, note unapplied 0
func TestApplyCredit_OpeningCreditToOpeningBill(t *testing.T) // opening -5000 → opening bill +7000: 5000 → source outstanding 0, applied 5000; target outstanding 2000
func TestApplyCredit_Refusals(t *testing.T) // table, each leaves every fake unchanged and the repo empty:
//   sum > on account → ErrExceedsCredit; line 1 of another supplier → LineError{1,"target_id"} wrapping ErrNotSameParty;
//   needs_review bill → ErrTargetNotOpen; amount > outstanding → LineError{0,"amount_paise"} ErrExceedsOutstanding;
//   source supplier != PartyID → ErrNotSameParty; AppliedOn before paid_on → ErrAppliedBeforeDocument;
//   AppliedOn after Today → ErrInvalid (ports answer date_in_future); pending debit note → ErrSourceNotCredit; cancelled payment → ErrSourceNotCredit
func TestApplyCredit_LocksTargetsInSettlementOrder(t *testing.T) // recording fakes: lines [opening o1, bill b9, bill b2] → lock order b2, b9, o1
func TestRecordPayment_ApplicationsAtEntry(t *testing.T) // amount 10000, applications bill 6000 → payment on account 4000, bill paid 6000, one batch source=payment AppliedOn=PaidOn
func TestRecordPayment_NoApplicationsWritesNoBatch(t *testing.T)
// integration:
func TestApplyCredit_ConcurrentWritersOfOneSourceQueue(t *testing.T) // two txs apply 6000 each from on account 10000 → the second is queued behind the first (pgtest.RequireQueued) and refused ErrExceedsCredit; on account 4000
func TestApplyCredit_RefusalWritesNothing(t *testing.T) // a refused line 2 of 3 → no row in credit_applications, bills unchanged, no outbox row
```

- [ ] **Step 2: Run** `go test ./internal/purchase/app/command/... && go test -tags=integration -run "ApplyCredit" ./internal/purchase/adapters/...` → FAIL.
- [ ] **Step 3: Implement** per the Interfaces block.
- [ ] **Step 4: Run** the same → PASS; `task test:arch`.
- [ ] **Step 5: Commit** `feat(purchase): apply credit from a payment, an opening credit or a debit note against bills and opening bills, in one locked transaction`.

---

### Task 6: Reversal and payment cancellation

**Files:**

- Create: `internal/purchase/app/command/reverse_credit_application.go`, `cancel_payment.go` (+ tests)
- Modify: `credit_settlement.go` (`reverse`), `app/app.go`, wiring

**Interfaces:**

- Produces:
  - `type ReverseCreditApplicationCommand struct { TenantID tenant.ID; Author creditapplication.Author; ApplicationID creditapplication.ID; Reason string; Today time.Time }`; `func (h ReverseCreditApplicationHandler) Handle(ctx, cmd) (source SourceRef, err error)` where `type SourceRef struct { Kind creditapplication.SourceKind; ID string }` (the port answers the source's GET)
  - `type CancelPaymentCommand struct { TenantID tenant.ID; Actor membership.ID; PaymentID payment.ID; Reason string; Today time.Time }`; `func (h CancelPaymentHandler) Handle(ctx, cmd) error`
  - Reversal order (one tx): read the application (`GetByID`; not found → `creditapplication.ErrNotFound`); `NewReversal` (refusals above); lock the source and `RestoreCredit(amount)`; lock the target and `ReversePayment` (bill: `ReverseDebit(sourceID, amount)` when the source is a debit note) ; `apps.Add(reversal)` (the unique key turns a racing second reversal into `ErrAlreadyReversed` and rolls back).
  - Cancellation (one tx): lock the payment (`UpdateByID`): cancelled → `payment.ErrAlreadyCancelled`; `ListLiveBySource`; for each live application in target settlement order: restore the payment's credit, reverse the target, add a reversal with `reason = cmd.Reason`; then `p.Cancel(reason, actor, now)`.

- [ ] **Step 1: Write the failing tests**

```go
func TestReverseCreditApplication_PutsBothSidesBack(t *testing.T) // payment→bill 6000 then reverse → payment on account +6000, bill outstanding +6000, a reversal row with the reason, one Reversed event
func TestReverseCreditApplication_DebitNoteReversesTheDebit(t *testing.T) // bill Debited() back to 0, note unapplied restored
func TestReverseCreditApplication_Refusals(t *testing.T) // reversal of a reversal → ErrNotReversible; second reversal → ErrAlreadyReversed; blank reason → ErrInvalid; unknown id → ErrNotFound
func TestCancelPayment_ReversesOnlyLiveApplications(t *testing.T) // payment applied to b1 3000, b2 2000, b1's undone → cancel writes ONE reversal (b2), payment cancelled, on account == amount
func TestCancelPayment_Twice(t *testing.T) // → payment.ErrAlreadyCancelled, nothing written
// integration:
func TestReverseCreditApplication_RacingReversalsWriteOne(t *testing.T) // two concurrent reversals of one application → one succeeds, the other ErrAlreadyReversed; bill outstanding raised once
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(purchase): undo a credit application by a reversing entry; cancel a supplier payment by reversing its live applications`.

---

### Task 7: HTTP and the contract

**Files:**

- Create: `internal/purchase/ports/credit_applications_http.go`
- Modify: `ports/payments_http.go` (routes, `recordPayment` takes `applications`, new cancellation route), `ports/dto.go`, `ports/convert.go`, `ports/refusals.go`, `ports/errcodes.go` if a generic code is new, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` (one dated section: the new routes, the retired `/allocations`, `allocations` → `applications` on the payment body and DTO, the new codes)
- No change to `internal/architecture/url_api_arch_test.go`: the new routes are plural sub-resources (`/reversals`, `/cancellations`), so `TestArch_RoutesUsePluralNouns` passes unchanged (gates never weaken; its `irregular` map does not grow)
- Test: `internal/purchase/ports/credit_applications_http_test.go`, `cmd/api/purchase_credit_e2e_test.go`; update `cmd/api/purchase_e2e_test.go`

**Interfaces:**

- Produces (the web consumes these in plan 4):
  - `POST /api/v1/purchase/payments` body `PaymentRequest{ supplier_id, amount_paise, method, reference?, paid_on, applications: [ApplicationLineDto{ target_kind: "bill"|"opening", target_id, amount_paise }] }` → `201 {id, number, warnings?}`
  - `POST /api/v1/purchase/credit-applications` body `CreditApplicationRequest{ party_id, source_kind, source_id, applied_on?, applications: [ApplicationLineDto] }` → `200` the source's GET body (`PaymentDto` | `OpeningPayableDto` | `DebitNoteDto`, by `source_kind`; the read gate is `purchase.payments.read` for a payment and the existing read permission of the other two)
  - `POST /api/v1/purchase/credit-applications/{applicationId}/reversals` body `{reason}` → `200` the source
  - `POST /api/v1/purchase/payments/{paymentId}/cancellations` body `{reason}` → `200` `PaymentDto`
  - `DELETE`: none. `POST /api/v1/purchase/payments/{paymentId}/allocations` is gone (already removed in Task 3; the spec loses it here).
  - `PaymentDto` loses `allocations`, gains `cancelled_at` (nullable date-time), `cancel_reason`, `applied_paise` (amount − on account). `DebitNoteDto` gains `unapplied_paise`; `OpeningPayableDto` gains `applied_paise`.
  - Refusal table rows: `creditapplication.ErrExceedsCredit` 409 `exceeds_credit`; `ErrExceedsOutstanding`, `bill.ErrExceedsOutstanding`, `openingpayable.ErrExceedsOutstanding` 409 `exceeds_outstanding`; `ErrNotSameParty` 422 `not_same_party`; `ErrTargetNotOpen`, `bill.ErrNeedsReview` (in an application) 409 `target_not_open`; `ErrSourceNotCredit` 409; `ErrAlreadyReversed` 409; `ErrNotReversible` 409 `reversal_not_reversible`; `ErrAppliedBeforeDocument` 422; `payment.ErrAlreadyCancelled` 409 `already_cancelled`; `creditapplication.ErrNotFound` 404 `credit_application_not_found`; `creditapplication.ErrInvalid` 422 `invalid_credit_application`. A `*settlement.LineError` answers its wrapped error's status and code plus `errors["applications[i].<field>"] = [code]` (the purchase problem writer's field-errors form).

- [ ] **Step 1: Write the failing tests**

```go
func TestPurchaseHTTP_CreditRoutesNeedPaymentsRecord(t *testing.T) // permVerifier with purchase.payments.read only → 403 on the three POSTs
func TestPurchaseHTTP_LineRefusalNamesTheLine(t *testing.T) // fake handler returns &settlement.LineError{1,"amount_paise",bill.ErrExceedsOutstanding} → 409, error "exceeds_outstanding", errors["applications[1].amount_paise"] == ["exceeds_outstanding"]
func TestPurchaseHTTP_ApplyAnswersTheSourceAsItsGet(t *testing.T) // body bytes == GET /payments/{id} bytes; a writer without payments.read → 204
// cmd/api e2e (integration):
func TestE2E_PurchaseCreditApplications_PaymentOnAccountThenApplyThenUndo(t *testing.T) // POST /payments with 1 application, rest on account; POST /credit-applications oldest bill; GET /payables shows outstanding; POST reversal; on account restored
func TestE2E_PurchaseCreditApplications_ImportedOpeningCreditAndBilllessDebitNote(t *testing.T) // both as sources against an opening bill
func TestE2E_PurchaseCreditApplications_ReplayWritesOnce(t *testing.T) // same X-Command-Id twice → second answer X-Idempotent-Replay: true, one application row
func TestE2E_PurchasePaymentCancellation(t *testing.T) // cancel → bills owed again, payment cancelled_at set, supplier balance on account excludes it; second → 409 already_cancelled
func TestE2E_PurchaseAllocationsRouteIsGone(t *testing.T) // POST /payments/{id}/allocations → 404 or 405
```

Update `TestE2E_*` in `cmd/api/purchase_e2e_test.go` that used `/allocations` or `allocations` to the new shapes.

- [ ] **Step 2: Run** `go test ./internal/purchase/ports/... && go test -tags=integration -run "E2E_Purchase" ./cmd/api/...` → FAIL.
- [ ] **Step 3: Implement** the routes (`record := authn.RequirePermission(..., p.Record)`), DTO conversion, openapi operations (every route, request and response schema, every refusal code in the problem enum where the spec lists closed codes), `docs/BFF_API_CHANGES.md`.
- [ ] **Step 4: Run** the tests + `task test:arch` (`TestArch_RouteHasSpecOperation`) + `go test -run TestWriteAudit ./cmd/api/...` + `task ci:openapi` → PASS.
- [ ] **Step 5: Commit** `feat(purchase): credit application, reversal and payment cancellation routes; payments take applications`.

---

### Task 8: Reads: applications list, supplier credits, payments with cancellation

**Files:**

- Create: `internal/purchase/app/query/credit_applications.go`, `supplier_credits.go` (+ tests); `internal/purchase/adapters/credit_applications_explain_integration_test.go`
- Modify: `adapters/sql/credit_applications.sql`, `adapters/sql/payments.sql` (list rows carry `cancelled_at`), `adapters/readers_pg.go` (or the reader file that serves `query` ports), `app/query/queries.go`, `ports/credit_applications_http.go`, `ports/suppliers_http.go`, `ports/dto.go`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Produces:
  - `GET /api/v1/purchase/credit-applications?party_id=&source_id=&target_id=&cursor=&limit=` (exactly one of the three filters, else 400 `invalid_filter`) → `{items: [CreditApplicationDto], next_cursor}` newest first, keyset `(created_at, id) DESC`. `CreditApplicationDto{ id, party_id, source_kind, source_id, source_number, target_kind, target_id, target_number, amount_paise, applied_on, reverses_id?, reversed_by_id?, reason, created_at, created_by_membership_id?, created_by_support: bool }` (`source_number` / `target_number`: `PAY-0001`, the bill's `invoice_no`, the opening's number, `DN-0001`; read per page row by primary key)
  - `GET /api/v1/purchase/suppliers/{supplierId}/credits` → `SupplierCreditsDto{ credit_to_apply_paise, credits: [{ source_kind, source_id, number, date, available_paise }] }`: the supplier's payments with on account > 0 and not cancelled, opening payables with outstanding < 0, bill-less issued notes with unapplied > 0; oldest date first; `credit_to_apply_paise == purchase.supplier_on_account_paise(...)`; each arm through its partial index
  - SQL: `ListCreditApplicationsByParty`, `ListCreditApplicationsBySource`, `ListCreditApplicationsByTarget` (three statements, each on its own index; no catch-all OR, so one plan each), `ListSupplierCredits`
  - Query handlers `ListCreditApplications`, `GetSupplierCredits` in `app/query`

- [ ] **Step 1: Write the failing tests**

```go
func TestListCreditApplications_ExactlyOneFilter(t *testing.T) // none or two → query.ErrInvalidFilter
func TestSupplierCredits_SumsEveryKindOfCredit(t *testing.T) // integration: on account 3000, opening -2000, note unapplied 700, a cancelled payment → credits 3 rows, credit_to_apply 5700
func TestCreditApplicationLists_UseTheirIndexUnderCustomAndGenericPlans(t *testing.T)
// 5 companies × 6,000 applications over 200 suppliers, a reversal on every 10th; GiveBack; each statement custom + generic drives
// idx_purchase_credit_apps_{party,source,target}; the per-row number reads RequireProbes on the payment / bill / opening / note primary keys; no Seq Scan
func TestSupplierCredits_ReadsThePartialIndexes(t *testing.T) // custom + generic: idx_purchase_payments_supplier_on_account, idx_purchase_opening_payables_supplier_credit, idx_purchase_dn_supplier_unapplied
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement**, openapi + BFF notes. **Step 4: Run** → PASS (`go test -tags=integration -run "CreditApplicationLists|SupplierCredits" ./internal/purchase/adapters/...`).
- [ ] **Step 5: Commit** `feat(purchase): credit application lists, a supplier's credits to apply, cancelled payments in the reads`.

---

### Task 9: Heavy verification

- [ ] **Step 1:** `gofmt -l .` → empty; `go build ./... ; echo BUILD=$?` and `go build -tags=integration ./... ; echo BUILDINT=$?` → 0.
- [ ] **Step 2:** `GOLANGCI_LINT_CACHE=$(mktemp -d) task lint` → 0 issues (a private cache: parallel agents must not share one).
- [ ] **Step 3:** `task ci` (vet, fmt:check, lint, unit, arch, integration compile, bootstrap seed, vuln, build) → every step 0.
- [ ] **Step 4:** `task sqlc:check` and `task ci:openapi` → clean.
- [ ] **Step 5:** full integration `go test -shuffle=on -tags=integration -timeout=15m -p 1 ./... > int.log 2>&1; echo EXIT=$?` (background, read `EXIT=` and `grep -- "--- FAIL"` only) → `EXIT=0`.
- [ ] **Step 6:** `task ci:migrations` → the stack migrates up from empty.
- [ ] **Step 7:** Fix wave for any red (fix production, never a gate), re-run the failing gate, then commit `chore(purchase): apply-credit purchase verified` only if files changed, with the read numbers (BUILD, ARCH, EXIT, ok/fail counts) in the body.

# Apply credit 3: "Apply oldest first for every party" on an import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** For one committed opening-balances import, Go proposes per party the import's credits set oldest first against the same import's opening bills of that party (a preview with totals, per-party lines and a fingerprint of the state it read), and a confirmation writes them as ordinary credit applications, one transaction per party, skipping and listing any party that moved since the preview; for customers (Orders) and suppliers (Purchase) alike.

**Architecture:** The proposal and the fingerprint are pure functions in the kernel leaf `internal/common/settlement` (plan 1), so both modules propose identically. Each module reads its import's parties from its own opening table (new `(tenant_id, import_id)` index), answers the preview from an unlocked read, and on commit re-reads each party under the locks its ordinary application write takes (plans 1 and 2), compares the party's digest with the one the fingerprint carries, and writes the party's batches through its existing application repository. Nothing crosses modules: each module applies only its own import.

**Tech Stack:** Go 1.26, sqlc + pgx/v5, goose, testcontainers.

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-14-apply-credit-design.md`, section "Cut-over of imported credits" (owner decision 2026-12-14) and "Oldest first".

**Repo:** `leadkart-go` (branch `feat/apply-credit-3-import-apply`, off the merged plans 1 and 2).

**Depends on:** plan 1 (`settlement`, purchase `creditapplication`, `creditSettlement`, opening payable `UseCredit`), plan 2 (orders `creditapplication`, `Ledger`, `CheckLines`).

## Global Constraints

- Routes: `GET /api/v1/{orders|purchase}/imports/{importId}/credit-application-proposals` and `POST /api/v1/{orders|purchase}/imports/{importId}/credit-applications` body `{fingerprint}`.
- Permissions: preview `orders.payments.read` / `purchase.payments.read`; commit `orders.payments.record` / `purchase.payments.record`. The author is the confirmer: a member, or the operator's person inside an impersonation session (`authn.ImportCaller` → `bulkimport.Actor` → `creditapplication.Author`, ADR 0076/0080).
- What is proposed: per party of the import, its credits = the import's openings of that party with `outstanding_paise < 0` (kinds `on_account`, or a negative `bill` / `difference`), ordered by `(bill_date, id)`; its bills = the import's openings of that party, kinds `bill` / `difference`, `outstanding_paise >= 1`, settled by `settlement.OldestFirst`. LeadKart invoices and purchase bills are never targets here; credits of other imports are never sources.
- Each credit is one application batch (source `opening`, the credit's id; `applied_on` = the later of the credit's and its latest target's `bill_date`, so `applied_before_document` cannot fire).
- Preview answer: `{ fingerprint, totals: { parties, credits, bills_settled, amount_paise, credit_left_paise }, parties: [ { party_id, party_name, amount_paise, credit_left_paise, lines: [ { source_id, source_number, target_id, target_number, target_due_on, amount_paise } ] } ] }`; only parties with at least one line are listed; `totals.parties` counts them; `credit_left_paise` is the import's credit that stays on account after the proposal (all parties, including those with no line).
- Commit answer `200 { applied_parties, applications, amount_paise, skipped: [ { party_id, party_name, reason: "changed" | "failed" } ] }`. One transaction per party: a party whose digest differs from the fingerprint's (credits or bills moved, a party new since the preview) is skipped and listed, never half-applied. A preview with no line: commit `409 nothing_to_apply` (the preview itself answers 200 with empty parties and the web hides the action). Malformed fingerprint: `400 invalid_fingerprint`. Unknown import (no opening of it in the company): `404 import_not_found`.
- Idempotent on `X-Command-Id` (the middleware's): a replay answers the stored 200.
- Fingerprint format (`settlement.Fingerprint`): `"v1." + base64url(no padding)` of the concatenation, sorted by party id bytes, of `16 bytes party uuid ‖ first 8 bytes of sha256(party state)`; party state = the canonical string `party_id` then, for each credit in `(bill_date, id)` order, `c|id|outstanding|bill_date`, then for each bill in oldest-first order `b|id|outstanding|due_on|bill_date`, `\n`-joined. Bounded by the request body limit (1 MiB: about 40,000 parties).
- Plan gates for the two new read statements (custom + generic, realistic tails: 5 companies, 3 imports each, 600 customers / 300 suppliers per import, `GiveBack`).
- Migrations from `20261215020001`. Commits, verify-green, openapi, BFF change log as in plans 1 and 2.

## Review Focus

1. **Someone records a receipt against one of the import's bills between preview and confirm.** That party is skipped and listed; every other party is applied; the person can preview again and the moved party is proposed afresh. Test: Task 3 `TestApplyImportCredits_MovedPartyIsSkipped`.
2. **The confirm is pressed twice (double click, lost answer).** Same `X-Command-Id` replays; a second command id finds every credit applied or the parties moved: `nothing_to_apply` or all skipped, never a second application. Test: Task 3 `TestApplyImportCredits_SecondConfirmAppliesNothing`.
3. **A party with several credits and several bills, one bill fully covered by the older credit.** Credits spend oldest first, each continuing where the previous stopped; the batch per credit holds only its own lines. Test: Task 1 `TestProposeParty_SeveralCredits`.
4. **One party's write fails (a deadlock retry exhausted, a constraint).** That party rolls back alone and is reported as skipped with reason `failed`; the rest stand. Test: Task 3 `TestApplyImportCredits_OnePartyFailsAlone`.
5. **A credit whose party has no open bill in the import.** Never proposed; counted in `credit_left_paise`; the import keeps it on account (the web offers "Apply credit" on that party). Test: Task 2 `TestImportCreditPreview_CreditWithoutBillsStaysLeft`.

---

## File Structure

| Path                                                                                                                                                                                              | Responsibility                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `internal/common/settlement/{propose.go,fingerprint.go}` + tests                                                                                                                                  | `ProposeParty`, `PartyDigest`, `Fingerprint`, `ParseFingerprint` |
| `migrations/20261215020001_opening_import_indexes.sql`                                                                                                                                            | `(tenant_id, import_id)` on both opening tables                  |
| `internal/orders/adapters/sql/import_credits.sql`, `adapters/import_credits_pg.go`, `app/query/import_credit_preview.go`, `app/command/apply_import_credits.go`, `ports/import_credits_http.go`   | Orders side                                                      |
| `internal/purchase/adapters/sql/import_credits.sql`, `adapters/import_credits_pg.go`, `app/query/import_credit_preview.go`, `app/command/apply_import_credits.go`, `ports/import_credits_http.go` | Purchase side                                                    |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`                                                                                                                                                     | Contract                                                         |

---

### Task 1: The proposal and the fingerprint (kernel leaf)

**Files:** Create `internal/common/settlement/propose.go`, `fingerprint.go`, `propose_test.go`, `fingerprint_test.go`.

**Interfaces:**

- Consumes: `OldestFirst`, `OpenBill`, `Take` (plan 1).
- Produces:
  - `type Credit struct { ID string; BillDate time.Time; CreditPaise int64 }` (`CreditPaise > 0`)
  - `type PartyState struct { PartyID string; Credits []Credit; Bills []OpenBill }`
  - `type ProposedLine struct { SourceID, TargetID string; AmountPaise int64 }`
  - `func ProposeParty(s PartyState) (lines []ProposedLine, creditLeftPaise int64)`
  - `func PartyDigest(s PartyState) [8]byte`
  - `func Fingerprint(parties []PartyState) string`; `func ParseFingerprint(fp string) (map[string][8]byte, error)` (`ErrInvalidFingerprint` on a wrong prefix, bad base64 or a length not a multiple of 24)
  - The multi-credit body (the tests do not fix it):

```go
remaining := clone(s.Bills) // outstanding is spent as credits take it
for _, c := range sortedByBillDateThenID(s.Credits) {
	takes, left := OldestFirst(c.CreditPaise, remaining)
	for _, t := range takes {
		lines = append(lines, ProposedLine{SourceID: c.ID, TargetID: t.ID, AmountPaise: t.AmountPaise})
		spend(remaining, t.ID, t.AmountPaise)
	}
	creditLeftPaise += left
}
```

- [ ] **Step 1: Write the failing tests**

```go
func TestProposeParty_OneCreditTwoBills(t *testing.T) // credit 1000, bills 600 (older) + 800 → lines 600, 400; left 0
func TestProposeParty_SeveralCredits(t *testing.T) // credits c1 (2026-01-01) 500, c2 (2026-02-01) 900; bills b1 600, b2 700 → c1→b1 500, c2→b1 100, c2→b2 700, left 100
func TestProposeParty_NoBills(t *testing.T) // left == sum of credits, no lines
func TestPartyDigest_ChangesWithAnyAmountOrDate(t *testing.T)
func TestFingerprint_RoundTripsAndIsOrderIndependent(t *testing.T) // parties given in any order → same string; Parse → map of every party's digest
func TestParseFingerprint_Rejects(t *testing.T) // "", "v2.x", "v1.!!", 23 bytes → ErrInvalidFingerprint
```

- [ ] **Step 2: Run** `go test ./internal/common/settlement/...` → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS (+ `TestArch_KernelLeavesArePure`).
- [ ] **Step 5: Commit** `feat(settlement): propose a party's import credits oldest first; fingerprint the state read`.

---

### Task 2: Orders preview

**Files:**

- Create: `migrations/20261215020001_opening_import_indexes.sql` (`idx_orders_opening_receivables_import ON orders.opening_receivables (tenant_id, import_id)` and `idx_purchase_opening_payables_import ON purchase.opening_payables (tenant_id, import_id)`), `internal/orders/adapters/sql/import_credits.sql`, `adapters/import_credits_pg.go`, `app/query/import_credit_preview.go`, `ports/import_credits_http.go` (preview route), tests incl. `adapters/import_credits_explain_integration_test.go`
- Modify: `app/query/queries.go`, `app/app.go`, `ports/http.go`, a read sub-resource`), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Produces:
  - SQL `ImportCreditDocuments :many`: the import's openings joined to their receivable rows: `customer_lead_id, document_id, kind, number, bill_date, due_on, outstanding_paise` `WHERE o.tenant_id = $ AND o.import_id = $ AND (r.outstanding_paise < 0 OR (o.kind <> 'on_account' AND r.outstanding_paise >= 1))` ordered by `customer_lead_id, document_id` (through `idx_orders_opening_receivables_import`, then the receivables primary key per row: `RequireProbes`)
  - `type ImportPartyStatesReader interface { ImportPartyStates(ctx context.Context, tid tenant.ID, importID string) ([]settlement.PartyState, map[string]DocumentLabel, error) }` with `type DocumentLabel struct { Number string; DueOn time.Time }` (in `app/query`, the adapter implements it)
  - `type ImportCreditPreviewQuery struct { TenantID tenant.ID; ImportID string; LeadIDs []string; RestrictLeads bool }`; `type ImportCreditPreview struct { Fingerprint string; Totals PreviewTotals; Parties []PreviewParty }` (shapes of the Global Constraints' JSON); handler `ImportCreditPreviewHandler.Handle(ctx, q) (ImportCreditPreview, error)`; party names through the customer-name reader the receivables list uses. A caller with a lead scope sees only its parties (and the fingerprint covers only them: the commit by that caller writes only them).
  - `import_not_found` when the import has no opening in the company.

- [ ] **Step 1: Write the failing tests**

```go
func TestImportCreditPreview_ProposesPerParty(t *testing.T) // fake reader: 2 parties → totals {parties 2, credits 3, bills_settled 3, amount, credit_left}; lines carry numbers and due dates
func TestImportCreditPreview_CreditWithoutBillsStaysLeft(t *testing.T) // party with credit only → not listed, its credit in credit_left_paise
func TestImportCreditPreview_UnknownImport(t *testing.T) // → ErrImportNotFound
// integration:
func TestImportCreditDocuments_ReadsOnlyThisImport(t *testing.T) // another import's credit and a LeadKart invoice of the same customer are not read
func TestImportCreditDocuments_UsesTheImportIndexUnderCustomAndGenericPlans(t *testing.T)
func TestE2E_OrdersImportCreditPreview(t *testing.T) // import open bills via /opening-receivables/bulk (one customer: on-account -1000, bills 600, 800) → GET preview: lines 600 and 400
```

- [ ] **Step 2-4:** FAIL → implement (+ openapi `ImportCreditPreviewDto`, BFF notes) → PASS; `task test:arch`.
- [ ] **Step 5: Commit** `feat(orders): preview an import's credits applied oldest first per customer`.

---

### Task 3: Orders commit

**Files:** Create `internal/orders/app/command/apply_import_credits.go` (+ test); modify `ports/import_credits_http.go`, `app/app.go`, wiring, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`; `cmd/api/orders_import_credits_e2e_test.go`.

**Interfaces:**

- Consumes: `settlement.ParseFingerprint`, `ProposeParty`, `PartyDigest`; plan 2's `creditapplication.Ledger`, `CheckLines`, `NewBatch`, `Repository.Add`; the reader of Task 2.
- Produces:
  - `type ApplyImportCreditsCommand struct { TenantID tenant.ID; ImportID string; Fingerprint string; Author creditapplication.Author; LeadIDs []string; RestrictLeads bool }`
  - `type ApplyImportCreditsResult struct { AppliedParties, Applications int; AmountPaise int64; Skipped []SkippedParty{ PartyID, Reason string /* "changed" | "failed" */ } }`
  - `func (h ApplyImportCreditsHandler) Handle(ctx context.Context, cmd ApplyImportCreditsCommand) (ApplyImportCreditsResult, error)`
  - Flow: parse (→ `ErrInvalidFingerprint`); read the party states unlocked; no party proposes a line → `ErrNothingToApply`; for each party with a digest in the fingerprint (sorted by party id): `uow.WithinTx(TxScopeTenant)`: `ledger.LockBalances(every credit and bill ref of the party)`, rebuild the `PartyState` from the locked balances, digest ≠ the fingerprint's → skip `changed` (rollback, nothing written); else `ProposeParty`, one `NewBatch` per credit (`CheckLines` as a guard), `apps.Add`. A party in the current read but not in the fingerprint is skipped `changed`. An error inside a party's tx other than a refusal is logged and the party skipped `failed`; a context cancellation stops the loop and answers what was done.
  - Route `POST /api/v1/orders/imports/{importId}/credit-applications` → 200 the result; `ErrNothingToApply` 409 `nothing_to_apply`; `ErrInvalidFingerprint` 400 `invalid_fingerprint`.

- [ ] **Step 1: Write the failing tests**

```go
func TestApplyImportCredits_AppliesEveryParty(t *testing.T) // fakes: 2 parties → 2 committed txs, batches per credit, totals
func TestApplyImportCredits_MovedPartyIsSkipped(t *testing.T) // party B's bill outstanding changed after the preview → B skipped "changed", A applied
func TestApplyImportCredits_OnePartyFailsAlone(t *testing.T) // fake repo errors on party A → A "failed", B applied
func TestApplyImportCredits_NothingToApply(t *testing.T)
// integration / e2e:
func TestApplyImportCredits_SecondConfirmAppliesNothing(t *testing.T) // commit, then commit again with the same fingerprint and a new command id → every party skipped "changed" or nothing_to_apply; one set of rows
func TestE2E_OrdersImportCredits_PreviewThenCommit(t *testing.T) // receivables list after: the 600 bill gone, the 800 at 400; each application authored by the confirmer
func TestE2E_OrdersImportCredits_ReplayWritesOnce(t *testing.T)
func TestE2E_OrdersImportCredits_OperatorAuthor(t *testing.T) // an impersonation session commits → operator_person_id set, membership NULL
```

- [ ] **Step 2-4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(orders): apply an import's credits oldest first for every customer, one transaction per customer`.

---

### Task 4: Purchase preview and commit

**Files:** Create the purchase files of the File Structure (+ tests, `adapters/import_credits_explain_integration_test.go`, `cmd/api/purchase_import_credits_e2e_test.go`); modify `ports/http.go` (or `payments_http.go`), `app/app.go`, wiring, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`.

**Interfaces:**

- Consumes: Task 1; plan 1's `creditSettlement.apply`, `openingpayable.UseCredit`, `creditapplication.NewBatch`, `Repository.Add`.
- Produces: the same query, command and result types as Tasks 2-3 under `internal/purchase/app/{query,command}` (supplier for party; names joined from `purchase.suppliers`); SQL `ImportCreditDocuments` over `purchase.opening_payables` alone (its outstanding is stored on the row) through `idx_purchase_opening_payables_import`; per-party tx: lock every opening of the party in the proposal by id order (`openings.UpdateByID` sequence sorted by id: sources and targets are all opening payables), rebuild the state from the locked rows, compare digests, then per credit `UseCredit(sum)` on the source and `ApplyPayment` on each target (the rows already locked), `apps.Add`. Routes `GET/POST /api/v1/purchase/imports/{importId}/credit-applications[/preview]`.

- [ ] **Step 1: Write the failing tests** (the purchase twins of every Task 2 and 3 test, names with `Purchase`), plus

```go
func TestPurchaseImportCredits_LocksOpeningsInIDOrder(t *testing.T) // recording fake: lock order is ascending id whatever their role
```

- [ ] **Step 2-4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(purchase): preview and apply an import's supplier credits oldest first, one transaction per supplier`.

---

### Task 5: Heavy verification

- [ ] Plan 1 Task 9's steps verbatim on this branch, plus `go test -run TestOldestFirst_SharedCases ./internal/common/settlement/...` unchanged and green. Fix wave; commit `chore(imports): apply-credit import action verified` with the read numbers if anything changed.

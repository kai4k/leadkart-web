# Wave 1 sales rules: Go Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Credit sales confirm without a token under the net credit gate (advance mode none / any amount / percent / fixed, a dispatch gate); Go says which business-rule switches are live and proves it; an order knows whether its stock is held and refuses to pack or invoice when it is not; consignment notes carry the e-way bill and Dispatch gates high-value goods by `eway.enforcement`; invoices and credit notes carry a manual IRN under `einvoice.mode = manual_irn`; schemes give free units that are reserved, shipped and shown at zero value.

**Architecture:** Each feature stays inside the module that owns its data, and modules meet only by events (ADR 0086). Orders decides the advance and the dispatch gate (it owns orders, tokens and receivables); Inventory decides each reservation request once in its `stock_requests` ledger and answers held or short; Dispatch owns the e-way bill and gates the dispatch press from its own policy replica and the invoice value it learns from `orders.invoice_issued.v1`; Orders owns schemes and IRN records. The policy registry carries `InUse` and an architecture test keeps it honest.

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 (`go tool sqlc generate`) + pgx/v5, goose, Watermill cqrs + SQL outbox, testify + go-cmp, testcontainers (`//go:build integration`, pgtest).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w1-sales-rules-design.md` (every section; its controller's calls are settled unless the owner overrules). Roadmap: `2026-12-17-product-roadmap.md` §2 D4, D6, D10; §3 1.2, 1.3, 1.4, 1.21, 1.22, 1.23.

**Repo:** `leadkart-go`, one branch per lane in a `D:/tmp` clone (no worktrees), off `main` **after apply credit plan 2 (`feat/apply-credit-orders`) has merged**. Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md`, ADR 0070, 0074, 0082, 0083, 0086, 0087 first; invoke tdl-discipline before touching `domain/ app/ ports/ adapters/`.

**Depends on:**

- Apply credit plan 2 merged (names this plan consumes, by its task): `order.TokenRef` / `TokenKind` / `Order.TokenRef()` (T2), `MoneyLock`, `orders.invoice_issued.v1` and its `InvoiceOrderHandler` enqueue (T3), `receipt.Receipt` with `Earmark`, `receipt.Repository.GetByID`, `RecordReceiptHandler` with `OrderID` (T4, T7), `Order.Confirm(actor, now, reservationRequestID)`, `orders.orders.reservation_request_id` / `stock_release_request_id`, `OrderConfirmedV1.reservation_request_id`, Inventory's `order_reservation` / `order_release` rows and `ReturnToQuotation` (T8), `query.ChequesInHandForOrderHandler` over `OrderMoneyReader.ListChequesInHandForOrder` (T9), `Exposure.CreditToApplyPaise` and the net gate (T12), and the token-liveness rule: `command.TokenLiveReader.IsTokenLive` (`adapters.OrderMoney` over `sql/order_money.sql` `IsReceiptTokenLive` / `IsChequeTokenLive`), `ConfirmOrderHandler.requireLiveToken`, `order.ErrTokenWithdrawn` (409 `order_token_withdrawn`), `Order.MoveToken`. Verified on `feat/apply-credit-orders` head `42456d92`. If a name differs on `main`, use `main`'s and say so in the commit.
- 1.1 (invoice numbering, quick-fix lane) landed: `doc.invoice_prefix` / `doc.credit_note_prefix` read. Task 1's scan adapts either way.
- Tasks 22-26 (1.22) need roadmap 1.8 (invoice snapshot: buyer and seller blocks with GSTIN, address, pincode, state; per-line UQC) and 1.12 (`GET /api/v1/orders/invoices` list) merged.
- Task 23 needs w1-documents' `GET /api/v1/orders/credit-notes/{creditNoteId}` (its Go Task 13) on main: the credit-note IRN write answers as it.
- Task 24 needs w1-registers-exports' `tablehttp.SendFile` (its Go Task 2+) on main. Task 9 creates and writes `orders.order_batch_allocations`; w1-documents (its Task 12) only reads it, and consumes no reservation event of its own (Task 8's `inventory.order_stock_reserved.v1` is the one).

## Lanes, order, parallelism

| Lane                      | Tasks | Branch                       | Starts                                                                                                                                                        |
| ------------------------- | ----- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L0 switches               | 1     | `feat/w1-switch-liveness`    | now (after plan 2)                                                                                                                                            |
| L1 orders: credit + stock | 2-13  | `feat/w1-credit-sales-stock` | after Task 1 merges                                                                                                                                           |
| L2 dispatch: e-way bill   | 14-17 | `feat/w1-eway-bill`          | after Task 1 merges (parallel to L1)                                                                                                                          |
| L3 schemes                | 18-21 | `feat/w1-schemes`            | Tasks 18-19 parallel to L1; 20-21 after the L1 lane merges (Task 10 changes `OrderConfirmedV1` lines and the reserve; lanes merge only after their heavy run) |
| L4 e-invoice (manual IRN) | 22-26 | `feat/w1-einvoice-irn`       | after 1.8, 1.12 and the L1 lane merge (L1 Task 6 adds the first new dispatch refusal reason)                                                                  |
| Heavy run                 | 27    | each lane's branch           | last task of each lane                                                                                                                                        |

Every lane ends with Task 27's steps on its own branch. A lane that adds a dispatch refusal reason (L1 Task 6, L4 Task 25) changes both closed lists (`dispatchrequest.Reason`, `consignmentnote.FailureCode`) and the `cmd/api` proof that they are equal; L4 rebases onto L1.

## Global Constraints

- **One aggregate per transaction; modules meet by events** (ADR 0086). Each module's schema is its own database: no cross-schema read or write. Orders never reads Inventory's or Dispatch's tables; Dispatch never reads Orders'. The three existing query bridges (`HoldsExpiredStock`, `parties.Buyer`, Dispatch's `AddressFacts`) are not extended.
- **Migration versions are assigned at merge time, monotonic on main** (program-wide rule). The file names in this plan (`20261217xxxxxx_*`) are placeholders for order inside a lane; a lane rebasing onto main renumbers its unmerged migrations above main's highest version (the merge day's timestamps) and lists them in the commit message. goose runs without allow-missing, so an out-of-order merge stops the owner's dev database and the live-suite database. ADR numbers follow the same rule: this plan adds none; a lane that needs one takes the next free number at merge.
- **Locks (plan 2 R1-R5) hold.** The confirm stays O then P. The dispatch gate and the advance read are plain reads under O (no P): R3 forbids waiting for P while holding nothing but O is allowed, and a point-in-time gate needs no lock. No task adds a unique index on an `orders.orders` column `UpdateOrder` writes.
- **Events:** one per fact (ADR 0083); new optional fields only on released topics (ADR 0082), recorded with `LK_RECORD_EVENTS=1 go test -run '^TestArch_ReleasedEventSchemasAreStable$' ./internal/architecture`; every subscriber is a typed cqrs handler with a CI-stable `Handler*` constant and an `arch-test:idempotency-via-*` marker (`TestArch_SubscribersAreIdempotent`); `messaging.ReplaySafe` only with its guard and a one-line reason, and the module's `replay_safe_test.go` list changes in the same commit. A domain refusal is an answer (event or recorded outcome) and returns nil; only infrastructure faults return errors.
- **Pending is visible:** a saga wait (stock `awaiting`) reads `stalled: true` after `messaging.SagaStalled`.
- **Writes** answer per ADR 0074 through `httpanswer.Answer` (200 the resource as its GET, 204 when unreadable, 201 `{id}`); every write route has an `X-Command-Id` e2e replay; every write route is in `api/openapi.yaml` (`TestArch_RouteHasSpecOperation`, `TestWriteAudit_EveryWriteRouteIsAudited`); scope probes (`requireOrderInScope`, `query.LeadVisible`, Dispatch's `scope.go`) run before any 409/422 (ADR 0075).
- **Errors:** RFC 9457 with typed codes, per-field `errors` keys where one field is at fault. New codes, exactly: `advance_not_met` 409 (body `required_paise`, `paid_paise`), `below_advance` (422 field code on `amount_paise`, body `required_paise`), `order_stock_not_short` 409, `eway_bill_required` 409, `invoice_pending` 409, `note_closed` 409, `schemes_off` / `scheme_not_applicable` (422 field codes on `items[i].scheme_id`), `scheme_not_found` 404, `irn_already_recorded` 409, `irn_does_not_match` 422 (per field: `irn`, `signed_qr`), `einvoice_off` 409, `irn_not_required` 409 (a B2C document). Dispatch refusal reasons `payment_gate_not_met`, `einvoice_pending`. Reused, not new: `order_stock_not_held` (today a dispatch refusal reason and failure code; now also the 409 of pack and invoice), `order_token_withdrawn` (plan 2's confirm refusal), `version_conflict` (the existing optimistic-version 409, for schemes).
- **Never delete business records** (ADR 0071, 0073): schemes deactivate; IRN rows are replaced by a new row with a reason; EWB fields are replaced in place on the note (a transport detail, not a document of ours; the edge audit keeps the history).
- **Plan-gate canon** for every new list or read statement: planned beside `pgtest.SeedTail` with `pgtest.ShippedStatement(...).Plan` and `.GenericPlan`, exact index sets, `sharedPG.GiveBack`, `pgtest.UniqueKeysWith(...).RequireProbes` for key reads; no Seq Scan or Sort over multi-page sets; no whole-history read per page; gates own their statistics; no hints, `enable_*` or statistics-only fixes; fixtures build only reachable states.
- **Lists before 3.1:** keyset `(created_at DESC, id DESC)`, `page_size` (never `limit`), opaque `cursor`; filters are single-valued catch-all arms read custom (`JoinTxPgxTenantCustomPlans`). Name the sorts 3.1 must add in the openapi description: orders (placed, grand total, customer name), schemes (name, valid from, product), consignment notes (created, e-way value, expected delivery), invoices e-invoice worklist (issued).
- **Switch liveness:** the first commit that reads a policy key (an adapter, a replica getter, a read model or a handler) adds the `// policy-reads: <key>` marker beside the read and sets that key's `InUse`; every commit keeps Task 1's architecture test green. The flips are placed as: Task 4 `payment.advance_mode`, `payment.advance_value`; Task 5 `payment.dispatch_gate`, `payment.cheque_in_hand_meets_gate`; Task 15 `eway.enforcement`; Task 19 `pricing.scheme_enabled`; Task 20 `pricing.scheme_valuation`; Task 23 `einvoice.mode`.
- **Money** is int64 paise; GST by the injected `gsttax.Sales` rule; dates by `expiry.BusinessDay` at the company offset.
- **Contract drift:** each task edits `api/openapi.yaml` and `docs/BFF_API_CHANGES.md` for what it adds; a removed `mux.Handle` removes its path and schemas.
- **Commands:** never `task ci:openapi` (CI runs Spectral). Use `gofmt`, `go build ./...`, `go vet ./...`, `task test:arch`, `task test:int:compile`, `go tool sqlc generate`, `task sqlc:check`, `GOLANGCI_LINT_CACHE=$(mktemp -d) task lint`, package-scoped `go test -tags=integration -run ...`.
- **Commits:** Conventional Commits, `git add <paths>` only, message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; verify-green before every commit; never `--no-verify`, amend or push (the owner pushes).

## Review Focus

1. **A credit order confirmed twice, or confirmed while its token lands.** Confirm from `quotation_approved` runs the gate under O then P; a token receipt accepted meanwhile (`AcceptTokenReceipt`, O) queues on O, finds the order `confirmed` and is refused `order_not_awaiting_token` (the money stays an advance). Tests: Task 4 `TestConfirmOrder_CreditSaleAndTokenRaceQueueOnTheOrder`, plan 2's `TestMoneyLock_ConfirmAndTokenReceiptOfOneCustomerNeverDeadlock` rerun.
2. **A late or repeated reservation answer.** An answer for an older request id (before a retry or a reopen) never moves the order; a redelivered request is answered from the ledger, never re-planned (stock that arrived meanwhile does not flip a `short` request to held). Tests: Task 8 `TestReserveOrderStock_ShortfallIsDecidedOnce`, Task 9 `TestStockAnswers_StaleRequestIsIgnored`.
3. **Pack or invoice of an order whose stock is not held burns nothing.** The refusal comes before `allocator.Allocate`; the auto-invoice subscriber acks it. Tests: Task 10 `TestInvoiceOrder_StockNotHeldTakesNoNumber`, `TestPackOrder_RefusesUntilHeld`.
4. **The e-way gate judged on a value Dispatch does not have yet, or on a stale policy.** Unknown value → `invoice_pending` in both modes; the replica stores only newer versions. Tests: Task 16 `TestRequestDispatch_ValueUnknownIsInvoicePending`, Task 15 `TestDispatchPolicyReplica_StoresOnlyNewerVersions`.
5. **Free units reserved, shipped and invoiced consistently.** `ConfirmedPerProduct`, the reserve lines and the ship plan all count `Quantity + FreeQuantity`; taxable value counts `Quantity` only. Tests: Task 20 `TestE2E_SchemeFreeUnitsAreReservedAndShipped`, `TestComputeTotals_FreeUnitsCarryNoValue`.
6. **An IRN pasted for the wrong invoice.** The QR payload's `Irn`, `DocNo` and `SellerGstin` must equal the entered IRN, the document number and the company GSTIN, else 422 `irn_does_not_match`; the same IRN on a second document is 409. Tests: Task 23 `TestRecordIRN_RefusesAQrOfAnotherInvoice`, `TestRecordIRN_SameIrnTwice`.

---

## File Structure

| Path                                                                                                                                                                                                                                                | Responsibility                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `internal/common/commercepolicy/{registry.go,policy.go,advance.go}` (+ tests)                                                                                                                                                                       | `InUse`, defaults, `AdvanceRequiredPaise`           |
| `internal/architecture/policy_keys_in_use_test.go`                                                                                                                                                                                                  | Switch liveness gate                                |
| `migrations/20261217*_orders_*.sql`, `_inventory_*.sql`, `_dispatch_*.sql` (each task names its own)                                                                                                                                                | Schema                                              |
| `internal/orders/domain/order/{order.go,advance.go,stock.go,events.go}`                                                                                                                                                                             | Advance, stock state, retry                         |
| `internal/orders/app/command/{order_commands.go,advance.go,dispatch_saga.go,stock_answers.go,retry_reservation.go,invoice_commands.go}`                                                                                                             | Confirm, gates, stock answers                       |
| `internal/orders/ports/subscribers/stock_answers.go`, `internal/orders/integrationevents/stock_reservation_retried.go`                                                                                                                              | Saga hops                                           |
| `internal/inventory/{app/command/reserve_order_stock.go,integrationevents/reservation.go,ports/subscribers/{reserve_stock.go,reservation_retried.go}}`                                                                                              | Decided reservations, answers                       |
| `internal/dispatch/{domain/consignmentnote/eway.go,app/command/{apply_policy.go,record_eway_bill.go,record_invoice_value.go,request_dispatch.go},adapters/policy_replica_repository_pg.go,ports/subscribers/{policy_changed.go,invoice_issued.go}}` | E-way bill                                          |
| `internal/orders/domain/scheme/`, `internal/orders/{adapters/scheme_repository_pg.go,adapters/sql/schemes.sql,app/command/scheme_commands.go,app/query/schemes.go,ports/schemes_http.go}`                                                           | Schemes                                             |
| `internal/orders/domain/einvoice/`, `internal/orders/{adapters/irn_repository_pg.go,adapters/sql/irns.sql,app/command/record_irn.go,app/query/einvoice_json.go,ports/einvoice_http.go}`                                                             | Manual IRN, INV-01                                  |
| `internal/identity/domain/permission/permission.go`, `internal/identity/app/seed/role_catalog.go`                                                                                                                                                   | `orders.schemes.manage`, `orders.invoices.einvoice` |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, `docs/deploy/production-checklist.md`, `internal/architecture/testdata/released_events.txt`                                                                                                          | Contract, ops, event pins                           |

---

### Task 1 (L0): Go says which switches are live

**Files:**

- Modify: `internal/common/commercepolicy/registry.go` (`Setting.InUse`, `SettingInfo.InUse` `json:"in_use"`, `Describe`), `registry_test.go` or `policy_test.go`, `internal/companysettings/ports/*` DTO if it copies `SettingInfo` field by field, `api/openapi.yaml` (`CompanySettingOptionDto.in_use`, required), `docs/BFF_API_CHANGES.md`
- Create: `internal/architecture/policy_keys_in_use_test.go`

**Interfaces (Produces):**

- `Setting.InUse bool`, set per registry entry; `SettingInfo.InUse bool` with `json:"in_use"` (always present).
- A reader marks the keys it reads with a comment marker on the line above the read, in the repo's `arch-test:` style: `// policy-reads: payment.advance_mode payment.advance_value`. (A selector scan cannot work: readers take a whole group, `v.Policy.Credit`, or pass it to a helper in `commercepolicy`.) Task 1 adds the markers to every existing reader: the orders replica's `CreditRules`, `InvoiceTerms`, `ChequeBounceCharge`, the expiry and drug-schedule readers in inventory and orders, the approvals tier readers, purchase's tolerance reader, the targets reader, the round-off reader, and 1.1's prefix reader (find each by `grep -rn "Policy\.\(Credit\|Pricing\|Invoice\|Doc\|Expiry\|DrugSchedule\|Approvals\|Purchase\|Targets\|Payment\|Tax\)" internal --include=*.go`).
- The registry marks **not in use** exactly the keys no marker names on the branch's base. Expected after 1.1: `fulfilment.shortage_allowed`, `fulfilment.shortage_default`, `fulfilment.hold_keeps_available`, `fulfilment.invoice_timing`, `pricing.scheme_enabled`, `pricing.scheme_valuation`, `tax.credit_note_split`, `einvoice.mode`, `eway.enforcement`, `payment.advance_mode`, `payment.advance_value`, `payment.part_payments`, `payment.overpayment`, `payment.dispatch_gate`, `payment.completion_rule`, `payment.cheque_in_hand_meets_gate`, and `tax.annual_return_filed` (17: the pre-flight found the last read nowhere outside the policy modules; the audit missed it). If 1.1 has not landed, the two `doc.*_prefix` keys join them (19). The commit message and the lane report name `tax.annual_return_filed` for the owner (it goes hidden; it comes back when the Section 34 credit-note time bar reads it). A key the grep shows read but the audit listed unread is reported in the commit message, not hidden.

- [ ] **Step 1: Write the failing tests**

```go
// internal/architecture/policy_keys_in_use_test.go
func TestPolicyKeys_InUseKeysHaveAReader(t *testing.T)    // each InUse key is named by a policy-reads marker in a non-test .go file under internal/ outside common/commercepolicy and companysettings; the failure names the key
func TestPolicyKeys_UnusedKeysHaveNoReader(t *testing.T)  // no marker names a !InUse key; the failure says "flip InUse in the commit that reads it"
func TestPolicyKeys_MarkersNameRegistryKeys(t *testing.T) // a marker naming an unknown key fails (a typo never passes as a reader)
// commercepolicy
func TestDescribe_CarriesInUse(t *testing.T)              // payment.advance_mode in_use false; credit.enabled true; marshals "in_use":false (not omitted)
```

- [ ] **Step 2: Run** `go test ./internal/common/commercepolicy/... ./internal/architecture/... -run "PolicyKeys|Describe_CarriesInUse"` → FAIL.
- [ ] **Step 3: Implement.** The scan reads files with `os.ReadFile` over `filepath.WalkDir` from the repo root as the other source scans in `internal/architecture` do, skipping `_test.go`, `internal/common/commercepolicy/`, `internal/companysettings/`, generated `db/` packages. Every later task that wires a key adds its marker beside the read and flips `InUse` in the same commit.
- [ ] **Step 4: Run** Step 2, `task test:arch`, `go test ./internal/companysettings/...` → PASS.
- [ ] **Step 5: Commit** `feat(commercepolicy): each setting says whether Go reads it; an architecture test keeps it honest`.

---

### Task 2 (L1): The advance rule and the new defaults

**Files:** Create `internal/common/commercepolicy/advance.go` (+ `advance_test.go`). Modify `policy.go` (`Default`), `policy_test.go`, every test that pins a default (grep `AdvanceAnyAmount`, `Credit: Credit{Enabled: false`, `SchemeEnabled: true` under `internal/`).

**Interfaces (Produces):**

- `func AdvanceRequiredPaise(p Payment, grandTotalPaise int64) int64`: `none` → 0; `any_amount` → 1 when the total ≥ 1; `percent` → `ceil(total × value / 10000)`; `fixed` → `min(value, total)`; never negative.
- `Default()`: `Payment.AdvanceMode = AdvanceNone` (and `AdvanceValue 0`), `Credit.Enabled = true`. (`Pricing.SchemeEnabled = false` lands in Task 19 with its reader.)

- [ ] **Step 1: Write the failing tests**

```go
func TestAdvanceRequired(t *testing.T) // table: none 100000 → 0; any_amount 100000 → 1; percent 2500bps of 100001 → 25001 (rounds up); percent 10000 → total; fixed 500000 of 100000 → 100000; fixed 50000 of 100000 → 50000; total 0 → 0 in every mode
func TestDefault_CreditSaleIsProtected(t *testing.T) // advance none, value 0, credit enabled, limit 0, block on overdue; Validate(Default()) empty
```

- [ ] **Step 2: Run** `go test ./internal/common/commercepolicy/...` → FAIL. **Step 3: Implement**; update default-pinning tests (assert the new values; never loosen). **Step 4: Run** `go test ./internal/... -run "Default|Policy"`, `go test ./internal/orders/... ./internal/companysettings/...` → PASS.
- [ ] **Step 5: Commit** `feat(commercepolicy): the advance due by mode; new companies sell on credit with no advance and the overdue hold on`.

---

### Task 3 (L1): The order confirms with or without an advance

**Files:**

- Create: `migrations/20261217010001_orders_order_advance.sql`, `internal/orders/domain/order/advance.go`
- Modify: `domain/order/{order.go,state.go,events.go}` (+ `order_test.go`, `ordertest`), `adapters/sql/orders.sql` (insert/update/reads add the two columns), `adapters/order_repository_pg.go`, `internal/common/pg` migration test file for orders (or a new `orders_advance_migration_integration_test.go`)

**Interfaces (Produces):**

- Migration: `orders.orders` ADD `advance_required_paise bigint NULL CHECK (advance_required_paise >= 0)`, `advance_waived boolean NOT NULL DEFAULT false`, `CONSTRAINT orders_orders_advance_waived_check CHECK (NOT advance_waived OR (credit_override_reason IS NOT NULL AND credit_override_reason <> ''))`. Down drops them.
- `type ConfirmInput struct { Actor membership.ID; Now time.Time; ReservationRequestID string; AdvanceRequiredPaise int64; AdvancePaidPaise int64; Waive bool }`.
- `func (o *Order) Confirm(in ConfirmInput) error` replaces plan 2's `Confirm(actor, now, reservationRequestID)`:
  - `confirmed` → nil (self, idempotent);
  - `quotation_approved`: allowed when `AdvanceRequiredPaise == 0` or `Waive`; else `*AdvanceNotMetError{RequiredPaise, PaidPaise}` (wraps `ErrAdvanceNotMet`);
  - `token_paid`: allowed when `AdvancePaidPaise >= AdvanceRequiredPaise` or `Waive`; else the same error;
  - any other state: `ErrInvalidTransition`; plan 2's `ErrStockReleasePending` check stays first;
  - on success stores `advance_required_paise`, `advance_waived = Waive && short` (a waiver of nothing is not recorded), stamps `confirmedAt`, the reservation request id, and emits `AdvancedEvent{PriorState, NewState: confirmed}`.
- `canAdvance(StateQuotationApproved, StateConfirmed)` becomes true; only `Confirm` targets `confirmed`.
- `Waive` is looked at only when the advance is short (`AdvancePaidPaise < AdvanceRequiredPaise`): then it requires a recorded credit override (`RecordCreditOverride` before `Confirm`), else `ErrInvalid`. A `Waive` with nothing short is ignored (never `ErrInvalid`): a token that met the advance meanwhile must not fail the confirm.
- Getters `AdvanceRequiredPaise() *int64`, `AdvanceWaived() bool`; `Snapshot` fields; plan 2's `ReturnToQuotation` also clears both (a reconfirm judges again).

- [ ] **Step 1: Write the failing tests**

```go
func TestOrder_ConfirmFromQuotationApprovedWhenNoAdvanceIsDue(t *testing.T) // required 0 → confirmed, AdvancedEvent prior quotation_approved, advance_required 0
func TestOrder_ConfirmRefusesAShortAdvance(t *testing.T) // quotation_approved required 25000 → AdvanceNotMetError{25000, 0}; token_paid paid 20000 → {25000, 20000}; state unchanged, no event
func TestOrder_ConfirmWaivesWithAnOverride(t *testing.T) // override recorded + Waive → confirmed, AdvanceWaived true; Waive without override → ErrInvalid; Waive with paid ≥ required → AdvanceWaived false
func TestOrder_ConfirmIgnoresAWaiverOfNothing(t *testing.T) // Waive, nothing short, no override recorded → confirmed, AdvanceWaived false (pre-flight B1)
func TestOrder_ConfirmIsIdempotentOnConfirmed(t *testing.T)
func TestOrder_ReturnToQuotationClearsTheAdvanceSnapshot(t *testing.T)
// integration
func TestOrdersAdvanceMigration_WaivedNeedsAnOverrideReason(t *testing.T) // waived true, reason NULL → 23514; negative required → 23514
func TestOrderRepository_RoundTripsTheAdvance(t *testing.T)
```

- [ ] **Step 2: Run** `go test ./internal/orders/domain/...`, `go test -tags=integration -run "OrdersAdvanceMigration|RoundTripsTheAdvance" ./internal/common/pg/... ./internal/orders/adapters/...` → FAIL.
- [ ] **Step 3: Implement**; `go tool sqlc generate`; every caller of `Confirm` moves to `ConfirmInput` (the handler change itself is Task 4; here it passes `AdvanceRequiredPaise: 0` so behaviour is unchanged for orders already at `token_paid`, and `ConfirmOrderHandler` keeps refusing an order at `quotation_approved` with `ErrInvalidTransition` until Task 4 runs the gate for it: no commit confirms a quotation-approved order without the credit gate).
- [ ] **Step 4: Run** Step 2, `go test ./internal/orders/...`, `task sqlc:check`, `task test:arch` → PASS.
- [ ] **Step 5: Commit** `feat(orders): an order confirms from quotation approved when no advance is due; the advance is judged and kept on the order`.

---

### Task 4 (L1): Confirm reads the advance mode; the token is checked against it

**Files:**

- Create: `internal/orders/app/command/advance.go` (+ test)
- Modify (plan 2's token-liveness rule, extended, not duplicated): `adapters/sql/order_money.sql` (`IsReceiptTokenLive` / `IsChequeTokenLive` become `ReceiptTokenLivePaise` / `ChequeTokenLivePaise`, the same predicates answering `COALESCE((SELECT amount_paise …), 0)`), `adapters/order_money_pg.go` (`IsTokenLive` becomes `LiveTokenPaise`), the plan-2 explain test of those statements, `app/command/order_commands.go` (`TokenLiveReader`, `requireLiveToken` reads `== 0`)
- Modify: `app/command/order_commands.go` (`ConfirmOrderHandler`: gate from `quotation_approved` or `token_paid`; the advance step), `app/command/credit.go` (`AdvanceRules` on the replica reader), `app/command/record_receipt.go` (plan 2: `below_advance`), `adapters/policy_replica_repository_pg.go`, `ports/{http.go,dto.go,errcodes.go,helpers.go}`, `app/app.go`, `cmd/api/wire_orders.go`, `commercepolicy/registry.go` (`InUse` for `payment.advance_mode`, `payment.advance_value`), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces (Produces):**

- `type AdvanceRulesReader interface { AdvanceRules(ctx context.Context, tid tenant.ID) (commercepolicy.Payment, error) }` implemented by `PolicyReplicaRepository` (joins the tx on ctx).
- `type TokenLiveReader interface { LiveTokenPaise(ctx context.Context, tid tenant.ID, ref order.TokenRef) (int64, error) }` replaces plan 2's `IsTokenLive(…) (bool, error)` (one rule, one reader; pre-flight B2): the token's amount while plan 2's predicate holds it live (receipt not cancelled, earmark `pending|held|applied`; cheque line `kind = full` with no `cheque_return` of the same cheque, order and presentation), else 0. A bounced cheque token and a cancelled or released receipt count 0. `adapters.OrderMoney` implements it; the same adapter method serves Task 5's `GateFactsReader`. Plan 2's probes and plan gates stay as they are.
- `func advancePaid(ctx, tokens TokenLiveReader, o *order.Order) (int64, error)`: 0 with no token ref.
- `ConfirmOrderHandler.Handle`: under O, for an order in `quotation_approved` or `token_paid`: `required := commercepolicy.AdvanceRequiredPaise(rules, o.GrandTotalPaise())`, `paid := advancePaid(...)`; `short := paid < required`; the advance is pre-checked here, before the gate (the domain check in `Confirm` stays as the invariant). Then the credit gate (plan 2's, O then P, `requireLiveToken` inside it under P for a `token_paid` order) as today, whatever the entry state. The handler records **one** credit override (`RecordCreditOverride`) when a reason is given with `CanOverride` and (`short` or the gate blocks); with nothing short and the gate clear a reason is ignored and nothing is recorded. Then `o.Confirm(ConfirmInput{..., Waive: short && cmd.OverrideReason != "" && cmd.CanOverride})`. Order of refusals: an override reason without `CanOverride` → `ErrCreditOverrideDenied` (as today); advance short without an override → `*order.AdvanceNotMetError`; under P, `order.ErrTokenWithdrawn` (plan 2, 409 `order_token_withdrawn`); then the credit hold. `Order.MoveToken` (plan 2) is untouched. A cheque token is judged against the advance only here (it arrives cleared by event; `below_advance` is a receipt check).
- Ports: `*order.AdvanceNotMetError` → 409 `advance_not_met` with body fields `required_paise`, `paid_paise` (`AdvanceNotMetProblem` in `dto.go`, written in `helpers.go` beside `CreditHoldProblem`).
- `RecordReceiptHandler` (plan 2) with an `OrderID`: after its unlocked order read and before P, `amount < AdvanceRequiredPaise(rules, order total)` → `*receipt.BelowAdvanceError{RequiredPaise}` → 422 `validation_failed`, `errors.amount_paise = ["below_advance"]`, `required_paise` in the body.
- `InUse = true` for `payment.advance_mode`, `payment.advance_value`.

- [ ] **Step 1: Write the failing tests**

```go
func TestConfirmOrder_CreditSaleConfirmsWithoutAToken(t *testing.T) // mode none, quotation_approved → confirmed; credit gate ran (fake exposure called with the order's unpaid = grand total)
func TestConfirmOrder_PercentModeNeedsTheAdvance(t *testing.T) // 25% of 100000: quotation_approved → AdvanceNotMetError{25000,0}; token_paid with receipt 25000 → confirmed; receipt 20000 → {25000,20000}
func TestConfirmOrder_AnyAmountKeepsTodaysRule(t *testing.T) // any_amount: quotation_approved → refused {1,0}; token_paid any amount → confirmed
func TestConfirmOrder_OverrideWaivesAdvanceAndHold(t *testing.T) // short advance + over limit, override with permission → confirmed, AdvanceWaived, one override record; without permission → ErrCreditOverrideDenied
func TestConfirmOrder_AReasonWithNothingShortIsIgnored(t *testing.T) // reason sent with permission, advance met, gate clear → confirmed, no override recorded, AdvanceWaived false (pre-flight B1)
func TestConfirmOrder_OnlyTheAdvanceShortRecordsOneOverride(t *testing.T) // advance short, gate clear, reason with permission → one override record, AdvanceWaived true
func TestConfirmOrder_CreditHoldStillStopsACreditSale(t *testing.T) // mode none, overdue beyond credit to apply → *CreditHoldError
func TestAdvancePaid_CountsOnlyALiveToken(t *testing.T) // fake LiveTokenPaise: receipt pending/held/applied → amount; released/cancelled → 0; cheque line → its amount; bounced cheque line → 0; no ref → 0
func TestRecordReceipt_TokenBelowTheAdvanceIsRefused(t *testing.T) // fixed 50000: 40000 with order_id → BelowAdvanceError{50000}, nothing written, no number taken; 50000 → ok; no order_id → never checked
// integration
func TestOrderMoney_LiveTokenPaise(t *testing.T) // receipt held → amount, cancelled → 0; cheque line → amount, after its cheque_return → 0; plan 2's explain test of both statements still passes (same probes)
func TestConfirmOrder_CreditSaleAndTokenRaceQueueOnTheOrder(t *testing.T) // confirm (O then P) ‖ AcceptTokenReceipt (O) → token refused order_not_awaiting_token, earmark released, credit to apply rises; 40P01 never
func TestE2E_OrdersConfirmAdvanceNotMet(t *testing.T) // 409 advance_not_met body required_paise / paid_paise; X-Command-Id replay of the confirm answers once
```

- [ ] **Step 2: Run** `go test ./internal/orders/...` and `go test -tags=integration -run "LiveTokenPaise|TokenLive|CreditSaleAndTokenRace|OrdersConfirmAdvanceNotMet" ./internal/orders/... ./cmd/api/...` → FAIL.
- [ ] **Step 3: Implement**; `go tool sqlc generate`; openapi (confirm's 409 `advance_not_met` schema, receipt 422 `below_advance`), BFF notes ("an order with no advance due confirms from quotation_approved").
- [ ] **Step 4: Run** Step 2, `task test:arch` (Task 1's gate now sees the two keys read), `task sqlc:check` → PASS.
- [ ] **Step 5: Commit** `feat(orders): confirm reads the company's advance mode; a credit sale needs no token; a token below the advance is refused`.

---

### Task 5 (L1): The order read says the advance and the dispatch gate

**Files:** Modify `internal/orders/app/query/queries.go` (`OrderView` gains `Advance`, `DispatchGate`; `GetOrderHandler` gains an `Option` wiring the gate facts), `app/query/read_models.go` (the `GateFactsReader` port), `ports/dto.go` (`OrderAdvanceDto`, `OrderDispatchGateDto`), `ports/http.go` (the single read and every write answer that returns `OrderDto`), `cmd/api/wire_orders.go`, `commercepolicy/registry.go` (`InUse` for `payment.dispatch_gate`, `payment.cheque_in_hand_meets_gate`: this task's read model is their first reader, markers beside it), `adapters/sql/order_money.sql` (`SumChequesInHandAllocatedToOrder`, a sibling of plan 2's `ListChequesInHandForOrder`), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`. Create `app/query/dispatch_gate.go` (+ test) — the one gate rule shared with Task 6 — and `adapters/gate_facts_pg.go` (+ `sql/gate_facts.sql`, plan-gated key reads).

**Interfaces (Produces):**

- `type GateFactsReader interface { GateFacts(ctx context.Context, tid tenant.ID, o *order.Order) (GateFacts, error) }` in `app/query/read_models.go`, implemented by `adapters.GateFacts` (the token amount by Task 4's `OrderMoney.LiveTokenPaise`, the one liveness rule; the invoice's receivable row by `(tenant_id, document_kind, document_id)`; the cheques by `SumChequesInHandAllocatedToOrder` = Σ `cheque_allocations.amount_paise` of this order over cheques `in_hand|deposited`, through `idx_orders_cheque_allocations_order` and the cheque key probe as plan 2's list does: the order's share of each cheque, never the whole cheque (pre-flight S2); the policy replica), joining the transaction on ctx.

- `OrderDto.advance: { mode, required_paise, paid_paise, met, waived }`: before confirm `required_paise` from the live policy, after confirm the snapshot; present from `quotation_approved` on, absent on a cancelled order never confirmed.
- `OrderDto.dispatch_gate: { rule: "none"|"advance_met"|"full_payment", met, needed_paise, counted_paise, cheques_in_hand_paise }`: present from `invoiced` on (absent on the list).
- `func DispatchGate(rule string, chequesCount bool, in GateFacts) GateAnswer` in `app/query/dispatch_gate.go` (pure): `GateFacts{ AdvanceRequiredPaise, AdvancePaidPaise int64; Waived bool; OutstandingPaise *int64 /* nil = receivable not open */; ChequesInHandPaise int64 }`; `none` → met; `advance_met` → `waived || paid (+ cheques when chequesCount) >= required`; `full_payment` → outstanding not nil and `outstanding − (cheques when chequesCount) <= 0`.
- The order read gathers the facts in one tenant read transaction through `GateFactsReader`.

- [ ] **Step 1: Write the failing tests**

```go
func TestDispatchGate(t *testing.T) // table over the three rules × cheques on/off × waived; full_payment with an unopened receivable → not met
func TestOrderRead_AdvanceBeforeAndAfterConfirm(t *testing.T) // policy 25% then changed to 50%: before confirm 50%, after confirm the snapshot
func TestOrderRead_DispatchGateFullPayment(t *testing.T) // invoiced 100000 outstanding 30000, cheque in hand 30000, cheques count → met; off → not met, needed 30000
func TestGateFacts_CountsOnlyTheOrdersShareOfACheque(t *testing.T) // one cheque 100000 allocated 60000 to A and 40000 to B → A counts 60000, B 40000; bounced → 0; plan-gated custom + generic
func TestOrderRead_BouncedChequeTokenIsNotPaid(t *testing.T) // confirmed on a cheque token, cheque_return recorded → advance.paid_paise 0, met false
```

- [ ] **Step 2-4:** FAIL → implement (+ openapi, BFF notes) → PASS (`go test ./internal/orders/...`, `go test -tags=integration -run "OrderRead_" ./internal/orders/...`, `task test:arch`).
- [ ] **Step 5: Commit** `feat(orders): the order read says the advance due and paid and whether the dispatch gate is met`.

---

### Task 6 (L1): The dispatch gate stops goods that are not paid for

**Files:** Modify `internal/orders/domain/dispatchrequest/request.go` (`ReasonPaymentGateNotMet`), `app/command/dispatch_saga.go` (`StartDispatchHandler`), `internal/dispatch/domain/consignmentnote/failurecode.go` (`FailurePaymentGateNotMet`), the `cmd/api` test that proves the two lists equal, `internal/dispatch/ports/dto.go` (the code list comment), `cmd/api/wire_orders.go` (the two keys' `InUse` flipped in Task 5; this task adds the `policy-reads` marker at its own read), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`.

**Interfaces (Produces):**

- `StartDispatchHandler` gains `query.GateFactsReader` (Task 5, reading through the handler's tx under O; no P) and the policy reader. After the existing checks pass and before `o.StartDispatch` (and before Task 25's `einvoice_pending`, which comes last): `query.DispatchGate(...)`; not met → `reason = dispatchrequest.ReasonPaymentGateNotMet` (recorded and answered like every refusal; the order stays `invoiced`).
- `dispatchrequest.ReasonPaymentGateNotMet Reason = "payment_gate_not_met"`; `consignmentnote.FailurePaymentGateNotMet FailureCode = "payment_gate_not_met"` added to `failureCodes`. Released topic `orders.order_dispatch_refused.v1` carries the new value in its existing `reason` field (a value, not a field: ADR 0082 allows it; the Dispatch parser learns it in the same commit).

- [ ] **Step 1: Write the failing tests**

```go
func TestStartDispatch_FullPaymentGateRefusesAnUnpaidInvoice(t *testing.T) // rule full_payment, outstanding 1 → refused payment_gate_not_met, order invoiced, ledger refused
func TestStartDispatch_ChequeInHandMeetsTheGateWhenAllowed(t *testing.T)
func TestStartDispatch_AdvanceMetGatePassesAWaivedOrder(t *testing.T)
func TestStartDispatch_RuleNoneNeverRefuses(t *testing.T)
func TestFailureCodes_EqualOrdersRefusalReasons(t *testing.T) // the existing cmd/api proof, now with payment_gate_not_met
// integration
func TestE2E_DispatchWaitsForFullPayment(t *testing.T) // rule full_payment: dispatch → waitFor note dispatch_failed payment_gate_not_met; receipt applied to the invoice; dispatch again → dispatched
```

- [ ] **Step 2-4:** FAIL → implement → PASS (`go test ./internal/orders/... ./internal/dispatch/...`, `go test -tags=integration -run "E2E_DispatchWaitsForFullPayment|FailureCodes" ./cmd/api/...`, `task test:arch`).
- [ ] **Step 5: Commit** `feat(orders,dispatch): the company's dispatch gate (advance met or full payment, cheques in hand when allowed) refuses goods not paid for`.

---

### Task 7 (L1): Credit-sale journey end to end

**Files:** Create `cmd/api/orders_credit_sale_e2e_test.go`. Modify `docs/BFF_API_CHANGES.md` (one section "Credit sales and the advance": the flows, codes and fields of Tasks 3-6).

- [ ] **Step 1: Write the tests**

```go
func TestE2E_CreditSale_QuoteToInvoiceWithoutAToken(t *testing.T) // mode none: approve → confirm → pack → waitFor invoice receivable outstanding = grand total (Task 10 adds the waitFor stock held before pack)
func TestE2E_CreditSale_PercentAdvanceFlow(t *testing.T) // 25%: receipt 20000 with order_id → 422 below_advance; 25000 → waitFor token_paid → confirm → confirmed
func TestE2E_CreditSale_OverrideWaivesTheAdvance(t *testing.T) // no token, override reason with orders.credit.override → confirmed, advance.waived true on the read
func TestE2E_CreditSale_WritesReplayOnce(t *testing.T) // confirm and receipt with the same X-Command-Id twice → one effect
```

- [ ] **Step 2: Run** `go test -tags=integration -run "E2E_CreditSale" ./cmd/api/...` → PASS (behaviour landed in Tasks 3-6; a failure here is a bug in them, fixed in this commit).
- [ ] **Step 3: Commit** `test(orders): credit sales from quotation to invoice, the advance and its waiver, end to end`.

---

### Task 8 (L1): Inventory decides each reservation request once and answers held or short

**Files:**

- Create: `internal/inventory/integrationevents/order_stock_reserved.go` (no migration: plan 2's ledger reasons are a domain list per kind, not a DB CHECK)
- Modify: `internal/inventory/app/command/reserve_order_stock.go` (decide, record, answer), `reservation_deps.go`, `internal/inventory/integrationevents/reservation.go` (optional fields), `internal/inventory/domain/stockrequest/stockrequest.go` (`ReasonStockShort`, added to `reasonsOf[KindOrderReservation]`), `internal/inventory/ports/subscribers/{reserve_stock.go,replay_safe_test.go}`, `internal/architecture/testdata/released_events.txt`

**Interfaces (Produces):**

- `inventory.order_stock_reserved.v1`: `OrderStockReservedV1{ TenantIDClaim uuid.UUID "tenant_id"; OrderID uuid.UUID "order_id"; ReservationRequestID uuid.UUID "reservation_request_id"; Allocations []ReservedAllocation "allocations"; ReservedAtUTC time.Time "reserved_at_utc" }`, `ReservedAllocation{ ProductID uuid.UUID "product_id"; BatchID uuid.UUID "batch_id"; BatchNumber string "batch_number"; ExpiryMonth string "expiry_month" /* YYYY-MM */; ManufacturedOn string "manufactured_on,omitempty"; MRPPaise int64 "mrp_paise"; Quantity int64 "quantity" }` — the printed batch facts from the first commit (an unreleased topic takes them as required now). This slice owns the topic; w1-documents (1.8) consumes it and drops its own Task 10 version (cross-slice ruling R-B1, 2026-12-17). The batch facts come from the batches the reserve already loads (no extra read).
- `StockReservationFailedV1` gains optional `ReservationRequestID uuid.UUID "reservation_request_id,omitzero"` and `Gap *ReservationGap "gap,omitempty"` with `ReservationGap{ BatchID uuid.UUID; BatchNumber string; Field string }`.
- `stockrequest.ReasonStockShort Reason = "stock_short"`.
- `ReserveOrderStockHandler.Handle` (on plan 2's request-id keyed form): a request already in the ledger → re-enqueue its stored `answer` only when that answer is a reservation answer (`order_stock_reserved` or `stock_reservation_failed`), move nothing; plan 2's rows with an empty answer (`{}`: its done rows written before this task, and the `order_reopened` void) answer nothing (pre-flight S3); reserved → in the reserve's transaction, the `done` row whose `answer` is the `OrderStockReservedV1` it enqueues; shortfall → in one transaction, the `refused` `stock_short` row whose `answer` is the `StockReservationFailedV1` (with the gap found by `gapOf`, computed before the transaction) it enqueues. The old `emitShortfall` mini-transaction goes. `ReserveOrderStockResult` keeps its fields for the log line.
- The ledger marker comment changes to `arch-test:idempotency-via-dedup-ledger`.

- [ ] **Step 1: Write the failing tests**

```go
func TestReserveOrderStock_AnswersHeldWithAllocations(t *testing.T) // two products over three batches → one done row, one reserved event with three allocations
func TestReserveOrderStock_ShortfallIsDecidedOnce(t *testing.T) // short → refused stock_short row + failed event (request id, shortfalls); stock arrives; redelivered → the same failed answer again, nothing reserved
func TestReserveOrderStock_ShortfallNamesTheGap(t *testing.T) // a batch without expiry could fill it → gap {batch_id, batch_number, field "expiry"}
func TestReserveOrderStock_RedeliveredHeldIsAnsweredAgain(t *testing.T) // second delivery → same reserved event payload, no movement
func TestReserveOrderStock_VoidedRequestAnswersNothing(t *testing.T) // a request voided by the reopen (refused order_reopened, answer {}), redelivered → no event, no movement
func TestOrderStockReserved_CarriesThePrintedBatchFacts(t *testing.T) // batch number, expiry month, manufactured on (omitted when unknown), MRP per allocation
// integration
func TestReserveOrderStock_DecisionAndAnswerCommitTogether(t *testing.T) // outbox row and ledger row in one tx (a failing enqueue leaves neither)
```

- [ ] **Step 2: Run** `go test ./internal/inventory/...`, `go test -tags=integration -run "ReserveOrderStock_" ./internal/inventory/...` → FAIL. **Step 3: Implement**; record the events. **Step 4: Run** → PASS, plus `task test:arch`.
- [ ] **Step 5: Commit** `feat(inventory): a reservation request is decided once, held or short, and answered by event with its allocations or its shortfall`.

---

### Task 9 (L1): The order records its stock state

**Files:**

- Create: `migrations/20261217010002_orders_order_stock_state.sql`, `migrations/20261217010003_orders_order_batch_allocations.sql`, `internal/orders/domain/order/stock.go`, `app/command/stock_answers.go`, `adapters/{batch_allocations_pg.go,sql/batch_allocations.sql}`, `adapters/batch_allocations_explain_integration_test.go`, `ports/subscribers/stock_answers.go` (+ tests)
- Modify: `domain/order/{order.go,events.go}` (`Confirm` sets `awaiting`; plan 2's `ReturnToQuotation` sets `none`; `Cancel` sets `none` and clears `stock_requested_at`, shortfalls and gap from any stock state: the cancel releases what is held and Inventory never answers a cancelled order's pending request, pre-flight S4), `adapters/sql/orders.sql`, `adapters/order_repository_pg.go`, `ports/subscribers/{registration.go,replay_safe_test.go}`, `cmd/api/wire_orders.go`, `internal/common/pg/{privileges.go,migrations_test.go}` (`TablePrivilegeExceptions`: `orders.order_batch_allocations` `{SELECT,INSERT,UPDATE}`), `docs/deploy/production-checklist.md`

**Interfaces (Produces):**

- Migration `…010003`: `orders.order_batch_allocations (tenant_id uuid NOT NULL, reservation_request_id uuid NOT NULL, order_id uuid NOT NULL, product_id uuid NOT NULL, batch_id uuid NOT NULL, quantity bigint NOT NULL CHECK (quantity > 0), batch_number text NOT NULL, expiry_month text NOT NULL CHECK (expiry_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'), manufactured_on date NULL, mrp_paise bigint NOT NULL CHECK (mrp_paise >= 0), reserved_at timestamptz NOT NULL, superseded_at timestamptz NULL)`; PK `(tenant_id, reservation_request_id, batch_id)`; FK `(tenant_id, order_id)` → `orders.orders`; ENABLE + FORCE RLS; no DELETE grant; partial index `idx_orders_batch_allocations_current (tenant_id, order_id) WHERE superseded_at IS NULL`. A re-reservation keeps the old rows: writing a newer request's rows first sets `superseded_at` on the order's current rows (w1-documents S10). This task owns the table; w1-documents Task 12 reads the current rows and never writes it.
- `type BatchAllocation struct { ProductID, BatchID, BatchNumber, ExpiryMonth string; ManufacturedOn *time.Time; MRPPaise, Quantity int64 }`; `type BatchAllocationWriter interface { ReplaceCurrent(ctx context.Context, tid tenant.ID, orderID, requestID string, rows []BatchAllocation, at time.Time) error }` in `app/command`, implemented by `adapters.BatchAllocations` over `sql/batch_allocations.sql` (joins the transaction on ctx): `UPDATE … SET superseded_at = $at WHERE tenant_id = $t AND order_id = $o AND superseded_at IS NULL AND reservation_request_id <> $r` over the partial index, then one multi-row `INSERT … ON CONFLICT (tenant_id, reservation_request_id, batch_id) DO NOTHING` (a redelivery writes nothing twice).
- Migration `…010002`: `orders.orders` ADD `stock_state text NOT NULL DEFAULT 'none' CHECK (stock_state IN ('none','awaiting','held','short'))`, `stock_requested_at timestamptz NULL`, `stock_shortfalls jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(stock_shortfalls) = 'array')`, `stock_gap jsonb NULL`, `CONSTRAINT orders_orders_stock_requested_check CHECK ((stock_state IN ('awaiting','held','short')) = (stock_requested_at IS NOT NULL))`; index `idx_orders_orders_tenant_stock_short (tenant_id, created_at DESC, id DESC) WHERE stock_state = 'short'`.
- `type StockState string` (`StockNone`, `StockAwaiting`, `StockHeld`, `StockShort`); `type Shortfall struct { ProductID string; RequestedQuantity, AvailableQuantity int64 }`; `type StockGap struct { BatchID, BatchNumber, Field string }`.
- `func (o *Order) StockReserved(requestID string, at time.Time) bool` and `func (o *Order) StockShort(requestID string, shortfalls []Shortfall, gap *StockGap, at time.Time) bool`: act only when `requestID == o.reservationRequestID` and the state is `awaiting`; return whether anything changed.
- `StockAnswersHandler` (O only): `HandleReserved(ctx, cmd StockReservedCommand)` (`StockReservedCommand` carries the event's allocations), `HandleShort(ctx, cmd StockShortCommand)`. `HandleReserved` is the **one** orders handler of `inventory.order_stock_reserved.v1` (cross-slice ruling R-B2): in one O-locked transaction, for the current request id only, it sets `held` and, only when `StockReserved` changed the order, calls `BatchAllocationWriter.ReplaceCurrent` with the event's allocations: one transaction, so "held" never exists without its batches. There is no second subscriber and no second refusal code: pack and invoice refuse with `order_stock_not_held` only; subscribers `HandlerStockReserved` (`inventory.order_stock_reserved.v1`), `HandlerStockReservationFailed` (`inventory.stock_reservation_failed.v1`; an event without `reservation_request_id` is ignored), marker `arch-test:idempotency-via-state-machine`, both `messaging.ReplaySafe` (reason: "acts only on the order's current request id while awaiting").

- [ ] **Step 1: Write the failing tests**

```go
func TestOrder_StockStateFollowsItsRequest(t *testing.T) // confirm → awaiting r1; reserved r1 → held; short r1 after held → false; reserved r0 (stale) → false
func TestOrder_ReturnToQuotationClearsTheStockState(t *testing.T)
func TestOrder_CancelClearsAnUnansweredStockState(t *testing.T) // awaiting, short and held → cancel → none, requested_at nil; a late answer for the cancelled order's request → no change
func TestStockAnswers_HeldAndAllocationsCommitTogether(t *testing.T) // one tx sets held and writes the allocations; a stale request id writes neither; a failing allocation write leaves the order awaiting
// integration
func TestBatchAllocations_ReReservationSupersedesAndKeeps(t *testing.T) // r1 rows current → retry r2 held → r1 rows superseded_at set, r2 rows current; DELETE as app role → 42501
func TestBatchAllocations_CurrentReadUsesThePartialIndex(t *testing.T) // custom + generic plan, idx_orders_batch_allocations_current, GiveBack
func TestOrdersBatchAllocationsMigration_Checks(t *testing.T) // expiry_month "2026-13" → 23514; quantity 0 → 23514
func TestStockAnswers_StaleRequestIsIgnored(t *testing.T) // retried to r2; a late short r1 → no change
func TestStockAnswers_HandledTwiceActsOnce(t *testing.T)
// integration
func TestOrdersStockStateMigration_RequestedAtFollowsState(t *testing.T) // held without requested_at → 23514
func TestE2E_ConfirmedOrderLearnsItsStockIsHeld(t *testing.T) // confirm → waitFor stock_state held
func TestE2E_ConfirmedOrderLearnsItIsShort(t *testing.T) // no batches → waitFor short with the shortfall line
```

- [ ] **Step 2-4:** FAIL → implement (`go tool sqlc generate`) → PASS (`go test ./internal/orders/...`, `go test -tags=integration -run "OrdersStockStateMigration|E2E_ConfirmedOrderLearns" ./internal/common/pg/... ./cmd/api/...`, `task test:arch`, `task sqlc:check`).
- [ ] **Step 5: Commit** `feat(orders): a confirmed order records whether Inventory holds its stock or is short, from Inventory's answers`.

---

### Task 10 (L1): Pack and invoice refuse unless stock is held; ask again after restocking

**Files:**

- Create: `internal/orders/integrationevents/stock_reservation_retried.go`, `app/command/retry_reservation.go`, `internal/inventory/ports/subscribers/reservation_retried.go` (+ tests)
- Modify: `domain/order/{order.go,stock.go,events.go}` (`MarkPacked` gate, `RetryReservation`), `app/command/invoice_commands.go` (`check`), `ports/subscribers/auto_invoice.go` (acks `ErrStockNotHeld`), `ports/{http.go,errcodes.go}`, `internal/inventory/ports/subscribers/registration.go`, wiring, `released_events.txt`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`; re-seed tests (below)

**Interfaces (Produces):**

- `order.ErrStockNotHeld` (409 `order_stock_not_held`): `MarkPacked` refuses unless `stock_state == held`; `InvoiceOrderHandler.check` refuses the same, first, before any read of another module and before `allocator.Allocate`.
- `func (o *Order) RetryReservation(newRequestID string, actor membership.ID, now time.Time) error`: only `confirmed` + `short` (else `ErrStockNotShort`, 409 `order_stock_not_short`); sets `awaiting`, the new request id, `stock_requested_at = now`, clears shortfalls and gap; emits `ReservationRetriedEvent`.
- `orders.order_stock_reservation_retried.v1`: `OrderStockReservationRetriedV1{ TenantIDClaim "tenant_id"; OrderID string "order_id"; ReservationRequestID string "reservation_request_id"; Items []OrderLineItem "items"; RetriedByMembershipID string "retried_by_membership_id"; RetriedAtUTC time.Time "retried_at_utc" }` (same line shape as `OrderConfirmedV1`).
- `RetryReservationHandler` (O; mints the id with the injected id factory); route `POST /api/v1/orders/orders/{orderId}/stock-reservations` (`orders.orders.manage`, scope probe first) → 200 `OrderDto`.
- Inventory `ReserveStockSubscriber.HandleRetried` (`HandlerReserveStockOnRetry`, dedup-ledger marker) → the same `ReserveOrderStockHandler` with the event's request id.
- Re-seed (fixtures build only reachable states): `ordertest` builders give confirmed orders `stock_state held` unless a test asks otherwise; every `cmd/api` e2e that packs after confirm gains `waitForStockHeld` (grep `"/pack"` in `cmd/api/*_e2e_test.go`); `commerce_integrity*`, `dispatch_saga_e2e`, `orders_flow_e2e`, `order_pack_expiry_e2e`, `home_perf_e2e` named in the commit.

- [ ] **Step 1: Write the failing tests**

```go
func TestPackOrder_RefusesUntilHeld(t *testing.T) // awaiting → ErrStockNotHeld; short → ErrStockNotHeld; held → packed
func TestInvoiceOrder_StockNotHeldTakesNoNumber(t *testing.T) // fake allocator never called; parties never read
func TestAutoInvoice_AcksStockNotHeld(t *testing.T)
func TestOrder_RetryReservation(t *testing.T) // short → awaiting r2 + event; held → ErrStockNotShort; awaiting → ErrStockNotShort
func TestReserveStockOnRetry_ReservesUnderTheNewRequest(t *testing.T) // inventory: r1 refused short; restock; retried r2 → done, reserved event r2
// integration
func TestE2E_ShortOrderRetriedAfterGoodsIn(t *testing.T) // confirm short → GRN of the product → POST stock-reservations → waitFor held → pack → invoiced
func TestE2E_StockReservationRetry_ReplaysOnce(t *testing.T) // X-Command-Id
func TestE2E_PackShortOrderIs409(t *testing.T) // order_stock_not_held; no invoice number consumed (next invoice keeps the sequence)
```

- [ ] **Step 2-4:** FAIL → implement, re-seed → PASS (`go test ./internal/orders/... ./internal/inventory/...`, `go test -tags=integration ./cmd/api/...` to a log, `EXIT=0`, `task test:arch`).
- [ ] **Step 5: Commit** `feat(orders,inventory): pack and invoice refuse until stock is held; a short order asks Inventory again`.

---

### Task 11 (L1): The order read and list say the stock state

**Files:** Modify `adapters/sql/orders.sql` (`ListOrdersPage`: `stock` arm), `adapters/list_reader_pg.go`, `ports/list_http.go` (`stock=short`, 400 `invalid_filter` with `errors.stock` otherwise (the list contract's one filter code, w3 plan 1 `ListQueryProblem`; consolidation sweep: was `invalid_stock_filter`)), `app/query` (the order read's `stock`), `ports/dto.go` (`OrderStockDto`, `OrderDto.stock_state` on rows too), `adapters/list_explain_integration_test.go`, openapi, BFF notes.

**Interfaces (Produces):**

- `OrderDto.stock: { state, requested_at?, shortfalls: [{ product_id, sku, description, requested_quantity, available_quantity }], gap?: { batch_id, batch_number, field }, stalled }` on the single read (SKU and description from the order's own confirmed lines); list rows carry `stock_state` only; the single read carries both `stock_state` and `stock` (the web's next-action rule reads `stock_state` on either).
- `ListOrdersPage` arm `AND (sqlc.arg('stock_short')::boolean IS FALSE OR stock_state = 'short')`.

- [ ] **Step 1: Write the failing tests**

```go
func TestOrdersList_StockShortReadsItsPartialIndex(t *testing.T) // custom + generic: idx_orders_orders_tenant_stock_short, no Seq Scan, no Sort; restrict_leads arm too
func TestOrderRead_StockShortNamesTheLines(t *testing.T)
func TestOrderRead_AwaitingStockStalls(t *testing.T) // requested 6 min ago → stalled true
func TestOrdersHTTP_UnknownStockFilterIs400(t *testing.T)
```

- [ ] **Step 2-4:** FAIL → implement → PASS (`go test -tags=integration -run "OrdersList_StockShort|OrderRead_Stock|OrderRead_AwaitingStock" ./internal/orders/...`, `task sqlc:check`, `task test:arch`).
- [ ] **Step 5: Commit** `feat(orders): the order read shows its stock state and shortfall; the list filters short orders`.

---

### Task 12 (L1): Docs for the lane

**Files:** Modify `docs/BFF_API_CHANGES.md` (complete Task 7's section "Credit sales and the advance" with Tasks 2 and 4-6, never a second copy; add "Stock held before pack"), `docs/MODULES.md` (orders and inventory lines for the new events), `docs/deploy/production-checklist.md` (none expected; say so in the commit if nothing changes).

- [ ] **Step 1:** Write the sections from the code (routes, codes, fields, events, the order of refusals).
- [ ] **Step 2: Commit** `docs(orders): credit sales, the advance, the dispatch gate and the stock gate`.

### Task 13 (L1): Lane heavy run — Task 27's steps on `feat/w1-credit-sales-stock`.

---

### Task 14 (L2): Orders tells the invoice's e-way value

**Files:** Modify `internal/orders/domain/invoice/invoice.go` (`EwayValuePaise()`), `invoice_test.go`, `integrationevents/invoice_issued.go` (plan 2), `app/command/invoice_commands.go` (fill it), `released_events.txt`.

**Interfaces (Produces):**

- `func (i *Invoice) EwayValuePaise() int64`: Σ over `taxLines` with `GSTRateBps > 0` of `TaxableValuePaise + TaxAmountPaise` (exempt and nil-rated lines and round-off excluded).
- `InvoiceIssuedV1.EwayValuePaise int64 "eway_value_paise,omitzero"` (optional field on a released topic).

- [ ] **Step 1: Write the failing tests**

```go
func TestInvoice_EwayValueExcludesUntaxedLinesAndRoundOff(t *testing.T) // 12% line 40000+4800, 0% line 10000, round-off 20 → 44800
func TestInvoiceOrder_PublishesTheEwayValue(t *testing.T)
```

- [ ] **Step 2-4:** FAIL → implement, record the event → PASS (`go test ./internal/orders/...`, `task test:arch`).
- [ ] **Step 5: Commit** `feat(orders): an issued invoice tells its e-way bill value`.

---

### Task 15 (L2): Dispatch keeps a replica of the company policy

**Files:** Create `migrations/20261217030001_dispatch_policy_replica.sql`, `internal/dispatch/app/command/apply_policy.go`, `internal/dispatch/adapters/{policy_replica_repository_pg.go,sql/policy_replica.sql}`, `internal/dispatch/ports/subscribers/policy_changed.go` (+ tests). Modify `internal/dispatch/ports/subscribers/{registration.go,replay_safe_test.go}`, `cmd/api/wire_dispatch.go` (or the dispatch wiring file), `internal/common/pg/privileges.go` and `migrations_test.go` if the table needs an exception (it does not: SELECT/INSERT/UPDATE as orders').

**Interfaces (Produces):** the orders replica's shape, copied (`internal/orders/adapters/policy_replica_repository_pg.go`, `app/command/apply_policy.go`, `ports/subscribers/policy_changed.go`): `dispatch.policy_replica (tenant_id PK, version, policy jsonb, updated_at)`, ENABLE + FORCE RLS; `PolicyReplicaStore.StoreIfNewer`, `EwayRules(ctx, tid) (enforcement string, err error)`; subscribers `HandlerPolicyChanged = "dispatch.subscribers.PolicyChanged"`, `HandlerPolicyRepublished = "dispatch.subscribers.PolicyRepublished"`, marker `idempotency-via-noop-on-replay`, the envelope-tenant check. This task is `eway.enforcement`'s first reader (`EwayRules`): it adds the `policy-reads` marker there and flips its `InUse` (pre-flight S1). `docs/deploy/production-checklist.md` gains one line: "Dispatch's policy replica fills on the next policy change or republish; republish every company's policy once after deploying (pre-launch: no company yet, so nothing to do)".

- [ ] **Step 1: Write the failing tests** (mirror orders'): `TestDispatchPolicyReplica_NoRowReadsInitial`, `TestDispatchPolicyReplica_StoresOnlyNewerVersions`, `TestDispatchPolicyReplica_RowLevelSecurityIsolatesTenants`, `TestDispatchPolicyChanged_RefusesAnotherTenantsPayload`.
- [ ] **Step 2-4:** FAIL → implement → PASS (`go test -tags=integration -run DispatchPolicy ./internal/dispatch/...`, `task test:arch`, `task sqlc:check`).
- [ ] **Step 5: Commit** `feat(dispatch): an event-fed replica of the company commerce policy`. (The rule is not deduplicated into a shared package: three modules own three replicas by ADR 0070; the copy is the sanctioned shape.)

---

### Task 16 (L2): The e-way bill on the note, and the gate at the dispatch press

**Files:**

- Create: `migrations/20261217030002_dispatch_consignment_notes_eway.sql`, `internal/dispatch/domain/consignmentnote/eway.go`, `app/command/{record_eway_bill.go,record_invoice_value.go}`, `ports/subscribers/invoice_issued.go` (+ tests)
- Modify: `consignmentnote.go` (fields, snapshot, getters), `adapters/sql/consignment_notes.sql`, `adapters/consignment_note_repository_pg.go`, `app/command/request_dispatch.go` (the gate), `app/command/create_consignment_note.go` (copies the stored invoice fact), `ports/{http.go,dto.go,errcodes.go}`, `ports/subscribers/registration.go`, wiring, `internal/common/pg/{privileges.go,migrations_test.go}` (`dispatch.order_invoices` `{SELECT,INSERT}`), openapi, BFF notes. Create also `adapters/{order_invoice_repository_pg.go,sql/order_invoices.sql}` (the shape of plan 2's `order_reopen_repository_pg.go`)

**Interfaces (Produces):**

- Migration: the columns of the spec's dispatch row; CHECKs: `eway_bill_number ~ '^[0-9]{12}$'`, `vehicle_number ~ '^[A-Z0-9]{4,15}$'`, `transporter_id` 15 chars `^[0-9A-Z]{15}$`, `transport_mode IN (...)`, `distance_km BETWEEN 0 AND 4000`, the EWB group all-or-none (`num_nulls` of number, date, valid until, mode = 0 or 4), author pair `num_nonnulls <= 1` and = 1 when a number is set.
- `consignmentnote.EwayThresholdPaise int64 = 5_000_000` (statute, not a setting).
- `type EwayBill struct { Number string; Date time.Time; ValidUntil time.Time; VehicleNumber, TransporterID, TransporterName string; Mode TransportMode; DistanceKm int32 }`; `func (n *ConsignmentNote) RecordEwayBill(b EwayBill, by Author, now time.Time) error` (refused on `delivered`, `failed` and plan 2's `withdrawn`: `ErrNoteClosed` (a repack makes a fresh pending note); validation → `ErrInvalid` per field); `func (n *ConsignmentNote) RecordInvoice(invoiceID, number string, issuedAt time.Time, ewayValuePaise int64) bool` (first value wins; a redelivery changes nothing).
- `func (n *ConsignmentNote) EwayNeeded() bool` = value known and > threshold and no EWB.
- `RequestDispatchHandler`, inside the note's `UpdateByID`, before starting an attempt: value unknown → `ErrInvoicePending` (409 `invoice_pending`); `EwayNeeded()` with enforcement `block` → `ErrEwayBillRequired` (409 `eway_bill_required`); with `warn` → the attempt starts and `left_without_eway = true`; an attempt that starts with an EWB recorded sets `left_without_eway = false` (the flag describes the attempt that left).
- `RecordInvoiceValueHandler` on `orders.invoice_issued.v1` (`HandlerRecordInvoiceValue`, state-machine marker, ReplaySafe: "first value wins"): with a note for `order_id`, `RecordInvoice` on it; with no note yet (auto-invoice at pack races `order_packed`), it upserts the fact into `dispatch.order_invoices (tenant_id, order_id PK, invoice_id, invoice_number, issued_at, eway_value_paise)` (first value wins, `ON CONFLICT DO NOTHING`) and returns nil (pre-flight S5: a stored fact, never a retry; a domain wait is not an infrastructure fault). `CreateConsignmentNoteHandler` and the repack refresh copy the stored fact onto the note in their transaction. Same shape as plan 2's `dispatch.order_reopens`. Migration in this task: `dispatch.order_invoices` with ENABLE + FORCE RLS, no DELETE.
- Route `PUT /api/v1/dispatch/consignment-notes/{consignmentNoteId}/eway-bill` (`dispatch.consignment_notes.manage`; scope first) body `{ number, date, valid_until, vehicle_number?, transporter_id?, transporter_name?, mode, distance_km? }` → 200 `ConsignmentNoteDto`.
- `ConsignmentNoteDto` gains `invoice_id?`, `invoice_number?`, `eway_value_paise?`, `eway_bill?: {…, recorded_at, recorded_by_name}`, `eway_needed`, `left_without_eway`, `eway_enforcement: "warn"|"block"` (the single read only, from the replica: the Dispatch screen words its tray by it without reading company settings, which a dispatcher may not hold).

- [ ] **Step 1: Write the failing tests**

```go
func TestEwayBill_Validation(t *testing.T) // 11 digits → number invalid; valid_until before date → invalid; transporter id wrong length → invalid
func TestConsignmentNote_RecordEwayBillUntilClosed(t *testing.T) // pending ok, dispatched ok (replace), delivered → ErrNoteClosed
func TestRequestDispatch_BlockRefusesWithoutEway(t *testing.T) // value 5000001, block → eway_bill_required, note pending
func TestRequestDispatch_WarnFlagsTheNote(t *testing.T) // → dispatching, left_without_eway
func TestRequestDispatch_AtTheThresholdNeedsNone(t *testing.T) // 5000000 → no gate
func TestRequestDispatch_ValueUnknownIsInvoicePending(t *testing.T)
func TestRecordInvoiceValue_FirstValueWins(t *testing.T)
func TestRecordInvoiceValue_BeforeTheNoteIsStoredAndCopied(t *testing.T) // invoice_issued handled first → order_invoices row, nil; order_packed then → the note carries invoice number and value
func TestRecordEwayBill_WithdrawnNoteIsClosed(t *testing.T)
func TestRequestDispatch_LaterAttemptWithEwayClearsTheFlag(t *testing.T)
// integration
func TestE2E_EwayBillGate(t *testing.T) // block: pack an order over ₹50,000 → waitFor note value → dispatch 409 → PUT eway-bill → dispatch → dispatched; X-Command-Id replay of the PUT answers once
```

- [ ] **Step 2-4:** FAIL → implement → PASS (`go test ./internal/dispatch/...`, `go test -tags=integration -run "E2E_EwayBillGate|ConsignmentNote" ./internal/dispatch/... ./cmd/api/...`, `task test:arch`, `task sqlc:check`).
- [ ] **Step 5: Commit** `feat(dispatch): e-way bill details on the consignment note; dispatch over ₹50,000 without one is refused or flagged by the company's rule`.

---

### Task 17 (L2): The notes list filters by e-way bill; lane heavy run

**Files:** Create `migrations/20261217030003_dispatch_eway_worklist_index.sql`. Modify `adapters/sql/consignment_notes.sql` (both list statements: `eway` arm), `ports/list_http.go` (`eway=missing|recorded`, 400 `invalid_filter` with `errors.eway` (consolidation sweep: was `invalid_eway_filter`)), the list explain test, openapi, BFF notes.

**Interfaces (Produces):** `idx_dispatch_notes_tenant_eway_missing (tenant_id, created_at DESC, id DESC) WHERE eway_value_paise > 5000000 AND eway_bill_number IS NULL AND status IN ('pending','dispatch_failed')`; `missing` reads it; `recorded` = `eway_bill_number IS NOT NULL` over the existing created index (a filter on a mostly-true predicate; prove no Sort, bounded by `LIMIT`).

- [ ] **Step 1: Write the failing tests:** `TestConsignmentNotesList_EwayMissingReadsItsPartialIndex` (custom + generic, both statements incl. the leads one), `TestConsignmentNotesList_EwayRecorded`.
- [ ] **Step 2-4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(dispatch): the notes list filters notes missing their e-way bill`. Then Task 27's steps on `feat/w1-eway-bill`.

---

### Task 18 (L3): The scheme aggregate and its tables

**Files:**

- Create: `migrations/20261217040001_orders_schemes.sql`, `migrations/20261217040002_orders_schemes_kept.sql` (REVOKE DELETE), `internal/orders/domain/scheme/{scheme.go,repository.go,events.go}` + `schemetest/fake_repository.go` (+ tests), `internal/common/pg/orders_schemes_migration_integration_test.go`
- Modify: `internal/common/pg/{privileges.go,migrations_test.go}` (`TablePrivilegeExceptions`: schemes `{SELECT,INSERT,UPDATE}`, scheme_customers `{SELECT,INSERT}`), `docs/deploy/production-checklist.md`, `internal/identity/domain/permission/permission.go` (`Orders.Schemes.Manage = "orders.schemes.manage"`, in `All()`), `internal/identity/app/seed/role_catalog.go` (owner, admin and the sales-manager set get it), the permission catalogue tests

**Interfaces (Produces):**

- Tables per the spec (amended 2026-12-17 after the pre-flight, S6): `orders.schemes.customers_version int NOT NULL DEFAULT 1`, bumped only when the customer set changes (a rename, a window change or an activation bumps `version`, never `customers_version`); `orders.scheme_customers (tenant_id, scheme_id, customers_version, customer_lead_id)`, PK all four, append-only. A scheme's customers are the rows at its `customers_version`; a change of customers writes the new set whole (≤ 500), so nothing is ever deleted and every past set stays readable. Index `idx_orders_scheme_customers_lead (tenant_id, customer_lead_id, scheme_id, customers_version)`; the applicable read joins `schemes.customers_version`.
- `orders.schemes` indexes: `idx_orders_schemes_tenant_created (tenant_id, created_at DESC, id DESC)`, `idx_orders_schemes_tenant_product (tenant_id, product_id, status, valid_from)`.
- `scheme.New(NewInput{ID, TenantID, Name, ProductID, SKU, ProductName string; BuyQuantity, FreeQuantity int32; AppliesTo AppliesTo; Customers []string; ValidFrom time.Time; ValidTo *time.Time; Author; Now})`, `Change(ChangeInput{Name *string; ValidTo **time.Time; AppliesTo *AppliesTo; Customers *[]string; ExpectedVersion int64; Author; Now})`, `Activate`, `Deactivate`, `AppliesOn(customerLeadID string, on time.Time) bool` (active, window holds, all or a listed customer), `FreeFor(quantity int32) int32` (`quantity / Buy * Free`), `Status(today) DisplayStatus` (`active|inactive|upcoming|expired`).
- Sentinels `ErrInvalid`, `ErrNotFound`, `ErrVersionConflict`.

- [ ] **Step 1: Write the failing tests**

```go
func TestScheme_New(t *testing.T) // 10+1; buy 0 → ErrInvalid; customers with applies_to all → ErrInvalid; 501 customers → ErrInvalid; valid_to before from → ErrInvalid
func TestScheme_FreeFor(t *testing.T) // 10+1: 9 → 0, 10 → 1, 25 → 2
func TestScheme_AppliesOn(t *testing.T) // inactive, before window, after window, other customer → false
func TestScheme_ChangeKeepsTheDeal(t *testing.T) // product, buy and free cannot change; version conflict → ErrVersionConflict
func TestScheme_RenameKeepsTheCustomerSet(t *testing.T) // rename, activate → version bumps, customers_version unchanged, AppliesOn the listed customer still true
func TestScheme_DisplayStatus(t *testing.T)
// integration
func TestOrdersSchemesMigration_Checks(t *testing.T) // DELETE as app role → 42501 on both tables; free 0 → 23514
```

- [ ] **Step 2-4:** FAIL → implement → PASS (`go test ./internal/orders/domain/scheme/...`, `go test -tags=integration -run "OrdersSchemesMigration|TestAppRoleHasPrivilegesOnEveryApplicationTable" ./internal/common/pg/...`, `go test ./internal/identity/...`, `task test:arch`).
- [ ] **Step 5: Commit** `feat(orders): schemes (buy x get y free) as company records with a versioned customer list, never deleted`.

---

### Task 19 (L3): Scheme persistence, reads and routes

**Files:** Create `adapters/{scheme_repository_pg.go,sql/schemes.sql}`, `app/command/scheme_commands.go`, `app/query/schemes.go`, `ports/schemes_http.go`, `adapters/schemes_explain_integration_test.go`, `cmd/api/orders_schemes_e2e_test.go`. Modify `ports/http.go` (`mux.Handle` lines), `ports/dto.go`, `app/app.go`, wiring, `commercepolicy/{policy.go,registry.go}` (`SchemeEnabled` default false, `InUse` for `pricing.scheme_enabled` once this task reads it), openapi, BFF notes.

**Interfaces (Produces):**

- `POST /api/v1/orders/schemes` `{name, product_id, buy_quantity, free_quantity, applies_to, customer_lead_ids?, valid_from, valid_to?}` → 201 `{id}` (product name and SKU from `CatalogReader`; unknown product → 422 `errors.product_id = ["not_found"]`; customers checked visible by `query.LeadVisible`); `orders.schemes.manage`.
- `GET /api/v1/orders/schemes?status=&product_id=&customer_lead_id=&q=&cursor=&page_size=` → `{items: [SchemeDto], next_cursor}`; `orders.quotations.read`; `q` matches name prefix-insensitive (`lower(name) LIKE lower() || '%'` over a `text_pattern_ops` index `idx_orders_schemes_tenant_name_lower`; `%`, `_` and `\` in the input are escaped before the match).
- `GET /api/v1/orders/schemes/{schemeId}` → `SchemeDto{ id, name, product_id, sku, product_name, buy_quantity, free_quantity, applies_to, customers: [{lead_id, name}], valid_from, valid_to?, status, display_status, version, created_at, created_by_name, updated_at? }`.
- `PATCH /api/v1/orders/schemes/{schemeId}` `{name?, valid_to?, applies_to?, customer_lead_ids?, expected_version}` → 200; `POST .../activation`, `POST .../deactivation` → 200.
- `GET /api/v1/orders/schemes/applicable?customer_lead_id=&product_ids=&on=` → `{items: [{product_id, schemes: [SchemeDto]}]}` — the customer's own schemes first, then company-wide, each by `free/buy` descending; at most 100 product ids (400 otherwise). Under `scheme_enabled = false` → `{items: []}`.
- Every list statement plan-gated: each `status`/`product_id`/`customer_lead_id`/`q` shape and the applicable read (`idx_orders_schemes_tenant_product` + `idx_orders_scheme_customers_lead`).

- [ ] **Step 1: Write the failing tests**

```go
func TestSchemesHTTP_ManageNeedsThePermission(t *testing.T)
func TestApplicableSchemes_CustomerFirstThenBest(t *testing.T)
func TestApplicableSchemes_SwitchedOffAnswersNone(t *testing.T)
func TestSchemeLists_UseTheirIndexUnderCustomAndGenericPlans(t *testing.T) // 5 companies × 2,000 schemes over 400 products; GiveBack; RequireProbes for GET by id
func TestE2E_SchemeLifecycle(t *testing.T) // create → list active → deactivate → list inactive → activate; PATCH stale version → 409; every write X-Command-Id replay once
func TestE2E_Schemes_LeadScope(t *testing.T) // a customer outside the caller's scope: 422 not_found on create (opaque); GET by id lists only visible customers + customers_hidden; list filtered by that customer → empty page; applicable for that customer → items []
func TestSchemesList_EscapesTheSearch(t *testing.T) // q "10%" matches the name "10% off" only, not every name starting "10"
```

- [ ] **Step 2-4:** FAIL → implement (`go tool sqlc generate`) → PASS (`go test ./internal/orders/...`, `go test -tags=integration -run "Scheme" ./internal/orders/... ./cmd/api/...`, `task test:arch`, `task sqlc:check`).
- [ ] **Step 5: Commit** `feat(orders): scheme routes, lists with filters, and the schemes that apply to a customer's products`.

---

### Task 20 (L3, after the L1 lane merges): Quotation lines take a scheme; free units are reserved, shipped and invoiced at zero value

**Files:** Modify `domain/quotation/quotation.go` (`LineItem.SchemeID`, `FreeQuantity`, `Validate`), `quotation/totals` code (`ComputeTotals` counts `Quantity` only; per-HSN quantity counts both), `app/command/quotation_commands.go` (`QuotationLine.SchemeID`, `priceLines`: policy on, scheme applies on the revision's business day, stamp free units), `domain/order/order.go` (`ConfirmedPerProduct` sums both; `scheme_valuation` frozen at `New`), migration `20261217040003_orders_order_scheme_valuation.sql` (`orders.orders.scheme_valuation text NULL CHECK IN (...)`), `app/command/order_commands.go` (`buildOrderConfirmed`), `integrationevents/order_confirmed.go` + Task 10's retried event (`OrderLineItem.FreeQuantity int32 "free_quantity,omitzero"`), `internal/inventory/ports/subscribers/reserve_stock.go` (`aggregateLines` adds free units; DPCO rate check unchanged), `domain/invoice/invoice.go` (HSN quantity), `ports/dto.go` (`LineItemDto.scheme_id?`, `free_quantity?`, `QuotationLineRequest.scheme_id?`; invoice lines `display_quantity`, `scheme_discount_paise` under `discount_equivalent`), `commercepolicy/registry.go` (`InUse` for `pricing.scheme_valuation`), `released_events.txt`, openapi, BFF notes.

**Interfaces (Produces):**

- `priceLines` refuses per line: policy off → `LineError{i, "scheme_id", ErrSchemesOff}` (422 `schemes_off`); scheme missing, inactive, another product, not for this customer or outside its window → `ErrSchemeNotApplicable` (422 `scheme_not_applicable`). Free units = `scheme.FreeFor(qty)`; 0 is allowed (the line keeps the scheme id).
- `order.New` freezes `scheme_valuation` from the policy when any line has a scheme (NULL otherwise); the invoice presents lines by it.
- `quotation.ComputeTotals` unchanged in value: taxable = `Quantity × UnitSalePaise` (discount applied as today).

- [ ] **Step 1: Write the failing tests**

```go
func TestComputeTotals_FreeUnitsCarryNoValue(t *testing.T) // 10 + 1 free at 10000 → taxable 100000; HSN quantity 11
func TestPriceLines_StampsTheSchemesFreeUnits(t *testing.T) // 25 units of a 10+1 → free 2
func TestPriceLines_SchemeRefusals(t *testing.T) // policy off → schemes_off on items[0].scheme_id; expired → scheme_not_applicable; other customer's scheme → scheme_not_applicable
func TestOrder_ConfirmedPerProductCountsFreeUnits(t *testing.T)
func TestOrder_FreezesTheSchemeValuation(t *testing.T) // policy changed after creation → the order keeps its valuation
func TestAggregateLines_ReservesFreeUnits(t *testing.T) // inventory
func TestInvoiceDto_DiscountEquivalentPresentation(t *testing.T) // 10 + 1 at 10000: display_quantity 11, scheme_discount_paise 10000, taxable unchanged
// integration
func TestE2E_SchemeFreeUnitsAreReservedAndShipped(t *testing.T) // quote with scheme → approve → confirm → waitFor held (reserve 11) → pack → invoice lines free 1 → dispatch → stock moved 11
```

- [ ] **Step 2-4:** FAIL → implement, record the events → PASS (`go test ./internal/orders/... ./internal/inventory/...`, `go test -tags=integration -run "E2E_SchemeFreeUnits|ShipOrderStock" ./cmd/api/... ./internal/inventory/...`, `task test:arch`).
- [ ] **Step 5: Commit** `feat(orders,inventory): quotation lines take a scheme; free units are priced at zero, reserved, shipped and shown by the company's valuation`.

### Task 21 (L3): Lane docs and heavy run

- [ ] `docs/BFF_API_CHANGES.md` section "Schemes"; `docs/MODULES.md` line. Commit `docs(orders): schemes`. Then Task 27's steps on `feat/w1-schemes`.

---

### Task 22 (L4, after 1.8 and 1.12): IRN records and the e-invoice worklist tables

**Files:** Create `migrations/20261217050001_orders_document_irns.sql`, `migrations/20261217050002_orders_document_irns_kept.sql`, `internal/orders/domain/einvoice/{irn.go,qr.go,repository.go}` + `einvoicetest/` (+ tests), `internal/common/pg/orders_irns_migration_integration_test.go`. Modify `internal/common/pg/{privileges.go,migrations_test.go}`, `docs/deploy/production-checklist.md`.

**Interfaces (Produces):**

- Tables per the spec: `orders.document_irns` (append-only: `{SELECT,INSERT}`; unique `(tenant_id, irn)`, unique `(tenant_id, replaces_id)`, `idx_orders_document_irns_document (tenant_id, document_kind, document_id, created_at DESC)`, and unique partial `uq_orders_document_irns_first (tenant_id, document_kind, document_id) WHERE replaces_id IS NULL`: one first record per document, so two concurrent first records cannot both live (pre-flight S7); its 23505 maps to 409 `irn_already_recorded`, and the person refetches and replaces with a reason), `orders.einvoice_queue` (`{SELECT,INSERT,UPDATE}`; `idx_orders_einvoice_queue_pending (tenant_id, issued_at DESC, document_id DESC) WHERE registered_at IS NULL`; a CHECK that `registered_at` never goes back to NULL is enforced by the only writer, `MarkRegistered`, which updates `WHERE registered_at IS NULL`).
- `einvoice.QRPayload{ SellerGstin, BuyerGstin, DocNo, DocTyp, DocDt, TotInvVal, ItemCnt, MainHsnCode, Irn, IrnDt string }`; `func ParseSignedQR(token string) (QRPayload, error)`: three base64url segments, the middle one JSON (the IRP's `data` claim string decoded when present); no signature check.
- `einvoice.NewRecord(in RecordInput{ID, TenantID, Kind DocumentKind, DocumentID, DocumentNumber, CompanyGSTIN, IRN, AckNo string; AckAt time.Time; SignedQR string; Replaces *Record; Reason string; Author; Now}) (*Record, error)`: IRN `^[0-9a-f]{64}$` (lowercased); ack `^[0-9]{1,20}$`; QR ≤ 8 000; payload `Irn`, `DocNo`, `SellerGstin` equal (else `*MismatchError{Field}`); a replacement needs a reason, a first record none.

- [ ] **Step 1: Write the failing tests**

```go
func TestParseSignedQR(t *testing.T) // a fixture token built in the test (header.payload.sig, base64url) → fields; two segments → error; payload not JSON → error
func TestNewRecord_Validation(t *testing.T) // 63-char IRN, uppercase normalised, ack with letters, QR too long
func TestNewRecord_RefusesAQrOfAnotherInvoice(t *testing.T) // DocNo differs → MismatchError{signed_qr}; Irn differs → {irn}; seller GSTIN differs → {signed_qr}
func TestNewRecord_ReplacementNeedsAReason(t *testing.T)
// integration
func TestOrdersIrnsMigration_AppendOnly(t *testing.T) // UPDATE/DELETE → 42501; same IRN twice → 23505; two replacements of one row → 23505; two first records of one document → 23505 on uq_orders_document_irns_first
```

- [ ] **Step 2-4:** FAIL → implement → PASS. **Step 5: Commit** `feat(orders): IRN records for invoices and credit notes, checked against the signed QR; the e-invoice worklist table`.

---

### Task 23 (L4): Record an IRN; the worklist fills at issue

**Files:** Create `app/command/record_irn.go`, `adapters/{irn_repository_pg.go,sql/irns.sql}`, `ports/einvoice_http.go`, `adapters/irns_explain_integration_test.go` (+ tests). Modify `app/command/invoice_commands.go` and `creditnote_commands.go` (enqueue the worklist row in the issuing transaction when the mode is `manual_irn` and the 1.8 snapshot's buyer GSTIN is set), `ports/{http.go,dto.go,errcodes.go}`, `internal/identity/domain/permission/permission.go` (`Orders.Invoices.EInvoice = "orders.invoices.einvoice"`), `role_catalog.go` (owner, admin, the accounts set), `commercepolicy/registry.go` (`InUse` for `einvoice.mode`), openapi, BFF notes.

**Interfaces (Produces):**

- The credit-note IRN write answers as `GET /api/v1/orders/credit-notes/{creditNoteId}` per ADR 0074 (pre-flight S8). That route is w1-documents' (its Go Task 13; purchase-stock adds an optional `goods` member to the same handler): this plan does not create it. This task adds only the `einvoice` member to that read's `CreditNoteDto`, and needs documents Task 13 on main.
- `POST /api/v1/orders/invoices/{invoiceId}/irn` and `POST /api/v1/orders/credit-notes/{creditNoteId}/irn` `{irn, ack_no, ack_at, signed_qr, reason?}` → 200 the document as its GET (`InvoiceDto` per 1.12; `CreditNoteDto`). Refusals: mode off → 409 `einvoice_off`; B2C document → 409 `irn_not_required`; IRN on another document → 409 `irn_already_recorded`; mismatch → 422 `irn_does_not_match` with `errors[field]`; a second record without `reason` → 422 `errors.reason = ["required"]`. One transaction: the record, then `einvoice_queue.registered_at` (one aggregate: the document's e-invoice registration; the invoice row itself is untouched).
- `InvoiceDto.einvoice` and `CreditNoteDto.einvoice`: `{ status: "not_required"|"pending"|"registered", irn?, ack_no?, ack_at?, signed_qr?, recorded_by_name?, recorded_at?, replaced_count }` (`not_required` when the mode is off at issue or the buyer has no GSTIN).
- 1.12's `GET /api/v1/orders/invoices` gains `einvoice=pending` over `idx_orders_einvoice_queue_pending` (plan-gated custom + generic, restrict_leads arm).

- [ ] **Step 1: Write the failing tests**

```go
func TestRecordIRN_FillsTheDocumentAndClearsTheWorklist(t *testing.T)
func TestRecordIRN_SameIrnTwice(t *testing.T) // on another invoice → irn_already_recorded
func TestRecordIRN_TwoFirstRecordsRace(t *testing.T) // two concurrent first records of one invoice → one 200, one 409 irn_already_recorded
func TestRecordCreditNoteIRN_AnswersTheCreditNoteAsItsGet(t *testing.T) // the 200 body equals documents' GET /orders/credit-notes/{id}, einvoice registered
func TestRecordIRN_RefusesAQrOfAnotherInvoice(t *testing.T)
func TestRecordIRN_OffAndB2CRefusals(t *testing.T)
func TestInvoiceOrder_QueuesAB2BInvoiceUnderManualIRN(t *testing.T) // B2C → no row; mode off → no row
func TestInvoicesList_EinvoicePendingReadsTheWorklistIndex(t *testing.T)
func TestE2E_RecordIRN_ReplaysOnce(t *testing.T)
```

- [ ] **Step 2-4:** FAIL → implement → PASS. **Step 5: Commit** `feat(orders): record an invoice's or credit note's IRN by hand; IRN-pending invoices listed`.

---

### Task 24 (L4): The INV-01 JSON to upload on the IRP

**Files:** Create `app/query/einvoice_json.go` (+ test with golden files `testdata/einvoice/inv01_intra.json`, `inv01_inter.json`, `crn01.json`), modify `ports/einvoice_http.go` (the file goes out through `tablehttp.SendFile`: w1-registers-exports owns `TestArch_OnlyTheExporterWritesFiles`, which allows `Content-Disposition` only in `internal/common/tablehttp` and `internal/documents/ports`; this task never writes the header itself; cross-slice ruling R-B4), openapi, BFF notes. Needs w1-registers-exports Go Task 2+ (`tablehttp.SendFile`) on main.

**Interfaces (Produces):** `GET /api/v1/orders/invoices/{invoiceId}/einvoice-json` and `GET /api/v1/orders/credit-notes/{creditNoteId}/einvoice-json` (`orders.invoices.einvoice`) → `application/json`, `Content-Disposition: attachment; filename="<number>.json"`; schema version `1.1`: `TranDtls{TaxSch:"GST", SupTyp:"B2B"}`, `DocDtls{Typ:"INV"|"CRN", No, Dt:"dd/mm/yyyy"}`, `SellerDtls`, `BuyerDtls{…, Pos}`, `ItemList[{SlNo, PrdDesc, IsServc:"N", HsnCd, Qty, FreeQty, Unit, UnitPrice, TotAmt, Discount, AssAmt, GstRt, IgstAmt, CgstAmt, SgstAmt, TotItemVal}]`, `ValDtls{AssVal, CgstVal, SgstVal, IgstVal, RndOffAmt, TotInvVal}` — every value from the 1.8 snapshot, rupees with two decimals. Refusals as Task 23 (`einvoice_off`, `irn_not_required`).

- [ ] **Step 1: Write the failing tests:** `TestEinvoiceJSON_IntraStateInvoice`, `TestEinvoiceJSON_InterStateInvoice`, `TestEinvoiceJSON_CreditNote`, `TestEinvoiceJSON_FreeUnitsAsFreeQty` (Task 20's free quantity in `FreeQty`), each against its golden file.
- [ ] **Step 2-4:** FAIL → implement → PASS. **Step 5: Commit** `feat(orders): the IRP INV-01 JSON of an invoice or credit note, to upload by hand`.

---

### Task 25 (L4): A B2B invoice without IRN does not leave

**Files:** Modify `domain/dispatchrequest/request.go` (`ReasonEinvoicePending`), `app/command/dispatch_saga.go`, `internal/dispatch/domain/consignmentnote/failurecode.go` (`FailureEinvoicePending`), the `cmd/api` list-equality proof, openapi, BFF notes.

**Interfaces (Produces):** `StartDispatchHandler` reads the worklist row of the order's invoice (orders schema, same module): pending → `reason = einvoice_pending`. Order of refusals: the existing ones, then Task 6's `payment_gate_not_met`, then `einvoice_pending` last (spec call 24; a test pins it: unpaid and IRN-pending → `payment_gate_not_met`).

- [ ] **Step 1: Write the failing tests:** `TestStartDispatch_IrnPendingIsRefused`, `TestStartDispatch_B2CNeedsNoIrn`, `TestE2E_DispatchWaitsForTheIrn` (manual_irn, B2B: dispatch → dispatch_failed einvoice_pending → record IRN → dispatch → dispatched).
- [ ] **Step 2-4:** FAIL → implement → PASS. **Step 5: Commit** `feat(orders,dispatch): under manual IRN a B2B invoice without its IRN is not dispatched`.

### Task 26 (L4): Lane docs and heavy run

- [ ] `docs/BFF_API_CHANGES.md` section "E-invoice (manual IRN)"; commit `docs(orders): manual e-invoicing`. Then Task 27's steps on `feat/w1-einvoice-irn`.

---

### Task 27: Heavy verification (each lane, last)

- [ ] gofmt clean; `go build ./...` and `go build -tags=integration ./...`; `go vet ./...`; `GOLANGCI_LINT_CACHE=$(mktemp -d) task lint`; `task sqlc:check`; `task test:arch`; `task test:int:compile`.
- [ ] `go test ./...` and the full integration run to a log with `EXIT=0` (`go test -tags=integration ./... > int.log 2>&1; echo EXIT=$?`).
- [ ] `grep -rn "InUse: false" internal/common/commercepolicy/registry.go` lists exactly the keys this lane leaves unread (the lane's commit message names them). Lanes run in parallel, so the list differs from main's at merge: the last lane to merge re-runs `task test:arch` after its rebase and re-checks the list against main.
- [ ] One review, one fix wave, then `chore(<module>): <lane> verified` with the plan-gate numbers if any changed. The report names the follow-ups: S17 automatic re-reservation; per-customer advance; IRN cancellation (S32); a scheme report (4.5).

---

## Self-review notes (pre-flight amendments, 2026-12-17)

Pre-flight scan `D:/tmp/product-audit/preflight-w1-sales-rules.md` (100 rows) and the cross-slice rulings from `preflight-w1-documents.md` (R-B1, R-B2, R-B4) are folded in. Every proposed ruling is adopted; none is countered (each was checked against plan 2's code on `feat/apply-credit-orders` head `42456d92`: `IsTokenLive` and its two statements, `ListChequesInHandForOrder`, `orders.cheque_allocations.amount_paise`, `CreateConsignmentNoteHandler`, `dispatch.order_reopens`, `Order.Cancel`, the credit-note routes).

- B1 → Task 3 (a waiver looked at only when short), Task 4 (one override recorded only when something is overridden; a needless reason ignored).
- B2 → Task 4: plan 2's `IsTokenLive` extended to `LiveTokenPaise`; no second reader; a bounced cheque token counts 0 (Tasks 4, 5, 6 share it).
- S1 → `InUse` flips sit with the first reader: Task 5 (dispatch gate keys), Task 15 (`eway.enforcement`); Global Constraints list every flip.
- S2 → Task 5 `SumChequesInHandAllocatedToOrder`: the order's allocated share of each cheque.
- S3 → Task 8: only reservation answers are replayed; `{}` rows answer nothing; `ReasonStockShort` joins `reasonsOf`; no migration.
- S4 → Task 9: `Cancel` returns the stock state to `none`.
- S5 → Task 16: `dispatch.order_invoices` stored fact, copied at note creation; no retry.
- S6 → Task 18 and the spec: `customers_version`.
- S7 → Task 22: one first IRN record per document.
- S8 → Task 23: the credit-note IRN write answers as w1-documents' `GET /orders/credit-notes/{id}` (its Task 13, a dependency); this plan does not create the route.
- S9 → Global Constraints: migration versions (and ADR numbers) assigned at merge time; file names here are placeholders.
- S12 → Task 19: customers filtered to the caller's lead scope, `customers_hidden`, empty page outside scope.
- S13 → Task 1: `tax.annual_return_filed` goes hidden and is named for the owner.
- Cross-slice R-B1 → Task 8 owns `inventory.order_stock_reserved.v1` with the printed batch facts; R-B2 (controller's deterministic ruling) → Task 9 creates `orders.order_batch_allocations` and its one stock handler writes it in the transaction that sets held; w1-documents only reads it; `order_stock_not_held` the one code; R-B4 → Task 24 sends through `tablehttp.SendFile`.
- Notes fixed: N1 (Task 6 label; refusal order in Tasks 6 and 25), N3/N21 (lane-merge wording), N4 (one BFF section), N5 (plan 2's names in Depends and Task 4), N7 (withdrawn note closed), N8 (last merger re-checks), N9 (checklist line), N11 (single read carries `stock_state`), N17/N26 (reused codes listed), N18 (`left_without_eway` cleared by a later attempt with an EWB; spec says exactly 15), N22 (Task 3 keeps the handler refusing `quotation_approved`), N23 (advance pre-checked before the gate), N25 (LIKE escaped; `customerNames`), three query bridges.
- Notes recorded, not changed: N2, N13 (textual merges only); N6 (a cheque token is judged against the advance at confirm only, by design: it arrives cleared by event); N24 (`full_payment` refuses until the receivable opens: a transient refusal the person retries, as the spec's contract says).

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Stock and e-way list refusals use the one list code `invalid_filter` (with `errors.stock` / `errors.eway` field keys), not `invalid_stock_filter` / `invalid_eway_filter`.

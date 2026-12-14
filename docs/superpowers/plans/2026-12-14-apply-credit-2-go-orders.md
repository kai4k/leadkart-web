# Apply credit 2: Go orders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Customer money is recorded as numbered receipts (RCT-0001) with or without bills, any customer credit is set against any open invoice or opening bill by an audited, reversible application, the receivables projection stores that settlement (`applied_in_paise` / `applied_out_paise`), and every reader of `orders.opening_cover()` reads the stored outstanding instead.

**Architecture:** Two new Orders tables: `orders.receipts` (an aggregate with a stored `on_account_paise`, optionally earmarked to an order as its token) and `orders.credit_applications` (append-only, the purchase shape). One write = one tenant transaction: an earmarked order first when there is one, then the receipt (row lock), then the receivable documents (each invoice through its order row lock, each opening through its receivable row lock) in one canonical order; the application repository refreshes every receivable row it touched. The order-confirm credit gate and the overdue hold count outstanding net of the customer's credit to apply; ageing, Home and the due alerts stay bill-wise. The hand-recorded `full` and `token` payments and their routes retire; refunds, cheque clearances and cheque returns stay `orders.payments`.

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 + pgx/v5, goose, Watermill outbox, testify + go-cmp, testcontainers (`//go:build integration`).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-14-apply-credit-design.md` ("Data", "Customers: orders.receipts", "Retired", "Tokens become receipts", "Correcting a receipt", "Refunds", "Outstanding", "Writes (Go)", "Oldest first").

**Repo:** `leadkart-go` (branch `feat/apply-credit-2-orders`, off the merged plan 1). Read `CLAUDE.md`, the tdl-discipline and verify-green skills first.

**Depends on plan 1:** `internal/common/settlement` (`OldestFirst`, `LineError`, `MaxApplications`, the codes). Plan 3 consumes this plan's `creditapplication` package and ledger.

## Global Constraints

- Every rule of plan 1's Global Constraints that is not purchase-specific holds here verbatim: append-only applications (SELECT + INSERT only, `pg.TablePrivilegeExceptions`), reversal shape and `reason`, ≤ `settlement.MaxApplications` lines, `applied_on` rules, refusal codes and statuses (`exceeds_credit` 409, `exceeds_outstanding` 409 on these routes, `not_same_party` 422, `target_not_open` 409, `source_not_credit` 409, `already_reversed` 409, `reversal_not_reversible` 409, `applied_before_document` 422, `already_cancelled` 409; `LineError` → `errors["applications[i].<field>"]`), ADR 0074 answers, `X-Command-Id` e2e replay per write route, openapi for every route, events one per fact, commits and verify-green.
- Source kinds `receipt | opening | invoice`; target kinds `invoice | opening`. Credit: a receipt's `on_account_paise` (not cancelled, earmark not `held`); an opening or invoice receivable with `outstanding_paise < 0` (credit = `-outstanding_paise`). Open: an invoice or opening receivable with `outstanding_paise >= 1` (an on-account opening is never open).
- Document dates: receipt `received_on`; opening `bill_date`; invoice the business day of `issued_at` (`expiry.BusinessDay` at the company offset).
- `outstanding = billed - received - credited - written_off + charges - applied_in + applied_out`, the CHECK `orders_receivables_adds_up_check` widened to it. `applied_in` = net applications (applications minus reversals) whose target is the document; `applied_out` = net applications whose source is the document.
- Receipts: number `RCT-0001` (company series, `documentnumber.KindReceipt`, prefix `RCT`); methods `upi | neft | rtgs | imps | cash | card_offline` (a cheque still goes to the register: `payment_cheque_use_register`, existing answer); `reference` unique per company when not empty (`payment_duplicate_reference`, the existing code); `on_account_paise` stored, `0..amount`, moved under the receipt's row lock; receipts are never edited, only cancelled.
- Earmark: `order_id` + `earmark` `none | held | applied | lifted`. Recording an earmarked receipt advances the order `quotation_approved → token_paid` in the same transaction (an order in any other state refuses: `token_payment_already_recorded` when `token_paid`, else `invalid_state_transition`); an earmarked receipt names the order's customer (`not_same_party`) and takes no applications (422 `validation_failed`, `errors.applications = ["earmarked_receipt_takes_no_applications"]`). A `held` receipt is no source (`source_not_credit`) and is not in the customer's credit to apply; the order's unpaid part and the unbilled exposure count it as today's token did.
- Lock order, everywhere a writer touches an earmarked receipt and its order: the **order first**, then the receipt. Otherwise: the receipt, then the receivable documents sorted (invoice 0, opening 1, then document id bytewise; an invoice is locked through `LockOrderForReceivable` on its order, an opening through `LockOpeningReceivable`).
- Retired (pre-launch, no shim): `POST /api/v1/orders/orders/{orderId}/token-payment`, `POST /api/v1/orders/orders/{orderId}/payments` with kind `full` (the route stays for `refund` only), `POST /api/v1/orders/opening-receivables/{openingReceivableId}/payments`; `orders.payments.opening_receivable_id` is dropped; a `full` or `token` payment row exists only with a `cheque_id` (cheque clearance is unchanged).
- Refund cap: a refund on an order is at most its invoice's credit not yet applied, `max(0, -outstanding_paise)`, read under the order's receivable lock; more, or an order with no invoice, is `exceeds_credit`.
- Credit gate: `Exposure.TotalPaise() = receivable (gross open) + unbilled − credit to apply`; the overdue hold blocks when the receivables overdue beyond the grace (due before `today − grace`) exceed the credit to apply; `credit_hold` answers `credit_to_apply_paise`. Ageing, Home, the due alerts and the receivables list stay bill-wise.
- Credit to apply (customer) = `orders.customer_credit_to_apply_paise(tenant, customer)` = sum of `on_account_paise` of its receipts not cancelled and not `held` + `-sum(outstanding_paise)` of its receivables below zero.
- Permissions: `orders.payments.record` for receipts, applications, reversals and cancellation; reads `orders.payments.read`, narrowed by the caller's lead scope (ADR 0075) as the receivables list is (`restrict_leads` + `lead_ids`; a record outside the scope is 404).
- Migrations from `20261215010001`.

## Review Focus

1. **A token taken, then the order cancelled.** The earmark lifts in the cancel's transaction, the money stays on account and becomes credit to apply; the order's later invoice (none) applies nothing. Test: Task 6 `TestCancelOrder_LiftsTheEarmark`.
2. **A receipt cancelled while its earmarked order is already confirmed (no invoice yet).** The order keeps its state (only `token_paid` goes back to `quotation_approved`, `Order.ReopenToken`), the receipt is cancelled; once invoiced, cancelling the token receipt reverses its application to the invoice and leaves the order alone. Test: Task 5 `TestCancelReceipt_EarmarkedOrder`.
3. **A customer with an unapplied advance and an overdue opening bill confirms an order.** Not held when the advance covers the overdue amount; held, with `credit_to_apply_paise` in the 409, when it does not. Test: Task 8 `TestConfirmOrder_OverdueHoldCountsCreditToApply`.
4. **An invoice paid twice (by cheque clearance and a receipt application) is refunded and applied at once.** Under the order lock one wins; the other is `exceeds_credit`. Test: Task 6 `TestRefundAndApplyOfOneInvoiceCreditQueue` (integration).
5. **A credit note after full payment makes the invoice a credit.** Its negative outstanding is a source offered in the customer's credits and applies to another invoice; `applied_out` keeps the row adding up. Test: Task 4 `TestApplyCredit_OverpaidInvoiceIsASource` (integration).

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                                                                                               | Responsibility                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `migrations/20261215010001_orders_receipts_and_credit_applications.sql`, `..._010002_orders_credit_applications_kept.sql`, `..._010003_orders_drop_opening_cover.sql`                                                                                                                                                                                                                              | Tables, projection columns and CHECK, retire hand payments, the credit function, drop `opening_cover()` and its indexes |
| `internal/orders/domain/receipt/{receipt.go,events.go,repository.go}` + `receipttest/`                                                                                                                                                                                                                                                                                                             | The receipt aggregate                                                                                                   |
| `internal/orders/domain/creditapplication/{creditapplication.go,check.go,events.go,repository.go,ledger.go}` + `creditapplicationtest/`                                                                                                                                                                                                                                                            | Applications, the pure line check, the ledger port                                                                      |
| `internal/orders/domain/{payment,documentnumber,customeraccount}/*.go`                                                                                                                                                                                                                                                                                                                             | Kinds narrowed, `KindReceipt`, the net gate                                                                             |
| `internal/orders/adapters/{receipt_repository_pg.go,credit_application_repository_pg.go,credit_ledger_pg.go,receivables_pg.go,payment_repository_pg.go,customer_account_repository_pg.go,home_facts_pg.go}`, `adapters/sql/{receipts.sql,credit_applications.sql,receivables.sql,receivables_list.sql,customer_accounts.sql,home_facts.sql,opening_receivables.sql,completeness.sql,payments.sql}` | Persistence and every reader                                                                                            |
| `internal/orders/integrationevents/credit_events.go`, `mapping.go`, `released_events.txt`                                                                                                                                                                                                                                                                                                          | Events                                                                                                                  |
| `internal/orders/app/command/{record_receipt.go,apply_credit.go,reverse_credit_application.go,cancel_receipt.go,earmark.go}`, modify `order_commands.go`, `invoice_commands.go`, `payment_commands.go`, `credit.go`, `cheque_commands.go` (only `KindToken` stays for clearance); delete `RecordTokenPaymentHandler`                                                                               | Orchestration                                                                                                           |
| `internal/orders/app/query/{receipts.go,credit_applications.go,customer_credits.go}`, modify `customer_accounts.go`, `receivables.go`, `opening_receivables.go`                                                                                                                                                                                                                                    | Reads                                                                                                                   |
| `internal/orders/ports/{receipts_http.go,credit_applications_http.go}`, modify `http.go`, `opening_receivables_http.go`, `customer_accounts_http.go`, `dto.go`, `helpers.go`, `errcodes.go`                                                                                                                                                                                                        | Routes                                                                                                                  |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`                                                                                                                                                                                                                                                                                                                                                      | Contract                                                                                                                |

---

### Task 1: Schema

**Files:**

- Create: the three migrations above; `internal/common/pg/orders_receipts_migration_integration_test.go`
- Modify: `pg.TablePrivilegeExceptions` + `migrations_test.go` (`"orders.credit_applications": {"SELECT","INSERT"}`); `orders.document_number_sequences.kind` CHECK gains `receipt`

**Interfaces:**

- Produces:
  - `orders.receipts (id uuid, tenant_id uuid, number_seq bigint CHECK > 0, customer_lead_id uuid, amount_paise bigint CHECK > 0, method text CHECK IN ('upi','neft','rtgs','imps','cash','card_offline'), reference text NOT NULL DEFAULT '' CHECK length ≤ 100, received_on date, notes text NOT NULL DEFAULT '' CHECK length ≤ 2000, on_account_paise bigint CHECK (on_account_paise BETWEEN 0 AND amount_paise), order_id uuid NULL, earmark text NOT NULL DEFAULT 'none' CHECK IN ('none','held','applied','lifted'), version bigint, created_at timestamptz, created_by_membership_id uuid NOT NULL, cancelled_at timestamptz NULL, cancel_reason text NOT NULL DEFAULT '' CHECK length ≤ 500, cancelled_by_membership_id uuid NULL)`; PK `(tenant_id, id)`; `UNIQUE (tenant_id, number_seq)`; `uq_orders_receipts_reference (tenant_id, reference) WHERE reference <> ''`; `CHECK ((order_id IS NULL) = (earmark = 'none'))`; `CHECK (earmark <> 'held' OR on_account_paise = amount_paise)`; cancellation trio consistent and `cancelled_at IS NULL OR on_account_paise = amount_paise`; FK `(tenant_id, order_id) → orders.orders`; indexes `idx_orders_receipts_tenant_created (tenant_id, created_at DESC, id DESC)`, `idx_orders_receipts_customer_created (tenant_id, customer_lead_id, created_at DESC, id DESC)`, `idx_orders_receipts_customer_on_account (tenant_id, customer_lead_id) INCLUDE (on_account_paise) WHERE on_account_paise > 0 AND cancelled_at IS NULL AND earmark <> 'held'`, `idx_orders_receipts_order_held (tenant_id, order_id) WHERE earmark = 'held'`, `idx_orders_receipts_tenant_received (tenant_id, received_on, id) WHERE cancelled_at IS NULL` (Home collections). RLS: SELECT, INSERT, UPDATE policies (no DELETE); REVOKE DELETE in `_kept`.
  - `orders.credit_applications`: plan 1's shape with `party_id` = the customer lead (no FK: ADR 0001), `source_kind IN ('receipt','opening','invoice')`, `target_kind IN ('invoice','opening')`, author `created_by_membership_id` / `operator_person_id` exactly one; same three indexes (`idx_orders_credit_apps_{party,source,target}`).
  - `orders.receivables` ADD `applied_in_paise bigint NOT NULL DEFAULT 0 CHECK >= 0`, `applied_out_paise bigint NOT NULL DEFAULT 0 CHECK >= 0`; `orders_receivables_adds_up_check` → `outstanding_paise = billed_paise - received_paise - credited_paise - written_off_paise + charges_paise - applied_in_paise + applied_out_paise`.
  - `orders.payments`: drop `opening_receivable_id` (its FK, CHECKs, index), `order_id` SET NOT NULL; ADD `orders_payments_hand_kinds_check CHECK (kind IN ('refund','cheque_return') OR cheque_id IS NOT NULL)`. The Up refuses (a `$guard$` with `RAISE EXCEPTION`, no rewrite) while a payment row on an opening or a hand-recorded `full`/`token` row exists: pre-launch databases are recreated, never backfilled.
  - `CREATE FUNCTION orders.customer_credit_to_apply_paise(p_tenant uuid, p_customer uuid) RETURNS bigint` (SQL, STABLE PARALLEL SAFE, SECURITY INVOKER): receipts arm through `idx_orders_receipts_customer_on_account`, receivables arm through the rebuilt `idx_orders_receivables_tenant_credits (tenant_id, customer_lead_id) INCLUDE (outstanding_paise) WHERE outstanding_paise < 0`.
  - `_drop_opening_cover`: `DROP FUNCTION orders.opening_cover(uuid, uuid)`; drop `idx_orders_receivables_openings` (only the cover read it). Applied after Task 7 moves the readers: this migration file is written in Task 7, not here.

- [ ] **Step 1: Write the failing integration tests**

```go
func TestOrdersReceiptsMigration_ReceiptChecks(t *testing.T) // held earmark with on_account < amount → check_violation; order_id without earmark → check_violation; duplicate non-empty reference → 23505; DELETE as app role → 42501
func TestOrdersCreditApplicationsMigration_AppendOnly(t *testing.T) // UPDATE/DELETE → 42501; a second reversal of one row → 23505
func TestOrdersReceivablesMigration_AddsUpWithApplications(t *testing.T) // an invoice row billed 10000, applied_in 4000, outstanding 6000 ok; outstanding 10000 with applied_in 4000 → check_violation
func TestOrdersPaymentsMigration_HandKindsNeedACheque(t *testing.T) // INSERT kind full without cheque_id → check_violation; refund without → ok
func TestOrdersCreditToApply_SumsReceiptsAndCredits(t *testing.T) // receipt on account 3000 + held receipt 5000 + cancelled receipt + opening outstanding -2000 + invoice outstanding -700 → 5700
```

- [ ] **Step 2: Run** `go test -tags=integration -run "OrdersReceipts|OrdersCreditApplications|OrdersReceivablesMigration|OrdersPaymentsMigration|OrdersCreditToApply|TablePrivilege" ./internal/common/pg/...` → FAIL.
- [ ] **Step 3: Write the two migrations**; `go tool sqlc generate`; keep the build green: the payment adapter stops writing `opening_receivable_id`, and this commit deletes `RecordPaymentHandler`'s opening branch, the `POST .../opening-receivables/{id}/payments` route and the `cmd/api` e2e calls to it (Task 9 replaces them with receipts).
- [ ] **Step 4: Run** the tests + `task test:int:compile` + arch → PASS.
- [ ] **Step 5: Commit** `feat(orders): receipts and credit applications tables, applied columns in the receivables projection, hand payments retired`.

---

### Task 2: Domain: receipt, application, the line check

**Files:**

- Create: `internal/orders/domain/receipt/*`, `internal/orders/domain/creditapplication/*` (+ tests, fakes)
- Modify: `internal/orders/domain/documentnumber/documentnumber.go` (`KindReceipt = "receipt"`, prefix `RCT`), `internal/orders/domain/payment/payment.go` (doc comment; `checkTarget` drops the opening; `New` refuses `KindFull`/`KindToken` without a `ChequeID`: `ErrInvalid` "a receipt is recorded as a receipt")

**Interfaces:**

- Consumes: `settlement.LineError`, `settlement.MaxApplications`.
- Produces:
  - `receipt`: `type ID string`; `type Method string` (the six); `type Earmark string` (`EarmarkNone`, `EarmarkHeld`, `EarmarkApplied`, `EarmarkLifted`); `type NewInput struct { ID ID; TenantID tenant.ID; NumberSeq int64; CustomerLeadID string; AmountPaise int64; Method Method; Reference, Notes string; ReceivedOn time.Time; OrderID string /* "" = none */; AppliedPaise int64; By membership.ID; Now time.Time }`; `func New(in NewInput) (*Receipt, error)` (`OrderID != ""` ⇒ earmark held and `AppliedPaise == 0`, else `ErrEarmarkTakesNoApplications`; `AppliedPaise ∈ [0, amount]`; a cheque is no receipt method: the package's own `ErrChequeUseRegister`, mapped to the existing cheque-register code); records `Recorded{ReceiptID, TenantID, CustomerLeadID, AmountPaise, OnAccountPaise, OrderID, At}`
  - methods: `UseCredit(amount int64, now time.Time) error` (cancelled or held → `creditapplication.ErrSourceNotCredit`; `> onAccount` → `creditapplication.ErrExceedsCredit`); `RestoreCredit(amount int64, now time.Time) error`; `ApplyEarmark(invoiceTotalPaise int64, now time.Time) (int64, error)` (held → applied; returns `min(onAccount, invoiceTotalPaise)`, takes it off on account; not held → `(0, nil)`); `LiftEarmark(now time.Time) bool` (held → lifted, true); `Cancel(reason string, by membership.ID, now time.Time) error` (`ErrAlreadyCancelled`; `onAccount != amount` → `ErrInvalid`); getters incl. `Number()` (`RCT-0001`, `documentnumber.Format`), `OrderID()`, `Earmark()`, `OnAccountPaise()`, `CancelledAt()`.
  - `type Repository interface { Add(ctx, r *Receipt) error /* ErrDuplicateReference */; GetByID(ctx, tid tenant.ID, id ID) (*Receipt, error); UpdateByID(ctx, tid tenant.ID, id ID, fn func(*Receipt) (bool, error)) error; ListHeldByOrder(ctx, tid tenant.ID, orderID string) ([]ID, error) }`
  - `creditapplication` (orders): the purchase package's types with orders kinds (`SourceReceipt`, `SourceOpening`, `SourceInvoice`; `TargetInvoice`, `TargetOpening`), `Author`, `Line`, `Application`, `Batch`, `NewBatch`, `NewReversal`, the same sentinels, events `Applied` / `Reversed` (fields as purchase's, `PartyID` the customer lead).
  - `type DocRef struct { Kind string /* "invoice" | "opening" */; ID string }`; `type Balance struct { Ref DocRef; PartyID string; DocumentDate time.Time; OutstandingPaise int64; OnAccount bool /* an on-account opening entry */ }`
  - `type Ledger interface { LockBalances(ctx context.Context, tid tenant.ID, refs []DocRef) (map[DocRef]Balance, error) }` (locks in the canonical order, answers each row read after its lock; an unknown ref is `ErrNotFound` wrapped in a `LineError` by the caller)
  - `func CheckLines(src Source, balances map[DocRef]Balance, lines []Line, appliedOn time.Time) error` with `type Source struct { Kind SourceKind; ID string; PartyID string; DocumentDate time.Time; CreditPaise int64 }`: party (`ErrNotSameParty`, source-level), source date, then per line in request order: target party (`LineError{i,"target_id",ErrNotSameParty}`), open (`OutstandingPaise < 1 || OnAccount` → `ErrTargetNotOpen`), date (`ErrAppliedBeforeDocument`), amount (`LineError{i,"amount_paise",ErrExceedsOutstanding}`); finally sum > `CreditPaise` → `ErrExceedsCredit`.

- [ ] **Step 1: Write the failing tests**

```go
func TestReceipt_NewKeepsTheRestOnAccount(t *testing.T) // amount 10000 applied 6000 → on account 4000, one Recorded event, Number() "RCT-0007" for seq 7
func TestReceipt_EarmarkedTakesNoApplications(t *testing.T) // OrderID + AppliedPaise 1 → ErrEarmarkTakesNoApplications; OrderID alone → Earmark held, on account == amount
func TestReceipt_HeldIsNoSource(t *testing.T) // UseCredit on held → ErrSourceNotCredit
func TestReceipt_ApplyEarmark(t *testing.T) // held 3000, invoice 10000 → 3000, on account 0, applied; held 12000, invoice 10000 → 10000, on account 2000; lifted → (0, nil)
func TestReceipt_Cancel(t *testing.T) // partly applied → ErrInvalid; restored → cancelled; again → ErrAlreadyCancelled
func TestPayment_HandFullAndTokenNeedACheque(t *testing.T) // New KindFull without ChequeID → ErrInvalid; with ChequeID → ok; KindRefund → ok
func TestCheckLines_Refusals(t *testing.T) // table, each with the exact error and LineError index/field
func TestCheckLines_OnAccountOpeningIsNeverATarget(t *testing.T)
func TestNewReversal_*(t *testing.T) // as plan 1 Task 3
```

- [ ] **Step 2: Run** `go test ./internal/orders/domain/...` → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS + `task test:arch`.
- [ ] **Step 5: Commit** `feat(orders): receipt aggregate (RCT series, earmark), credit applications and their line check`.

---

### Task 3: Persistence, the projection refresh, events

**Files:**

- Create: `adapters/sql/receipts.sql`, `adapters/sql/credit_applications.sql`, `adapters/{receipt_repository_pg.go,credit_application_repository_pg.go,credit_ledger_pg.go}`, `integrationevents/credit_events.go`
- Modify: `adapters/sql/receivables.sql` (both refreshes), `adapters/receivables_pg.go`, `integrationevents/mapping.go`, `internal/architecture/testdata/released_events.txt` (record mode)
- Test: `internal/orders/adapters/{receipts,credit_applications}_integration_test.go`

**Interfaces:**

- Produces:
  - `RefreshReceivable` (invoice) gains two laterals and the terms: `ai.total` = `SUM(CASE WHEN reverses_id IS NULL THEN amount_paise ELSE -amount_paise END)` of applications `WHERE target_kind = 'invoice' AND target_id = i.id` (through `idx_orders_credit_apps_target`), `ao.total` the same `WHERE source_kind = 'invoice' AND source_id = i.id` (`idx_orders_credit_apps_source`); `outstanding = grand_total - pay.net - cn.total - wo.total + bc.total - ai.total + ao.total`; both columns in the `ON CONFLICT` update. `RefreshOpeningReceivable` likewise for `opening` (its `pay` lateral is gone: `received_paise` is 0).
  - `credit_ledger_pg.go`: `LockBalances` sorts refs (invoice 0, opening 1, id), takes `LockOrderForReceivable` (via `OrderOfInvoice`) / `LockOpeningReceivable`, then reads each row with a new `GetBalancesForUpdate`-free read `ReceivableBalances :many` (`document_kind, document_id, customer_lead_id, issued_at, outstanding_paise, opening kind` by `(tenant_id, document_kind, document_id) = ANY` pairs), answering `Balance`; an opening's `DocumentDate` is `bill_date` (its `issued_at` is midnight UTC of it), an invoice's the business day of `issued_at` (the offset read from the policy replica the adapter already reads for due dates).
  - `CreditApplicationRepository.Add(ctx, b)` inserts the batch (one statement), refreshes every `invoice`/`opening` document named as source or target (invoice → `RefreshReceivable` on its order; openings → one `RefreshOpeningReceivable` with all ids), drains events. Must run inside the caller's tx (`ErrNoTx` otherwise).
  - Events: `orders.receipt_recorded.v1{ tenant_id, receipt_id, customer_lead_id, amount_paise, on_account_paise, order_id?, occurred_at_utc }`, `orders.credit_applied.v1` and `orders.credit_application_reversed.v1` (plan 1's fields, `customer_lead_id` for `supplier_id`), `orders.receipt_cancelled.v1{ tenant_id, receipt_id, customer_lead_id, amount_paise, reason, occurred_at_utc }`.

- [ ] **Step 1: Write the failing tests**

```go
func TestReceiptRepo_RoundTripAndDuplicateReference(t *testing.T)
func TestCreditApplicationRepo_RefreshesSourceAndTargets(t *testing.T) // opening -5000 applied 3000 to an invoice of 10000 → opening row applied_out 3000 outstanding -2000; invoice row applied_in 3000 outstanding 7000; reversal → both back
func TestCreditApplicationRepo_ReceiptSourceRefreshesOnlyTargets(t *testing.T)
func TestCreditLedger_LocksInCanonicalOrder(t *testing.T) // refs [opening o2, invoice i9, invoice i1] → pg_locks / RequireQueued show i1's order, i9's order, o2's row
func TestCreditApplicationRepo_OneOutboxRowPerBatch(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement**, record events. **Step 4: Run** + arch + `task sqlc:check` → PASS.
- [ ] **Step 5: Commit** `feat(orders): persist receipts and applications; the projection stores applied in and out`.

---

### Task 4: Record a receipt; apply credit

**Files:**

- Create: `app/command/record_receipt.go`, `apply_credit.go` (+ tests)
- Modify: `app/command/order_commands.go` (delete `RecordTokenPaymentHandler`), `payment_commands.go` (refund only; `ErrTokenPaymentRoute` deleted), `app/app.go`, wiring

**Interfaces:**

- Produces:
  - `type RecordReceiptCommand struct { TenantID tenant.ID; By membership.ID; CustomerLeadID string; AmountPaise int64; Method string; Reference, Notes string; ReceivedOn time.Time; Today time.Time; OrderID string; Applications []creditapplication.Line }`; `type RecordReceiptResult struct { ReceiptID receipt.ID; Number string }`; `func (h RecordReceiptHandler) Handle(ctx, cmd) (RecordReceiptResult, error)`
  - Order (one tx): `OrderID` set → `orders.UpdateByID` (customer match else `ErrNotSameParty`; `RecordTokenPayment`; `token_paid` already → `order.ErrTokenAlreadyRecorded`), allocate the number, `receipt.New`, `receipts.Add`. Else: allocate, `receipt.New(AppliedPaise = sum)`, `receipts.Add`, then (when lines) `ledger.LockBalances(targets)`, `CheckLines(Source{receipt, id, customer, ReceivedOn, CreditPaise: sum}, …, ReceivedOn)`, `apps.Add(NewBatch(source receipt, AppliedOn = ReceivedOn))`. `ReceivedOn` after `Today` → `ErrInvalid` (ports: `date_in_future`).
  - `type ApplyCreditCommand struct { TenantID tenant.ID; Author creditapplication.Author; PartyID string; SourceKind creditapplication.SourceKind; SourceID string; AppliedOn, Today time.Time; Lines []creditapplication.Line }`; `func (h ApplyCreditHandler) Handle(ctx, cmd) error`: receipt source → `receipts.UpdateByID` (`UseCredit(sum)` after `CheckLines` with `CreditPaise = OnAccountPaise`); opening/invoice source → the source ref joins the targets in ONE `LockBalances` call, `CreditPaise = -OutstandingPaise` (≥ 1, else `ErrSourceNotCredit`); then `apps.Add`.
  - `ConfirmOrderHandler.unpaid` = `GrandTotal − payments net − held receipts of the order` (`receipts.ListHeldByOrder` + `GetByID`).

- [ ] **Step 1: Write the failing tests** (unit vs fakes, then integration)

```go
func TestRecordReceipt_WithBillsAndOnAccount(t *testing.T) // 10000 with invoice 6000 → receipt on account 4000, one batch, receivable outstanding down 6000 (fake ledger)
func TestRecordReceipt_NoBillsIsAnAdvance(t *testing.T)
func TestRecordReceipt_EarmarkAdvancesTheOrder(t *testing.T) // quotation_approved → token_paid; earmark held; a second earmarked receipt → order.ErrTokenAlreadyRecorded, nothing written
func TestRecordReceipt_EarmarkOfAnotherCustomersOrder(t *testing.T) // → ErrNotSameParty
func TestRecordReceipt_ChequeGoesToTheRegister(t *testing.T)
func TestApplyCredit_FromReceiptOpeningAndInvoice(t *testing.T) // table of the three sources
func TestApplyCredit_Refusals(t *testing.T) // every spec code, nothing written
// integration:
func TestApplyCredit_OverpaidInvoiceIsASource(t *testing.T) // invoice 10000 paid by cheque 10000, credit note 2000 → outstanding -2000; applied 2000 to another invoice → source applied_out 2000, outstanding 0
func TestApplyCredit_ConcurrentWritersOfOneReceiptQueue(t *testing.T)
func TestConfirmOrder_UnpaidCountsTheHeldReceipt(t *testing.T) // order 100000, held receipt 30000 → gate order total 70000
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(orders): record a receipt with or without bills (a token is an earmarked receipt); apply any customer credit to open bills`.

---

### Task 5: Reversal and receipt cancellation

**Files:** Create `app/command/reverse_credit_application.go`, `cancel_receipt.go` (+ tests); modify `app/app.go`, wiring.

**Interfaces:**

- Produces:
  - `ReverseCreditApplicationCommand{ TenantID; Author; ApplicationID creditapplication.ID; Reason string; Today time.Time }` → `(SourceRef{Kind, ID}, error)`: read the application, `NewReversal`, lock the source (receipt `UpdateByID` + `RestoreCredit`, or include its ref in `LockBalances`) and the target ref, `apps.Add(reversal)` (the refresh puts both receivables back).
  - `CancelReceiptCommand{ TenantID; By membership.ID; ReceiptID receipt.ID; Reason string; Today time.Time }`: read the receipt unlocked; when it names an order, `orders.UpdateByID` first (`ReopenToken` only when the receipt is `held` and the order is `token_paid`; any other state is left alone); then `receipts.UpdateByID`: `ErrAlreadyCancelled`, reverse each live application (`apps.ListLiveBySource`, targets locked through `LockBalances` in one call), `RestoreCredit` each, `Cancel`. A `held` receipt has no applications: its earmark is lifted by the cancel (`earmark` stays `held` → set `lifted` inside `Cancel`).

- [ ] **Step 1: Write the failing tests**

```go
func TestReverseCreditApplication_PutsBothSidesBack(t *testing.T)
func TestReverseCreditApplication_Refusals(t *testing.T) // ErrNotReversible, ErrAlreadyReversed, blank reason, not found
func TestCancelReceipt_ReversesOnlyLiveApplications(t *testing.T)
func TestCancelReceipt_EarmarkedOrder(t *testing.T) // held + token_paid → order quotation_approved; held + confirmed → order unchanged, receipt cancelled; applied (invoiced) → its application reversed, order unchanged
func TestCancelReceipt_Twice(t *testing.T) // → ErrAlreadyCancelled
// integration:
func TestCancelReceipt_LocksTheOrderBeforeTheReceipt(t *testing.T) // concurrent invoice issue of the earmarked order and the cancel: one waits, no deadlock (40P01 never), the final state is consistent
```

- [ ] **Step 2-4:** run FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(orders): undo an application by a reversing entry; cancel a receipt (its applications reversed, a token's order reopened)`.

---

### Task 6: Invoice applies the earmark; cancel lifts it; refunds capped

**Files:** Modify `app/command/invoice_commands.go`, `order_commands.go` (`CancelOrderHandler` takes a `pg.UnitOfWork` and the receipts), `payment_commands.go` (refund cap), `app/command/earmark.go` (create: the shared step), wiring; the auto-invoice subscriber needs no change (it calls the same handler).

**Interfaces:**

- Produces:
  - `func applyEarmarks(ctx context.Context, d earmarkDeps, tid tenant.ID, o *order.Order, invoiceID string, invoiceTotal int64, author creditapplication.Author, now time.Time) error` in `earmark.go`: inside the invoice tx, after `invoices.Add` and `AttachInvoice`: `receipts.ListHeldByOrder`; for each (id order): `receipts.UpdateByID` → `ApplyEarmark(remaining)`; a positive amount → `ledger.LockBalances({invoice})` + `apps.Add(NewBatch(source receipt, target invoice, AppliedOn = the invoice's business day))`. The author is whoever issues the invoice (`cmd.IssuedByMembership`).
  - `CancelOrderHandler.Handle`: one tx: `orders.UpdateByID(Cancel)`, then each held receipt `LiftEarmark`.
  - Refund: `RecordPaymentHandler` (kind `refund` only; any other kind → `ErrInvalid`, ports `validation_failed`) runs in a tx: `LockOrderForReceivable`, read the invoice's receivable (`ReceivableOfInvoice`); none or `amount > max(0, -outstanding)` → `creditapplication.ErrExceedsCredit`; else add.

- [ ] **Step 1: Write the failing tests**

```go
func TestInvoiceOrder_AppliesTheEarmarkedToken(t *testing.T) // held 30000, invoice 100000 → application 30000 receipt→invoice by the issuer, receivable outstanding 70000, earmark applied
func TestInvoiceOrder_EarmarkAboveTheTotalKeepsTheRest(t *testing.T) // held 120000, invoice 100000 → 100000 applied, 20000 on account (credit to apply)
func TestCancelOrder_LiftsTheEarmark(t *testing.T) // earmark lifted, on account unchanged, credit to apply rises by it
func TestRefund_CappedAtTheInvoicesUnappliedCredit(t *testing.T) // outstanding -2000: refund 2000 ok; 2001 → ErrExceedsCredit; no invoice → ErrExceedsCredit
// integration:
func TestRefundAndApplyOfOneInvoiceCreditQueue(t *testing.T) // concurrent refund 2000 and application 2000 from an invoice at -2000 → one wins, the other ErrExceedsCredit
```

- [ ] **Step 2-4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(orders): an invoice applies its order's token, a cancelled order lifts it, refunds are capped at the invoice's unapplied credit`.

---

### Task 7: Every reader on the stored outstanding; `opening_cover()` dropped

**Files:**

- Modify: `adapters/sql/receivables_list.sql` (`ListReceivablesPage`, `ListReceivablesToAlert`), `home_facts.sql` (`HomeReceivablesTotals`, `HomeOverdueReceivables`, `HomeCollectedByDay`, `HomeRecentPayments`, `HomeRecentPaymentsOfLeads`), `customer_accounts.sql` (`ListCustomerAccountsPage`), `opening_receivables.sql` (`OpeningReceivableBalance`), `completeness.sql` (`CompletenessOpeningReceivableCounts`), the Go readers that map their rows; every plan gate test that seeds them (`home_facts_integration_test.go`, `customer_accounts_integration_test.go`, `receivable_scan_integration_test.go`, the receivables list gate)
- Create: `migrations/20261215010003_orders_drop_opening_cover.sql`

**Interfaces:**

- Produces:
  - `ListReceivablesPage` / `ListReceivablesToAlert`: no cover lateral; `outstanding_paise` is the row's; the receivable row answers `applied_in_paise` and `applied_out_paise` (the `credit_applied_paise` column is gone). `ListReceivablesPage` rows also answer `customer_credit_to_apply_paise` = `orders.customer_credit_to_apply_paise(r.tenant_id, r.customer_lead_id)` per page row (page-bounded probes of the two partial indexes; the to-fix note of plan 4).
  - `HomeReceivablesTotals`, `HomeOverdueReceivables`: the open-due walk only, bill-wise gross.
  - `HomeCollectedByDay`: receipts (`received_on` on the business-day grid, not cancelled; through `idx_orders_receipts_tenant_received`) UNION ALL the cheque clearances (`full`/`token` payments) minus cheque returns as today; `HomeRecentPayments(OfLeads)`: the newest of receipts (not cancelled) and cheque clearances. Each arm keeps its own index; the scoped form stays per lead.
  - `ListCustomerAccountsPage`: `credits` CTE and `cover` gone; `open` aggregates gross; `credit_to_apply_paise` per listed customer through the function; `outstanding_paise` answered = open − credit to apply (the net balance); a customer with only credit to apply is listed (it owes nothing).
  - `OpeningReceivableBalance`, `CompletenessOpeningReceivableCounts`: the stored row only.

- [ ] **Step 1: Write the failing tests** (adjust each existing gate's seed to applications instead of cover expectations; assertions loosened nowhere)

```go
func TestReceivablesList_ReadsStoredSettlement(t *testing.T) // opening 600 + 800, an opening credit 1000 applied 600+400 → listed: the 800 bill at 400; nothing at 0; applied_in answered
func TestReceivablesToAlert_SkipsWhatApplicationsCleared(t *testing.T)
func TestHomeCollectedByDay_CountsReceipts(t *testing.T) // receipt 5000 today + cheque clearance 3000 − cheque return 1000 + a cancelled receipt → 7000
func TestCustomerAccountsList_NetBalanceAndCreditToApply(t *testing.T)
func TestOpeningCoverIsGone(t *testing.T) // to_regprocedure('orders.opening_cover(uuid,uuid)') IS NULL after migrations
// existing plan gates (custom AND generic, GiveBack, RequireProbes) rerun on the new statements and the new arms
```

- [ ] **Step 2: Run** the orders adapter integration package → FAIL. **Step 3: Implement**, write `_drop_opening_cover`. **Step 4: Run** → PASS; `grep -rn opening_cover internal migrations/2026121501*` finds no reader.
- [ ] **Step 5: Commit** `refactor(orders): every receivables reader reads stored settlement; Home counts receipts; opening_cover dropped`.

---

### Task 8: The net credit gate and the overdue hold

**Files:** Modify `domain/customeraccount/account.go` (+ test), `customeraccounttest/fake_repository.go`, `adapters/sql/customer_accounts.sql` (`CustomerExposure`), `adapters/customer_account_repository_pg.go`, `app/command/credit.go`, `order_commands.go` (`creditGate`), `app/query/customer_accounts.go`, `ports/dto.go` (`CreditHoldProblem`, `CustomerAccountDto`), `ports/helpers.go`.

**Interfaces:**

- Produces:
  - `Exposure{ ReceivablePaise /* gross open */; UnbilledPaise; CreditToApplyPaise int64; OldestDueOn *time.Time; OverduePaise int64 }`; `TotalPaise() = ReceivablePaise + UnbilledPaise − CreditToApplyPaise`.
  - `GateInput` loses nothing, gains `OverduePaise, CreditToApplyPaise int64`; `overdue()` = `BlockOnOverdue && OverduePaise > CreditToApplyPaise` (OverduePaise already cut at `today − grace`).
  - `creditGate` passes `expiry.BusinessDay(now, rules.OffsetMinutes).AddDate(0,0,-rules.OverdueGraceDays)` as `overdueBefore` (the query side already does).
  - `CustomerExposure` SQL: gross open (`outstanding_paise >= 1`), `credit_to_apply_paise` (the function), overdue gross, unbilled = confirmed/packed orders' `grand_total − payments net − held receipts`, each part one index.
  - `CreditHoldError.CreditToApplyPaise`; the 409 body `credit_hold` gains `credit_to_apply_paise`; `CustomerAccountDto` gains `credit_to_apply_paise`.

- [ ] **Step 1: Write the failing tests**

```go
func TestEvaluate_OverdueHeldOnlyBeyondTheCreditToApply(t *testing.T) // overdue 5000, credit 5000 → no overdue reason; credit 4999 → overdue
func TestEvaluate_LimitIsJudgedNet(t *testing.T) // receivable 90000, credit 30000, limit 80000, order 20000 → 80000 ≤ 80000 passes; credit 29999 → over_limit
func TestConfirmOrder_OverdueHoldCountsCreditToApply(t *testing.T) // integration: advance receipt 50000 on account, overdue opening 40000 → confirm ok; overdue 60000 → 409, credit_to_apply_paise 50000
func TestCustomerExposure_PlanGate(t *testing.T) // custom + generic on its indexes
```

- [ ] **Step 2-4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(orders): the credit gate and the overdue hold count outstanding net of the credit to apply`.

---

### Task 9: HTTP and the contract

**Files:** Create `ports/receipts_http.go`, `ports/credit_applications_http.go` (+ tests); modify `ports/http.go`, `opening_receivables_http.go`, `dto.go`, `helpers.go`, `errcodes.go`; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`; `cmd/api/orders_credit_e2e_test.go`; update the e2e tests that used the retired routes (`commerce_integrity*`, `http_flow`, `cheques`, `receivables_review`, ...: each moves to `POST /orders/receipts`).

**Interfaces:**

- Produces:
  - `POST /api/v1/orders/receipts` `RecordReceiptRequest{ customer_lead_id, amount_paise, method, reference?, received_on, notes?, order_id?, applications: [ApplicationLineDto{ target_kind: "invoice"|"opening", target_id, amount_paise }] }` → `201 {id, number}`
  - `GET /api/v1/orders/receipts?customer_lead_id=&cursor=&limit=` → `{items: [ReceiptRowDto{ id, number, customer_lead_id, customer_name, amount_paise, on_account_paise, method, reference, received_on, order_id?, earmark, cancelled_at? }], next_cursor}` newest first
  - `GET /api/v1/orders/receipts/{receiptId}` → `ReceiptDto` (the row + `notes`, `cancel_reason`, `created_by_membership_id`, `created_at`)
  - `POST /api/v1/orders/receipts/{receiptId}/cancellations` `{reason}` → `200 ReceiptDto`
  - `POST /api/v1/orders/credit-applications` `{party_id, source_kind, source_id, applied_on?, applications}` → `200` the source as its GET (`ReceiptDto` | `OpeningReceivableDto` | `ReceivableDto` of the invoice)
  - `POST /api/v1/orders/credit-applications/{applicationId}/reversals` `{reason}` → `200` the source
  - Retired routes answer 404/405 (removed from the mux and the spec).
  - `ReceivableDto` / `OpeningReceivableDto`: `credit_applied_paise` → `applied_in_paise`, `applied_out_paise`; the opening detail loses its `payments`.
  - Refusal rows as plan 1 Task 7 with orders sentinels; `receipt.ErrDuplicateReference` 409 `payment_duplicate_reference`; `receipt.ErrEarmarkTakesNoApplications` 422 `validation_failed` (`errors.applications`); `receipt.ErrNotFound` 404 `receipt_not_found`.

- [ ] **Step 1: Write the failing tests**

```go
func TestOrdersHTTP_ReceiptRoutesNeedPaymentsRecord(t *testing.T)
func TestOrdersHTTP_RetiredRoutesAreGone(t *testing.T) // token-payment, opening payments → 404/405; POST /orders/{id}/payments kind full → 422 validation_failed
func TestE2E_OrdersReceipt_WithAndWithoutBills(t *testing.T) // receipt with one invoice → receivable 0; advance → credit to apply on the customer account
func TestE2E_OrdersOpeningCreditAppliedOldestFirstThenUndone(t *testing.T)
func TestE2E_OrdersTokenReceiptAppliedOnInvoice(t *testing.T) // earmarked receipt → order token_paid → confirm → pack → invoice → receivable outstanding = total − token
func TestE2E_OrdersReceiptCancellation(t *testing.T)
func TestE2E_OrdersCreditWrites_ReplayWritesOnce(t *testing.T) // receipts, applications, reversal, cancellation: each X-Command-Id replayed once
func TestE2E_OrdersReceipts_LeadScope(t *testing.T) // a rep outside the customer's scope: list omits it, GET 404, apply 404
```

- [ ] **Step 2-4:** FAIL → implement (+ openapi, BFF notes) → PASS; `task test:arch`, `go test -run TestWriteAudit ./cmd/api/...`, `task ci:openapi`.
- [ ] **Step 5: Commit** `feat(orders): receipt, credit application, reversal and cancellation routes; full and token payment routes retired`.

---

### Task 10: Reads: applications list and a customer's credits

**Files:** Create `app/query/{receipts.go,credit_applications.go,customer_credits.go}` (+ tests), `adapters/credit_reads_explain_integration_test.go`; modify `adapters/sql/{receipts.sql,credit_applications.sql}`, the reader adapter, `ports/*`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`.

**Interfaces:**

- Produces:
  - `GET /api/v1/orders/credit-applications?party_id=&source_id=&target_id=` (exactly one, else 400 `invalid_filter`), lead-scoped, `CreditApplicationDto` as plan 1 (numbers: `RCT-…`, the invoice number, the opening number)
  - `GET /api/v1/orders/customers/{customerLeadId}/credits` → `CustomerCreditsDto{ credit_to_apply_paise, credits: [{ source_kind, source_id, number, date, available_paise }] }` (receipts not held / cancelled with on account > 0; receivables below zero; oldest date first); 404 outside the lead scope
  - SQL `ListReceiptsPage` (`customer_lead_id` a catch-all narg, read through `pg.Transactor.JoinTxPgxTenantCustomPlans` as the receivables list is; gated per filter shape), `GetReceipt`, `ListCreditApplicationsBy{Party,Source,Target}`, `ListCustomerCredits`

- [ ] **Step 1: Write the failing tests**

```go
func TestCustomerCredits_EveryKindOfCredit(t *testing.T)
func TestReceiptsAndApplicationLists_UseTheirIndexUnderCustomAndGenericPlans(t *testing.T) // 5 companies × 6,000 receipts / applications over 800 customers; GiveBack; RequireProbes on the number reads; restrict_leads arm included
func TestCustomerCredits_ReadsThePartialIndexes(t *testing.T)
```

- [ ] **Step 2-4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(orders): receipts list and detail, credit application lists, a customer's credits to apply`.

---

### Task 11: Heavy verification

- [ ] Plan 1 Task 9's steps, verbatim, on this branch (gofmt, both builds, `GOLANGCI_LINT_CACHE=$(mktemp -d) task lint`, `task ci`, `task sqlc:check`, `task ci:openapi`, full integration to a log with `EXIT=0`, `task ci:migrations`), plus `grep -rn "opening_cover\|token-payment\|KindFull" internal --include=*.go | grep -v _test` showing only the cheque clearance's `KindFull`/`KindToken`. Fix wave, then commit `chore(orders): apply-credit orders verified` with the read numbers if anything changed.

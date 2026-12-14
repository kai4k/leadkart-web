# Apply credit 2: Go orders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Customer money is recorded as numbered receipts (RCT-0001) with or without bills; any customer credit is set against any open invoice or opening bill by an audited, reversible application; a token is a receipt earmarked to its order and applied to its invoice by a saga; cancelling an order or a token receipt with money on it asks the person what happens to the money and the order; advances can be refunded (RFD-0001); the receivables projection stores settlement (`applied_in_paise` / `applied_out_paise`) and `orders.opening_cover()` is gone.

**Architecture:** Two aggregates, two locks (owner, 2026-12-15). A customer's **money** (its receipts, advance refunds, applications, cheques, payments, credit notes, write-offs and the receivable rows) is one aggregate under the customer lock **P** (`LockCustomerAccount`, an advisory xact lock on tenant + lead). An **order**'s lifecycle is its own aggregate under its row lock **O**. Order and money meet only by in-module events through the outbox (idempotent subscribers, replay-safe only where a late delivery cannot do harm), a saga with a visible Pending state: a token receipt is saved `pending`, the order accepts or refuses it, the money side holds or releases it; an issued invoice makes the money side open its receivable and apply the held token; a cancel carries the person's money choice to the money side, which settles it and records the outcome. The credit gate and the overdue hold count outstanding net of the credit to apply; ageing, Home and the due alerts stay bill-wise.

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 + pgx/v5, goose, Watermill cqrs + SQL outbox, testify + go-cmp, testcontainers (`//go:build integration`).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-14-apply-credit-design.md` (owner approved 2026-12-14, amended 2026-12-15, commit 092c596d): "Data", "Customers: orders.receipts", "Retired", "Tokens become receipts", "Correcting a receipt", "Cancelling with money on it", "Refunds", "Outstanding", "Writes (Go)", "Oldest first".

**Repo:** `leadkart-go`, branch `feat/apply-credit-orders` (off the merged plan 1). Read `CLAUDE.md`, ADR 0086 (sagas), 0082 (event pins), 0083, 0087, and the tdl-discipline and verify-green skills first.

**Depends on plan 1:** `internal/common/settlement` (`OldestFirst`, `LineError`, `MaxApplications`, `Code*`); the purchase `creditapplication` package is the shape copied here. Plan 3 consumes this plan's `creditapplication` package, `MoneyLock` and `Balances`.

## Locks: the rule, the writers, why it cannot deadlock

**Lock kinds.** N = one non-money aggregate row: the order row O (`orders.UpdateByID` over `GetOrderByIDForUpdate`, `FOR NO KEY UPDATE` from Task 3), an approval row, a deposit slip row. P = a customer's money lock. M = money rows of that customer (receipt, receivable, cheque, opening receivable rows), locked or updated only under P. K = a document counter row (`orders.document_number_sequences (tenant, kind)`, `orders.invoice_number_sequences (tenant, FY, kind)`), company-wide.

**Rules.**

- R1. A transaction holds at most one N, taken before any P. The N-then-P writers: confirm (O then P, the credit gate's consistent read), cancel order and a receipt cancel's `cancel_order` (O then P, T10 and T9: the money check and the cancel are one step against every money writer), the hand token route (O then P, T3 until T13 retires it), the write-off approval decision (approval row then P, existing), the deposit-slip writers (slip row then their customers' P).
- R2. A money write takes exactly one P, before any M row. Only the deposit-slip writers take several P, all before any M, in ascending lead id (`MoneyLock.LockMoneyOfMany`). Deposit-slip create has no slip row yet: it reads its cheques' customers unlocked (`cheque.Repository.ListByIDs`, T3), takes their P ascending, then the cheque rows in id order.
- R5. Counters (K) are taken last, after the writer's P (or O), and in one fixed order: `cancellation_note` before `refund` or `receipt`; no writer takes two kinds otherwise. After a K a writer waits only for KEY SHARE-compatible rows or its own P group's M rows.
- No task adds a unique index on an `orders.orders` column that `UpdateOrder` writes (a unique `token_receipt_id` would make an order write take FOR UPDATE and break R3).
- R3. Nothing holding a P waits for an N: no `orders.UpdateByID`, approval or slip lock after P. A foreign-key insert under P that names an order takes KEY SHARE on it, which does not conflict with `FOR NO KEY UPDATE`, so it never waits for O. The reverse holds too: an order write that names a receipt or a payment (`token_receipt_id`, `token_payment_id`) takes KEY SHARE on that row, which no money writer conflicts with, because `receipts.UpdateByID` locks `FOR NO KEY UPDATE` (T5) and payments are never locked.
- R4. M rows change only under their customer's P (`refreshReceivable` asserts it, Task 3). The exception is the non-money receivable columns (due date, reminder stamp, alert stamp): their writers hold that one row and wait for nothing else.

**Why no cycle.** Order the kinds N < P (by lead id) < M < K. By R1 to R3 and R5, every wait is for a lock ordered after every lock the waiter holds. The one exception is a wait on an M row, and by R4 that row is held either by the waiter's own P group or by a non-money writer that waits for nothing. A cycle would need a lock ordered after itself. No transaction holds two order rows (R1), so the old cycles go: cheques over two orders, cancel against apply, invoice order against order order (preflight §3).

**Proving tests (40P01 never):** `TestMoneyLock_ConfirmAndRefundOfOneCustomerNeverDeadlock`, `TestMoneyLock_ChequeClearanceOverTwoOrdersAndACreditNoteQueue`, `TestMoneyLock_TwoDepositSlipsOverTwoCustomersNeverDeadlock`, `TestMoneyLock_RefreshWithoutTheLockIsRefused` (Task 3); `TestMoneyLock_ConfirmAndTokenReceiptOfOneCustomerNeverDeadlock` (Task 7); `TestMoneyLock_ReceiptCancelAndReversalOfItsApplicationQueue` (Task 9); `TestMoneyLock_RefundAndApplicationOfOneInvoiceCreditQueue`, `TestMoneyLock_CancelOrderAndChequeClearanceOfItsCustomerQueue` (Task 10); `TestMoneyLock_DepositSlipCreateAndChequeClearanceQueue` (Task 3). All live in `internal/orders/adapters/money_lock_integration_test.go`, use `pgtest.RequireQueued`, and run each pair both ways.

**Writers of customer money (every existing writer of `orders.receivables` / `orders.payments`, and the new ones):**

| Writer                                                                                                                                                                                                                                            | Today                                     | This plan                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Invoice issue (`InvoiceOrderHandler`, `invoice_repository_pg.go:55-68`; route, auto-invoice)                                                                                                                                                      | O, O again, then refreshes the receivable | **O only:** the invoice, `AttachInvoice`, `orders.invoice_issued.v1`. The receivable is created by `OpenInvoiceReceivableHandler` under **P** (T3), which also applies the held token (T7)         |
| Order refund (`RecordPaymentHandler` kind `refund`, `payment_repository_pg.go:56`)                                                                                                                                                                | O                                         | **P** (T3), capped (T10)                                                                                                                                                                           |
| Hand `full` payment, hand token route                                                                                                                                                                                                             | O                                         | P from T3 (the token route: O then P) until T13 retires both                                                                                                                                       |
| Credit note, cancellation note (`MintCreditNoteHandler`, `credit_note_repository_pg.go:60`; `CompensateOrderCancellationHandler`)                                                                                                                 | O (no-op `UpdateByID`), then O again      | **P** (T3); in T10 the cancellation note runs inside the cancel settlement's money transaction                                                                                                     |
| Write-off post, write-off approval decision (`lockedOutstanding`, `approval_commands.go:251`; `write_off_repository_pg.go:66`)                                                                                                                    | O (approval row, then O)                  | **P** (approval row, then P) (T3)                                                                                                                                                                  |
| Cheque writers: record, series, set allocations, clear, bounce, represent, return, deposit, notice, complaint, settle (`cheque_repository_pg.go:87,205` `lockOrders`; `clearanceWriter`, `payAddedLines`, `reverseClearance` `orders.UpdateByID`) | C, then several O in order-id order       | **P, then C** (T3). The order state change moves out: a cheque token and its bounce are order transactions reacting to `orders.order_paid_by_cheque.v1` / `orders.cheque_payment_returned.v1` (T2) |
| Deposit slip deposit / clear / set cheques (`deposit_slip_commands.go`)                                                                                                                                                                           | slip, then C, then O                      | **slip, then P of each customer in ascending lead id, then C** (T3)                                                                                                                                |
| Deposit slip create (`deposit_slip_commands.go:44-61,131`)                                                                                                                                                                                        | C in id order, no P                       | **P of each customer in ascending lead id (customers read unlocked by `cheque.Repository.ListByIDs`), then C in id order** (T3)                                                                    |
| Cancel order (`CancelOrderHandler`, `order_commands.go:513-534`)                                                                                                                                                                                  | O                                         | **O then P** (T10): `MoneyOnOrder` and the cheques-in-hand check are read under both                                                                                                               |
| Opening import (`OpeningReceivableRepository.AddMany`)                                                                                                                                                                                            | inserts, then refreshes the new rows      | inserts new receivable rows only (`InsertOpeningReceivableRows`, no recompute), so no lock is needed (T3)                                                                                          |
| Opening bill number fill (`UpdateByID` → `refreshOpeningReceivables`, `opening_receivable_repository_pg.go:209`)                                                                                                                                  | opening row, then a full recompute        | opening row only; the recompute becomes `SetOpeningReceivableNumber` (number column only) (T3)                                                                                                     |
| Due-date change, reminder, alert stamp                                                                                                                                                                                                            | receivable row                            | unchanged: non-money columns that the recompute never writes (R4)                                                                                                                                  |
| Confirm (`ConfirmOrderHandler.creditGate`)                                                                                                                                                                                                        | O then P                                  | unchanged: O then P (R1)                                                                                                                                                                           |
| Customer account changes                                                                                                                                                                                                                          | P                                         | P                                                                                                                                                                                                  |
| New money writers: record receipt, apply, reverse, cancel receipt, advance refund, earmark hold/release, open invoice receivable, settle order cancellation                                                                                       | —                                         | **P**                                                                                                                                                                                              |
| New order writers: take/return a cheque token, accept/refuse a token receipt, apply a receipt cancel's order choice, stock released                                                                                                               | —                                         | **O**; a receipt cancel's `cancel_order` is **O then P** (T9, R1)                                                                                                                                  |

## Global Constraints

- Plan 1's non-purchase constraints hold here verbatim. Applications are append-only (SELECT + INSERT, `pg.TablePrivilegeExceptions`); reversals keep their shape and `reason`; at most `settlement.MaxApplications` lines; the `applied_on` rules apply. Refusals use `settlement.Code*` with these statuses: `exceeds_credit` 409, `exceeds_outstanding` 409 on credit routes (the write-off's 422 stays; openapi states both per route), `not_same_party` 422, `target_not_open` 409, `source_not_credit` 409, `already_reversed` 409, `reversal_not_reversible` 409, `applied_before_document` 422, `already_cancelled` 409. A `LineError` maps to `errors["applications[i].<field>"]`. Writes answer per ADR 0074, every write route gets an `X-Command-Id` e2e replay, events are one per fact (ADR 0083), and the verify-green commits apply.
- **Locks:** the rules above (R1-R5). A money command takes `MoneyLock.LockMoney` (P) first. Refusals that an unlocked read of an immutable fact can decide (an order's customer, a receipt's customer, an application's party) come before any lock.
- **Events:** every new subscriber is a typed cqrs handler with a CI-stable `Handler*` name, an `arch-test:idempotency-via-state-machine` or `-dedup-ledger` marker (`TestArch_SubscribersAreIdempotent`). `messaging.ReplaySafe` is opt-in per handler (`replay_safe.go:9-19`): only a handler whose late delivery cannot leave state wrong, with a one-line reason beside the call, and only once its ordering guard exists (`TakeChequeToken` after T2's returned-cheque check, the Dispatch withdraw after T8's `packed_at`, the inventory release after T8's void). The commit that adds a handler updates the pinned lists (`orders/ports/subscribers/replay_safe_test.go` `TestHandlers_OnlyThePolicyReplicaIsReplaySafe`, and the inventory and dispatch `replay_safe_test.go`). A domain refusal is answered by an event or a recorded `failed` outcome and returns nil; only infrastructure faults return an error (ADR 0086 §2). A new topic or optional field is recorded with `LK_RECORD_EVENTS=1 go test -run '^TestArch_ReleasedEventSchemasAreStable$' ./internal/architecture` (ADR 0082: optional fields only on released topics).
- **Pending is visible and never timed out:** a pending record reads `stalled: true` after `messaging.SagaStalled` (ADR 0086 §5).
- **Kinds:** sources are `receipt | opening | invoice`; targets are `invoice | opening`. A credit is a receipt's `on_account_paise` (not cancelled, earmark not `pending` or `held`) or a receivable with `outstanding_paise < 0` (credit = `-outstanding_paise`). An open bill is an invoice or opening receivable with `outstanding_paise >= 1` (an on-account opening is never open). Document dates: a receipt's `received_on`, an opening's `bill_date`, an invoice's business day of `issued_at` (`expiry.BusinessDay` at the company offset).
- `outstanding = billed - received - credited - written_off + charges - applied_in + applied_out` (CHECK `orders_receivables_adds_up_check`). `applied_in` / `applied_out` are the net applications with the document as target / source.
- **Receipts:** number `RCT-0001` (`documentnumber.KindReceipt`, allocated after every check, just before `receipts.Add`, F29). Methods are `payment.Method` without `MethodCheque` (`receipt.ErrChequeUseRegister` → 422 `cheque_payment_use_register`, `errCodeChequeUseRegister`, F18/F27). `reference` is unique per company when not empty (`payment_duplicate_reference`). `on_account_paise` is stored. A receipt is never edited, only cancelled; `refunded_paise` is stored.
- **Order transfer** (all money on a cancelled order can be kept as an advance). With no invoice, the cancel settlement moves the order's net payments (cheque money) on account in one audited pair:
  - an `orders.payments` row of kind `transfer_out`, method `order_transfer`, that nets the order to zero;
  - a receipt with method `order_transfer` and `from_order_id` set. It is an ordinary on-account advance (earmark `none`), numbered from the RCT series. Its reference is the order's number, and reference uniqueness does not apply to it.

  Only the settlement writes the pair; the receipts route refuses the method (422 `validation_failed`, `errors.method = ["not_allowed"]`). A transfer is not a collection: Home never counts either row. With an invoice, the invoice's credit after the cancellation note already is credit to apply (an `invoice` source), so no transfer is written.

- **Earmark:** `order_id` + `earmark` `none | pending | held | applied | released` + `earmark_reason` (released only: `order_cancelled | token_already_recorded | order_not_awaiting_token | receipt_cancelled`). A pending or held receipt is whole (on account = amount), is no source (`source_not_credit`), cannot be refunded, and is not in the credit to apply.
- **Advance refunds:** `RFD-0001` (`documentnumber.KindRefund`), a refund of a receipt's money on account. Capped at it (`exceeds_credit`); `on_account_paise` falls and `refunded_paise` rises by it; event `orders.advance_refunded.v1`; append-only. An advance refund is never edited. A wrong one is undone by a **reversing row**: same receipt and amount, `reverses_id` unique, a reason and the author pair. A reversal is never reversed. The reversal restores `on_account_paise`, lowers `refunded_paise`, and publishes `orders.advance_refund_reversed.v1`.
- **Dates:** a new route's date after the business day (from the terms reader, as `chequeClock`) is 422 `date_in_future` on the field (F19). Cheque routes keep `invalid_date`.
- **Retired (pre-launch, no shim):** `POST .../orders/{orderId}/token-payment`, the hand `kind: full` of `POST .../orders/{orderId}/payments` (the route stays for `refund`), `POST .../opening-receivables/{id}/payments` (T1), and `payments.kind = token` (a cheque token is a `full` payment the order takes as its token). From T13 the payment kinds are: `full` and `cheque_return` only with a `cheque_id`; `refund` (the route); and `transfer_out` (the settlement only, never with a `cheque_id`). A commit that removes a `mux.Handle` removes its openapi path and schemas (F3) and its dead code (F25).
- **Author pair** (membership or operator person, `num_nonnulls = 1`) on applications, receipt cancellation, advance refunds and cancel settlements. The receipt's creator stays `created_by_membership_id`, as every orders document (F9). One port helper, `creditAuthor` (`ports/credit_author.go`, T3).
- **Permissions:** `orders.payments.record` for receipts, applications, reversals, receipt cancellation and advance refunds. A cancel that refunds also needs it (403 otherwise). Reads use `orders.payments.read`, narrowed by lead scope (ADR 0075: `restrict_leads` + `lead_ids`, out of scope = 404). Every new write runs its scope probe (`requireOrderInScope` for an `order_id`, `query.LeadVisible` for a customer or party) before any 409/422 (F14).
- **Contract drift:** each task maps the refusals it adds and edits `api/openapi.yaml` and `docs/BFF_API_CHANGES.md` for the fields and routes it adds (F24). `page_size`, never `limit` (F11).
- Each module's schema is its own database; no cross-schema read or write. Never delete business records.
- **Commands:** never `task ci:openapi` (CI runs Spectral). Use `task test:arch`, `task test:int:compile`, `go tool sqlc generate`, `task sqlc:check`, and package-scoped `go test -tags=integration -run ...`.

## Review Focus

1. **A saga event handled twice or out of order inside orders.** `order_token_accepted` arrives after the invoice was issued; a refusal arrives after the cancel settlement released the receipt; a receipt cancelled with `cancel_order` reaches an order that was invoiced meanwhile or whose money changed. Each handler acts once, the token still reaches the invoice (authored by the issuer), and a choice that can no longer be taken is a recorded failed step (`order_moved_on` / `money_changed`), never applied or swapped silently. Tests: T7 `TestTokenSaga_EachEventHandledTwiceActsOnce`, `TestTokenSaga_AcceptedAfterTheInvoiceStillApplies`, `TestTokenSaga_AcceptedAfterTheInvoiceIsAuthoredByTheIssuer`; T9 `TestCancelReceipt_OrderMovedOnRecordsFailedEffect`, `TestCancelReceipt_CancelOrderMoneyChangedRecordsFailed`.
2. **Cancelling an order asks about all the money it frees, atomically.** The check reads under O then P, so a cheque clearing or a token recorded meanwhile is either seen or queued behind; a partly paid invoiced order counts the money the cancellation note frees (written-off part excluded); a cheque in hand refuses the cancel; a refusal inside the settlement is a recorded failed outcome. Tests (T10): `TestCancelOrder_InvoicedAndPartlyPaidAsksForTheMoney`, `TestMoneyLock_CancelOrderAndChequeClearanceOfItsCustomerQueue`, `TestCancelOrder_RefusesChequesInHand`, `TestSettleOrderCancellation_RefundsAPendingToken`, `TestSettleOrderCancellation_RecordsAFailedOutcome`.
3. **A refund racing an application under P.** An advance refund and an application from one receipt, or an order refund and an application of one invoice's credit, queue on P; one wins and the other is `exceeds_credit`. Tests: T9 `TestRefundAdvance_RacesAnApplicationOfOneReceipt`, T10 `TestMoneyLock_RefundAndApplicationOfOneInvoiceCreditQueue`.
4. **One order's events reaching different handlers in another order.** A cheque bounce handled before its token is taken (T2), a reopen's release before the confirm's reserve (T8, inventory), a reopen's withdraw after the repack's create, or the first pack's create after the reopen (T8, dispatch): each decides by stored request ids or pack times, not by arrival. Tests: `TestTakeChequeToken_AfterTheReturnIsANoOp`, `TestReleaseOnReopen_BeforeTheReserveVoidsIt`, `TestWithdrawOnOrderReopened_AfterTheRepackKeepsTheNote`, `TestCreateConsignmentNote_PackOlderThanTheReopenStaysWithdrawn`.
5. **A packed order sent back to quotation, then confirmed again before stock confirms the release.** Confirm is refused (`order_stock_release_pending`) until the release reply. The reconfirm re-runs every first-confirm fact, reserves again, and a redelivered old confirm reserves nothing. Tests (T8): `TestReturnToQuotation_ConfirmWaitsForTheStockRelease`, `TestOrder_ReturnToQuotation`, `TestE2E_ReopenedOrderReservesAgainOnReconfirm`.

---

## File Structure

| Path                                                                                                                                                                                                                                                      | Responsibility                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `migrations/20261215010001..010011_*.sql` (each task names its own)                                                                                                                                                                                       | Schema                                                    |
| `internal/orders/domain/receipt/`, `creditapplication/`, `advancerefund/` (+ `*test/` fakes)                                                                                                                                                              | The money aggregates and the line check                   |
| `internal/orders/domain/order/{order.go,events.go,token.go}`                                                                                                                                                                                              | Token ref, return to quotation, cancel money choice       |
| `internal/orders/adapters/{receipt_repository_pg.go,credit_application_repository_pg.go,advance_refund_repository_pg.go,balances_pg.go,cancel_settlement_repository_pg.go}` + `sql/{receipts,credit_applications,advance_refunds}.sql`                    | Persistence                                               |
| `internal/orders/adapters/{receivables_pg.go,customer_account_repository_pg.go,cheque_repository_pg.go,...}`                                                                                                                                              | The money lock and the moved writers                      |
| `internal/orders/app/command/{money_lock.go,record_receipt.go,apply_credit.go,reverse_credit_application.go,cancel_receipt.go,refund_advance.go,token_saga.go,invoice_receivable.go,settle_order_cancellation.go,return_to_quotation.go,cheque_token.go}` | Orchestration                                             |
| `internal/orders/ports/subscribers/{token_saga.go,cheque_token.go,invoice_receivable.go,receipt_cancelled.go,stock_released.go}`                                                                                                                          | The saga hops                                             |
| `internal/orders/integrationevents/{credit_events.go,token_events.go,invoice_issued.go,cheque_payment_events.go,order_reopened.go}`                                                                                                                       | Events                                                    |
| `internal/inventory/{app/command,ports/subscribers,integrationevents}`, `internal/dispatch/{domain/consignmentnote,app/command,ports/subscribers}` (T8 only)                                                                                              | Release on reopen, reservation per confirm, note per pack |
| `internal/orders/app/query/{receipts.go,credit_applications.go,customer_credits.go}`, `internal/orders/ports/{receipts_http.go,credit_applications_http.go,credit_author.go}`                                                                             | Reads and routes                                          |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, `docs/deploy/production-checklist.md`                                                                                                                                                                      | Contract and ops                                          |

---

### Task 1: Schema (in flight)

**Files:**

- Create: `migrations/20261215010001_orders_receipts_and_credit_applications.sql`, `migrations/20261215010002_orders_receipts_and_credit_applications_kept.sql`, `internal/common/pg/orders_receipts_migration_integration_test.go`
- Modify: `internal/common/pg/privileges.go` (`TablePrivilegeExceptions`, `privilegeRevokingMigrations`), `migrations_test.go` (`wantTableExceptions`), `docs/deploy/production-checklist.md`; the retirement of payments on openings, entirely (F1): `payments.sql` (four statements), `receivables.sql` (`RefreshOpeningReceivable` loses its `pay` lateral), `home_facts.sql` (opening arms of `HomeCollectedByDay`, `HomeRecentPayments`, `HomeRecentPaymentsOfLeads` and their gate rows), `payment.Repository.ListByOpeningReceivable` and its chain, `payment.OpeningReceivableID`, `PaymentView`/`PaymentDto.opening_receivable_id`, the opening detail's `payments`, `POST /api/v1/orders/opening-receivables/{openingReceivableId}/payments` with its openapi path and schemas, `cmd/api/opening_receivable_payments_e2e_test.go`, `errCodeOnAccountNotPayable`, `openingreceivable.CanTakePayment`/`ErrOnAccount`, `RecordPaymentCommand.OpeningReceivableID` (F25). No hand-kinds CHECK and no `payment.New` refusal here (F4: T13).

**Interfaces (Produces):**

- `orders.receipts (id, tenant_id, number_seq > 0, customer_lead_id, amount_paise > 0, method IN ('upi','neft','rtgs','imps','cash','card_offline','order_transfer'), from_order_id uuid NULL, reference ≤ 100 DEFAULT '', received_on date, notes ≤ 2000 DEFAULT '', on_account_paise, refunded_paise bigint NOT NULL DEFAULT 0, order_id uuid NULL, earmark text NOT NULL DEFAULT 'none' CHECK IN ('none','pending','held','applied','released'), earmark_reason text NOT NULL DEFAULT '' CHECK IN ('','order_cancelled','token_already_recorded','order_not_awaiting_token','receipt_cancelled'), version, created_at, created_by_membership_id NOT NULL, cancelled_at NULL, cancel_reason ≤ 500 DEFAULT '', cancelled_by_membership_id NULL, cancelled_by_operator_person_id NULL)`
  - Keys: PK `(tenant_id, id)`; `uq_orders_receipts_number (tenant_id, number_seq)`; `uq_orders_receipts_reference (tenant_id, reference) WHERE reference <> '' AND method <> 'order_transfer'`.
  - CHECKs:
    - `orders_receipts_transfer_check ((from_order_id IS NOT NULL) = (method = 'order_transfer') AND (from_order_id IS NULL OR order_id IS NULL))` (a transfer is never a token)
    - `orders_receipts_on_account_check (on_account_paise >= 0 AND refunded_paise >= 0 AND on_account_paise + refunded_paise <= amount_paise)`
    - `orders_receipts_earmark_order_check ((order_id IS NULL) = (earmark = 'none'))`
    - `orders_receipts_earmark_reason_check ((earmark = 'released') = (earmark_reason <> ''))`
    - `orders_receipts_earmarked_whole_check (earmark NOT IN ('pending','held') OR on_account_paise = amount_paise)`
    - the cancelled pair (`num_nonnulls` = 0 standing, 1 cancelled; `(cancelled_at IS NULL) = (cancel_reason = '')`)
    - `orders_receipts_cancelled_whole_check (cancelled_at IS NULL OR (on_account_paise = amount_paise AND refunded_paise = 0))`
  - FKs `(tenant_id, order_id)` and `(tenant_id, from_order_id) → orders.orders` (safe under P once T3 makes the order lock `FOR NO KEY UPDATE`).
  - Indexes:
    - `idx_orders_receipts_tenant_created (tenant_id, created_at DESC, id DESC)`
    - `idx_orders_receipts_customer_created (tenant_id, customer_lead_id, created_at DESC, id DESC)`
    - `idx_orders_receipts_customer_on_account (tenant_id, customer_lead_id) INCLUDE (on_account_paise) WHERE on_account_paise > 0 AND cancelled_at IS NULL AND earmark NOT IN ('pending','held')`
    - `idx_orders_receipts_order (tenant_id, order_id, created_at DESC, id DESC) WHERE order_id IS NOT NULL` (F17)
    - `idx_orders_receipts_order_earmarked (tenant_id, order_id) INCLUDE (amount_paise, earmark) WHERE earmark IN ('pending','held') AND cancelled_at IS NULL` (F23)
    - `idx_orders_receipts_tenant_received (tenant_id, received_on, created_at, id) WHERE cancelled_at IS NULL`
    - `idx_orders_receipts_customer_received (tenant_id, customer_lead_id, received_on DESC, created_at DESC, id DESC) WHERE cancelled_at IS NULL` (F28)
  - RLS: ENABLE + FORCE; SELECT/INSERT/UPDATE policies.
- `orders.credit_applications`: plan 1's shape with `source_kind IN ('receipt','opening','invoice')`, `target_kind IN ('invoice','opening')`, `party_id` the customer lead (no FK, ADR 0001), the author pair, `idx_orders_credit_apps_{party,source,target}`; SELECT/INSERT policies; FORCE RLS.
- `orders.advance_refunds`: columns `(id, tenant_id, number_seq bigint NULL, customer_lead_id, receipt_id NOT NULL, order_id uuid NULL /* the cancelled order whose choice made it */, amount_paise > 0, method IN ('upi','neft','rtgs','imps','cash','card_offline','cheque'), reference ≤ 100 DEFAULT '', paid_on date /* the refund's date, a reversal's own accounting date; not `refunded_on`, which `TestArch_MoneyColumnsAreBigint` reads as money (T1 fix round) */, notes ≤ 2000 DEFAULT '', reverses_id uuid NULL, reason ≤ 500 DEFAULT '', created_at, created_by_membership_id NULL, operator_person_id NULL)`.
  - Keys and CHECKs:
    - PK `(tenant_id, id)`; `uq_orders_advance_refunds_number (tenant_id, number_seq)`;
    - `uq_orders_advance_refunds_reverses (tenant_id, reverses_id)`: one reversal per refund;
    - `orders_advance_refunds_reversal_check ((reverses_id IS NULL) = (reason = '') AND (reverses_id IS NULL) = (number_seq IS NOT NULL) AND (number_seq IS NULL OR number_seq > 0))`: a refund is numbered (RFD), a reversal is not;
    - author `num_nonnulls = 1`.
  - The domain checks that the receipt and the amount equal the reversed row's, and that a reversal is never reversed (`TestRefundAdvance_ReverseShape`, T9).
  - FKs to `orders.receipts`, `orders.orders`, and `(tenant_id, reverses_id) → orders.advance_refunds`.
  - Indexes `idx_orders_advance_refunds_receipt (tenant_id, receipt_id, created_at DESC, id DESC)` and `idx_orders_advance_refunds_order (tenant_id, order_id) WHERE order_id IS NOT NULL`.
  - Append-only (SELECT/INSERT policies); FORCE RLS.
- `orders.order_cancel_settlements` (the money side's ledger of an order cancel, ADR 0086 §2): columns `(tenant_id, order_id, money text NOT NULL CHECK IN ('none','keep_as_advance','refund'), kept_paise >= 0, refunded_paise >= 0, settled_at, created_by_membership_id NULL, operator_person_id NULL)`.
  - PK `(tenant_id, order_id)`; FK order; author `num_nonnulls = 1`.
  - `orders_order_cancel_settlements_amounts_check` (landed in the T1 rulings round): keep as advance refunds nothing, refund keeps nothing, `none` does neither.
  - `outcome text NOT NULL DEFAULT 'settled' CHECK IN ('settled','failed')`, `failure_reason text NOT NULL DEFAULT '' CHECK IN ('','refund_dated_before_money','refund_exceeds_credit')`, `orders_order_cancel_settlements_outcome_check ((outcome = 'failed') = (failure_reason <> '') AND (outcome = 'settled' OR (kept_paise = 0 AND refunded_paise = 0)))` (F18; Task 1 round 3 below).
  - Append-only; FORCE RLS.
- `orders.receivables` ADD `applied_in_paise`, `applied_out_paise` (`>= 0`, default 0); the adds-up CHECK widened; `idx_orders_receivables_tenant_credits` rebuilt `WHERE outstanding_paise < 0`.
- `orders.payments`: `opening_receivable_id` dropped with its FK, CHECKs and index; `order_id` SET NOT NULL; the Up `$guard$` refuses while a payment on an opening exists.
  - `payments_kind_check` → `kind IN ('token','full','refund','cheque_return','transfer_out')` (`token` leaves in T13).
  - The method CHECK gains `order_transfer`.
  - `orders_payments_transfer_check ((kind = 'transfer_out') = (method = 'order_transfer') AND (kind <> 'transfer_out' OR cheque_id IS NULL))`; `orders_payments_transfer_reference_check (kind <> 'transfer_out' OR external_reference = '')` (landed in the T1 rulings round).
  - `transfer_out` counts negative wherever payments are netted: the `RefreshReceivable` `pay` lateral (T5), `payment.NetPaise`, unbilled exposure.
- `orders.document_number_sequences.kind` CHECK gains `receipt`, `refund`.
- `orders.customer_credit_to_apply_paise(p_tenant uuid, p_customer uuid) RETURNS bigint` (SQL, STABLE PARALLEL SAFE SECURITY INVOKER): the receipts arm spells the on-account index predicate exactly (`on_account_paise > 0 AND cancelled_at IS NULL AND earmark NOT IN ('pending','held')`, F21); the receivables arm is `outstanding_paise < 0`.
- `_kept` (`010002`): REVOKE DELETE on `orders.receipts`; REVOKE UPDATE, DELETE on `orders.credit_applications`, `orders.advance_refunds`, `orders.order_cancel_settlements`. It is listed in `privilegeRevokingMigrations` and the checklist. Exceptions in both maps: receipts `{SELECT,INSERT,UPDATE}`; the other three `{SELECT,INSERT}` (F8).
- The Down refuses while any receipt, application, advance refund or settlement exists (ADR 0071).

- [ ] **Step 1: Write the failing integration tests** (`internal/common/pg/orders_receipts_migration_integration_test.go`)

```go
func TestOrdersReceiptsMigration_ReceiptChecks(t *testing.T) // pending/held with on_account < amount → 23514; order_id without earmark → 23514; released with empty reason → 23514; reason on a held receipt → 23514; on_account 6000 + refunded 5000 on amount 10000 → 23514; cancelled with refunded 1 → 23514; order_transfer without from_order_id → 23514; from_order_id on a upi receipt → 23514; two order_transfer receipts with one reference → ok; duplicate non-empty upi reference → 23505; DELETE as app role → 42501
func TestOrdersCreditApplicationsMigration_AppendOnly(t *testing.T) // UPDATE/DELETE → 42501; a second reversal of one row → 23505
func TestOrdersAdvanceRefundsMigration_AppendOnly(t *testing.T) // UPDATE/DELETE → 42501; two authors → 23514; duplicate number_seq → 23505; a second reversal of one refund → 23505; a reversal with a number or without a reason → 23514
func TestOrdersPaymentsMigration_TransferOut(t *testing.T) // transfer_out with method order_transfer ok; transfer_out by upi → 23514; transfer_out with a cheque_id → 23514
func TestOrdersCancelSettlementsMigration_OnePerOrder(t *testing.T) // a second row for one order → 23505; UPDATE → 42501
func TestOrdersReceivablesMigration_AddsUpWithApplications(t *testing.T) // billed 10000, applied_in 4000, outstanding 6000 ok; outstanding 10000 with applied_in 4000 → 23514
func TestOrdersPaymentsMigration_PaysAnOrderOnly(t *testing.T)
func TestOrdersReceiptsMigration_UpRefusesPaymentsOnOpenings(t *testing.T)
func TestOrdersReceiptsMigration_DownRefusesWithRows(t *testing.T) // each of the four tables
func TestOrdersCreditToApply_SumsReceiptsAndCredits(t *testing.T) // on account 3000 + pending 4000 + held 5000 + released 1000 + cancelled + opening −2000 + invoice −700 → 6700
func TestOrdersCreditToApply_ReadsThePartialIndexes(t *testing.T) // the prosrc planned (F21)
```

- [ ] **Step 2: Run** `go test -tags=integration -run "OrdersReceipts|OrdersCreditApplications|OrdersAdvanceRefunds|OrdersCancelSettlements|OrdersReceivablesMigration|OrdersPaymentsMigration|OrdersCreditToApply|TestAppRoleHasPrivilegesOnEveryApplicationTable|TestVerifyApplicationPrivileges|TestEveryRLSTableForcesRLSInTheCatalog" ./internal/common/pg/...`. Expected: FAIL.
- [ ] **Step 3: Write the two migrations** and the F1 retirement; `go tool sqlc generate`.
- [ ] **Step 4: Run** Step 2, then `task test:int:compile`, `task test:arch`, `go test ./internal/orders/...` → PASS.
- [ ] **Step 5: Commit** `feat(orders): receipts, credit applications, advance refunds and cancel settlements tables; applied columns in the receivables projection; payments on openings retired`.

**Delta for the in-flight Task 1** (its fix round changes exactly this):

1. `earmark` CHECK → `('none','pending','held','applied','released')`. Add `earmark_reason` with `orders_receipts_earmark_reason_check` and its value list. Rename `orders_receipts_held_whole_check` → `orders_receipts_earmarked_whole_check (earmark NOT IN ('pending','held') OR on_account_paise = amount_paise)`.
2. Add `refunded_paise`. `orders_receipts_on_account_check` becomes the three-term form above. `orders_receipts_cancelled_whole_check` adds `refunded_paise = 0`.
3. Change the `idx_orders_receipts_customer_on_account` predicate, and the function's receipts arm, to `earmark NOT IN ('pending','held')`. Replace `idx_orders_receipts_order_held` with `idx_orders_receipts_order_earmarked (tenant_id, order_id) INCLUDE (amount_paise, earmark) WHERE earmark IN ('pending','held') AND cancelled_at IS NULL`.
4. `idx_orders_receipts_tenant_received` → `(tenant_id, received_on, created_at, id)`. Add `idx_orders_receipts_customer_received`.
5. New tables `orders.advance_refunds` and `orders.order_cancel_settlements`, each with ENABLE + FORCE RLS, SELECT/INSERT policies and a comment. The Down guard and drops cover them.
6. The sequence kind CHECK gains `'refund'` (the Down's NOT VALID list goes back without it).
7. `_010002` revokes UPDATE and DELETE on the two new tables. Add both to `TablePrivilegeExceptions` and `wantTableExceptions` (`{SELECT,INSERT}`) and update the checklist text.
8. Order transfer (ruling Q3):
   - receipts: the method CHECK gains `order_transfer`; add `from_order_id uuid NULL` with its FK and `orders_receipts_transfer_check`; `uq_orders_receipts_reference` adds `AND method <> 'order_transfer'`;
   - payments: `payments_kind_check` gains `transfer_out`; the method CHECK gains `order_transfer`; add `orders_payments_transfer_check` (the Down restores the old kind and method lists NOT VALID).
9. Advance refund reversal (ruling Q6): `advance_refunds` gains `reverses_id`, its self-FK, `uq_orders_advance_refunds_reverses` and `reason`; `number_seq` becomes nullable; add `orders_advance_refunds_reversal_check`. The table stays append-only.
10. Tests:

- extend `TestOrdersReceiptsMigration_ReceiptChecks` with the rows above, including the transfer rows;
- add `TestOrdersAdvanceRefundsMigration_AppendOnly` (with the reversal rows), `TestOrdersCancelSettlementsMigration_OnePerOrder` and `TestOrdersPaymentsMigration_TransferOut`;
- add the two new tables to `TestOrdersReceiptsMigration_DownRefusesWithRows`;
- change `TestOrdersCreditToApply_SumsReceiptsAndCredits` to include a pending receipt and a released one (expected 6700).

11. Unchanged: no hand-kinds CHECK (the cheque-id rule for `full`/`cheque_return` is T13's), no `payment.New` refusal (F4), and the order FK stays.

**Task 1 round 3** (pre-flight 2, F18; the only T1 change from it): `orders.order_cancel_settlements` gains `outcome` (`'settled'|'failed'`, default `'settled'`) and `failure_reason` (`''|'refund_dated_before_money'|'refund_exceeds_credit'`) with `orders_order_cancel_settlements_outcome_check` as above (a failed row keeps and refunds nothing). The Down drops them with the table. Test: extend `TestOrdersCancelSettlementsMigration_OnePerOrder` with failed without a reason → 23514; a reason on a settled row → 23514; failed with `refunded_paise` 1 → 23514; failed with a reason and zeros → ok.

---

### Task 2: Cheque tokens by event

The cheque register keeps its clearance (spec non-goal), but a money write may no longer move an order. A cleared cheque line is always a `full` payment, and the order takes it as its token in its own transaction.

**Files:**

- Create: `migrations/20261215010003_orders_order_token_ref.sql`, `internal/orders/domain/order/token.go`, `integrationevents/cheque_payment_events.go`, `app/command/cheque_token.go`, `ports/subscribers/cheque_token.go` (+ tests)
- Modify: `domain/order/order.go` (+ snapshot), `adapters/sql/orders.sql` (`UpdateOrder`, reads), `adapters/order_repository_pg.go`, `app/command/cheque_commands.go` (`clearanceWriter.write`, `reverseClearance`), `integrationevents/mapping.go`, `ports/subscribers/registration.go`, `cmd/api/wire_orders.go`, `internal/architecture/testdata/released_events.txt`

**Interfaces (Produces):**

- Migration: `orders.orders` ADD `token_receipt_id uuid NULL` (FK `orders.receipts`), `token_payment_id uuid NULL` (FK `orders.payments`), `CHECK (num_nonnulls(token_receipt_id, token_payment_id) <= 1)`.
- `order.TokenKind` (`TokenReceipt = "receipt"`, `TokenChequePayment = "cheque_payment"`); `type TokenRef struct { Kind TokenKind; ID string }`.
- `func (o *Order) RecordToken(ref TokenRef, actor membership.ID, now time.Time) error`:
  - `quotation_approved` → `token_paid` and sets the ref;
  - `token_paid` with the same ref → nil;
  - `token_paid` with another ref, or no ref → `ErrTokenAlreadyRecorded`;
  - `cancelled` → `ErrCancelled`;
  - any other state → `ErrNotAwaitingToken`.
- `func (o *Order) ReopenToken(ref TokenRef, actor membership.ID, now time.Time) (bool, error)` (replaces the ref-less form): only `token_paid` with that ref → `quotation_approved`, clearing the ref.
- `TokenRef() (TokenRef, bool)`.
- Events, recorded in the money transaction (one per line written):
  - `orders.order_paid_by_cheque.v1{ tenant_id, order_id, payment_id, cheque_id, presentation, amount_paise, by_membership_id, paid_at_utc }`, from `clearanceWriter.write`;
  - `orders.cheque_payment_returned.v1{ tenant_id, order_id, payment_id /* the cleared one */, cheque_id, presentation, by_membership_id, returned_at_utc }`, from `reverseClearance`.
- New sentinels in `domain/order/order.go`: `ErrCancelled`, `ErrNotAwaitingToken` (neither exists today, `order.go:35-54`).
- `TakeChequeTokenHandler` / `ReturnChequeTokenHandler` (O only; `orders.UpdateByID`): `RecordToken({cheque_payment, payment_id})` when the order is `quotation_approved`, else a no-op; `ReopenToken({cheque_payment, payment_id})`. Subscribers `HandlerTakeChequeToken`, `HandlerReturnChequeToken` (`state-machine` marker).
  - The two events reach different handlers with no order between them, so a bounce can be handled first (F5). Under O, `TakeChequeToken` first reads the order's payments (`payment.Repository.ListByOrder`, same schema, no P, nothing waits) and is a no-op when a `cheque_return` of the same cheque and presentation exists. Only then is it marked `messaging.ReplaySafe`.
- `clearanceWriter` and `reverseClearance` no longer call `orders.UpdateByID`. Every cleared line is `payment.KindFull`, and `wasToken` is gone.

- [ ] **Step 1: Write the failing tests**

```go
func TestOrder_RecordTokenIsIdempotentOnItsRef(t *testing.T) // same ref twice → one event; other ref → ErrTokenAlreadyRecorded; cancelled → ErrCancelled; confirmed → ErrNotAwaitingToken
func TestOrder_ReopenTokenOnlyForItsRef(t *testing.T) // other ref → false, state kept
func TestClearCheque_WritesFullAndPublishesOnePaidEventPerLine(t *testing.T) // two lines → two full payments, two events, orders untouched
func TestTakeChequeToken_AdvancesAQuotationApprovedOrder(t *testing.T) // → token_paid, TokenRef = {cheque_payment, p1}; redelivered → no second event; confirmed order → no-op
func TestReturnChequeToken_ReopensOnlyTheTokenItPaid(t *testing.T)
func TestTakeChequeToken_AfterTheReturnIsANoOp(t *testing.T) // return handled first (no ref, no-op), then take → order stays quotation_approved, no event
// integration (cmd/api):
func TestE2E_ChequeTokenAdvancesTheOrderByEvent(t *testing.T) // clear → waitFor order token_paid; bounce after clearance → waitFor quotation_approved
```

- [ ] **Step 2: Run** `go test ./internal/orders/...` → FAIL.
- [ ] **Step 3: Implement**; `go tool sqlc generate`; record the events.
- [ ] **Step 4: Run** Step 2, `go test -tags=integration -run "ChequeToken|Cheque|DepositSlips" ./cmd/api/... ./internal/orders/...`, `task test:arch` → PASS. The tests that pin the token by cheque today change with it (F17): `cmd/api/receivables_round3_e2e_test.go:192-198` (`TestE2E_BankAccountsAndDepositSlips_MakeDepositClear`: kind `full`, `waitFor` `token_paid`), `internal/orders/adapters/cheques_integration_test.go:294-297` and `internal/orders/app/command/cheque_commands_test.go:157-214` (no order move in the money tx).
- [ ] **Step 5: Commit** `feat(orders): a cheque token moves its order by event; cheque clearance locks no order`.

---

### Task 3: One lock per money write

**Files:**

- Create: `migrations/20261215010004_orders_invoices_issuer_pair.sql`, `app/command/money_lock.go`, `ports/credit_author.go`, `integrationevents/invoice_issued.go`, `app/command/invoice_receivable.go`, `ports/subscribers/invoice_receivable.go`, `internal/orders/adapters/money_lock_integration_test.go`
- Modify:
  - SQL: `adapters/sql/customer_accounts.sql` (`MoneyLockHeld :one`; `CustomerExposure`'s unbilled arm, F4), `orders.sql` (`GetOrderByIDForUpdate` → `FOR NO KEY UPDATE`), `cheques.sql` (`ListChequesByIDs`), `invoices.sql` (the issuer pair), `receivables.sql` (both refreshes `RETURNING customer_lead_id`; `LockOrderForReceivable` deleted), `opening_receivables.sql` (`InsertOpeningReceivableRows`, `SetOpeningReceivableNumber`);
  - adapters: `receivables_pg.go`, `customer_account_repository_pg.go`, `payment_repository_pg.go`, `credit_note_repository_pg.go`, `write_off_repository_pg.go`, `invoice_repository_pg.go`, `cheque_repository_pg.go`, `opening_receivable_repository_pg.go`;
  - commands: `payment_commands.go`, `creditnote_commands.go`, `approval_commands.go`, `cheque_commands.go`, `deposit_slip_commands.go`, `invoice_commands.go`;
  - domain: `cheque/repository.go` (`ListByIDs`, + its fake), `invoice/invoice.go` (the issuer pair);
  - `ports/http.go` (the invoice route passes the operator person), `ports/dto.go` (`InvoiceDto`), `internal/common/pg/` (the issuer-pair migration test);
  - wiring and `released_events.txt`.

**Interfaces (Produces):**

- `type MoneyLock interface { LockMoney(ctx context.Context, tid tenant.ID, customerLeadID string) error; LockMoneyOfMany(ctx context.Context, tid tenant.ID, customerLeadIDs []string) error /* ascending, distinct */ }` in `app/command/money_lock.go`, implemented by `adapters.CustomerAccountRepository` over `LockCustomerAccount`; `LockCredit` delegates to `LockMoney`.
- `refreshReceivable` / `refreshOpeningReceivables` check, after the upsert, that P is held for each returned customer (`MoneyLockHeld`: `pg_locks` advisory, this backend, granted, the same 64-bit key). If not: `adapters.ErrMoneyLockNotHeld`, and the tx rolls back.
- Every writer in the header table moves to its lock. `lockedOutstanding` becomes `MoneyLock.LockMoney` plus an unlocked order read for the subject (customer immutable). `MintCreditNoteHandler` becomes `MoneyLock` plus `mintCreditNoteInTx(ctx, deps, cmd)`, a step any money tx can run (T10 uses it). A cheque handler reads the cheque unlocked for its customer, then `LockMoney`, then `cheques.UpdateByID`. Slip handlers (deposit, set cheques, clear, and create) read the cheques' customers in one batch, `cheque.Repository.ListByIDs(ctx, tid, ids []cheque.ID) ([]*cheque.Cheque, error)` over `ListChequesByIDs` (a per-cheque `GetByID` in a loop fails `TestArch_NoNPlusOneInLoops`), then `LockMoneyOfMany`, then the cheque rows in id order (F16).
- Migration `_010004` (F9): `orders.invoices` ADD `issued_by_operator_person_id uuid NULL`; `issued_by_membership_id` DROP NOT NULL; `orders_invoices_issuer_check (num_nonnulls(issued_by_membership_id, issued_by_operator_person_id) = 1)` (an operator's invoice stores the person, membership NULL, as plan 1's author pair). `invoice.Invoice` carries the pair; `InvoiceView`/`InvoiceDto` gain `issued_by_operator_person_id`.
- `InvoiceOrderCommand.Author` (the route's `creditAuthor`; auto-invoice passes its event's actor). `InvoiceOrderHandler` stores the pair and enqueues `orders.invoice_issued.v1{ tenant_id, invoice_id, order_id, customer_lead_id, number, grand_total_paise, issued_at_utc, issued_by_membership_id omitzero, issued_by_operator_person_id omitzero }`. `invoices.Add` no longer refreshes.
- The window between issue and the receivable's event (F4), closed where money is judged:
  - `CustomerExposure`'s unbilled arm also counts an order with an invoice and no receivable row yet (`NOT EXISTS` on `orders.receivables`); T11 and T12 keep the arm.
  - `MoneyOnOrder` (T9) computes from payments and earmarks while the receivable is not open; the order refund cap (T10) answers 409 `receivable_opening` ("The invoice's balance is still opening. Try again in a few seconds.").
  - Home totals, ageing and due alerts lag by the event (documented in `docs/BFF_API_CHANGES.md`).
- `OpenInvoiceReceivableHandler.Handle(ctx, OpenInvoiceReceivableCommand{TenantID, InvoiceID, OrderID, CustomerLeadID, IssuedAt, Author})` takes P, then `RefreshReceivable(order)`. It is idempotent: the upsert. Subscriber `HandlerOpenInvoiceReceivable`, `state-machine` marker. Task 7 adds the token application to this handler.
- `func creditAuthor(w http.ResponseWriter, r *http.Request) (membership.ID, string, bool)`: an impersonation session maps to the operator person, as purchase's helper does.

- [ ] **Step 1: Write the failing tests**

```go
// integration, internal/orders/adapters/money_lock_integration_test.go:
func TestMoneyLock_RefreshWithoutTheLockIsRefused(t *testing.T) // RefreshReceivable outside P → ErrMoneyLockNotHeld, row unchanged
func TestMoneyLock_ConfirmAndRefundOfOneCustomerNeverDeadlock(t *testing.T) // confirm holds O and waits P; refund holds P and inserts a payment (FK on O) → RequireQueued, both commit, no 40P01, both orders of start
func TestMoneyLock_ChequeClearanceOverTwoOrdersAndACreditNoteQueue(t *testing.T) // clearance of a cheque on orders A,B vs a credit note on B's invoice → queue on P, 40P01 never
func TestMoneyLock_TwoDepositSlipsOverTwoCustomersNeverDeadlock(t *testing.T) // slip1 [X's, Y's], slip2 [Y's, X's] cleared at once → both commit
func TestMoneyLock_InvoiceIssueTakesNoMoneyLock(t *testing.T) // invoice issue while another tx holds P → commits without waiting; the receivable appears after the event
func TestMoneyLock_DepositSlipCreateAndChequeClearanceQueue(t *testing.T) // slip create over X's and Y's cheques ‖ clearance of Y's cheque → queue on P, 40P01 never
func TestCustomerExposure_CountsAnInvoiceAwaitingItsReceivable(t *testing.T) // invoiced order, no receivable row yet → counted once as unbilled; after the event → counted once as receivable
func TestOrdersInvoicesMigration_IssuerPair(t *testing.T) // both set → 23514; neither → 23514; operator only → ok
// unit:
func TestInvoiceOrder_PublishesInvoiceIssued(t *testing.T) // one event, issuer pair as the command's (a member; an operator: membership empty)
func TestOpenInvoiceReceivable_CreatesTheRowOnce(t *testing.T) // handled twice → one row, outstanding = grand total
func TestPostWriteOff_TakesTheMoneyLockNotTheOrder(t *testing.T) // fake MoneyLock records the customer; orders.UpdateByID never called
func TestFillOpeningNumber_ChangesOnlyTheNumber(t *testing.T) // applied_in kept (integration)
```

- [ ] **Step 2: Run** the adapters package `go test -tags=integration -run "MoneyLock|FillOpeningNumber|CustomerExposure_CountsAnInvoice" ./internal/orders/adapters/...`, `go test -tags=integration -run OrdersInvoicesMigration ./internal/common/pg/...`, plus `go test ./internal/orders/...` → FAIL.
- [ ] **Step 3: Implement**; `go tool sqlc generate`. Tests that read a receivable right after invoicing call the money step (`OpenInvoiceReceivableHandler`) or `waitFor` it in e2e.
- [ ] **Step 4: Run** Step 2, `go test -tags=integration ./internal/orders/adapters/... ./cmd/api/...` (to a log, `EXIT=0`), `task sqlc:check`, `task test:arch`, `task test:int:compile` → PASS. `grep -rn "lockOrderForReceivable\|lockOrders(" internal/orders` → nothing.
- [ ] **Step 5: Commit** `refactor(orders): one customer money lock per money write; an issued invoice opens its receivable by event; the order lock is NO KEY UPDATE`.

---

### Task 4: Domain: receipt, application, advance refund, the line check

**Files:** Create `internal/orders/domain/receipt/{receipt.go,events.go,repository.go}`, `creditapplication/{creditapplication.go,check.go,events.go,repository.go,balances.go}`, `advancerefund/{advancerefund.go,events.go,repository.go}` (+ tests and `*test` fakes). Modify `domain/documentnumber/documentnumber.go`: `KindReceipt` (`RCT`) and `KindRefund` (`RFD`).

**Interfaces:**

- Consumes: `settlement.LineError`, `settlement.MaxApplications`, `payment.Method`.
- Produces:
  - `creditapplication` (orders):
    - plan 1's types with the orders kinds (`SourceReceipt`, `SourceOpening`, `SourceInvoice`; `TargetInvoice`, `TargetOpening`), `Author{MembershipID membership.ID; OperatorPersonID string}`, `Line`, `Application`, `Batch`, `NewBatch`, `NewReversal`, the sentinels, events `Applied` / `Reversed`;
    - `Repository{ Add; GetByID; ListLiveBySource }` with the `arch-test:append-only table=orders.credit_applications` marker;
    - `type DocRef struct { Kind TargetKind; ID string }`;
    - `type Balance struct { Ref DocRef; PartyID string; DocumentDate time.Time; OutstandingPaise int64; OnAccount bool }`;
    - `type Balances interface { Balances(ctx context.Context, tid tenant.ID, refs []DocRef) (map[DocRef]Balance, error) }`, a plain read meant to run under the caller's P (an unknown ref is absent from the map; the caller answers a `LineError` of `ErrNotFound`);
    - `func CheckLines(src Source, balances map[DocRef]Balance, lines []Line, appliedOn time.Time) error` with `type Source struct { Kind SourceKind; ID, PartyID string; DocumentDate time.Time; CreditPaise int64 }`. Checks run in this order: source party (`ErrNotSameParty`); source date; then per line `LineError{i,"target_id",ErrNotSameParty}`, open (`OutstandingPaise < 1 || OnAccount` → `ErrTargetNotOpen`), date (`ErrAppliedBeforeDocument`), `LineError{i,"amount_paise",ErrExceedsOutstanding}`; finally the sum against `CreditPaise` → `ErrExceedsCredit`.
  - `receipt`:
    - `type Earmark string` (`EarmarkNone`, `EarmarkPending`, `EarmarkHeld`, `EarmarkApplied`, `EarmarkReleased`); `type ReleaseReason string` (the four reasons);
    - `type NewInput struct { ID ID; TenantID tenant.ID; NumberSeq int64; CustomerLeadID string; AmountPaise int64; Method payment.Method; Reference, Notes string; ReceivedOn time.Time; OrderID string; AppliedPaise int64; By membership.ID; Now time.Time }`;
    - `func New(in NewInput) (*Receipt, error)`: `OrderID != ""` ⇒ earmark `pending` and `AppliedPaise == 0` (else `ErrEarmarkTakesNoApplications`); `MethodCheque` → `ErrChequeUseRegister`; `MethodOrderTransfer` → `ErrTransferBySettlementOnly`; `AppliedPaise ∈ [0, amount]`. It records `Recorded{ReceiptID, TenantID, CustomerLeadID, AmountPaise, OnAccountPaise, OrderID, FromOrderID, At}`.
    - `func NewTransfer(in TransferInput) (*Receipt, error)` with `type TransferInput struct { ID ID; TenantID tenant.ID; NumberSeq int64; CustomerLeadID, FromOrderID, OrderNumber string; AmountPaise int64; ReceivedOn time.Time; By membership.ID; Now time.Time }`: method `order_transfer`, reference = `OrderNumber`, earmark `none`, all of it on account (Q3). Only the cancel settlement calls it.
    - `payment.MethodOrderTransfer`, `payment.KindTransferOut`; `payment.NewTransferOut(...)` is the only way to build that kind, and `payment.NetPaise` counts it negative. `payment.Kind.IsValid` / `IsNegative` and the method switch learn both values (`payment.go:76,87-96`).
  - Receipt methods:
    - `HoldEarmark(now) bool`: pending → held.
    - `ReleaseEarmark(reason ReleaseReason, now) bool`: pending|held → released.
    - `ApplyEarmark(owedPaise int64, now) (int64, bool)`: held → applied. It returns `min(onAccount, max(0, owed))` and takes that off on account (F12). Not held → `(0, false)`.
    - `UseCredit(amount, now) error`: cancelled, pending or held → `creditapplication.ErrSourceNotCredit`; above on account → `ErrExceedsCredit`.
    - `RestoreCredit(amount, now) error`.
    - `Refund(amount, now) error`: same refusals as `UseCredit`; moves on account into refunded.
    - `RestoreRefund(amount, now) error`: moves refunded back on account; more than refunded → `ErrInvalid`. A cancelled receipt never has refunds, so a receipt with refunds is always standing.
    - `Cancel(reason string, by creditapplication.Author, now) error`, in this order: `ErrAlreadyCancelled`; pending → `ErrEarmarkPending`; refunded > 0 → `ErrRefunded`; on account ≠ amount → `ErrInvalid`. Held → released `receipt_cancelled` (F23). Records `Cancelled`.
    - Getters, including `Number()` (`documentnumber.Format`).
  - `receipt.Repository{ Add /* ErrDuplicateReference */; GetByID; UpdateByID; ListEarmarkedByOrder(ctx, tid, orderID string) ([]ID, error) /* pending|held, id order */; GetHeldPaiseOfOrder(ctx, tid, orderID string) (int64, error) /* F22; the `Get`prefix is`TestArch_TDL_RepositoryGrammar`'s */ }`.
  - `advancerefund`:
    - `New(NewInput{ID, TenantID, NumberSeq, CustomerLeadID, ReceiptID, OrderID, AmountPaise, Method payment.Method, Reference, Notes, RefundedOn, Author creditapplication.Author, Now}) (*Refund, error)`, recording `Refunded`;
    - `func NewReversal(of *Refund, reason string, author creditapplication.Author, on, now time.Time, id ID) (*Refund, error)`: same receipt, customer, amount, method and reference; no number; `on` not before the refund's `RefundedOn`. Refusals: `of` is a reversal → `ErrNotReversible`; `of` already reversed → `ErrAlreadyReversed`; blank reason → `ErrInvalid`. It records `Reversed`;
    - `Repository{ Add /* a second reversal → ErrAlreadyReversed */; GetByID /* with ReversedByID */; ListByReceipt; ListByOrder }` (append-only marker).

- [ ] **Step 1: Write the failing tests**

```go
func TestReceipt_NewKeepsTheRestOnAccount(t *testing.T) // amount 10000 applied 6000 → on account 4000; Number() "RCT-0007" for seq 7
func TestReceipt_TokenIsPendingAndWhole(t *testing.T) // OrderID → pending, on account = amount; OrderID + AppliedPaise 1 → ErrEarmarkTakesNoApplications
func TestReceipt_EarmarkMoves(t *testing.T) // table: pending→held, pending→released(reason), held→released, held→applied; applied/released → no move (false)
func TestReceipt_ApplyEarmark(t *testing.T) // held 30000 owed 100000 → 30000; held 30000 owed 20000 → 20000, 10000 on account; owed −500 → 0, applied, 30000 on account
func TestReceipt_PendingOrHeldIsNoSourceAndNoRefund(t *testing.T)
func TestReceipt_Refund(t *testing.T) // on account 4000: refund 4000 ok (on account 0, refunded 4000); 4001 → ErrExceedsCredit
func TestReceipt_Cancel(t *testing.T) // pending → ErrEarmarkPending; refunded → ErrRefunded; partly applied → ErrInvalid; held → cancelled + released receipt_cancelled; again → ErrAlreadyCancelled
func TestReceipt_ChequeGoesToTheRegister(t *testing.T) // and MethodOrderTransfer → ErrTransferBySettlementOnly
func TestReceipt_NewTransfer(t *testing.T) // 5000 from SO-0042 → method order_transfer, reference "SO-0042", earmark none, on account 5000
func TestReceipt_RestoreRefund(t *testing.T) // refunded 2500 → restore 2500 → on account back; 2501 → ErrInvalid
func TestAdvanceRefund_New(t *testing.T) // RFD-0001; two authors → ErrInvalid
func TestAdvanceRefund_NewReversal(t *testing.T) // same receipt/amount, no number; of a reversal → ErrNotReversible; reversed → ErrAlreadyReversed; blank reason → ErrInvalid
func TestCheckLines_Refusals(t *testing.T) // each sentinel with its LineError index and field
func TestCheckLines_OnAccountOpeningIsNeverATarget(t *testing.T)
func TestNewReversal_Shape(t *testing.T) // as plan 1
```

- [ ] **Step 2: Run** `go test ./internal/orders/domain/...` → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS, plus `task test:arch`.
- [ ] **Step 5: Commit** `feat(orders): receipt (RCT, earmark saga states, refunds), advance refund (RFD), credit applications and their line check`.

---

### Task 5: Persistence, the projection refresh, events

**Files:** Create `adapters/sql/{receipts,credit_applications,advance_refunds}.sql`, `adapters/{receipt_repository_pg.go,credit_application_repository_pg.go,advance_refund_repository_pg.go,balances_pg.go}`, `integrationevents/credit_events.go`. Modify `adapters/sql/receivables.sql` (both refreshes), `integrationevents/mapping.go`, `released_events.txt`. Test: `internal/orders/adapters/{receipts,credit_applications}_integration_test.go`.

**Interfaces (Produces):**

- `RefreshReceivable` gains laterals `ai` (net applications `WHERE target_kind='invoice' AND target_id=i.id`, through `idx_orders_credit_apps_target`) and `ao` (`source_kind='invoice' AND source_id=i.id`, through `idx_orders_credit_apps_source`). Net is `SUM(CASE WHEN reverses_id IS NULL THEN amount_paise ELSE -amount_paise END)`. The outstanding term gains `- ai.total + ao.total`, and both columns join the `ON CONFLICT` set. The `pay` lateral counts `transfer_out` negative, as it counts `refund` and `cheque_return`. `RefreshOpeningReceivable` likewise for `opening`.
- `ReceiptRepository.UpdateByID` locks the row `FOR NO KEY UPDATE` (R3), under the caller's P.
- `balances_pg.go`: `Balances(ctx, tid, refs)` makes one read of the receivable rows by `(document_kind, document_id)` pairs plus the openings' `kind` (`OnAccount`). An opening's `DocumentDate` is its `bill_date`; an invoice's is the business day of `issued_at` at the policy replica's offset.
- `AdvanceRefundRepository` maps the domain's `RefundedOn` to the `paid_on` column (T1 fix round).
- `CreditApplicationRepository.Add(ctx, b)` inserts the batch, refreshes every invoice/opening named as source or target (the refresh asserts P), and drains events. It needs the caller's tx (`ErrNoTx`).
- Events:
  - `orders.receipt_recorded.v1{ tenant_id, receipt_id, number, customer_lead_id, amount_paise, on_account_paise, order_id omitempty, recorded_by_membership_id, occurred_at_utc }`
  - `orders.credit_applied.v1`, `orders.credit_application_reversed.v1` (plan 1's fields, `customer_lead_id`)
  - `orders.receipt_cancelled.v1{ tenant_id, receipt_id, customer_lead_id, order_id omitempty, order_choice omitempty, reason, by_membership_id /* required: the order handler's actor, an operator's synthetic membership included (F8) */, cancelled_by_membership_id omitzero, cancelled_by_operator_person_id omitzero, occurred_at_utc }`
  - `orders.advance_refunded.v1{ tenant_id, refund_id, number, receipt_id, customer_lead_id, order_id omitempty, amount_paise, refunded_on, occurred_at_utc }` (`refunded_on` is the `paid_on` column)
  - `orders.advance_refund_reversed.v1{ tenant_id, reversal_id, refund_id, receipt_id, customer_lead_id, amount_paise, reason, reversed_by_membership_id omitzero, reversed_by_operator_person_id omitzero, occurred_at_utc }`
  - `orders.receipt_recorded.v1` also carries `from_order_id omitempty` (a transfer)

- [ ] **Step 1: Write the failing tests**

```go
func TestReceiptRepo_RoundTripAndDuplicateReference(t *testing.T) // every column incl. earmark_reason, refunded_paise, the cancelled pair
func TestReceiptRepo_EarmarkedReadsUseTheirIndex(t *testing.T) // ListEarmarkedByOrder / GetHeldPaiseOfOrder exclude cancelled and released
func TestCreditApplicationRepo_RefreshesSourceAndTargets(t *testing.T) // opening −5000 applied 3000 to an invoice of 10000 → opening applied_out 3000 outstanding −2000; invoice applied_in 3000 outstanding 7000; reversal → both back
func TestCreditApplicationRepo_ReceiptSourceRefreshesOnlyTargets(t *testing.T)
func TestCreditApplicationRepo_OneOutboxRowPerBatch(t *testing.T)
func TestBalances_DatesAndOnAccount(t *testing.T) // invoice issued 2026-12-14T20:00Z at +05:30 → 2026-12-15
func TestAdvanceRefundRepo_RoundTrip(t *testing.T) // a refund and its reversal; GetByID answers ReversedByID; a second reversal → ErrAlreadyReversed
func TestRefreshReceivable_TransferOutNetsTheOrder(t *testing.T) // cheque full 5000 + transfer_out 5000 → received_paise 0
```

- [ ] **Step 2: Run** `go test -tags=integration -run "ReceiptRepo|CreditApplicationRepo|Balances_|AdvanceRefundRepo|RefreshReceivable_TransferOut" ./internal/orders/adapters/...` → FAIL. **Step 3: Implement**; `go tool sqlc generate`; record the events. **Step 4: Run** → PASS, plus `task sqlc:check` and `task test:arch`.
- [ ] **Step 5: Commit** `feat(orders): persist receipts, applications and advance refunds; the projection stores applied in and out`.

---

### Task 6: Record a receipt; apply credit

**Files:** Create `app/command/record_receipt.go`, `apply_credit.go` (+ tests); modify `app/app.go`, wiring.

**Interfaces (Produces):**

- `type RecordReceiptCommand struct { TenantID tenant.ID; By membership.ID; Author creditapplication.Author; CustomerLeadID string; AmountPaise int64; Method string; Reference, Notes string; ReceivedOn time.Time; Applications []creditapplication.Line }` (T7 adds `OrderID string`)
- `type RecordReceiptResult struct { ReceiptID receipt.ID; Number string }`
- `func (h RecordReceiptHandler) Handle(ctx, cmd) (RecordReceiptResult, error)`:
  1. `ReceivedOn` after today (the business day from the terms reader) → `ErrFutureDate`, which the ports map to 422 `date_in_future`.
  2. Take P.
  3. When there are lines: `Balances(targets)`, then `CheckLines(Source{receipt, "", customer, ReceivedOn, CreditPaise: amount}, …)`.
  4. Allocate the number, `receipt.New(AppliedPaise = sum)`, `receipts.Add`, `apps.Add(NewBatch(source receipt, AppliedOn = ReceivedOn, Author))`.
- `type ApplyCreditCommand struct { TenantID tenant.ID; Author creditapplication.Author; PartyID string; SourceKind creditapplication.SourceKind; SourceID string; AppliedOn, Today time.Time; Lines []creditapplication.Line }`; `func (h ApplyCreditHandler) Handle(ctx, cmd) (SourceRef, error)`. It takes P for the party, then:
  - a receipt source: `receipts.UpdateByID` with `UseCredit(sum)` after `CheckLines(CreditPaise = OnAccountPaise)`;
  - an opening or invoice source: its ref joins the targets in one `Balances` call, `CreditPaise = -OutstandingPaise` (≥ 1, else `ErrSourceNotCredit`);
  - then `apps.Add`.

  A receipt or document of another customer is refused `not_same_party` from the unlocked read, before P.

- [ ] **Step 1: Write the failing tests** (unit vs fakes, then integration)

```go
func TestRecordReceipt_WithBillsAndOnAccount(t *testing.T) // 10000 with invoice 6000 → on account 4000, one batch, author = cmd.Author
func TestRecordReceipt_NoBillsIsAnAdvance(t *testing.T)
func TestRecordReceipt_RefusedLineWritesNothing(t *testing.T) // exceeds_outstanding → no receipt, no number taken (F22)
func TestRecordReceipt_ChequeGoesToTheRegister(t *testing.T)
func TestRecordReceipt_DateInTheFuture(t *testing.T)
func TestApplyCredit_FromReceiptOpeningAndInvoice(t *testing.T) // table of the three sources
func TestApplyCredit_Refusals(t *testing.T) // every spec code, nothing written
// integration:
func TestApplyCredit_OverpaidInvoiceIsASource(t *testing.T) // invoice 10000 paid by cheque 10000, credit note 2000 → −2000; applied 2000 to another invoice → source applied_out 2000, outstanding 0
func TestApplyCredit_ConcurrentWritersOfOneReceiptQueue(t *testing.T) // two applies of 6000 from on account 10000 → one exceeds_credit
```

- [ ] **Step 2: Run** `go test ./internal/orders/app/command/...` and `go test -tags=integration -run "ApplyCredit_" ./internal/orders/...` → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(orders): record a receipt with or without bills; apply any customer credit to open bills`.

---

### Task 7: The token saga: a token is an earmarked receipt

**Files:** Create `integrationevents/token_events.go`, `app/command/token_saga.go`, `ports/subscribers/token_saga.go` (+ tests). Modify `record_receipt.go` (the order), `invoice_receivable.go` (apply the held token), `order_commands.go` (`ConfirmOrderHandler.unpaid` = `GrandTotal − payments net − GetHeldPaiseOfOrder`, F22), `app/query` (the order read's `token`), `ports/dto.go`, openapi and BFF notes for the order read's `token`.

**Interfaces (Produces):**

- `RecordReceiptCommand.OrderID string` (`""` = none). With an `OrderID`, `RecordReceiptHandler` checks an unlocked order read before P:
  - not found → `order.ErrNotFound` (404);
  - another customer → `ErrNotSameParty`;
  - not `quotation_approved` → `order.ErrNotAwaitingToken` (409 `order_not_awaiting_token`).

  Then it takes P and saves the receipt `pending`. `orders.receipt_recorded.v1` carries `order_id`.

- Order side (O), `AcceptTokenReceiptHandler` on `receipt_recorded` with an `order_id`: `RecordToken({receipt, receipt_id})`.
  - Accepted, or already holding this ref → enqueue `orders.order_token_accepted.v1{ tenant_id, order_id, receipt_id, accepted_at_utc }`.
  - Refused → `orders.order_token_refused.v1{ tenant_id, order_id, receipt_id, reason }`, where reason is `order_cancelled` (ErrCancelled), `token_already_recorded`, or `order_not_awaiting_token`.

  Subscriber `HandlerAcceptTokenReceipt` (`state-machine` marker).

- Money side (P):
  - `HoldEarmarkHandler` on accepted: `HoldEarmark`, then `applyHeldEarmarks(order)` when the order's invoice receivable exists.
  - `ReleaseEarmarkHandler` on refused: `ReleaseEarmark(reason)`; already held, released or applied → no-op.
  - Subscribers `HandlerHoldEarmark`, `HandlerReleaseEarmark`.
- `func applyHeldEarmarks(ctx context.Context, d earmarkDeps, tid tenant.ID, orderID, invoiceID string, appliedOn time.Time, author creditapplication.Author) error`, run under P from `OpenInvoiceReceivableHandler` and `HoldEarmarkHandler`. For each held receipt of the order (id order), `owed` is the invoice's `OutstandingPaise` read with `Balances` under P. `ApplyEarmark(owed)`; a positive amount becomes `apps.Add(NewBatch(receipt → invoice, appliedOn = the invoice's business day))`. The author is read from the invoice row's issuer pair (T3 `_010004`) on both paths, so a late acceptance is authored by whoever issued the invoice, an operator included (F9).
- The order read answers `token: { kind: "receipt"|"cheque_payment", receipt_id?, payment_id?, number, amount_paise, earmark? /* receipt only */, applying: bool /* invoiced and earmark held */, stalled }`.

- [ ] **Step 1: Write the failing tests**

```go
func TestRecordReceipt_TokenIsPendingUntilTheOrderAnswers(t *testing.T) // receipt pending; one receipt_recorded with order_id
func TestRecordReceipt_TokenRefusalsBeforeAnyLock(t *testing.T) // another customer's order → ErrNotSameParty; confirmed order → ErrNotAwaitingToken; nothing written
func TestAcceptTokenReceipt_AcceptsOnceAndAnswersAgain(t *testing.T) // quotation_approved → token_paid + accepted; redelivered → accepted again, no state change
func TestAcceptTokenReceipt_RefusesWithTheReason(t *testing.T) // cancelled → order_cancelled; token_paid by cheque → token_already_recorded
func TestTokenSaga_EachEventHandledTwiceActsOnce(t *testing.T) // all three hops redelivered → one hold, one application
func TestTokenSaga_AcceptedAfterTheInvoiceStillApplies(t *testing.T) // invoice_issued handled first, then accepted → applied
func TestTokenSaga_RefusedAfterReleaseIsANoOp(t *testing.T)
func TestTokenSaga_AcceptedAfterTheInvoiceIsAuthoredByTheIssuer(t *testing.T) // operator issued the invoice; accepted later → application author = the operator person, membership empty
func TestInvoiceReceivable_AppliesTheHeldToken(t *testing.T) // held 30000, invoice 100000 → application 30000 by the issuer, outstanding 70000, earmark applied
func TestInvoiceReceivable_CapsAtWhatTheInvoiceStillOwes(t *testing.T) // cheque 80000 cleared on order 100000, held 30000 → 20000 applied, 10000 on account (F12)
func TestConfirmOrder_UnpaidCountsTheHeldReceipt(t *testing.T) // order 100000, held 30000 → gate order total 70000
// integration:
func TestMoneyLock_ConfirmAndTokenReceiptOfOneCustomerNeverDeadlock(t *testing.T) // confirm holds O waits P; token receipt holds P, inserts with FK on O → both commit, 40P01 never
func TestTokenSaga_OrderCancelledWhileTokenPending(t *testing.T) // refused order_cancelled → released, credit to apply rises by the amount
func TestE2E_OrdersTokenReceiptAppliedOnInvoice(t *testing.T) // receipt with order_id → waitFor token_paid → confirm → pack → waitFor receivable outstanding = total − token
```

- [ ] **Step 2: Run** `go test ./internal/orders/...` and `go test -tags=integration -run "TokenSaga|InvoiceReceivable|MoneyLock_ConfirmAndToken|E2E_OrdersToken" ./internal/orders/... ./cmd/api/...` → FAIL. **Step 3: Implement**; record events. **Step 4: Run** → PASS, plus `task test:arch`.
- [ ] **Step 5: Commit** `feat(orders): a token is a receipt earmarked to its order: pending, held by the order's answer, applied to its invoice`.

---

### Task 8: Back to quotation releases the stock

**Files:**

- Create: `migrations/20261215010005_orders_order_stock_release.sql`, `migrations/20261215010006_inventory_stock_requests_order_kinds.sql`, `migrations/20261215010007_dispatch_consignment_notes_withdrawn.sql`, `internal/orders/app/command/return_to_quotation.go`, `ports/subscribers/stock_released.go`, `integrationevents/order_reopened.go`, `internal/inventory/integrationevents/order_stock_released.go`, `internal/dispatch/ports/subscribers/order_reopened.go` (+ tests)
- Modify:
  - orders: `domain/order/{order.go,events.go}`, `order_commands.go` (`ConfirmOrderHandler` mints the request id), `integrationevents/order_confirmed.go`, `ports/subscribers/auto_invoice.go` (acks `order.ErrNotPacked`), `ports/errcodes.go` (`order_not_packed`), `ports/subscribers/replay_safe_test.go`;
  - inventory: `internal/inventory/app/command/{reserve_order_stock.go,release_order_stock.go}`, `internal/inventory/ports/subscribers/{reserve_stock.go,release_stock.go,registration.go}`;
  - dispatch: `internal/dispatch/domain/consignmentnote/{status.go,consignmentnote.go}`, `internal/dispatch/app/command/{create_consignment_note.go,status_transitions.go}`, `internal/dispatch/ports/subscribers/{order_cancelled.go,registration.go}`, the dispatch note DTO, openapi, BFF notes;
  - inventory, dispatch and orders wiring; `released_events.txt`.

**Dispatch, verified in code:** `orders.order_packed.v1` makes Dispatch create the order's one consignment note (`UNIQUE (tenant_id, order_id)`). A re-pack hits `CreateConsignmentNoteHandler`'s `GetByOrderID` precheck and answers `AlreadyExisted`. The pending note therefore keeps the first pack's carrier, box count, weight and ETA, and a reopened order's note stays `pending` as if the order were still packed. So Dispatch reacts to the reopen in its own schema, as below. `order_reopened` and the next `order_packed` reach different Dispatch handlers with no order between them (F7), and `order_confirmed` / `order_reopened` reach different inventory handlers (F6), so each reaction decides by stored times or request ids, never by arrival order.

**Interfaces (Produces):**

- Orders migration: `orders.orders` ADD `reservation_request_id uuid NULL`, `stock_release_request_id uuid NULL`.
- Inventory migration: the `inventory.stock_requests.kind` CHECK gains `order_reservation`, `order_release`.
- New sentinels in `domain/order/order.go`: `ErrStockReleasePending`, `ErrNotPacked` (neither exists today).
- `Order.Confirm(actor, now, reservationRequestID string) error` refuses while `stock_release_request_id` is set (`order.ErrStockReleasePending`, 409 `order_stock_release_pending`). `OrderConfirmedV1` gains an optional `reservation_request_id`.
- `func (o *Order) ReturnToQuotation(ref TokenRef, releaseRequestID string, actor membership.ID, now time.Time) (bool, error)`, only when the ref matches:
  - `token_paid` → `quotation_approved`;
  - `confirmed` or `packed` → `quotation_approved`, sets `stock_release_request_id`, emits `ReopenedEvent{ReservationRequestID, ReleaseRequestID}`;
  - clears the token ref;
  - clears the first confirm's facts, so a reconfirm re-runs everything (F19): `confirmed_at`, `packed_at`, the credit terms snapshot (`SnapshotCreditTerms` may run again) and the credit override.
- `func (o *Order) KeepWithoutToken(ref TokenRef) bool`: confirmed/packed/invoiced, clears the ref only.
- `orders.order_reopened.v1{ tenant_id, order_id, reservation_request_id, release_request_id, prior_state, reason, by_membership_id, reopened_at_utc }`.
- Inventory:
  - The reserve's idempotency probe becomes a `done` `order_reservation` ledger row for the event's request id, written in the reserve's transaction when stock was reserved. A shortfall writes none, as today a shortfall reserves nothing.
  - `ReleaseStockSubscriber.HandleReopened` (its own constant, `HandlerReleaseOnOrderReopened`) releases the order's outstanding hold (`lockedOrderHold`) once per `release_request_id` (`order_release` ledger row), then answers `inventory.order_stock_released.v1{ tenant_id, order_id, release_request_id }`.
  - In the same transaction it voids a reserve that has not run yet (F6): when the event's `reservation_request_id` has no ledger row, it inserts an `order_reservation` row with outcome `refused`, reason `order_reopened` (PK = the request id). A late reserve for that id finds it decided and moves nothing; the reconfirm's new id reserves. Only then is the release marked `ReplaySafe`.
- Orders `StockReleasedHandler` (O) clears `stock_release_request_id` when it equals the reply's (`state-machine`).
- `InvoiceOrderHandler` returns `order.ErrNotPacked` for an order no longer packed; the auto-invoice subscriber acks it, and the manual invoice route maps it to 409 `order_not_packed`.
- Dispatch (F7):
  - Migration: the `dispatch.consignment_notes` status CHECK gains `withdrawn`; ADD `packed_at timestamptz NOT NULL` (the pack the note serves; the Up fills existing rows from `created_at`, pre-launch) and `withdrawn_at timestamptz NULL`, with a CHECK that `withdrawn_at` is set exactly when the status is `withdrawn`. New table `dispatch.order_reopens (tenant_id, order_id, reopened_at, PRIMARY KEY (tenant_id, order_id))`, RLS + FORCE, SELECT/INSERT/UPDATE policies: the latest reopen of an order, upserted to the greater time.
  - `OrderReopenedSubscriber` (`HandlerWithdrawOnOrderReopened`, `state-machine` marker) on `orders.order_reopened.v1` with `prior_state = packed`: records the reopen in `order_reopens`, then withdraws a `pending` or `dispatch_failed` note only when its `packed_at` is before `reopened_at_utc` (`withdrawn_at` = `reopened_at_utc`). A note from a later pack is kept. Marked `ReplaySafe` once this guard exists. A withdrawn note is never dispatched: `request_dispatch` refuses it as it refuses a failed note.
  - `CreateConsignmentNoteHandler` compares the event's `packed_at_utc`:
    - with no note: a pack older than the order's recorded reopen creates the note `withdrawn`; otherwise `pending`, `packed_at` set;
    - with a note: a pack newer than the note's `packed_at` refreshes a `pending`, `withdrawn` or `dispatch_failed` note to `pending` with the new carrier, box count, weight, ETA and `packed_at`; an older or equal pack (a redelivery) answers `AlreadyExisted` and changes nothing.
  - The dispatch `order_cancelled` subscriber fails a withdrawn note too.

- [ ] **Step 1: Write the failing tests**

```go
func TestOrder_ReturnToQuotation(t *testing.T) // table: token_paid → no release id; confirmed/packed → release id + ReopenedEvent; other ref → false; invoiced → false; packed → confirmed_at, packed_at, terms snapshot and override cleared, reconfirm snapshots again
func TestReturnToQuotation_ConfirmWaitsForTheStockRelease(t *testing.T) // confirm → ErrStockReleasePending until StockReleased with the matching id; a stale id → still pending
func TestReserveOrderStock_KeyedByRequestID(t *testing.T) // request r1 reserved; redelivered r1 → AlreadyReserved; r2 after a release → reserves
func TestReleaseOnReopen_OncePerRequest(t *testing.T) // redelivered → one release movement set, reply answered again
func TestReleaseOnReopen_BeforeTheReserveVoidsIt(t *testing.T) // reopen (r1) handled before confirm's reserve (r1) → r1 refused order_reopened; late reserve r1 → nothing held; reconfirm r2 → reserved once
func TestAutoInvoice_AcksAnOrderNoLongerPacked(t *testing.T) // and the manual invoice route → 409 order_not_packed
func TestWithdrawOnOrderReopened(t *testing.T) // pending → withdrawn; dispatch_failed → withdrawn; prior confirmed → no-op; redelivered → no change
func TestWithdrawOnOrderReopened_AfterTheRepackKeepsTheNote(t *testing.T) // reopen at t1, repack at t2 refreshed the note first; the late withdraw → note stays pending with the t2 pack
func TestCreateConsignmentNote_RepackReopensAWithdrawnNote(t *testing.T) // withdrawn at t1, pack at t2 > t1 → pending with the new carrier, boxes, weight, packed_at t2; redelivered t2 → no change
func TestCreateConsignmentNote_PackOlderThanTheReopenStaysWithdrawn(t *testing.T) // reopen at t1 recorded with no note; the first pack's create (t0 < t1) arrives late → note created withdrawn
func TestRequestDispatch_RefusesAWithdrawnNote(t *testing.T)
// integration (cmd/api):
func TestE2E_ReopenedOrderReservesAgainOnReconfirm(t *testing.T) // confirm → reserved; reopen → waitFor released + order unblocked; reconfirm → reserved again; replay of the first confirm → nothing
func TestE2E_ReopenedPackedOrderRepacksItsNote(t *testing.T) // pack (carrier A) → reopen → waitFor note withdrawn → confirm, pack (carrier B) → waitFor note pending, carrier B, one note for the order
```

- [ ] **Step 2: Run** `go test ./internal/orders/... ./internal/inventory/... ./internal/dispatch/...` and `go test -tags=integration -run "ReturnToQuotation|ReserveOrderStock|ReleaseOnReopen|WithdrawOnOrderReopened|CreateConsignmentNote_|E2E_ReopenedOrder|E2E_ReopenedPackedOrder" ./internal/inventory/... ./internal/dispatch/... ./cmd/api/...` → FAIL. The orders, inventory and dispatch `replay_safe_test.go` lists change in this commit (F12). **Step 3: Implement**; `go tool sqlc generate`; record events. **Step 4: Run** → PASS, plus `task test:arch`, `task sqlc:check`.
- [ ] **Step 5: Commit** `feat(orders,inventory,dispatch): an order sent back to quotation releases its stock and withdraws its note by saga; a reconfirm reserves again`.

---

### Task 9: Reverse an application; cancel a receipt; refund an advance and undo a refund; the cancel-money choice

**Files:** Create `migrations/20261215010008_orders_order_cancel_money.sql`, `migrations/20261215010009_orders_receipt_order_effects_kept.sql`, `domain/order/cancel_money.go`, `app/command/{reverse_credit_application.go,cancel_receipt.go,refund_advance.go,reverse_advance_refund.go}`, `app/query/money_on_order.go`, `ports/subscribers/receipt_cancelled.go`, `adapters/receipt_order_effect_repository_pg.go` (+ tests). Modify `domain/order/{order.go,events.go}`, `app/command/order_commands.go` (the `Cancel` caller, F15), `integrationevents/{order_cancelled.go,credit_events.go}`, `internal/common/pg/{privileges.go,migrations_test.go}`, `docs/deploy/production-checklist.md`, `app/app.go`, wiring. The order's cancel-money domain lands here because a receipt cancel can cancel its order; T10 consumes it.

**Interfaces (Produces):**

- `ReverseCreditApplicationCommand{ TenantID; Author; ApplicationID creditapplication.ID; Reason string; Today time.Time }` → `(SourceRef, error)`, in plan 1's shape (F7):
  1. an unlocked `GetByID` for the party;
  2. P;
  3. `GetByID` again;
  4. `NewReversal`;
  5. a receipt source → `RestoreCredit`;
  6. `apps.Add`.

  The unique key is the backstop that answers `ErrAlreadyReversed`.

- `domain/order/cancel_money.go` (T10 consumes these):
  - `type MoneyChoice string` (`MoneyKeepAsAdvance = "keep_as_advance"`, `MoneyRefund = "refund"`);
  - `type RefundInstruction struct { Method string; Reference string; RefundedOn time.Time }`: `Method` is a plain string because `payment` imports `order` (F1); the ports and the settlement check it with `payment.Method(m).IsValid()` (422 `errors["refund.method"]`);
  - `func CheckMoneyChoice(onOrderPaise int64, money MoneyChoice, refund *RefundInstruction) error`: money on the order and no choice → `ErrMoneyChoiceRequired`; `refund` without an instruction → `ErrRefundRequired`; an instruction without `refund` → `ErrInvalid`.
  - Migration: `orders.orders` ADD `cancel_money text NULL CHECK (cancel_money IN ('keep_as_advance','refund'))`, NULL when no money was on the order.
  - `Order.Cancel(reason string, money MoneyChoice /* "" = none on it */, refund *RefundInstruction, actor membership.ID, now time.Time) error` stores `cancel_money` and adds `Money`/`Refund` to `CancelledEvent`. The refund instruction is not order state: it travels in the event only. Its one caller today, `CancelOrderHandler` (`order_commands.go:530`), passes `""`, `nil` until T10 (F15).
  - `OrderCancelledV1` gains optional `money`, `refund { method, reference, refunded_on }`, `cancelled_by_operator_person_id`.
- `query.MoneyOnOrder(ctx, tid, orderID) (int64, error)` measures the money the cancel will free, in one read (F2):
  - earmarked (pending|held) receipts, plus
  - prior `invoiced|dispatched` (a cancellation note follows): `max(0, (billed − credited − written_off) − outstanding)` from the receivable, i.e. received + applied in − applied out − charges. A written-off part is never freed money: the settlement's cancellation note credits `billed − credited − written_off` only;
  - `delivered` with an invoice (no automatic note): `max(0, −outstanding)`;
  - no invoice, or an invoice whose receivable is not open yet (F4): the net payments.
  - `query.ChequesInHandForOrder(ctx, tid, orderID) ([]ChequeRef, error)`: cheques in hand or deposited with an allocation to the order (money coming, F3).
- `type OrderChoice string` (`""`, `back_to_quotation`, `keep`, `cancel_order`). `CancelReceiptCommand{ TenantID; By membership.ID /* actorTenant, as RecordReceiptCommand.By (F8) */; Author; ReceiptID receipt.ID; Reason string; Order OrderChoice; Money order.MoneyChoice; Refund *order.RefundInstruction; CanRefund bool; Today time.Time }`.
  - The choice is checked against an unlocked read of the receipt and its order, before P:
    - held + `token_paid` → `{back_to_quotation, cancel_order}`;
    - held + `confirmed|packed` → `{keep, back_to_quotation, cancel_order}`;
    - held + any state past `packed` (the moment before the receivable's event applies it) → no choice; the cancel releases it `receipt_cancelled`, so `applyHeldEarmarks` skips it (F10);
    - applied, none or released → the choice must be empty;
    - pending → `ErrEarmarkPending`: 409 `receipt_token_pending`, detail "The token on this receipt is still being recorded. Try again in a moment."
  - A missing choice → `ErrOrderChoice` (422 `validation_failed`, `errors.order = ["required"]`); a choice on a receipt with no earmarked order → `errors.order = ["not_allowed"]`.
  - A choice the order's current state does not allow (the table above, from the unlocked read) → `ErrOrderChoiceNotAllowed`: 409 `order_choice_not_allowed`. The P re-read refuses the same way when the receipt's earmark changed meanwhile. Only the window between this check and the order handler can reach the failed path below.
  - `cancel_order` takes the same money fields as an order cancel (ruling Q4). `CheckMoneyChoice(MoneyOnOrder(order) − this receipt's amount, …)` gives 422 `errors.money = ["required"]` / `errors.refund = ["required"]`. `refund` without `CanRefund` → 403; `refunded_on` after today → `date_in_future`; `refunded_on` before the newest `received_on` or payment date among the money refunded → 422 `errors["refund.refunded_on"] = ["before_money"]` (F18). With any other choice, money fields → `errors.money = ["not_allowed"]`. Cheques in hand or deposited for the order → 409 `order_has_cheques_in_hand`, listing them (F3b): the person hands them back or re-allocates them first.
  - Under P: reverse each live application (`ListLiveBySource`), `RestoreCredit` each, then `Cancel`. The event carries `order_choice`, `by_membership_id` and, for `cancel_order`, optional `money`, `refund { method, reference, refunded_on }` and `money_seen_paise` (the `MoneyOnOrder` the person was asked about).
- Order side, `ApplyReceiptCancelHandler` on `receipt_cancelled` with an order, only when the order's token ref is this receipt. The actor is the event's `by_membership_id` (F8).
  - `""` (an applied or released token, or held past `packed`) → clears the ref, ledger `applied` (F10);
  - `back_to_quotation` → `ReturnToQuotation` (Task 8) (O only);
  - `keep` → `KeepWithoutToken` (O only);
  - `cancel_order` → O then P (an N-then-P writer like the order cancel, R1): `MoneyOnOrder` and `ChequesInHandForOrder` are read again under both; when the money differs from `money_seen_paise` or a cheque is now in hand, it records `failed`, reason `money_changed` (F3a), and leaves the order as it is; otherwise `Cancel("token receipt cancelled: " + reason, event.money, event.refund, …)`, and the order's money follows the person's choice through T10's settlement.
  - A choice the order can no longer take (it moved on in the race window, e.g. invoiced) is a failed saga step, never silent (ADR 0086). In one transaction the handler clears the ref to the cancelled receipt (a fact, not a choice) and records the outcome `failed`, reason `order_moved_on`, with the order's state at that moment. The receipt stays cancelled (the person's money decision stands). Nothing retries, and no other choice is applied for the person: they see the failed step and act on the order themselves (cancel it on its own, with its money choice).
  - Every outcome goes to the decision ledger `orders.receipt_order_effects (tenant_id, receipt_id, order_id, status IN ('applied','failed'), reason IN ('', 'order_moved_on', 'money_changed') with a CHECK that a reason is set iff failed, order_state text, occurred_at)`. It has PK `(tenant_id, receipt_id)`, `idx_orders_receipt_order_effects_order (tenant_id, order_id)`, ENABLE + FORCE RLS, SELECT/INSERT policies; created by `_010008`. Its revoke is the grants-only `migrations/20261215010009_orders_receipt_order_effects_kept.sql` (F14: REVOKE UPDATE, DELETE), listed in `privilegeRevokingMigrations` and the production checklist; the table joins `TablePrivilegeExceptions` and `wantTableExceptions` (`{SELECT,INSERT}`). The handler inserts it in the same transaction as the order change; a redelivery finds the row and does nothing (`dedup-ledger` marker; subscriber `HandlerApplyReceiptCancel`).
  - Reads (T13 builds them; F11): the receipt read answers `order_effect: { status: "pending"|"applied"|"failed", reason?, order_state? } | null`, `pending` while the order still names the receipt and has no ledger row, otherwise the ledger row; the order read answers `receipt_effects` (failed rows only).
- `RefundAdvanceCommand{ TenantID; Author; ReceiptID; AmountPaise int64; Method string; Reference, Notes string; RefundedOn, Today time.Time }` → `(advancerefund.ID, string /* RFD number */, error)`:
  - `RefundedOn` after today → `ErrFutureDate`; before `received_on` → `ErrAppliedBeforeDocument`; stored in the `paid_on` column (T5);
  - under P: `receipts.UpdateByID(Refund)`, allocate the number, `advancerefund.New`, `Add`.
- `ReverseAdvanceRefundCommand{ TenantID; Author; AdvanceRefundID advancerefund.ID; Reason string; Today time.Time }` → `(receipt.ID, error)`, in the application reversal's shape (Q6):
  1. an unlocked `GetByID` for the customer;
  2. P;
  3. `GetByID` again;
  4. `advancerefund.NewReversal(on = Today)`;
  5. `receipts.UpdateByID(RestoreRefund)`;
  6. `Add` (a second reversal → `ErrAlreadyReversed`, the unique key the backstop).

  Not found → 404 `advance_refund_not_found`; `ErrNotReversible` → 409 `reversal_not_reversible`; `ErrAlreadyReversed` → 409 `already_reversed` (the Global Constraints codes).

- [ ] **Step 1: Write the failing tests**

```go
func TestReverseCreditApplication_PutsBothSidesBack(t *testing.T)
func TestReverseCreditApplication_Refusals(t *testing.T) // ErrNotReversible, ErrAlreadyReversed, blank reason, not found
func TestCancelReceipt_ChoiceTable(t *testing.T) // every row of the spec table: missing → required, choice with no earmarked order → not_allowed, keep on token_paid → ErrOrderChoiceNotAllowed (409), pending → ErrEarmarkPending
func TestCancelReceipt_OrderMovedOnRecordsFailedEffect(t *testing.T) // held + confirmed, cancel_order accepted; order invoiced before the handler → receipt cancelled, order invoiced and not cancelled, ref cleared, ledger row failed/order_moved_on/order_state invoiced (read through the repositories; the read shapes are T13's), no settlement; redelivered → one ledger row
func TestCancelReceipt_CancelOrderMoneyChangedRecordsFailed(t *testing.T) // money_seen 5000; a cheque payment of 2000 clears before the handler → ledger failed/money_changed, order not cancelled
func TestCancelReceipt_CancelOrderRefusesChequesInHand(t *testing.T) // a deposited cheque allocated to the order → 409 order_has_cheques_in_hand listing it, nothing written
func TestCancelReceipt_AppliedTokenHasNoPendingEffect(t *testing.T) // applied token cancelled (empty choice) → ref cleared, ledger applied
func TestCancelReceipt_HeldWhileInvoicedTakesNoChoice(t *testing.T) // held + invoiced → a choice → ErrOrderChoiceNotAllowed; empty → cancelled, released receipt_cancelled; the receivable's event then applies nothing
func TestCancelReceipt_CancelOrderCarriesTheMoneyChoice(t *testing.T) // order also holds cheque 5000: no money → required; refund without details → required; refunded_on before the cheque's date → before_money; keep_as_advance → event money keep_as_advance; money with choice keep → not_allowed
func TestCheckMoneyChoice(t *testing.T)
func TestMoneyOnOrder_MeasuresTheMoneyTheCancelFrees(t *testing.T) // invoiced 100000, token applied 30000 → 30000; written off 10000 of it → still 30000; delivered at −2000 → 2000; invoice without receivable, cheque 5000 + held 3000 → 8000
func TestCancelReceipt_ReversesOnlyLiveApplications(t *testing.T)
func TestCancelReceipt_InvoicedTokenOwesAgain(t *testing.T) // applied token 30000 → reversal, invoice outstanding +30000, no order event
func TestApplyReceiptCancel_EachChoice(t *testing.T) // token_paid back → quotation_approved; confirmed keep → confirmed, ref cleared; packed back → release requested; cancel_order → cancelled with the event's money and refund; each writes ledger applied; an operator's cancel (synthetic membership in by_membership_id, the person in the author pair) moves the order; redelivered → no change
func TestRefundAdvance(t *testing.T) // on account 4000: refund 2500 → RFD-0001, on account 1500; held → ErrSourceNotCredit; 1501 → ErrExceedsCredit
func TestReverseAdvanceRefund(t *testing.T) // RFD 2500 reversed → on account 4000, refunded 0, one reversal row (no number) with reason and author; again → ErrAlreadyReversed; the reversal itself → ErrNotReversible
func TestRefundAdvance_ReverseShape(t *testing.T) // the reversal names the same receipt and amount
// integration:
func TestOrdersReceiptOrderEffectsMigration_AppendOnly(t *testing.T) // UPDATE/DELETE → 42501; failed without a reason → 23514; a second row for one receipt → 23505
func TestReverseCreditApplication_RacingReversalsWriteOne(t *testing.T)
func TestReverseAdvanceRefund_RacingReversalsWriteOne(t *testing.T)
func TestMoneyLock_ReceiptCancelAndReversalOfItsApplicationQueue(t *testing.T) // cancel vs reversal of one receipt's application → one reversal row, 40P01 never
func TestRefundAdvance_RacesAnApplicationOfOneReceipt(t *testing.T) // on account 5000: refund 5000 ‖ apply 5000 → one exceeds_credit
```

- [ ] **Step 2: Run** `go test ./internal/orders/...` plus `go test -tags=integration -run "ReverseCreditApplication|MoneyLock_ReceiptCancel|RefundAdvance_|ReverseAdvanceRefund|CancelReceipt_|MoneyOnOrder_|OrdersReceiptOrderEffects|TestAppRoleHasPrivilegesOnEveryApplicationTable" ./internal/orders/... ./internal/common/pg/...` → FAIL. **Step 3: Implement**; write `_010008` and `_010009`; record the new optional fields of `receipt_cancelled` and `order_cancelled` (`advance_refund_reversed` is T5's). **Step 4: Run** → PASS, plus `task test:arch`.
- [ ] **Step 5: Commit** `feat(orders): undo an application, cancel a receipt (the person chooses what its order and its money do), refund an advance and undo a refund`.

---

### Task 10: Cancel an order with money on it; refunds capped

**Files:** Create `app/command/settle_order_cancellation.go`, `adapters/cancel_settlement_repository_pg.go` (+ tests). Modify `order_commands.go` (`CancelOrderHandler`), `creditnote_commands.go` (compensation becomes a step of the settlement), `ports/subscribers/order_cancelled.go`, `payment_commands.go` (refund cap), `adapters/sql/home_facts.sql` (F21), `ports/{http.go,dto.go,errcodes.go}`, `app/query` (the order read's `cancellation`), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`.

**Interfaces (Produces):**

- Consumes T9: `order.MoneyChoice`, `order.RefundInstruction`, `order.CheckMoneyChoice`, `Order.Cancel(reason, money, refund, actor, now)`, the `OrderCancelledV1` fields, `query.MoneyOnOrder`.
- `CancelOrderCommand` gains `Money order.MoneyChoice`, `Refund *order.RefundInstruction`, `OperatorPersonID string`. `CancelOrderHandler` gains a UoW and runs O then P (F3a, R1): under both it reads `MoneyOnOrder` and `ChequesInHandForOrder`, so the check and the cancel are one step against every money writer. Then `CheckMoneyChoice(…)` and `Cancel`:
  - `ErrMoneyChoiceRequired` → 422 `validation_failed`, `errors.money = ["required"]`.
  - `ErrRefundRequired` → `errors.refund = ["required"]`; a method `payment.Method` does not know → `errors["refund.method"] = ["invalid"]`.
  - `refund` without `orders.payments.record` → 403 (the port, before any lock).
  - `refunded_on` after today → `date_in_future`; before the newest `received_on` or payment date among the money refunded → `errors["refund.refunded_on"] = ["before_money"]` (F18).
  - A cheque in hand or deposited with an allocation to the order → 409 `order_has_cheques_in_hand`, the body listing `cheques: [{ id, number, amount_paise, status }]` (F3b). The person hands them back or re-allocates them first; nothing is decided for them.
- `SettleOrderCancellationHandler` (P, one tx) on `order_cancelled`. It replaces `CancelCompensationSubscriber`'s command and keeps its handler name. A settlement row already there → no-op (`dedup-ledger` marker). Steps:
  1. Prior `invoiced|dispatched` → `mintCreditNoteInTx` (the cancellation note). It credits `billed − credited − written_off`, so a written-off part never becomes credit (F2).
  2. Each earmarked receipt of the order → `ReleaseEarmark(order_cancelled)`.
  3. `money = refund` refunds all the money on the order:
     - each just-released receipt → an advance refund of its on account (RFD, `order_id` set, the instruction's method, reference and date);
     - the invoice's credit → a `refund` payment of `max(0, −outstanding)`;
     - with no invoice → a `refund` payment of the order's net payments (F16).
  4. `money = keep_as_advance` keeps all the money on the order as an advance (ruling Q3):
     - released receipts are on account already;
     - an invoice's credit already is credit to apply;
     - with no invoice and net payments > 0, the settlement writes the transfer pair: `payment.NewTransferOut(order, net)` (the order nets to zero) and `receipt.NewTransfer(customer, from order, net)` with the next RCT number. The receipt's `receipt_recorded` event carries `from_order_id`.
  5. Insert `order_cancel_settlements{money, kept_paise, refunded_paise, outcome: settled}` with the event's author pair. `kept_paise` includes the transfer.
  6. A domain refusal in steps 1-4 (a refund dated before its money, `ErrAppliedBeforeDocument`; more than the credit, `ErrExceedsCredit`) rolls the steps back and, in a new transaction under P, inserts the row `outcome: failed` with `failure_reason` `refund_dated_before_money` | `refund_exceeds_credit` and zero amounts (F18, T1 round 3). Nothing retries; the money stays where it was (released receipts on account) and the person acts by hand (an advance refund, an order refund, an application).
- The order read answers `cancellation: { money, settlement: "pending"|"settled"|"failed", failure_reason?, kept_paise, refunded_paise, stalled }`.
- Order refund route (`kind: refund`), under P. The cap is `max(0, −outstanding)` with an invoice and the net payments without one; more is `creditapplication.ErrExceedsCredit` (409 `exceeds_credit`). An invoice whose receivable is not open yet → 409 `receivable_opening` (F4).
- Home (F21): `HomeCollectedByDay`'s and `HomeRecentPayments`'s payment arms (`home_facts.sql:164,182`) add `'transfer_out'` to their `NOT IN` lists in this commit, so a transfer never counts as a collection before T11 rewrites them.

- [ ] **Step 1: Write the failing tests**

```go
func TestCancelOrder_MoneyChoiceRequiredWhenMoneyIsOnIt(t *testing.T) // held token → money missing → required; no money → ok without
func TestCancelOrder_InvoicedAndPartlyPaidAsksForTheMoney(t *testing.T) // invoice 100000, token applied 30000 (outstanding 70000) → money missing → required
func TestCancelOrder_RefusesChequesInHand(t *testing.T) // a cheque in hand allocated to the order → 409 order_has_cheques_in_hand listing it; order not cancelled
func TestCancelOrder_RefundDatedBeforeTheMoney(t *testing.T) // refunded_on before the token's received_on → errors["refund.refunded_on"] before_money
func TestSettleOrderCancellation_RecordsAFailedOutcome(t *testing.T) // the refund refused in the settlement → no writes, row outcome failed refund_dated_before_money, zeros; cancellation.settlement failed; redelivered → one row
func TestSettleOrderCancellation_WrittenOffPartIsNotFreed(t *testing.T) // invoice 100000, applied 30000, written off 10000 → note 60000, outstanding −30000, kept 30000
func TestSettleOrderCancellation_KeepAsAdvance(t *testing.T) // held 30000 → released order_cancelled, credit to apply 30000, settlement kept 30000
func TestSettleOrderCancellation_KeepsChequeMoneyAsAnAdvance(t *testing.T) // uninvoiced, cheque full 5000 + held 30000 → transfer_out 5000 on the order (net 0), RCT receipt order_transfer 5000 from_order_id set on account, credit to apply 35000, kept 35000
func TestSettleOrderCancellation_RefundsChequeMoney(t *testing.T) // uninvoiced, cheque 5000, refund → refund payment 5000, no transfer
func TestSettleOrderCancellation_RefundNow(t *testing.T) // held 30000 → RFD 30000 order_id set, receipt on account 0 refunded 30000
func TestSettleOrderCancellation_RefundsAPendingToken(t *testing.T) // pending at cancel → released + refunded; the later refusal → no-op
func TestSettleOrderCancellation_InvoicedOrderRefundsTheInvoiceCredit(t *testing.T) // token applied 30000, cancellation note → −30000 → refund payment 30000, outstanding 0
func TestSettleOrderCancellation_HandledTwiceActsOnce(t *testing.T)
func TestRefund_CappedAtTheInvoicesUnappliedCredit(t *testing.T) // −2000: 2000 ok, 2001 → ErrExceedsCredit; no invoice, net payments 5000: 5000 ok, 5001 → ErrExceedsCredit; invoice without receivable → receivable_opening
// integration:
func TestMoneyLock_RefundAndApplicationOfOneInvoiceCreditQueue(t *testing.T) // invoice at −2000: refund 2000 ‖ apply 2000 → one exceeds_credit, 40P01 never
func TestMoneyLock_CancelOrderAndChequeClearanceOfItsCustomerQueue(t *testing.T) // cancel holds O waits P; clearance of a cheque allocated to the order holds P → queue; the cancel then sees the payment and asks for the money; 40P01 never
func TestHomeCollectedByDay_SkipsATransfer(t *testing.T) // a transfer pair adds nothing (until T11's rewrite keeps it so)
func TestE2E_OrdersCancelWithMoney(t *testing.T) // refund choice → waitFor settlement settled; RFD listed on the receipt
```

- [ ] **Step 2: Run** `go test ./internal/orders/...` plus `go test -tags=integration -run "SettleOrderCancellation|CancelOrder_|MoneyLock_RefundAndApplication|MoneyLock_CancelOrder|HomeCollectedByDay_SkipsATransfer|E2E_OrdersCancelWithMoney" ./internal/orders/... ./cmd/api/...` → FAIL. **Step 3: Implement**; `go tool sqlc generate`; openapi and BFF notes (no new event: `receipt_recorded.from_order_id` is T5's, the `order_cancelled` fields T9's). **Step 4: Run** → PASS, plus `task test:arch`.
- [ ] **Step 5: Commit** `feat(orders): cancelling an order with money on it keeps all of it as an advance or refunds all of it, as the person chose; refunds are capped`.

---

### Task 11: Every reader on the stored outstanding; `opening_cover()` dropped

**Files:**

- Modify:
  - SQL: `adapters/sql/receivables_list.sql` (`ListReceivablesPage`, `ListReceivablesToAlert`), `home_facts.sql` (`HomeReceivablesTotals`, `HomeOverdueReceivables`, `HomeCollectedByDay`, `HomeRecentPayments(OfLeads)`), `customer_accounts.sql` (`ListCustomerAccountsPage`, and `CustomerExposure`'s cover, F5), `opening_receivables.sql` (`OpeningReceivableBalance`), `completeness.sql`;
  - Go readers and `query/opening_receivables.go:119`;
  - tests (F15): `opening_receivables_integration_test.go`, `completeness_counts_pg_integration_test.go`, `query/opening_receivables_test.go`, `cmd/api/workbook_import_e2e_test.go`, `home_facts_integration_test.go`, `customer_accounts_integration_test.go`, `receivable_scan_integration_test.go`, the receivables list gate.
- Create: `migrations/20261215010010_orders_drop_opening_cover.sql`

**Interfaces (Produces):**

- `ListReceivablesPage` / `ListReceivablesToAlert`: no cover lateral; the row's `outstanding_paise`, `applied_in_paise`, `applied_out_paise`. Page rows answer `customer_credit_to_apply_paise` through the function, computed after `LIMIT` (F20).
- `HomeReceivablesTotals`, `HomeOverdueReceivables`: bill-wise gross.
- `HomeCollectedByDay`: receipts (not cancelled, by `received_on` on the business-day grid, `idx_orders_receipts_tenant_received`) UNION ALL cheque payments minus cheque returns, as today. Order refunds, advance refunds and their reversals are not collections; an order transfer (`method = 'order_transfer'` receipt, `transfer_out` payment) moves money already counted and is never counted.
- `HomeRecentPayments(OfLeads)`: the newest of receipts (not `order_transfer`) and cheque payments (T10's `transfer_out` exclusion kept), one sort key `(day, created_at, id)` (F28); the per-lead arm reads `idx_orders_receipts_customer_received`.
- `ListCustomerAccountsPage`: `credits`/`cover` gone. `open` is gross. A `customers` arm comes from each of the two credit partial indexes (F20). `credit_to_apply_paise` is computed per page row after `LIMIT`. `outstanding_paise` = open − credit to apply.
- `CustomerExposure` (F5): gross open, bill-wise overdue and oldest due; no cover; the unbilled arm keeps T3's invoice-awaiting-its-receivable term (F4). T12 nets it.
- `_drop_opening_cover`: `DROP FUNCTION orders.opening_cover(uuid, uuid)`; drop `idx_orders_receivables_openings`.

- [ ] **Step 1: Write the failing tests** (rewrite each existing seed to applications; no assertion loosened)

```go
func TestReceivablesList_ReadsStoredSettlement(t *testing.T) // openings 600 + 800, opening credit 1000 applied 600 + 400 → only the 800 bill at 400
func TestReceivablesToAlert_SkipsWhatApplicationsCleared(t *testing.T)
func TestHomeCollectedByDay_CountsReceipts(t *testing.T) // receipt 5000 + cheque 3000 − cheque return 1000 + a cancelled receipt + an advance refund 700 + a transfer pair 3000 → 7000
func TestHomeRecentPayments_OneOrderAcrossReceiptsAndCheques(t *testing.T) // an order_transfer receipt is not listed
func TestCustomerAccountsList_NetBalanceAndCreditToApply(t *testing.T) // a customer with only an advance is listed
func TestOpeningCoverIsGone(t *testing.T) // to_regprocedure('orders.opening_cover(uuid,uuid)') IS NULL
// the existing plan gates (custom and generic, GiveBack, RequireProbes) rerun on the new statements and arms
```

- [ ] **Step 2: Run** `go test -tags=integration ./internal/orders/adapters/...` (to a log) → FAIL. **Step 3: Implement**; write the migration; `go tool sqlc generate`. **Step 4: Run** → PASS, plus `task sqlc:check`. `grep -rn opening_cover internal --include=*.sql --include=*.go` finds only the migration comment.
- [ ] **Step 5: Commit** `refactor(orders): every receivables reader reads stored settlement; Home counts receipts; opening_cover dropped`.

---

### Task 12: The net credit gate and the overdue hold

**Files:** Modify `domain/customeraccount/account.go` (+ test), `customeraccounttest/fake_repository.go`, `adapters/sql/customer_accounts.sql` (`CustomerExposure`), `adapters/customer_account_repository_pg.go`, `app/command/credit.go`, `order_commands.go` (`creditGate`), `app/query/customer_accounts.go`, `ports/customer_accounts_http.go` (`CustomerAccountDto`, F29), `ports/dto.go:233` (`CreditHoldProblem`; written at `helpers.go:404`), openapi, BFF notes.

**Interfaces (Produces):**

- `Exposure{ ReceivablePaise; UnbilledPaise; CreditToApplyPaise int64; OldestDueOn *time.Time; OverduePaise int64 }`; `TotalPaise() = ReceivablePaise + UnbilledPaise − CreditToApplyPaise`.
- `GateInput` gains `OverduePaise, CreditToApplyPaise`. `overdue()` = `BlockOnOverdue && OverduePaise > CreditToApplyPaise`.
- `creditGate` passes `expiry.BusinessDay(now, rules.OffsetMinutes).AddDate(0,0,-rules.OverdueGraceDays)` as the overdue cutoff.
- `CustomerExposure`: the function for credit to apply; unbilled = the confirmed/packed orders' `grand_total − payments net − held receipts` (`idx_orders_receipts_order_earmarked`), plus an invoiced order with no receivable row yet (T3, F4; `TestCustomerExposure_CountsAnInvoiceAwaitingItsReceivable` stays green).
- `CreditHoldError.CreditToApplyPaise`; the `credit_hold` 409 body and `CustomerAccountDto` gain `credit_to_apply_paise`.

- [ ] **Step 1: Write the failing tests**

```go
func TestEvaluate_OverdueHeldOnlyBeyondTheCreditToApply(t *testing.T) // overdue 5000, credit 5000 → no overdue reason; 4999 → overdue
func TestEvaluate_LimitIsJudgedNet(t *testing.T) // receivable 90000, credit 30000, limit 80000, order 20000 → passes; credit 29999 → over_limit
func TestConfirmOrder_OverdueHoldCountsCreditToApply(t *testing.T) // integration: advance 50000, overdue opening 40000 → ok; overdue 60000 → 409 credit_to_apply_paise 50000
func TestCustomerExposure_PlanGate(t *testing.T) // custom + generic on its indexes; the function's prosrc planned
```

- [ ] **Step 2-4:** run FAIL, implement, run PASS (`go test ./internal/orders/...`, `go test -tags=integration -run "ConfirmOrder_Overdue|CustomerExposure" ./internal/orders/...`).
- [ ] **Step 5: Commit** `feat(orders): the credit gate and the overdue hold count outstanding net of the credit to apply`.

---

### Task 13: HTTP and the contract; hand payments retired

**Files:**

- Create: `ports/receipts_http.go`, `ports/credit_applications_http.go` (handlers only), `app/query/receipts.go` (F10), `adapters/receipt_reads_explain_integration_test.go`, `migrations/20261215010011_orders_payments_cheque_kinds.sql` (+ tests), `cmd/api/orders_credit_e2e_test.go`
- Modify: `ports/{http.go,dto.go,helpers.go,errcodes.go}`, `app/query` (the order read's `receipt_effects`), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`. Every new route is registered with `mux.Handle` in `ports/http.go`, which `route_spec_test.go:19,37` reads (F23); the handlers live in the new files.
- Retire, in this one commit (F2, F4): `RecordTokenPaymentHandler`, its route, `RecordTokenPaymentRequest`, `errCodeTokenRoute`, `ErrTokenPaymentRoute`, `Order.RecordTokenPayment`, the wiring and openapi path; the hand `full` kind (`payment.New` refuses `KindFull` without a `ChequeID` and `KindToken` always: `ErrInvalid`).
- Re-seed every test listed in preflight F4: invoice money becomes a receipt plus application; a token becomes an earmarked receipt; other `full` seeds become cheque-cleared payments. The tests:
  - `commerce_integrity*`, `dispatch_saga_e2e`, `mutation_dto_modules_e2e`, `orders_flow_e2e`, `orders_write_scope_e2e`, `order_pack_expiry_e2e`, `receivables_review_e2e`, `orders_scope_e2e`, `payment_unknown_order_e2e`, `workbook_import_e2e`, `home_perf_e2e`;
  - the raw-SQL seeds;
  - the `payment.New` seeds;
  - `lifecycle_test.go`, `money_rules_test.go`.

**Interfaces (Produces):**

- `POST /api/v1/orders/receipts` with `RecordReceiptRequest{ customer_lead_id, amount_paise, method, reference?, received_on, notes?, order_id?, applications: [ApplicationLineDto{ target_kind, target_id, amount_paise }] }` → `201 {id, number}`. `method` takes the hand methods only; `order_transfer` → 422 `validation_failed`, `errors.method = ["not_allowed"]` (only the settlement writes a transfer). Ids go through `bodyID`/`optionalBodyID`. The scope probe runs first: `requireOrderInScope` for `order_id`, `LeadVisible` for the customer.
- `GET /api/v1/orders/receipts?customer_lead_id=&order_id=&cursor=&page_size=` → `{items: [ReceiptRowDto{ id, number, customer_lead_id, customer_name, amount_paise, on_account_paise, refunded_paise, method, reference, received_on, order_id?, earmark, earmark_reason?, cancelled_at? }], next_cursor}`, newest first. `ListReceiptsPage` uses `JoinTxPgxTenantCustomPlans` and is gated per filter shape, `restrict_leads` arm included.
- `GET /api/v1/orders/receipts/{receiptId}` → `ReceiptDto` = the row plus `notes`, `cancel_reason`, `cancelled_by_*`, `created_by_membership_id`, `created_at`, `order_effect: { status: "pending"|"applied"|"failed", reason?, order_state? } | null` (T9), `stalled`, `from_order_id?` (with `from_order_number`, a transfer's order), `refunds: [{ id, number?, amount_paise, method, reference, refunded_on, reverses_id?, reversed_by_id?, reason? }]` (a reversal row has no number and points at the refund it undoes).
- The order read (`OrderDto`) gains `receipt_effects: [{ receipt_id, receipt_number, status: "failed", reason: "order_moved_on"|"money_changed", order_state, occurred_at }]` (T9; failed rows only). openapi states both shapes; the BFF note says a failed `order_effect` is shown where the person chose, with the reason, the order state and an action to act on the order, and that Go never retries it. The same note covers a failed cancel settlement (`cancellation.settlement = "failed"`, `failure_reason`, T10).
- `POST /api/v1/orders/receipts/{receiptId}/cancellations` `{reason, order?, money?, refund?: { method, reference?, refunded_on }}` → `200 ReceiptDto` (`money`/`refund` only with `order: cancel_order`, T9).
- `POST /api/v1/orders/receipts/{receiptId}/refunds` `{amount_paise, method, reference?, refunded_on, notes?}` → `201 {id, number}`.
- `POST /api/v1/orders/advance-refunds/{advanceRefundId}/reversals` `{reason}` → `200 ReceiptDto` (the refund's receipt). The receipt's scope probe runs first; 404 `advance_refund_not_found`; 409 `reversal_not_reversible` (a reversal) and `already_reversed`.
- `POST /api/v1/orders/credit-applications` `{party_id, source_kind, source_id, applied_on?, applications}` → `200`: the source as its GET (`ReceiptDto` | `OpeningReceivableDto` | `ReceivableDto` of the invoice).
- `POST /api/v1/orders/credit-applications/{applicationId}/reversals` `{reason}` → `200`: the source.
- `ReceivableDto` / `OpeningReceivableDto`: `credit_applied_paise` → `applied_in_paise`, `applied_out_paise`.
- Refusal rows use the plan-1 shape and the codes of the Global Constraints, plus:
  - 404 `receipt_not_found`;
  - 409 `order_not_awaiting_token`, `receipt_token_pending`, `receipt_refunded`, `order_choice_not_allowed`, `order_has_cheques_in_hand` (cancel the order too, with its `cheques` list, T9);
  - 422 `validation_failed` for `errors.applications` (earmarked), `errors.order`, `errors.money` / `errors.refund` / `errors["refund.refunded_on"]` (`before_money`) (cancel the order too, T9) and `errors.method` (`order_transfer`).- Migration `_010011`: `orders_payments_kinds_check CHECK (kind IN ('full','refund','cheque_return','transfer_out') AND (kind IN ('refund','transfer_out') OR cheque_id IS NOT NULL))`; T1's `orders_payments_transfer_check` stays. Its `$guard$` refuses while a `token` row or a hand `full` row exists.

- [ ] **Step 1: Write the failing tests**

```go
func TestOrdersHTTP_ReceiptRoutesNeedPaymentsRecord(t *testing.T)
func TestOrdersHTTP_RetiredRoutesAreGone(t *testing.T) // token-payment → 404/405; POST /orders/{id}/payments kind full → 422 validation_failed
func TestOrdersPaymentsMigration_ChequeKindsOnly(t *testing.T) // full without cheque_id → 23514; token → 23514; refund without → ok; transfer_out without → ok, with → 23514
func TestReceiptReads_UseTheirIndexUnderCustomAndGenericPlans(t *testing.T) // 5 companies × 6,000 receipts over 800 customers; GiveBack; RequireProbes; each filter shape
func TestOrdersHTTP_ReceiptRouteRefusesOrderTransfer(t *testing.T) // method order_transfer → 422 errors.method not_allowed
func TestReceiptRead_OrderEffectAndTheOrdersReceiptEffects(t *testing.T) // moved from T9 (F11): pending while the order names the receipt; applied; failed order_moved_on with order_state → the receipt's order_effect and the order's receipt_effects
func TestE2E_OrdersReceipt_WithAndWithoutBills(t *testing.T)
func TestE2E_OrdersOpeningCreditAppliedOldestFirstThenUndone(t *testing.T)
func TestE2E_OrdersReceiptCancellationWithOrderChoice(t *testing.T) // token_paid + back_to_quotation → waitFor quotation_approved; order_effect pending meanwhile, then applied; keep on token_paid → 409 order_choice_not_allowed
func TestE2E_OrdersAdvanceRefund(t *testing.T) // refund, then reverse it → on account restored, the refund shows reversed_by_id; a second reversal → 409
func TestE2E_OrdersCreditWrites_ReplayWritesOnce(t *testing.T) // receipts, applications, reversal, cancellation, refund, refund reversal: each X-Command-Id replayed once
func TestE2E_OrdersReceipts_LeadScope(t *testing.T) // outside the scope: list omits, GET 404, record/apply/reverse/cancel/refund/refund-reversal 404 before any 409/422
```

- [ ] **Step 2-4:** run FAIL, implement (+ openapi, BFF notes), run PASS: `go test ./internal/orders/...`, `go test -tags=integration ./cmd/api/...` (to a log, `EXIT=0`), `go test -run TestWriteAudit ./cmd/api/...`, `task test:arch` (route/spec gates both ways), `task sqlc:check`.
- [ ] **Step 5: Commit** `feat(orders): receipt, application, reversal, cancellation and refund routes; token and full hand payments retired`.

---

### Task 14: Reads: applications list and a customer's credits

**Files:** Create `app/query/{credit_applications.go,customer_credits.go}` (+ tests), `adapters/credit_reads_explain_integration_test.go`, `query.ErrInvalidFilter` (orders' own); modify `adapters/sql/credit_applications.sql`, the reader adapter, `ports/credit_applications_http.go`, `customer_accounts_http.go`, openapi, BFF notes.

**Interfaces (Produces):**

- `GET /api/v1/orders/credit-applications?party_id=&source_id=&target_id=` takes exactly one filter (else 400 `invalid_filter`), is lead-scoped, and answers `CreditApplicationDto` as plan 1 does. Numbers: `RCT-…`, the invoice number, the opening number.
- `GET /api/v1/orders/customers/{customerLeadId}/credits` → `CustomerCreditsDto{ credit_to_apply_paise, credits: [{ source_kind, source_id, number, date, available_paise }] }`. It lists receipts with on account > 0, not pending or held or cancelled, and receivables below zero, oldest date first. Outside the lead scope it answers 404.

- [ ] **Step 1: Write the failing tests**

```go
func TestCustomerCredits_EveryKindOfCredit(t *testing.T) // released token counts; pending and held do not
func TestCreditApplicationLists_UseTheirIndexUnderCustomAndGenericPlans(t *testing.T)
func TestCustomerCredits_ReadsThePartialIndexes(t *testing.T)
```

- [ ] **Step 2-4:** run FAIL, implement, run PASS.
- [ ] **Step 5: Commit** `feat(orders): credit application lists and a customer's credits to apply`.

---

### Task 15: Heavy verification

- [ ] Plan 1 Task 9's steps on this branch, without `task ci:openapi`:
  - gofmt, both builds, `GOLANGCI_LINT_CACHE=$(mktemp -d) task lint`, `task sqlc:check`, `task test:arch`, `task test:int:compile`;
  - the full integration run to a log with `EXIT=0`.
- [ ] `grep -rn "opening_cover\|token-payment\|KindToken\|lockOrderForReceivable\|RecordTokenPayment" internal --include=*.go | grep -v _test` shows nothing.
- [ ] The fix wave, then commit `chore(orders): apply-credit orders verified`, with the plan-gate numbers if anything changed.
- [ ] The final report names the recorded follow-up (pre-flight 2 F24, owner ruling: no lane now): `InvoiceOrderHandler.check` reads CRM (`parties.Buyer`) and Inventory (`HeldBatchMissingForInvoice`, `HoldsExpiredStock`) through their own query code inside the orders transaction (`invoice_commands.go:145-180`); a later split is an event-fed replica or a saga step.

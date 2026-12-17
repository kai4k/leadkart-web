# W1 purchase and stock: Go Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Purchase and stock documents become correctable the accountant's way (cancel a goods receipt, cancel a bill, correct or re-batch a batch, correct a product), supplier bills carry their discounts, charges and TCS, customer returns come back into stock batch by batch (invoice and MARG opening bills), write-offs and adjustments need a second person, a physical count posts all at once, and job-work inputs raise a return-due alert.

**Architecture:** One aggregate and one lock per transaction, everywhere (owner rule 2026-12-13/15; design C19). Work that spans aggregates, even inside one module, is a saga driven by events (Watermill outbox, typed cqrs handlers, idempotency markers) with the ADR 0086 decision ledger `inventory.stock_requests` wherever stock moves. New sagas: goods-receipt cancel (receipt → packing materials → Inventory `purchase_reversal` → receipt → purchase order), bill cancel (bill under the supplier money lock → each receipt), re-batch (source batch → Inventory `rebatch` → target batch → source batch), customer return (Orders → Inventory `customer_return` → Orders), count posting (count → one Inventory `stock_count` request per batch → count). A stock-change request is part of its batch's aggregate, written under the batch lock. Lists get only the filters these features create; every sort, range and register is 3.1's (design C16).

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 (`go tool sqlc generate`) + pgx/v5, goose, Watermill outbox, river, testify + go-cmp, testcontainers (`//go:build integration`, pgtest).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w1-purchase-stock-design.md` (calls C1-C20 settled after the pre-flight `D:/tmp/product-audit/preflight-w1-purchase-stock.md`; "Data", "API", "Events" are the contract sketch this plan makes exact).

**Repo:** `leadkart-go` (a `D:/tmp` clone per lane, branch `feat/w1-purchase-stock-<lane>` off `main`). Paths are relative to it. Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md` first; invoke tdl-discipline before touching `domain/ app/ ports/ adapters/`.

**Order and lanes** (one agent per lane, one branch per lane; a task starts only when the tasks it names are on `main`):

| Lane          | Tasks, in order                     | Waits for                                                                                                                                                                      |
| ------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P (purchase)  | T1 → T4 → T8 → T15 → T16 → T17      | T17 after T6                                                                                                                                                                   |
| I (inventory) | T5 → T7 → T2 → T6 → T13 → T14 → T10 | T2 after T1 and apply-credit plan 2 (its `stock_requests.kind` list, F13); T10 after T9                                                                                        |
| O (orders)    | T9 → T11 → T12                      | T9 after 1.8 (invoice line batches, fed by sales-rules' `inventory.order_stock_reserved.v1`) and apply-credit plan 2; T11 after T10 and w1-documents Go Task 13; T12 after T11 |
| Join          | T3 (after T1, T2), T18 last         |                                                                                                                                                                                |

Lanes P and I run in parallel from the start. Mechanical merges to expect (N12): T13 (I) and T15 (P) both touch `internal/notifications/ports/subscribers/registration.go` and `cmd/internal/bridges/alert_recipients.go`; T3 meets T4, T8, T16 in `internal/purchase/ports/{dto,convert,refusals}.go`; every lane appends to `released_events.txt`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`; sales-rules Go Task 8 and T2/T6/T10/T14 all touch `internal/inventory/domain/stockrequest/stockrequest.go`.

## Global Constraints

- Go is the API source of truth. Each module schema is its own database: no cross-schema read or write; modules talk by events (outbox, typed cqrs handlers, idempotency markers, `internal/architecture/testdata/released_events.txt`; ADR 0082: new optional fields only, golden lines; ADR 0083: one event per fact). A cross-module read is a bridge over the owner's query (ADR 0085), never its tables.
- **One aggregate and one lock per transaction**, inside a module too. Aggregates and their one lock here: a goods receipt (its row and its delivery-key rows); a purchase order (its row); the company's packing material (ONE advisory lock, `MaterialLocker.LockMaterials`, T1: every material write takes it first and the material repository refuses a write without it, `material.ErrMaterialLockNotHeld`, as the money rule R3 of `internal/purchase/app/command/credit_settlement.go`); a supplier's money (`MoneyLocker.LockMoney`, apply credit 1: bills' settlement columns, payments, applications, debit notes, opening payables; R5 "nothing holding P waits for a non-money row"); a customer's money (Orders' P, apply credit 2); a batch (its row, its movements and its stock-change requests, T13); a stock count (its row and lines). Cross-aggregate steps are sagas: Pending → done or refused, each step its own transaction, each handler idempotent (marker or decision ledger), compensations that never refuse.
- Sagas follow ADR 0086: Inventory is the pivot and never compensated; a refusal is an answer, never an error; the decision ledger answers a repeated request with the same bytes; a stalled step is derived (`messaging.SagaStalled`), never stored; Try again resends the same request id.
- Never delete a business record (ADR 0071): a cancelled receipt or bill stays with its number, reason, who and when; a re-batched batch keeps its row with `replaced_by_batch_id`; a rejected stock change stays.
- Every write route is audited at the edge (ADR 0087): it appears in `api/openapi.yaml` (`TestArch_RouteHasSpecOperation`, `TestWriteAudit_EveryWriteRouteIsAudited`). Reads are not audited.
- Writes answer per ADR 0074 through `httpanswer.Answer` / the module's `answerWrite`: `200` the resource as its `GET`, `204` when the caller may not read it, `201 {id}` (and `number` where the document has one) for creates. `X-Command-Id` replays (ADR 0031); every new write route gets an e2e replay test. A refusal writes nothing (so a replayed 409 is the same 409).
- Errors are RFC 9457 with typed codes; a scope probe runs before any 409/422 (ADR 0075): an id of another company (or, in Orders, outside the caller's lead scope) answers 404, never a refusal that confirms it exists. This includes a target batch id in a re-batch (404 before `not_same_product`).
- Refusal codes (exact, `error` member): `receipt_not_received` 409 (existing), `receipt_billed` 409, `material_used` 409 (and as a saga failure code), `already_cancelled` 409, `cancel_in_progress` 409, `not_cancelling` 409, `bill_has_settlements` 409, `tcs_too_high` 422, `invoice_total_mismatch` 422 (existing; gains `computed`), `batch_committed` 409, `batch_number_taken` 409, `not_same_product` 422, `insufficient_free` 409, `insufficient_quarantined` 409, `rebatch_in_transit` 409, `nothing_to_correct` 422, `approval_required` 409, `own_request` 403, `request_not_pending` 409, `insufficient_stock` 409 (existing), `count_not_open` 409, `count_not_submitted` 409, `count_not_posting` 409, `count_line_posted` 409, `own_count` 403, `count_line_unknown` 422, `batch_already_counted` 409, `too_many_lines` 422, `return_exceeds_shipped` 422, `batch_not_on_line` 422, `opening_not_bill` 409, `opening_number_missing` 409, `exceeds_opening` 422, `not_pending` 409 (existing, sales-return retry), `invalid_filter` 400 (3.1 vocabulary).
- Pre-launch: no backfill, no compat shim, no legacy tolerance.
- **New movement types and w4 stock reports (consolidation item 8, symmetric with w4 go-4 Task 1):** T2 (`purchase_reversal`), T6 (`rebatch_out`, `rebatch_in`) and T10 (`customer_return`, `customer_return_quarantine`) each add their types to `internal/inventory/domain/batch/stock_bucket.go`'s `stockBuckets` map when w4 go-4 Task 1 is on `main` before them (`purchase_reversal` → `BucketOut`; `customer_return`, `customer_return_quarantine` → `BucketIn`; `rebatch_out`, `rebatch_in` → `BucketAdjusted`), keeping `TestStockBucket_EveryMovementTypeHasABucket` green; when w4 go-4 merges after them, it adds them. T14 posts `adjustment` movements (already bucketed); it adds no movement type.
- **Registers hand-over (consolidation item 4):** T4's `bills.status` (`live | cancelled`) and T8's `charges` / `tcs_paise` feed w1-registers-exports Go Task 17 (purchase register: live bills only, taxable charges in their rate rows, exempt charges as exempt rows, TCS its own column outside ITC); T9's `lines[].returns[].qty` and T12's opening-bill notes (`invoice_id` null, `opening_receivable_id` set) feed its GSTR-1 Tasks 13–14. Whichever of each pair lands second makes the register change in its PR.
- Migrations: goose files `migrations/<version>_<what>.sql`; **the version is assigned at merge time, monotonic on `main`** (program-wide rule; this plan names files by what they do only). One module schema per migration file (a notifications category change is a notifications migration). **Any CHECK that lists values (`inventory.stock_movements.type`, `inventory.stock_requests.kind`, `purchase.material_movements.kind`, `purchase.alert_emissions.kind`, `notifications.notifications.category`) is rewritten from `main`'s current list at merge time (read with `\d+` on a migrated database), never from a copy in this plan or an older branch.** sqlc: `go tool sqlc generate`; `task sqlc:check` clean. ADR numbers likewise are assigned at merge.
- Plan-gate canon (1214e847) for every new or changed list/read statement: planned under the custom AND the generic plan (`pgtest.ShippedStatement(t, file, name).Plan` and `.GenericPlan`) beside `pgtest.SeedTail` (5 companies, thousands of rows each, realistic tails), exact index sets asserted, no Seq Scan, no Sort over a multi-page set, no whole-history read per page; key reads assert `pgtest.UniqueKeysWith(...).RequireProbes`; the gate owns its statistics (`ANALYZE` in the gate); no hints, `enable_*` or statistics-only fixes; fixtures build only reachable states (a cancelled receipt through the saga, never an `UPDATE status`).
- Lists here take no `sort` (3.1, plan `2026-12-17-w3-lists-daily-1-framework-go.md`). A filter added here is single-valued under the name 3.1 widens to repeated values; it keeps the list's existing keyset order.
- Commits: Conventional Commits, `git add <paths>` only, message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; verify-green before every commit; never `--no-verify`, amend or push.
- Gates before each commit: `gofmt -l .` empty, `go build ./...`, `go vet ./...`, targeted `go test` of the touched packages (and `-tags=integration` for touched adapters), `task test:arch`, `task test:int:compile`, `GOLANGCI_LINT_CACHE=$(mktemp -d) task lint`, `task sqlc:check`, `task ci:openapi` when `api/openapi.yaml` changed.

## Review Focus

1. **A receipt cancelled while some of its units were sold or held.** Inventory refuses the whole reversal `stock_moved` naming the first short batch and how many units it is short; no movement is written; the receipt goes back to `received` with the refusal, its packing material comes back in a later transaction, its purchase order and keys are untouched. Test: T2 `TestReverseGoodsReceipt_RefusesWhenAnyBatchIsShortAndWritesNothing`; T3 `TestE2E_ReceiptCancel_RefusedStockMovedRestoresReceiptAndMaterials`.
2. **Cancelling a receipt, then posting the corrected delivery at once (same supplier reference, same purchase order).** No transaction of the cancel holds two aggregates: the confirm holds the receipt and its keys only; the purchase order is reversed by a later transaction; the re-post never deadlocks with any cancel step. Test: T3 `TestReceiptCancel_RepostDuringConfirmNeverDeadlocks` (integration, both orders, `pgtest.RequireQueued`, no 40P01).
3. **Cancelling a bill while a payment or credit is applied to it in parallel.** The money lock queues them: the cancel either sees `paid > 0` (`bill_has_settlements`) or the apply sees a cancelled bill (`target_not_open`); the cancel never waits for a receipt while holding P. Test: T4 `TestCancelBill_QueuesBehindApplyCreditOnTheMoneyLock`, `TestCancelBill_HoldsNoReceiptRow`.
4. **A receipt's billing released twice (the bill-cancelled event delivered again after a crash).** Each receipt lowers its billed quantities once per bill. Test: T4 `TestReleaseReceiptBilling_ReplayLowersOnce`.
5. **A count posted while a line's batch ships below its counted loss.** That line's request is refused `insufficient_stock` and writes nothing; every other line's adjustment stands; the count returns to `submitted` naming the line; a second post sends only that line (same answers replayed for the rest). Test: T14 `TestE2E_StockCount_PostRefusedGoesBackToSubmitted`, `TestStockCount_RepostSendsOnlyLinesWithoutAMovement`.
6. **An approver approving their own write-off, or one that no longer fits.** `own_request` 403; `insufficient_stock` 409 writes nothing (the request stays pending, the batch unchanged, a replay answers the same 409). Test: T13 `TestApproveStockChange_RefusesOwnRequest`, `TestApproveStockChange_NoLongerFitsWritesNothing`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                              | Responsibility                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `internal/purchase/domain/goodsreceipt/{goodsreceipt.go,events.go}` (modify)                                                                                                                                                                                                                                                      | Cancel lifecycle with steps, `UnapplyBilling` per bill, `ApplyBilling` status guard                                                             |
| `internal/purchase/domain/material/material.go` (modify); `internal/purchase/app/command/material_lock.go`, `internal/purchase/adapters/material_lock_pg.go` (create)                                                                                                                                                             | `ReverseReceipt`, `UndoReceiptReversal`; the company packing-material lock                                                                      |
| `internal/purchase/domain/purchaseorder/purchaseorder.go` (modify if needed)                                                                                                                                                                                                                                                      | `ReverseReceipt` idempotent per receipt                                                                                                         |
| `internal/purchase/domain/bill/{bill.go,events.go,charges.go}` (modify/create)                                                                                                                                                                                                                                                    | Cancel; discounts, charges, TCS, computed parts                                                                                                 |
| `internal/purchase/app/command/{cancel_goods_receipt.go,receipt_cancel_steps.go,cancel_bill.go,release_receipt_billing.go,post_bill.go,debit_note_commands.go,batch_alias.go}` (create/modify)                                                                                                                                    | Orchestration                                                                                                                                   |
| `internal/purchase/app/jobs/due_scan.go`, `internal/purchase/adapters/due_scan_pg.go` (modify)                                                                                                                                                                                                                                    | Job-work return alerts                                                                                                                          |
| `internal/purchase/adapters/{goods_receipt_repository_pg.go,bill_repository_pg.go,material_repository_pg.go,batch_alias_repository_pg.go}`, `adapters/sql/{goods_receipts.sql,bills.sql,jobwork.sql,materials.sql,batch_aliases.sql}` and the file holding `alert_emissions` statements (modify/create); regenerate `adapters/db` | Persistence, filters                                                                                                                            |
| `internal/purchase/integrationevents/{stock_requests.go,events.go,mapping.go}` (modify)                                                                                                                                                                                                                                           | New topics                                                                                                                                      |
| `internal/purchase/ports/{receipts_http.go,bills_http.go,jobwork_http.go,dto.go,convert.go,refusals.go}`, `ports/subscribers/{stock_outcomes.go,receipt_cancel.go,bill_cancel.go,batch_aliases.go,registration.go}` (modify/create)                                                                                               | Routes, DTOs, subscribers                                                                                                                       |
| `internal/inventory/domain/stockrequest/stockrequest.go` (modify)                                                                                                                                                                                                                                                                 | Kinds `purchase_reversal`, `rebatch`, `stock_count`, `customer_return`; reason `stock_moved`                                                    |
| `internal/inventory/domain/batch/{batch.go,correction.go,rebatch.go,customer_return.go,stock_change.go}` (modify/create)                                                                                                                                                                                                          | Movement types, `committed_at`, `Correct`, `StartRebatch`/`LandRebatch`/`FinishRebatch`, `ReceiveReturn`, stock-change requests under the batch |
| `internal/inventory/domain/product/{product.go,correction.go}` (modify/create)                                                                                                                                                                                                                                                    | `Correct`, `OwnBrand` in `UpdateSpec`                                                                                                           |
| `internal/inventory/domain/stockcount/` (create)                                                                                                                                                                                                                                                                                  | Stock counts                                                                                                                                    |
| `internal/inventory/app/command/{stock_requests.go,reverse_goods_receipt.go,rebatch.go,land_rebatch.go,receive_customer_return.go,correct_batch.go,correct_product.go,update_product.go,log_stock_movement.go,stock_changes.go,stock_counts.go,post_stock_count.go}` (create/modify)                                              | Orchestration                                                                                                                                   |
| `internal/inventory/app/query/{stock_changes.go,stock_counts.go}` (create)                                                                                                                                                                                                                                                        | Reads                                                                                                                                           |
| `internal/inventory/adapters/{batch_repository_pg.go,product_repository_pg.go,stock_change_repository_pg.go,stock_count_repository_pg.go}`, `adapters/sql/{batches.sql,products.sql,stock_changes.sql,stock_counts.sql}` (modify/create); regenerate                                                                              | Persistence                                                                                                                                     |
| `internal/inventory/integrationevents/{stock_requests.go,batch.go,product.go,stock_changes.go,stock_counts.go}` (modify/create)                                                                                                                                                                                                   | New topics                                                                                                                                      |
| `internal/inventory/ports/{http.go,dto.go,stock_changes_http.go,stock_counts_http.go}`, `ports/subscribers/{stock_requests.go,rebatch.go,stock_counts.go,registration.go}` (modify/create)                                                                                                                                        | Routes, subscribers                                                                                                                             |
| `internal/orders/domain/creditnote/{creditnote.go,gst.go,returns.go}`, `internal/orders/domain/salesreturn/` (modify/create)                                                                                                                                                                                                      | Returned goods on a note; the goods record                                                                                                      |
| `internal/orders/app/command/{creditnote_commands.go,sales_return_outcomes.go,opening_credit_note.go}`, the opening-receivable refresh (modify/create)                                                                                                                                                                            | Orchestration                                                                                                                                   |
| `internal/orders/integrationevents/sales_returns.go`, `ports/{http.go,dto.go,helpers.go}`, `ports/subscribers/sales_returns.go` (create/modify)                                                                                                                                                                                   | Topic, routes, answer subscribers                                                                                                               |
| `internal/identity/domain/permission/permission.go`, `internal/identity/app/seed/role_catalog.go` (modify)                                                                                                                                                                                                                        | `inventory.stock.approve`                                                                                                                       |
| `internal/notifications/domain/notification/category.go`, `app/command/purchase_alert_recipients.go`, `ports/subscribers/{purchase_alerts.go,stock_changes.go,registration.go}` (modify/create)                                                                                                                                   | Job-work category; stock-change inbox notices                                                                                                   |
| `cmd/internal/bridges/alert_recipients.go`, `cmd/api/wire_*.go`, `cmd/worker/wire_*.go` (modify)                                                                                                                                                                                                                                  | Wiring                                                                                                                                          |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, `internal/architecture/testdata/released_events.txt` (modify)                                                                                                                                                                                                                      | Contract, BFF log, golden lines                                                                                                                 |
| Tests: beside each file; `cmd/api/{purchase_receipt_cancel_e2e_test.go,purchase_bill_cancel_e2e_test.go,inventory_corrections_e2e_test.go,orders_sales_return_e2e_test.go,inventory_stock_changes_e2e_test.go,inventory_stock_counts_e2e_test.go}` (create)                                                                       |                                                                                                                                                 |

---

### Task 1: Purchase: the goods-receipt cancel lifecycle, the packing-material lock, schema and events

**Files:**

- Modify: `internal/purchase/domain/goodsreceipt/goodsreceipt.go`, `events.go`, `goodsreceipttest/` fake; `internal/purchase/domain/material/material.go`
- Create: `internal/purchase/app/command/material_lock.go`, `internal/purchase/adapters/material_lock_pg.go`, migration `<version>_purchase_goods_receipt_cancel.sql`
- Modify: every existing material write to take the lock first: `internal/purchase/app/command/post_goods_receipt.go` (`moveMaterials`), the material adjust command, the job-work send and receive commands, `stock_outcomes.go` (`ConfirmReceiptHandler`'s materials); `internal/purchase/adapters/material_repository_pg.go` (refuses without the lock); `internal/purchase/adapters/goods_receipt_repository_pg.go`, `adapters/sql/goods_receipts.sql`, regenerate
- Modify: `internal/purchase/integrationevents/stock_requests.go`, `events.go`, `mapping.go`, `released_events.txt`
- Test: `goodsreceipt_test.go`, `status_test.go`, `material_test.go`, `internal/purchase/adapters/{goods_receipt_cancel_integration_test.go,material_lock_integration_test.go}`, `integrationevents/mapping_test.go`

**Interfaces:**

- Consumes: `goodsreceipt.GoodsReceipt`, `Line.BatchID`; `goods_receipt_keys.released_at` release in `UpdateByID` (today on `pending → failed`); the money-lock pattern (`money_lock.go`, `supplier_money_lock_pg.go`).
- Produces (T3, T4, T16 and the web contract):
  - `StatusCancelling Status = "cancelling"`, `StatusCancelled Status = "cancelled"`; `const MaxCancelReasonChars = 500`
  - `type CancelStep string`: `CancelStepMaterials = "materials"` (waiting for the packing material to leave), `CancelStepStock = "stock"` (waiting for Inventory)
  - Sentinels `ErrNotReceived`, `ErrBilled`, `ErrAlreadyCancelled`, `ErrCancelInProgress`, `ErrNotCancelling`
  - `type Cancellation struct { Reason string; RequestedBy membership.ID; RequestedAt time.Time; AttemptID string; Step CancelStep; MaterialsOut bool; FailureCode string; FailureBatchID string; FailureBatchNumber string; FailureShortQty int64; CancelledAt time.Time }`
  - `func (g *GoodsReceipt) RequestCancel(reason string, by membership.ID, attemptID string, now time.Time) error` — `received` and every `BilledQty == 0` only; clears a previous failure; → `cancelling`. With material lines: step `materials`, event `CancelStarted{…, Materials []MaterialQty}`; without: step `stock`, event `CancelRequested{…, Batches}`
  - `func (g *GoodsReceipt) MaterialsWithdrawn(attemptID string, now time.Time) (bool, error)` — step `materials` of that attempt → `MaterialsOut = true`; with product lines → step `stock`, event `CancelRequested`; without (materials only) → `cancelled`, event `Cancelled`. Replay → false, nil
  - `func (g *GoodsReceipt) ConfirmCancel(attemptID string, now time.Time) (bool, error)` — step `stock` of that attempt → `cancelled`, event `Cancelled`; replay → false, nil
  - `func (g *GoodsReceipt) FailCancel(attemptID, code, batchID, batchNumber string, shortQty int64, now time.Time) (bool, error)` — `cancelling` with that attempt → `received`, failure kept; event `CancelFailed{…, RestoreMaterials: MaterialsOut, Materials}`; replay → false, nil
  - `func (g *GoodsReceipt) ResendCancel(now time.Time) error` — `cancelling` only; resets `RequestedAt`; re-emits the current step's event with the same attempt id
  - `func (g *GoodsReceipt) Cancellation() Cancellation`; `ReversedBatches() []ReversedBatch` (product lines, `ReceivedQty + FreeQty` per batch, sorted by batch id); `MaterialLines() []MaterialQty` (sorted by item id)
  - `type ReversedBatch struct { BatchID string; Quantity int64 }`; `type MaterialQty struct { MaterialID string; Quantity int64 }`
  - `ApplyBilling` refuses unless `received` (`ErrNotReceived`)
  - Domain events: `CancelStarted`, `CancelRequested`, `Cancelled`, `CancelFailed` (fields: receipt id, tenant, number, attempt id, and per event the lines above; `Cancelled` carries the reason and the order lines the PO step needs)
  - Material: `MovementReceiptReversal = "receipt_reversal"`, `MovementReceiptReversalUndone = "receipt_reversal_undone"`; `func (m *Material) ReverseReceipt(qty int64, reference string, actor membership.ID, movementID string, now time.Time) error` (`ErrInsufficientStock` when short; no active check); `func (m *Material) UndoReceiptReversal(…)` (adds back; no active check)
  - Lock: `type MaterialLocker interface { LockMaterials(ctx context.Context, tid tenant.ID) error }` (transaction-scoped advisory lock keyed by the company; marks the transaction so the material repository's writes pass); `material.ErrMaterialLockNotHeld`
  - Integration events (purchase): `ReversedBatch{BatchID uuid "batch_id"; Quantity int64 "quantity"}`; `ReceiptMaterial{MaterialID uuid "material_id"; Quantity int64 "quantity"}`;
    - `GoodsReceiptCancelStartedV1{AttemptID, ReceiptID uuid; Number string; Materials []ReceiptMaterial; RequestedByMembership; TenantIDClaim; OccurredAtUTC}` topic `purchase.goods_receipt_cancel_started.v1` (in-module: the materials step)
    - `ReceiptMaterialsWithdrawnV1{AttemptID, ReceiptID; TenantIDClaim; OccurredAtUTC}` topic `purchase.receipt_materials_withdrawn.v1`; `ReceiptMaterialsWithdrawRefusedV1{AttemptID, ReceiptID; MaterialID uuid; ShortQty int64; …}` topic `purchase.receipt_materials_withdraw_refused.v1` (T3 emits both)
    - `GoodsReceiptCancelRequestedV1{RequestID (= attempt id), ReceiptID; Number; Batches []ReversedBatch; RequestedByMembership; TenantIDClaim; OccurredAtUTC}` topic `purchase.goods_receipt_cancel_requested.v1` (to Inventory)
    - `GoodsReceiptCancelledV1{ReceiptID, PurchaseOrderID uuid "purchase_order_id,omitzero"; Number, Reason; CancelledByMembership; TenantIDClaim; OccurredAtUTC}` topic `purchase.goods_receipt_cancelled.v1`
    - `GoodsReceiptCancelFailedV1{AttemptID, ReceiptID; Number; Reason; BatchID "batch_id,omitzero"; BatchNumber "batch_number,omitzero"; ShortQty int64 "short_qty,omitzero"; RestoreMaterials bool "restore_materials"; Materials []ReceiptMaterial; TenantIDClaim; OccurredAtUTC}` topic `purchase.goods_receipt_cancel_failed.v1`
- Migration: `goods_receipts.status` CHECK adds `cancelling`, `cancelled`; columns `cancel_reason text NOT NULL DEFAULT ''` (≤ 500), `cancel_requested_at timestamptz`, `cancel_requested_by_membership_id uuid`, `cancel_attempt_id uuid`, `cancel_step text CHECK (cancel_step IN ('materials','stock'))`, `cancel_materials_out boolean NOT NULL DEFAULT false`, `cancel_failure_code text NOT NULL DEFAULT ''`, `cancel_failure_batch_id uuid`, `cancel_failure_batch_number text NOT NULL DEFAULT ''`, `cancel_failure_short_qty bigint NOT NULL DEFAULT 0`, `cancelled_at timestamptz`; CHECKs `(status = 'cancelled') = (cancelled_at IS NOT NULL)` and `status <> 'cancelling' OR (cancel_attempt_id IS NOT NULL AND cancel_step IS NOT NULL AND cancel_reason <> '')`. `purchase.material_movements.kind` CHECK adds the two kinds (rewritten from `main`'s list). The repository releases a receipt's keys on `pending → failed` (existing) and on any move into `cancelled`, in the receipt's own transaction (the keys are the receipt's rows).

- [ ] **Step 1: Write the failing tests**

```go
func TestGoodsReceipt_RequestCancel_WithMaterialsStartsWithTheMaterialsStep(t *testing.T) // step materials, one CancelStarted with Materials sorted by id, no CancelRequested
func TestGoodsReceipt_RequestCancel_ProductsOnlyGoesStraightToStock(t *testing.T) // step stock, one CancelRequested with Batches summed per batch and sorted
func TestGoodsReceipt_MaterialsWithdrawn_MaterialsOnlyIsCancelled(t *testing.T) // cancelled, event Cancelled
func TestGoodsReceipt_MaterialsWithdrawn_ThenStock(t *testing.T) // MaterialsOut true, step stock, CancelRequested
func TestGoodsReceipt_RequestCancel_Refusals(t *testing.T) // pending/failed → ErrNotReceived; billed line → ErrBilled; cancelling → ErrCancelInProgress; cancelled → ErrAlreadyCancelled; blank or 501-char reason → ErrInvalid; no event, version unchanged
func TestGoodsReceipt_ConfirmCancel_ReplayIsNoChange(t *testing.T)
func TestGoodsReceipt_FailCancel_RestoresMaterialsOnlyWhenTheyWereOut(t *testing.T) // stock-step failure with materials out → RestoreMaterials true; materials-step failure → false
func TestGoodsReceipt_StaleAttemptAnswerIsIgnored(t *testing.T)
func TestGoodsReceipt_ApplyBilling_RefusesUnlessReceived(t *testing.T)
func TestMaterial_ReverseReceipt_InactiveStillMovesAndShortIsRefused(t *testing.T)
// integration (adapters):
func TestMaterialRepository_WriteWithoutTheLockIsRefused(t *testing.T) // ErrMaterialLockNotHeld
func TestMaterialLock_SecondWriterQueues(t *testing.T) // pgtest.RequireQueued
func TestPostGoodsReceipt_TakesTheMaterialLockBeforeAnyMaterial(t *testing.T) // existing flow still green under the lock
func TestGoodsReceiptRepository_CancelledReleasesKeys(t *testing.T)
func TestGoodsReceiptRepository_CancellationRoundTrips(t *testing.T) // every Cancellation field (go-cmp)
func TestMigration_GoodsReceiptCancelChecks(t *testing.T)
func TestMapping_GoodsReceiptCancelEvents(t *testing.T) // domain → integration; golden lines
```

- [ ] **Step 2: Run** `go test ./internal/purchase/... && go test -tags=integration -run "GoodsReceiptRepository_Cancel|MaterialLock|MaterialRepository_Write|PostGoodsReceipt_TakesTheMaterialLock|Migration_GoodsReceiptCancel" ./internal/purchase/adapters/... ./internal/common/pg/...` → FAIL.
- [ ] **Step 3: Implement**; `go tool sqlc generate`; golden lines.
- [ ] **Step 4: Run** → PASS; `task test:arch`.
- [ ] **Step 5: Commit** `feat(purchase): goods-receipt cancel lifecycle and the company packing-material lock`.

---

### Task 2: Inventory: the purchase-reversal stock request

**Files:**

- Modify: `internal/inventory/domain/stockrequest/stockrequest.go`, `internal/inventory/domain/batch/batch.go`, `internal/inventory/app/command/stock_requests.go`, `log_stock_movement.go`
- Create: `internal/inventory/app/command/reverse_goods_receipt.go` (+ test), migration `<version>_inventory_purchase_reversal.sql`
- Modify: `internal/inventory/integrationevents/stock_requests.go`, `mapping.go`; `internal/inventory/ports/subscribers/stock_requests.go`, `registration.go`; `internal/inventory/app/app.go`; worker wiring; `released_events.txt`
- Test: `stockrequest_test.go`, `batch_test.go`, `reverse_goods_receipt_test.go`, `internal/inventory/adapters/purchase_reversal_integration_test.go`, `ports/subscribers/stock_requests_test.go`, `integrationevents/saga_events_test.go`

**Interfaces:**

- Consumes: T1 `GoodsReceiptCancelRequestedV1`; `requestHost.run`, `answerTypes`, `BatchQuantity`.
- Produces (T3):
  - `KindPurchaseReversal Kind = "purchase_reversal"`; `ReasonStockMoved Reason = "stock_moved"`; `reasonsOf[KindPurchaseReversal] = {ReasonStockMoved, ReasonBatchNotFound}`
  - `MovementPurchaseReversal MovementType = "purchase_reversal"`; lowers on hand; `ErrInsufficientStock` when `q > AvailableQuantity()`; allowed past printed expiry; cost unchanged; negative in `signedQuantityForType`
  - `ReverseGoodsReceiptCommand{TenantID; RequestID uuid.UUID; ReceiptID, Number string; Batches []BatchQuantity; Actor membership.ID}`; `NewReverseGoodsReceiptHandler(uow pg.TenantUnitOfWork, requests stockrequest.Repository, batches batch.Repository, movements stockmovement.Repository, outbox OutboxEnqueuer, now func() time.Time, newMovementID func() stockmovement.ID) ReverseGoodsReceiptHandler` — the accepted pivot shape: judge every batch under its lock (no write) in batch-id order; first missing → `batch_not_found`; first short → `stock_moved` with its number and `ShortQty = qty − available`; else one `purchase_reversal` movement per batch (`source_reference` = the receipt number)
  - `PurchasedStockReversedV1{RequestID, ReceiptID; Batches []ReversedBatch; TenantIDClaim; OccurredAtUTC}` topic `inventory.purchased_stock_reversed.v1`; `PurchaseReversalRefusedV1{RequestID, ReceiptID; Reason; BatchID; BatchNumber; ShortQty int64; TenantIDClaim; OccurredAtUTC}` topic `inventory.purchase_reversal_refused.v1`; both in `answerTypes`
  - `NewGoodsReceiptCancelRequestedSubscriber(…)`, handler name `inventory.subscribers.GoodsReceiptCancelRequested`
- Migration: `stock_movements.type` and `stock_requests.kind` CHECKs rewritten from `main`'s current lists (after apply-credit plan 2's `order_reservation`, `order_release` and any sales-rules kind) plus `purchase_reversal`.

- [ ] **Step 1: Write the failing tests**

```go
func TestStockRequest_PurchaseReversalReasons(t *testing.T)
func TestBatch_PurchaseReversalTakesFreeUnitsOnly(t *testing.T) // on hand 10, reserved 3, held 2: 5 ok; 6 → ErrInsufficientStock; past expiry reverses
func TestReverseGoodsReceipt_TakesEveryBatchOutAndAnswersOnce(t *testing.T)
func TestReverseGoodsReceipt_RefusesWhenAnyBatchIsShortAndWritesNothing(t *testing.T) // answer carries BatchNumber and ShortQty
func TestReverseGoodsReceipt_MissingBatchIsBatchNotFound(t *testing.T)
func TestReverseGoodsReceipt_RepeatedRequestReplaysTheSameAnswer(t *testing.T)
func TestSignedQuantity_PurchaseReversalIsNegative(t *testing.T)
// integration:
func TestPurchaseReversal_ConcurrentShipmentAndReversalSerialize(t *testing.T) // RequireQueued; exactly one wins when free stock covers one
func TestMigration_PurchaseReversalKeepsEveryLiveKind(t *testing.T) // the CHECK accepts every kind main already writes
```

- [ ] **Step 2: Run** `go test ./internal/inventory/... && go test -tags=integration -run "PurchaseReversal" ./internal/inventory/adapters/... ./internal/common/pg/...` → FAIL.
- [ ] **Step 3: Implement**; `messaging.ReplaySafe`; golden lines.
- [ ] **Step 4: Run** → PASS; `task test:arch`.
- [ ] **Step 5: Commit** `feat(inventory): take a cancelled goods receipt's units back out of their batches (purchase_reversal request)`.

---

### Task 3: Purchase: the goods-receipt cancel saga (request, materials, stock, confirm, purchase order)

**Files:**

- Create: `internal/purchase/app/command/cancel_goods_receipt.go`, `receipt_cancel_steps.go` (+ tests), `internal/purchase/ports/subscribers/receipt_cancel.go`, `cmd/api/purchase_receipt_cancel_e2e_test.go`
- Modify: `internal/purchase/ports/subscribers/stock_outcomes.go`, `registration.go`; `internal/purchase/ports/receipts_http.go`, `dto.go`, `convert.go`, `refusals.go`; `internal/purchase/app/app.go`; `internal/purchase/app/query/queries.go`; `internal/purchase/domain/purchaseorder/purchaseorder.go` (only if `ReverseReceipt` is not already a no-op for a receipt it has reversed: read at task start); wiring; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`
- Test: `internal/purchase/adapters/receipt_cancel_race_integration_test.go`

**Interfaces:**

- Consumes: T1, T2; `MaterialLocker`; `purchaseorder.PurchaseOrder.ReverseReceipt(receiptID, rs []LineReceipt, now)`.
- Produces — the saga, each step one transaction holding one aggregate:
  1. `CancelGoodsReceiptCommand{TenantID; Receipt goodsreceipt.ID; Reason string; Actor membership.ID}`; `NewCancelGoodsReceiptHandler(uow, receipts goodsreceipt.Repository, materials MaterialStock /* unlocked read */, newAttemptID func() string, now func() time.Time)`. Before the transaction, an unlocked read answers 409 `material_used` early when a material line is above its on-hand (UX only; the materials step is the truth). Transaction: receipt `UpdateByID(RequestCancel)` only.
  2. `WithdrawReceiptMaterialsCommand{TenantID; Receipt string; AttemptID string; Number string; Materials []MaterialQty; Actor}` on `GoodsReceiptCancelStartedV1`: `LockMaterials` → each material `ReverseReceipt` (by id) → enqueue `ReceiptMaterialsWithdrawnV1`; a short material → nothing written, enqueue `ReceiptMaterialsWithdrawRefusedV1` (refusal is an answer). Idempotent by the subscriber's marker per attempt.
  3. On `ReceiptMaterialsWithdrawnV1`: receipt `MaterialsWithdrawn` (→ `CancelRequested` to Inventory, or `cancelled` for a materials-only receipt). On `ReceiptMaterialsWithdrawRefusedV1`: receipt `FailCancel(code "material_used", …)` (no restore: nothing left).
  4. On `PurchasedStockReversedV1`: receipt `ConfirmCancel` (its keys released in the same transaction). On `PurchaseReversalRefusedV1`: receipt `FailCancel(reason, batch, number, shortQty)`.
  5. On `GoodsReceiptCancelledV1` with a purchase order: `ReverseReceiptOnOrderCommand` — the order `UpdateByID(ReverseReceipt)` only; a no-op for a receipt it already reversed.
  6. On `GoodsReceiptCancelFailedV1` with `restore_materials`: `LockMaterials` → each material `UndoReceiptReversal` (marker per attempt).
  - `ResendReceiptCancelCommand{TenantID; Receipt}` → `ResendCancel`.
  - Subscriber handler names (CI-stable): `purchase.subscribers.ReceiptCancelStarted`, `purchase.subscribers.ReceiptMaterialsWithdrawn`, `purchase.subscribers.ReceiptMaterialsWithdrawRefused`, `purchase.subscribers.PurchasedStockReversed`, `purchase.subscribers.PurchaseReversalRefused`, `purchase.subscribers.ReceiptCancelledReverseOrder`, `purchase.subscribers.ReceiptCancelFailedRestoreMaterials`.
  - Routes (`purchase.receipts.manage`): `POST /api/v1/purchase/goods-receipts/{receiptId}/cancellations` `{reason}` → `200 GoodsReceiptDto` (`cancelling`); `POST …/cancellations/retry` → `200` (`not_cancelling` otherwise).
  - `GoodsReceiptDto.status` gains `cancelling`, `cancelled`; member `cancellation` (omitted when never requested): `{reason, requested_at, requested_by_name, step: "materials"|"stock"|null, cancelled_at, failure_code, failure_batch_number, failure_short_qty, stalled}` (`stalled = messaging.SagaStalled(status == cancelling, requested_at, now)`).
  - Refusals: `ErrBilled` 409 `receipt_billed`; `ErrNotReceived` 409 `receipt_not_received`; `ErrAlreadyCancelled` 409 `already_cancelled`; `ErrCancelInProgress` 409 `cancel_in_progress`; `ErrNotCancelling` 409 `not_cancelling`; the early check 409 `material_used` with `errors["lines[i]"]`.

- [ ] **Step 1: Write the failing tests**

```go
func TestCancelGoodsReceipt_LocksTheReceiptOnly(t *testing.T) // recording fakes: one UpdateByID, no material, no order
func TestCancelGoodsReceipt_EarlyMaterialUsedWritesNothing(t *testing.T)
func TestWithdrawReceiptMaterials_ShortIsAnAnswerAndWritesNothing(t *testing.T)
func TestReceiptCancelSteps_MaterialsOnlyConfirmsWithoutInventory(t *testing.T)
func TestReverseReceiptOnOrder_TwiceReversesOnce(t *testing.T)
func TestRestoreMaterials_OnlyWhenTheyWereOut(t *testing.T)
// integration:
func TestCancelReceipt_RacesPostBillOnTheReceiptRow(t *testing.T) // RequireQueued; the loser answers receipt_not_received or receipt_billed
func TestReceiptCancel_RepostDuringConfirmNeverDeadlocks(t *testing.T) // confirm and a re-post of the same delivery on the same order, both interleavings, no 40P01
func TestReceiptCancel_MaterialStepAndPostReceiptNeverDeadlock(t *testing.T)
// e2e:
func TestE2E_ReceiptCancel_HappyPathReleasesKeysAndOrder(t *testing.T) // 200 cancelling; worker; GET cancelled; same supplier_ref posts again 201; order line awaiting again; stock and materials back; audit row
func TestE2E_ReceiptCancel_RefusedStockMovedRestoresReceiptAndMaterials(t *testing.T) // ship 1 unit first → received with failure_code stock_moved, failure_batch_number, failure_short_qty 1; materials restored
func TestE2E_ReceiptCancel_MaterialUsedInTheSagaIsAFailureCode(t *testing.T) // material consumed between the check and the step → received, failure_code material_used
func TestE2E_ReceiptCancel_Refusals(t *testing.T) // billed 409; twice 409 cancel_in_progress; another company's id 404; no permission 403
func TestE2E_ReceiptCancel_RetryWhileCancelling(t *testing.T)
func TestE2E_ReceiptCancel_ReplayWritesOnce(t *testing.T)
```

- [ ] **Step 2: Run** `go test ./internal/purchase/... && go test -tags=integration -run "CancelReceipt|ReceiptCancel" ./internal/purchase/adapters/... ./cmd/api/...` → FAIL.
- [ ] **Step 3: Implement**; OpenAPI; BFF entry.
- [ ] **Step 4: Run** → PASS; `task ci:openapi`, `task test:arch`.
- [ ] **Step 5: Commit** `feat(purchase): cancel a goods receipt as a saga: materials, stock through Inventory, then the order`.

---

### Task 4: Purchase: cancel a bill

**Files:**

- Modify: `internal/purchase/domain/bill/bill.go`, `events.go`; `internal/purchase/domain/goodsreceipt/goodsreceipt.go`, `events.go`
- Create: `internal/purchase/app/command/cancel_bill.go`, `release_receipt_billing.go` (+ tests), `internal/purchase/ports/subscribers/bill_cancel.go`, migration `<version>_purchase_bill_cancel.sql`, `cmd/api/purchase_bill_cancel_e2e_test.go`
- Modify: `internal/purchase/adapters/{bill_repository_pg.go,goods_receipt_repository_pg.go}`, `adapters/sql/{bills.sql,goods_receipts.sql}`, regenerate; `internal/purchase/ports/bills_http.go`, `dto.go`, `convert.go`, `refusals.go`; `internal/purchase/integrationevents/events.go`, `mapping.go`; `released_events.txt`; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`; `internal/purchase/app/command/credit_settlement.go` (a cancelled bill is `target_not_open`)

**Interfaces:**

- Consumes: `MoneyLocker.LockMoney`, R1-R5 (`credit_settlement.go`).
- Produces:
  - `bill.Status` (`live`, `cancelled`); `Status()`, `Cancellation() (reason string, by membership.ID, at time.Time)`
  - Sentinels `ErrHasSettlements`, `ErrAlreadyCancelled`, `ErrCancelled`; `func (b *Bill) Cancel(reason string, by membership.ID, now time.Time) error` (`Paid() > 0 || Debited() > 0` → `ErrHasSettlements`; outstanding 0; event `Cancelled{BillID, TenantID, SupplierID, Number, InvoiceNo, Reason, By, At, Receipts []ReceiptRelease{ReceiptID string; Lines []BillQty}}` grouped by receipt from the bill's lines)
  - `ApplyPayment` / `ApplyDebit` on a cancelled bill → `ErrCancelled` (credit settlement maps it to `ErrTargetNotOpen`)
  - `CancelBillCommand{TenantID; Bill bill.ID; Reason string; Actor}`; `NewCancelBillHandler(uow, money MoneyLocker, bills bill.Repository, now)`. One transaction: `LockMoney(supplier)` (supplier read before the transaction) → bill `UpdateByID(Cancel)`. No receipt row.
  - `func (g *GoodsReceipt) UnapplyBilling(billID string, qs []BillQty, now time.Time) (bool, error)` — false, nil when this bill was already released on this receipt (the receipt keeps the ids of bills released, `released_bill_ids`); else lowers `BilledQty`, recomputes `Billing`, event `BillingReversed{ReceiptID, TenantID, SupplierID, BillID, At}`
  - `ReleaseReceiptBillingCommand{TenantID; Receipt string; BillID string; Lines []BillQty}` — receipt `UpdateByID(UnapplyBilling)` only; the bill-cancelled subscriber runs one command per receipt, in its own transaction each (`purchase.subscribers.BillCancelledReleaseReceipts`)
  - Integration: `BillCancelledV1{BillID, SupplierID; Number, InvoiceNo, Reason; Receipts []BillReceiptRelease{ReceiptID uuid; Lines []BillLineQty{LineNo int; Qty int64}}; CancelledByMembership; TenantIDClaim; OccurredAtUTC}` topic `purchase.bill_cancelled.v1`; `GoodsReceiptBillingReversedV1{ReceiptID, SupplierID, BillID; TenantIDClaim; OccurredAtUTC}` topic `purchase.goods_receipt_billing_reversed.v1`
  - Route: `POST /api/v1/purchase/bills/{billId}/cancellations` (`purchase.bills.manage`) `{reason}` → `200 PurchaseBillDto`; DTO gains `status` and `cancellation {reason, cancelled_at, cancelled_by_name, receipts_released: bool}` (`receipts_released` read from the receipts' `released_bill_ids`: false = "Releasing its receipts")
  - Refusals: `ErrHasSettlements` 409 `bill_has_settlements`; `ErrAlreadyCancelled` 409 `already_cancelled`
- Migration: `bills.status text NOT NULL DEFAULT 'live' CHECK (status IN ('live','cancelled'))`, `cancel_reason`, `cancelled_at`, `cancelled_by_membership_id`, CHECK `(status = 'cancelled') = (cancelled_at IS NOT NULL)`; drop `uq_purchase_bills_tenant_invoice_supplier`; `CREATE UNIQUE INDEX uq_purchase_bills_live_invoice ON purchase.bills (tenant_id, invoice_key, fiscal_year, supplier_id) WHERE status = 'live'` (the repository maps it to `bill.ErrDuplicate`); `goods_receipts.released_bill_ids uuid[] NOT NULL DEFAULT '{}'`.

- [ ] **Step 1: Write the failing tests**

```go
func TestBill_Cancel_OnlyWithoutSettlements(t *testing.T)
func TestBill_Cancel_Twice(t *testing.T)
func TestBill_ApplyPaymentOnCancelledBill(t *testing.T)
func TestCancelBill_HoldsNoReceiptRow(t *testing.T) // recording fakes: LockMoney then the bill; no receipt touched
func TestGoodsReceipt_UnapplyBilling_BackToUnbilledOrPartBilled(t *testing.T)
func TestReleaseReceiptBilling_ReplayLowersOnce(t *testing.T)
func TestApplyCredit_CancelledBillIsTargetNotOpen(t *testing.T)
// integration:
func TestCancelBill_QueuesBehindApplyCreditOnTheMoneyLock(t *testing.T)
func TestBillRepository_SameInvoiceAfterCancelIsAccepted(t *testing.T)
// e2e:
func TestE2E_BillCancel_ReceiptsReleasedAndPayablesDrop(t *testing.T) // 200 cancelled, receipts_released false; worker; GET receipts_released true; receipt to_bill again; payables without it; audit row
func TestE2E_BillCancel_Refusals(t *testing.T)
func TestE2E_BillCancel_ReplayWritesOnce(t *testing.T)
```

- [ ] **Step 2: Run** `go test ./internal/purchase/... && go test -tags=integration -run "CancelBill|BillCancel|SameInvoiceAfterCancel" ./internal/purchase/adapters/... ./cmd/api/...` → FAIL.
- [ ] **Step 3: Implement**; due-scan and payables statements need no change (outstanding 0): their existing plan gates stay green.
- [ ] **Step 4: Run** → PASS; `task ci:openapi`, `task test:arch`.
- [ ] **Step 5: Commit** `feat(purchase): cancel a bill under the supplier money lock; its receipts are released by event`.

---

### Task 5: Inventory: a batch is committed at first use; correct its printed fields before then

**Files:**

- Modify: `internal/inventory/domain/batch/batch.go`; create `correction.go` (+ test), `internal/inventory/app/command/correct_batch.go` (+ test), migration `<version>_inventory_batch_committed.sql`, `cmd/api/inventory_corrections_e2e_test.go`
- Modify: `internal/inventory/adapters/batch_repository_pg.go`, `adapters/sql/batches.sql`, regenerate; `internal/inventory/ports/http.go`, `dto.go`; `internal/inventory/integrationevents/batch.go`, `mapping.go`; `released_events.txt`; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Produces:
  - `func (b *Batch) CommittedAt() time.Time`; `ApplyMovement` of `reservation`, `outbound` or `return_to_maker` sets it once (never cleared). Sales-rules' reservation path must keep calling `ApplyMovement` (stated to that slice).
  - `type Correction struct { BatchNumber *string; ExpiryDate, ManufactureDate *time.Time; MRPPaise *int64; ManufacturerName, ManufacturingLicenceNumber *string }`; `ErrCommitted`, `ErrNothingToCorrect`; `func (b *Batch) Correct(actor membership.ID, c Correction, reason string, now time.Time) error` (validation as `New`; changed fields only; event `Corrected{BatchID, ProductID, TenantID, ChangedFields, Reason, By, At}`)
  - `CorrectBatchCommand{TenantID; Batch batch.ID; Correction; Reason; Actor}`; `NewCorrectBatchHandler(uow, batches, outbox, now)`
  - Route: `POST /api/v1/inventory/batches/{batchId}/corrections` (`stockManage`) → `200 BatchDto`; `BatchDto` gains `committed bool`, `replaced_by_batch_id` (null until T6), `rebatch_in_transit` (null until T6)
  - Refusals: `ErrCommitted` 409 `batch_committed`; the unique violation 409 `batch_number_taken`; `ErrNothingToCorrect` 422 `nothing_to_correct`
  - `BatchCorrectedV1{BatchID, ProductID; ChangedFields []string; Reason; CorrectedByMembership; TenantIDClaim; OccurredAtUTC}` topic `inventory.batch_corrected.v1` (3.1's `product_stock_facts` refresh consumes it: an expiry correction moves `nearest_expiry` with no movement)
- Migration: `batches.committed_at timestamptz NULL`, `batches.replaced_by_batch_id uuid NULL REFERENCES inventory.batches(id)`, `batches.rebatch_in_transit jsonb NULL` (T6 writes the last two).

- [ ] **Step 1: Write the failing tests**

```go
func TestBatch_FirstReservationCommits(t *testing.T)
func TestBatch_ReturnToMakerCommits(t *testing.T)
func TestBatch_Correct_BeforeUseChangesOnlyNamedFields(t *testing.T)
func TestBatch_Correct_Refusals(t *testing.T)
func TestCorrectBatch_TakenNumberIsRefused(t *testing.T)
func TestE2E_BatchCorrection_BeforeAndAfterUse(t *testing.T)
func TestE2E_BatchCorrection_ReplayWritesOnce(t *testing.T)
```

- [ ] **Step 2: Run** `go test ./internal/inventory/... && go test -tags=integration -run "BatchCorrection" ./cmd/api/...` → FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** → PASS; `task ci:openapi`, `task test:arch`.
- [ ] **Step 5: Commit** `feat(inventory): correct a batch's printed details until its first reservation, sale or return to the maker`.

---

### Task 6: Inventory: re-batch as a two-step move

**Files:**

- Create: `internal/inventory/domain/batch/rebatch.go` (+ test), `internal/inventory/app/command/{rebatch.go,land_rebatch.go}` (+ tests), `internal/inventory/ports/subscribers/rebatch.go`, migration `<version>_inventory_rebatch.sql`
- Modify: `batch.go` (types), `stockrequest.go` (kind `rebatch`), `stock_requests.go` (`answerTypes`), `log_stock_movement.go`, `internal/inventory/ports/http.go`, `dto.go`; `integrationevents/batch.go`, `mapping.go`; `released_events.txt`; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`; `cmd/api/inventory_corrections_e2e_test.go`

**Interfaces:**

- Consumes: T5 columns.
- Produces — three transactions, one batch each:
  1. `RebatchCommand{TenantID; Source batch.ID; Reason; FreeQty, HeldQty int64; Target batch.ID /* existing */ | NewTarget *batch.Spec; Actor}`. Before the transaction, scope probe on `Target` (404), same product (`not_same_product` 422), target ≠ source, a new target's number free for the product. Transaction: source `UpdateByID(StartRebatch(id, free, held, target, unitCost, now))` — `free ≤ AvailableQuantity()` (`ErrInsufficientFree`), `held ≤ QuantityQuarantined()` (`ErrInsufficientQuarantined`), no rebatch already in transit (`ErrRebatchInTransit`); units leave by `rebatch_out` rows, one per bucket (`bucket` = `free` | `held_back` in the movement's reason column); held units never pass through a release (no `release_quarantine` row; an expired source moves its held units as held). Sets `rebatch_in_transit {id, target_batch_id | new spec, free, held}`; event `RebatchStarted` → `BatchRebatchStartedV1{RebatchID, SourceBatchID, ProductID; TargetBatchID uuid "target_batch_id,omitzero"; NewTarget *RebatchNewBatch "new_target,omitempty"; FreeQty, HeldQty, UnitCostPaise int64; Reason; ByMembership; TenantIDClaim; OccurredAtUTC}` topic `inventory.batch_rebatch_started.v1`.
  2. `LandRebatchCommand` on that event, through `requestHost.run` with kind `rebatch` (request id = rebatch id; never refuses): a new target is added in its own transaction first when absent (if the number was taken meanwhile, the existing batch of that number is the target); then target `UpdateByID(LandRebatch(free, held, unitCost, from, now, today))` — `rebatch_in` rows per bucket; free units into a target past its printed expiry land held back (`rerouted`); weighted cost as `ReceivePurchase`. Answer `BatchRebatchedV1{RebatchID, SourceBatchID, TargetBatchID, ProductID; FreeQty, HeldQty int64; Rerouted bool; Reason; ByMembership; TenantIDClaim; OccurredAtUTC}` topic `inventory.batch_rebatched.v1` (the fact; 3.1's facts refresh and T17 consume it).
  3. On `BatchRebatchedV1`: source `UpdateByID(FinishRebatch(id, target))` — clears `rebatch_in_transit`, sets `ReplacedBy() = target`.
  - `MovementRebatchOut`, `MovementRebatchIn`; `signedQuantityForType` negates `rebatch_out`.
  - Route: `POST /api/v1/inventory/batches/{batchId}/rebatches` (`stockManage`) `{reason, free_qty, held_qty, target: {batch_id} | {new: AddBatchRequest}}` → `200 BatchDto` of the source (`rebatch_in_transit` set: "Moving N to B124").
  - Refusals: `insufficient_free`, `insufficient_quarantined`, `rebatch_in_transit` 409; `not_same_product` 422 (after the 404 probe).
- Migration: `stock_movements.type` and `stock_requests.kind` CHECKs rewritten from `main` plus `rebatch_out`, `rebatch_in`, `rebatch`.

- [ ] **Step 1: Write the failing tests**

```go
func TestBatch_StartRebatch_LeavesByBucketWithoutARelease(t *testing.T) // expired source with held units: rebatch_out held_back, no release_quarantine
func TestBatch_LandRebatch_FreeIntoExpiredTargetIsHeld(t *testing.T) // rerouted true
func TestBatch_LandRebatch_WeightedCost(t *testing.T)
func TestRebatch_SecondWhileInTransitRefused(t *testing.T)
func TestRebatch_ReservedUnitsStay(t *testing.T)
func TestLandRebatch_RepeatedRequestReplays(t *testing.T)
func TestFinishRebatch_SetsReplacedByOnce(t *testing.T)
// integration:
func TestRebatch_NoTransactionHoldsTwoBatches(t *testing.T) // A→B and B→A started together: no RequireQueued between the two sources' steps, both land
// e2e:
func TestE2E_Rebatch_CommittedBatchMovesToCorrectedBatch(t *testing.T) // 200 in transit; worker; source replaced_by set; FEFO offers the target
func TestE2E_Rebatch_ForeignTargetIs404(t *testing.T)
func TestE2E_Rebatch_ReplayWritesOnce(t *testing.T)
```

- [ ] **Step 2: Run** `go test ./internal/inventory/... && go test -tags=integration -run "Rebatch" ./internal/inventory/adapters/... ./cmd/api/...` → FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** → PASS; `task ci:openapi`, `task test:arch`.
- [ ] **Step 5: Commit** `feat(inventory): re-batch: units leave the mistyped batch and land in the corrected one, in transit between`.

---

### Task 7: Inventory: correct a product's HSN, pack size and dosage form; own brand editable

**Files:**

- Create: `internal/inventory/domain/product/correction.go` (+ test), `internal/inventory/app/command/correct_product.go` (+ test)
- Modify: `internal/inventory/domain/product/product.go` (`UpdateSpec.OwnBrand`), `app/command/update_product.go`, `ports/http.go`, `ports/dto.go` (`UpdateProductRequest.OwnBrand *bool \`json:"own_brand"\``), `integrationevents/product.go`, `mapping.go`; `released_events.txt`; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`; `cmd/api/inventory_corrections_e2e_test.go`

**Interfaces:**

- Produces: `product.Correction{HSNCode, PackSize, DosageForm *string}`; `func (p *Product) Correct(actor membership.ID, c Correction, reason string, now time.Time) error` (validation as `New`; `ErrNothingToCorrect`; event `Corrected`); `UpdateSpec.OwnBrand *bool` (true or false; `null` = unchanged; `ChangedFields` gains `own_brand`); `CorrectProductCommand`, `NewCorrectProductHandler(uow, products, outbox, now)`; route `POST /api/v1/inventory/products/{productId}/corrections` (`catalogManage`) `{reason, hsn_code?, pack_size?, dosage_form?}` → `200 ProductDto`; `ProductCorrectedV1{ProductID; ChangedFields; Reason; CorrectedByMembership; TenantIDClaim; OccurredAtUTC}` topic `inventory.product_corrected.v1`.

- [ ] **Step 1: Write the failing tests**

```go
func TestProduct_Correct_HSNAndPack(t *testing.T)
func TestProduct_Update_OwnBrandTrueThenFalse(t *testing.T)
func TestE2E_ProductCorrection_AndOwnBrand(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; `task ci:openapi`.
- [ ] **Step 5: Commit** `feat(inventory): correct a product's HSN, pack size and dosage form with a reason; own brand editable`.

---

### Task 8: Purchase: bill discounts, charges and TCS

**Files:**

- Create: `internal/purchase/domain/bill/charges.go` (+ test), migration `<version>_purchase_bill_charges.sql`
- Modify: `internal/purchase/domain/bill/bill.go`, `internal/purchase/app/command/post_bill.go`, `debit_note_commands.go` (both the `goodsLine` and the `billLine` paths); `internal/purchase/adapters/bill_repository_pg.go`, `adapters/sql/bills.sql`, regenerate; `internal/purchase/ports/bills_http.go`, `dto.go`, `convert.go`, `refusals.go`; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`; `cmd/api/purchase_e2e_test.go`

**Interfaces:**

- Produces:
  - `LineInput` gains `TradeDiscountBps int`, `SchemeDiscountPaise int64`, `CashDiscountBps int`; `Line` gains `GrossPaise`, `TradeDiscountBps`, `SchemeDiscountPaise`, `CashDiscountBps`, `DiscountPaise`; `func (l Line) NetRatePaise() int64` (taxable ÷ qty, half up)
  - `func lineTaxable(qty, ratePaise int64, tradeBps int, schemePaise int64, cashBps int) (gross, discount, taxable int64, err error)` — trade % of gross (half up), minus scheme, cash % of the rest (half up); taxable ≥ 0; bps ≤ 10000
  - `ChargeKind` (`freight`, `packing`, `insurance`, `other`); `ChargeInput{Kind; Label /* required for other, ≤ 60 */; AmountPaise; GSTRateBps *int /* nil = exempt */}`; `Charge{…; Tax Tax}`; `MaxCharges = 10`; `NewInput` gains `Charges`, `TCSPaise`
  - Totals: `Taxable()` = lines' taxable + taxable charges; `Tax()` includes charges' tax (unregistered supplier: none); `ChargesExempt()`; `TCS()`; `Total()` = taxable + tax + exempt + TCS + round-off
  - TCS cap: `cap = ceil((Taxable() + Tax().Total() + ChargesExempt()) / 10000) × 100` paise (1 %, rounded up to the rupee); above → `ErrTCSTooHigh` (422 `tcs_too_high`, field `tcs_paise`)
  - `ComputedParts{LinesTaxablePaise, DiscountPaise, ChargesTaxablePaise, ChargesExemptPaise, TaxPaise, TCSPaise, RoundOffPaise, TotalPaise int64}`; `TotalMismatchError.Parts`; the problem gains `computed` (snake case)
  - Variance compares `RatePaise` (gross); debit notes value a bill line at `NetRatePaise()`
  - HTTP: `charges[] {kind, label, amount_paise, gst_rate_bps|null}`, `tcs_paise`, per line `trade_discount_bps`, `scheme_discount_paise`, `cash_discount_bps`; `PurchaseBillDto` gains `charges`, `discount_paise`, `charges_taxable_paise`, `charges_exempt_paise`, `tcs_paise`, the line fields
- Migration: `bills` gains `charges jsonb NOT NULL DEFAULT '[]'`, `discount_paise`, `charges_taxable_paise`, `charges_exempt_paise`, `tcs_paise` (`bigint NOT NULL DEFAULT 0 CHECK (… >= 0)`).

- [ ] **Step 1: Write the failing tests**

```go
func TestLineTaxable_DiscountOrder(t *testing.T) // 10 × 1000, 1000 bps, 500, 200 bps → gross 10000, taxable 8330, discount 1670; half-up cases; scheme > gross → ErrInvalid
func TestBill_ChargesTaxedAtTheirSlabOrExempt(t *testing.T)
func TestBill_TCSCap(t *testing.T) // value 100000 → cap 1000; 100001 → 1100; 0 → 0; one paisa above → ErrTCSTooHigh
func TestBill_TotalMismatchCarriesParts(t *testing.T) // parts incl. round-off add up to TotalPaise
func TestBill_UnregisteredSupplierChargesCarryNoTax(t *testing.T)
func TestBill_VarianceStillOnGrossRate(t *testing.T)
func TestDebitNote_ValuesAtNetUnitRate(t *testing.T) // both goodsLine and billLine paths
func TestE2E_PostBill_WithFreightDiscountAndTCSMatchesInvoice(t *testing.T)
func TestE2E_PostBill_MismatchAnswersComputedParts(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; `task ci:openapi`.
- [ ] **Step 5: Commit** `feat(purchase): bill line discounts, header charges and TCS; the invoice total match counts them`.

---

### Task 9: Orders: a credit note carries returned goods (invoice lines)

**Files:**

- Create: `internal/orders/domain/creditnote/returns.go` (+ test), `internal/orders/integrationevents/sales_returns.go`, migration `<version>_orders_credit_note_returns.sql` (only if lines are not jsonb: read at start)
- Modify: `internal/orders/domain/creditnote/creditnote.go`, `gst.go`; `internal/orders/app/command/creditnote_commands.go` (`mintCreditNoteInTx` of apply-credit plan 2); `internal/orders/adapters/credit_note_repository_pg.go`, SQL, regenerate; `internal/orders/ports/http.go`, `dto.go`, `helpers.go`; `mapping.go`; `released_events.txt`; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Consumes: 1.8's invoice line batches (`LineBatch{BatchID, Quantity}` per invoice line, recorded from sales-rules' `inventory.order_stock_reserved.v1`, whose one producer is sales-rules Go Task 8: product, batch, qty, batch_number, expiry_month, manufactured_on, mrp_paise, reservation_request_id); this task reads them through `shipped(lineIndex) []ShippedBatch{BatchID string; Qty int64}`, an adapter over 1.8's field. Apply-credit plan 2's customer money lock P (`MoneyLocker.LockMoney` on the customer) and `mintCreditNoteInTx`.
- Produces:
  - `Condition` (`saleable`, `expired`, `damaged`); `Return{BatchID string; Qty int64; Condition}`; `LineRequest.Returns`, `Line.Returns`
  - A line with returns and no typed value is valued `Σ qty × unit taxable` (line taxable ÷ line quantity, half up); a typed value is kept (the existing `Price` cap applies)
  - `func CheckReturns(shipped map[int][]ShippedBatch, existing []*CreditNote, lines []LineRequest) error` — per (line, batch) earlier returns + this ≤ shipped; `ErrReturnExceedsShipped`, `ErrBatchNotOnLine`, as `LineError{Index, Field: "returns[j].qty" | "returns[j].batch_id"}`; judged under the customer's P with the existing notes
  - The mint enqueues, when any line has returns, `SalesReturnRequestedV1{RequestID (= credit note id); CreditNoteID; Number; OrderID uuid "order_id,omitzero"; OpeningReceivableID uuid "opening_receivable_id,omitzero"; Lines []SalesReturnLine{ProductID, BatchID uuid; Qty int64; Condition string}; RequestedByMembership; TenantIDClaim; OccurredAtUTC}` topic `orders.sales_return_requested.v1`
  - HTTP: `MintCreditNoteLineRequest.Returns []{batch_id, qty, condition}`; `taxable_value_paise` optional when `returns` is non-empty; `CreditNoteLineDto.returns`
  - Refusals: 422 `return_exceeds_shipped`, 422 `batch_not_on_line` with `errors["lines[i].returns[j].qty"]` / `.batch_id`

- [ ] **Step 1: Write the failing tests**

```go
func TestCheckReturns_CappedPerLineAndBatch(t *testing.T)
func TestCheckReturns_BatchNotOnLine(t *testing.T)
func TestPrice_DefaultsTaxableFromReturnedQty(t *testing.T) // 10000 for 8 packs; return 3 → 3750
func TestMintCreditNote_ReturnsCappedPerLineAndBatchAcrossNotes(t *testing.T) // integration: two concurrent notes serialize on the customer's P; the second refused
func TestMintCreditNote_EnqueuesSalesReturnRequestOnlyWithReturns(t *testing.T)
func TestE2E_CreditNoteWithReturns_201AndRequestEnqueued(t *testing.T)
func TestE2E_CreditNoteWithReturns_Refusals(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; `task ci:openapi`, `task test:arch`.
- [ ] **Step 5: Commit** `feat(orders): a credit note may carry returned goods per batch and condition; the goods are asked of Inventory`.

---

### Task 10: Inventory: the customer-return stock request

**Files:**

- Create: `internal/inventory/domain/batch/customer_return.go` (+ test), `internal/inventory/app/command/receive_customer_return.go` (+ test), migration `<version>_inventory_customer_return.sql`
- Modify: `stockrequest.go`, `batch.go`, `stock_requests.go`, `log_stock_movement.go`, `integrationevents/stock_requests.go`, `mapping.go`, `ports/subscribers/stock_requests.go`, `registration.go`, `app/app.go`, wiring; `released_events.txt`

**Interfaces:**

- Consumes: T9 `SalesReturnRequestedV1`; T6 `replaced_by_batch_id`.
- Produces:
  - `KindCustomerReturn`; `reasonsOf[KindCustomerReturn] = {ReasonBatchNotFound, ReasonBatchMismatch}`
  - `MovementCustomerReturn` (+ on hand, free), `MovementCustomerReturnQuarantine` (+ on hand, + held); positive
  - `func (b *Batch) ReceiveReturn(qty int64, held bool, now, today time.Time) (rerouted bool, err error)` — held, or past printed expiry → held bucket; cost unchanged
  - `ReceiveCustomerReturnCommand{TenantID; RequestID; CreditNoteID, Number string; Lines []CustomerReturnLine{ProductID, BatchID string; Qty int64; Held bool}; Actor}`; judge (no write) in batch-id order: missing → `batch_not_found`; another product → `batch_mismatch`; a saleable line on a replaced batch lands on its `replaced_by_batch_id` (one hop); then write
  - `CustomerReturnReceivedV1{RequestID, CreditNoteID; Lines []ReturnedLine{BatchID uuid; Qty; Bucket "free"|"held_back"; Rerouted bool}; …}` topic `inventory.customer_return_received.v1`; `CustomerReturnRefusedV1{RequestID, CreditNoteID; Reason; BatchID; …}` topic `inventory.customer_return_refused.v1`
  - Subscriber `inventory.subscribers.SalesReturnRequested` (`condition != saleable` → `Held`)
- Migration: `stock_movements.type` and `stock_requests.kind` CHECKs rewritten from `main` plus the two types and `customer_return`.

- [ ] **Step 1: Write the failing tests**

```go
func TestBatch_ReceiveReturn_SaleablePastExpiryIsRerouted(t *testing.T)
func TestReceiveCustomerReturn_BucketsPerCondition(t *testing.T)
func TestReceiveCustomerReturn_SaleableOnAReplacedBatchLandsOnItsReplacement(t *testing.T)
func TestReceiveCustomerReturn_BatchOfAnotherProductIsBatchMismatch(t *testing.T)
func TestReceiveCustomerReturn_RepeatedRequestReplays(t *testing.T)
func TestMigration_CustomerReturnKeepsEveryLiveType(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; `task test:arch`.
- [ ] **Step 5: Commit** `feat(inventory): take a customer's returned goods into stock, held back unless saleable (customer_return request)`.

---

### Task 11: Orders: the goods side of a credit note (answers, Try again, `goods` on the note)

**Files:**

- Create: `internal/orders/domain/salesreturn/{salesreturn.go,repository.go}` (+ test, fake), `internal/orders/app/command/sales_return_outcomes.go` (+ test), `internal/orders/adapters/sales_return_repository_pg.go`, `adapters/sql/sales_returns.sql`, migration `<version>_orders_sales_returns.sql`, `internal/orders/ports/subscribers/sales_returns.go`, `cmd/api/orders_sales_return_e2e_test.go`
- Modify: the credit-note read and DTO that **w1-documents Go Task 13 owns** (`GET /api/v1/orders/credit-notes/{creditNoteId}`, its query file and `CreditNoteDto`): this task adds the optional `goods` member only; `internal/orders/ports/http.go` (the retry route); `internal/orders/app/app.go`; wiring; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Consumes: T9, T10 events; w1-documents T13's route, DTO and its lead-scope probe.
- Produces:
  - `salesreturn.Status` (`pending`, `received`, `refused`); `SalesReturn{ID (= credit note id); TenantID; Status; Lines []Booked{BatchID; Qty; Bucket; Rerouted}; RefusalCode; RefusalBatchID; RequestedAt}`; `Settle(…)`, `MarkResent(now)`
  - `Repository{ Get(ctx, tid, id); Upsert(ctx, *SalesReturn) /* ON CONFLICT (tenant_id, id) DO UPDATE WHERE status = 'pending' */ }`
  - Answer handlers → `Upsert` settled (second answer no-op); `ResendSalesReturnCommand{TenantID; CreditNote}` → `not_pending` 409 unless the note has returns and no settled row; upserts `pending`, `RequestedAt = now`; re-enqueues the same `SalesReturnRequestedV1`
  - `CreditNoteDto.goods` (optional; omitted without returns): `{status, stalled, lines: [{batch_id, qty, condition, bucket, rerouted}], refusal_code, refusal_batch_id}`; the order's credit-note list carries it per note (one `= ANY` read by note ids, plan-gated)
  - Route: `POST /api/v1/orders/credit-notes/{creditNoteId}/retry` (`orderManage`; the same lead-scope probe first, 404 outside) → `200 CreditNoteDto`
- Migration: `orders.sales_returns (tenant_id, id, status, lines jsonb, refusal_code, refusal_batch_id, requested_at, updated_at, PRIMARY KEY (tenant_id, id))`, RLS.

- [ ] **Step 1: Write the failing tests**

```go
func TestSalesReturn_SettleOnceThenNoOp(t *testing.T)
func TestResendSalesReturn_OnlyWhilePending(t *testing.T)
func TestSalesReturnRepository_UpsertNeverOverwritesASettledRow(t *testing.T)
func TestCreditNoteGoods_ListPlan(t *testing.T)
func TestE2E_SalesReturn_SaleableBackInStockDamagedHeld(t *testing.T)
func TestE2E_SalesReturn_RetryWhilePending(t *testing.T)
func TestE2E_SalesReturn_RetryOutsideScopeIs404(t *testing.T)
func TestE2E_SalesReturn_RetryReplayWritesOnce(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; `task ci:openapi`.
- [ ] **Step 5: Commit** `feat(orders): the goods of a credit note: booked, held back or refused, with Try again`.

---

### Task 12: Orders: returns against imported opening bills

**Files:**

- Create: `internal/orders/app/command/opening_credit_note.go` (+ test), migration `<version>_orders_credit_note_opening.sql`
- Modify: `internal/orders/domain/creditnote/creditnote.go`, `gst.go`; `internal/orders/app/command/creditnote_commands.go` (an opening variant of `mintCreditNoteInTx`); the opening-receivable refresh of apply-credit plan 2 (`RefreshOpeningReceivable` and its SQL: the credited term); `internal/orders/ports/http.go`, `dto.go`; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`; `cmd/api/orders_sales_return_e2e_test.go`

**Interfaces:**

- Consumes: `openingreceivable` (`Number`, `BillDate`, `BillAmountPaise *int64`, `OpenPaise`, `Kind`, the customer lead id); the quotation tax basis; the product facts port quotations use for HSN and GST rate (`cmd/internal/bridges/catalog_prices.go`); the customer's P; T9, T11.
- Produces:
  - `creditnote.NewInput.OpeningReceivableID`; exactly one of `InvoiceID` / `OpeningReceivableID` (**`invoice_id` is nullable**: w1-documents' credit-note event, print, ledger and registers' GSTR-1 read an opening note by its opening's number and date)
  - `MintOpeningCreditNoteCommand{TenantID; Opening string; Reason; Lines []OpeningReturnLine{ProductID, BatchID string; Qty int64; Condition; UnitTaxablePaise int64}; Actor}`: scope probe (lead scope, 404 outside) → read the opening unlocked → `LockMoney(opening's customer)` → mint (opening variant) with the kind and number checks and the cap judged under P → enqueue `SalesReturnRequestedV1` (lines carry `ProductID`)
  - **How a credit note on an opening lowers it (this slice's rule):** the opening's outstanding = its open amount − what was applied to it (apply credit) − `credited_paise`, where `credited_paise = Σ amount of the credit notes on the opening`; the refresh (under P, as every money row) recomputes it; an outstanding below zero is credit the customer holds, applied like any opening credit (apply credit's opening source rule). Plan-gated statement over `(tenant_id, opening_receivable_id) WHERE opening_receivable_id IS NOT NULL`.
  - Refusals: `opening_not_bill` 409, `opening_number_missing` 409, `exceeds_opening` 422 (Σ notes on the opening > `BillAmountPaise`, or `OpenPaise` when nil)
  - Route: `POST /api/v1/orders/opening-receivables/{openingReceivableId}/credit-notes` (`orderManage`) → `201 {id, number}`; `GET /api/v1/orders/opening-receivables/{id}` gains `credit_notes` (id, number, amount, goods status)
- Migration: `credit_notes.invoice_id` nullable, `opening_receivable_id uuid NULL`, CHECK `num_nonnulls(invoice_id, opening_receivable_id) = 1`, the partial index above.

- [ ] **Step 1: Write the failing tests**

```go
func TestCreditNote_ExactlyOneOfInvoiceOrOpening(t *testing.T)
func TestMintOpeningCreditNote_Refusals(t *testing.T)
func TestMintOpeningCreditNote_TakesTheCustomersLockFirst(t *testing.T) // recording fakes: LockMoney before any money row; ErrMoneyLockNotHeld never reached
func TestMintOpeningCreditNote_TaxOnPlaceOfSupply(t *testing.T)
func TestRefreshOpening_CreditedTermLowersOutstanding(t *testing.T) // integration; below zero stands as credit
func TestOpeningCreditNotes_Plan(t *testing.T)
func TestE2E_OpeningReturn_IntoStockAndOutstandingDown(t *testing.T)
func TestE2E_OpeningReturn_OutsideScopeIs404(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; `task ci:openapi`, `task test:arch`.
- [ ] **Step 5: Commit** `feat(orders): record a return against an imported MARG bill; the note lowers the opening's outstanding`.

---

### Task 13: Stock changes need a second person (requests under the batch lock)

**Files:**

- Modify: `internal/identity/domain/permission/permission.go`, `internal/identity/app/seed/role_catalog.go`
- Create: `internal/inventory/domain/batch/stock_change.go` (+ test), `internal/inventory/app/command/stock_changes.go` (+ test), `internal/inventory/app/query/stock_changes.go`, `internal/inventory/adapters/stock_change_repository_pg.go`, `adapters/sql/stock_changes.sql`, `internal/inventory/ports/stock_changes_http.go`, `internal/inventory/integrationevents/stock_changes.go`, migration `<version>_inventory_stock_change_requests.sql`, `internal/notifications/ports/subscribers/stock_changes.go` (+ test), `cmd/api/inventory_stock_changes_e2e_test.go`
- Modify: `log_stock_movement.go`, `ports/http.go`, `dto.go`, `batch_repository_pg.go` (marks the held batch on the transaction); `internal/notifications/app/command/` (`StockApproverResolver`), `ports/subscribers/registration.go`; `cmd/internal/bridges/alert_recipients.go`; wiring; `released_events.txt`; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`; existing tests that log a write-off or adjustment directly (`cmd/api/inventory_ledger_adjust_heldback_e2e_test.go`, `log_stock_movement_test.go`, `adjustment_direction_test.go`)

**Interfaces:**

- Produces:
  - Permission `inventory.stock.approve` (`p.Inventory.Stock.Approve`), catalogue, seeded Accounts Manager; owners through `tenant.admin`
  - A request is a row of its batch's aggregate: `batch.StockChange{ID; Type write_off|adjustment; Direction; Qty; Reason; State pending|approved|rejected|withdrawn; RequestedBy, RequestedAt; DecidedBy, DecidedAt; DecisionReason; MovementID}`; batch methods `RequestChange(…)`, `ApproveChange(id, by, movementID, now, today)` (`ErrOwnRequest`, `ErrNotPending`; applies the movement through `ApplyMovement`, `ErrInsufficientStock` etc. → nothing changes), `RejectChange(id, by, reason, now)`, `WithdrawChange(id, by, now)` (requester only)
  - Every request write runs inside `batches.UpdateByID` (one lock); the request repository refuses a write unless the transaction holds that batch (`batch.ErrBatchLockNotHeld`, set by the batch repository, as R3). No refusal is stored.
  - `LogStockMovement` refuses `write_off` and `adjustment` (`ErrApprovalRequired`, 409 `approval_required`)
  - Routes (operator scope refused, as Orders' approvals): `POST /api/v1/inventory/adjustment-requests` (`stockManage`) `{batch_id, type, direction?, quantity, reason}` → `201 {id}`; `GET …?box=to_decide|mine&state=` (`stockRead`; `to_decide` needs `inventory.stock.approve` and excludes the caller's own; queue oldest first, mine newest first; keyset); `GET …/{requestId}`; `POST …/{requestId}/approve`, `…/reject` `{reason}` (`stockApprove`), `…/cancel` (requester) → `200 StockChangeDto{id, state, type, direction, quantity, reason, batch {id, number, expiry_date}, product {id, name, sku}, value_at_cost_paise, requested_by_name, requested_at, decided_by_name, decided_at, decision_reason}`
  - Events `AdjustmentRequestedV1`, `AdjustmentApprovedV1`, `AdjustmentRejectedV1` (`inventory.adjustment_requested.v1`, `…_approved.v1`, `…_rejected.v1`)
  - Notifications: `StockApproverResolver.StockApprovers(ctx, tid)` (holders of `tenant.admin` + `inventory.stock.approve`); requested → each approver but the requester, `CategoryApprovalRequested`, link `/approvals/queue/stock-changes/{id}`, title "Stock write-off to approve" / "Stock adjustment to approve"; decided → the requester, `CategoryApprovalDecided`, `/approvals/mine/stock-changes/{id}`
- Migration: `inventory.stock_change_requests` (columns above, `batch_id` NOT NULL, `state` CHECK, `quantity > 0`, RLS), indexes `idx_inventory_stock_changes_tenant_pending (tenant_id, requested_at, id) WHERE state = 'pending'`, `idx_inventory_stock_changes_tenant_requester (tenant_id, requested_by_membership_id, requested_at DESC, id DESC)`, `(tenant_id, batch_id)`.

- [ ] **Step 1: Write the failing tests**

```go
func TestBatch_StockChangeLifecycle(t *testing.T)
func TestApproveStockChange_RefusesOwnRequest(t *testing.T)
func TestApproveStockChange_NoLongerFitsWritesNothing(t *testing.T) // insufficient_stock; request pending, batch unchanged, no row written
func TestStockChangeRepository_WriteWithoutTheBatchLockIsRefused(t *testing.T) // integration
func TestLogStockMovement_WriteOffNeedsApproval(t *testing.T)
func TestRolesSeed_AccountsManagerApprovesStock(t *testing.T)
func TestStockChangeQueue_Plan(t *testing.T)
func TestE2E_StockChange_RequestApproveMovesStock(t *testing.T)
func TestE2E_StockChange_RefusalsAndScope(t *testing.T) // own 403; operator scope 403; foreign id 404; direct write_off 409; a replayed 409 answers the same
func TestE2E_StockChange_ReplayWritesOnce(t *testing.T)
func TestNotifications_StockChangeRequestedReachesApproversNotRequester(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; `task ci:openapi`, `task test:arch`, the bootstrap seed test.
- [ ] **Step 5: Commit** `feat(inventory): write-offs and adjustments are requests a second person approves, under the batch lock`.

---

### Task 14: Inventory: physical stock count (posted through a stock request)

**Files:**

- Create: `internal/inventory/domain/stockcount/{stockcount.go,line.go,events.go,repository.go}` (+ tests, fake), `internal/inventory/app/command/{stock_counts.go,post_stock_count.go}` (+ tests), `internal/inventory/app/query/stock_counts.go`, `internal/inventory/adapters/stock_count_repository_pg.go`, `adapters/sql/stock_counts.sql`, `internal/inventory/ports/{stock_counts_http.go,subscribers/stock_counts.go}`, `internal/inventory/integrationevents/stock_counts.go`, migrations `<version>_inventory_stock_counts.sql`, `<version>_inventory_stock_count_request_kind.sql`, `cmd/api/inventory_stock_counts_e2e_test.go`
- Modify: `stockrequest.go` (kind `stock_count`), `stock_requests.go`, `ports/http.go`, `dto.go`; `mapping.go`; `released_events.txt`; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Consumes: T13 (permission).
- Produces:
  - `stockcount.Status` (`open`, `submitted`, `posting`, `posted`, `cancelled`); `Scope{Kind all|category|manufacturer; Value}`; `MaxLines = 5000`, `MaxCountsPerWrite = 200`
  - `Count` methods: `RecordCounts(lines []Counted{LineNo; Qty}, systemQty map[int]int64, by, now)` (open only; `system_qty` read from the batch, unlocked, when typed); `AddLine`; `Submit`; `Return(note)`; `Cancel(reason)`; `RequestPost(by, attemptID, now)` (submitted only; `ErrOwnCount` when `by` submitted it) → `posting`; every counted line with `counted ≠ system_qty` and no adjustment yet becomes `pending` with its request id `uuid.NewSHA1(attemptID, line_no)`; event `PostRequested{…, Lines []LineAdjust{LineNo; RequestID; BatchID; ProductID; Delta int64}}`; `LineAdjusted(requestID, movementID, now)` / `LineRefused(requestID, code, now)` (bool; replay → false) record one line's answer; when no line is pending the count turns `posted` (all adjusted; event `Posted`) or back to `submitted` with `post_refusals` (the refused lines; the adjusted ones keep their movement and are never sent again); `ResendPost(now)` re-emits the pending lines with the same request ids
  - Create: lines = every batch with on hand > 0 of active products in scope, one statement per scope shape (all, category, manufacturer), each plan-gated with its index (through products by category / manufacturer); over `MaxLines` → `ErrTooManyLines`; number from `inventory.document_counters` kind `stock_count` (`SC-0001`)
  - Post, one aggregate per transaction (controller F4): (1) the count transaction only (`RequestPost`) enqueues one `StockCountAdjustRequestedV1{RequestID, CountID, Number; LineNo int; BatchID, ProductID uuid; Delta int64; RequestedByMembership; TenantIDClaim; OccurredAtUTC}` per pending line, topic `inventory.stock_count_adjust_requested.v1`; (2) `AdjustCountLineHandler` through `requestHost.run` kind `stock_count`, one batch under its lock: an `adjustment` movement of `Delta` (`source_reference` = the count number) or the refusal `insufficient_stock` (a loss above the batch's free units now) / `batch_not_found`; answers `StockCountLineAdjustedV1{RequestID, CountID; LineNo; MovementID; …}` topic `inventory.stock_count_line_adjusted.v1` or `StockCountLineRefusedV1{RequestID, CountID; LineNo; Reason; …}` topic `inventory.stock_count_line_refused.v1`; (3) a count subscriber applies `LineAdjusted` / `LineRefused` under the count's lock (`inventory.stock_count_posted.v1` once posted). A count is therefore not all-or-nothing: adjusted lines are real movements and stay; the approver reads the refused lines, may send the count back, and a later post sends only lines with no movement.
  - Routes: `POST /api/v1/inventory/stock-counts` (`stockManage`) → `201 {id, number}`; `GET …?status=&q=`; `GET …/{countId}` (`StockCountDto`: header, `lines_total`, `lines_counted`, `variance_value_paise`, `post_progress {adjusted, pending, refused}`, `post_refusals [{line_no, batch_number, product_name, reason}]`, `stalled` while posting); lines carry `post_state` (`none | pending | adjusted | refused`); `GET …/{countId}/lines?show=all|uncounted|variance&q=`; `POST …/{countId}/counts` `{lines:[{line_no, counted_qty}]}` (≤ 200) → `200 StockCountDto`; `POST …/{countId}/lines` `{batch_id}` → `200 StockCountDto`; `POST …/submit`, `…/return` `{note}`, `…/cancel` `{reason}` (`stockManage`), `…/post` and `…/post/retry` (`stockApprove`) → `200 StockCountDto`
  - Refusals: `count_not_open`, `count_not_submitted`, `count_not_posting` 409; `count_line_posted` 409 (a line already adjusted by an earlier post is read-only); `own_count` 403; `count_line_unknown` 422; `batch_already_counted` 409; `too_many_lines` 422
- Migrations: `inventory.document_counters (tenant_id, kind CHECK IN ('stock_count'), last, PK)`; `stock_counts` (status CHECK incl. `posting`, `post_attempt_id uuid`, `post_requested_at`, `title_key text COLLATE "C"` generated), `stock_count_lines` (PK `(tenant_id, count_id, line_no)`, unique `(tenant_id, count_id, batch_id)`, `post_state` CHECK, `post_request_id uuid`, `post_refusal_code`, `adjustment_movement_id`), indexes `(tenant_id, created_at DESC, id DESC)`, `(tenant_id, status, created_at DESC, id DESC)`, `(tenant_id, title_key, id)`; RLS. Second file: `stock_requests.kind` CHECK rewritten from `main` plus `stock_count`.

- [ ] **Step 1: Write the failing tests**

```go
func TestStockCount_Lifecycle(t *testing.T) // open → submitted → posting → posted; posting → submitted when any line refused; cancel from open or submitted only
func TestStockCount_SubmitterCannotPost(t *testing.T)
func TestStockCount_RepostSendsOnlyLinesWithoutAMovement(t *testing.T)
func TestAdjustCountLine_AdjustsByCountedMinusSystem(t *testing.T) // a sale after counting stays
func TestAdjustCountLine_LossAboveFreeIsRefusedAndWritesNothing(t *testing.T)
func TestAdjustCountLine_RepeatedRequestReplays(t *testing.T)
func TestPostStockCount_EachTransactionHoldsOneBatchOrTheCount(t *testing.T) // recording fakes: no handler touches two aggregates
func TestStockCounts_ListLinesAndScopePlans(t *testing.T) // every statement incl. the three create reads
func TestE2E_StockCount_CountSubmitPost(t *testing.T) // 201 SC-0001; 200 lines; submit; approver posts → posting; worker → posted; ledger rows reference SC-0001
func TestE2E_StockCount_PostRefusedGoesBackToSubmitted(t *testing.T) // one loss line refused: count submitted, post_refusals names it, the other lines' adjustments stand
func TestE2E_StockCount_Refusals(t *testing.T)
func TestE2E_StockCount_ReplayWritesOnce(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; `task ci:openapi`, `task test:arch`.
- [ ] **Step 5: Commit** `feat(inventory): physical stock count, each line posted through its own stock request`.

---

### Task 15: Job-work return alerts

**Files:**

- Modify: `internal/purchase/app/jobs/due_scan.go`, `internal/purchase/adapters/due_scan_pg.go`, `adapters/sql/jobwork.sql` and the `alert_emissions` SQL, regenerate; `internal/purchase/integrationevents/events.go`, `released_events.txt`; `internal/notifications/domain/notification/category.go`, `app/command/purchase_alert_recipients.go`, `ports/subscribers/purchase_alerts.go`; `cmd/internal/bridges/alert_recipients.go`
- Create: migrations `<version>_purchase_job_work_return_alerts.sql` (purchase schema) and `<version>_notifications_job_work_category.sql` (notifications schema)

**Interfaces:**

- Produces:
  - `AlertKindJobWorkReturnDue = "job_work_return_due"`; `ReturnDueSoonDays = 30`; `DueChallan{ChallanID, JobWorkerID uuid; JobWorkerName, Number string; ChallanDate, ReturnDueOn time.Time}`; `DueScanRepo.ListChallansDueBack(ctx, tenantID, until)`; keys `soon:<due>` (today ≥ due − 30) and `overdue:<due>` (today ≥ due), once each per challan; `ListTenants` includes companies with an open challan
  - `JobWorkReturnDueV1{ChallanID, JobWorkerID; Number, JobWorkerName; ReturnDueOn; Overdue bool; TenantIDClaim; OccurredAtUTC}` topic `purchase.job_work_return_due.v1`
  - `CategoryPurchaseJobWorkReturnDue = "purchase_job_work_return_due"`; `PurchaseAlertRecipientResolver.JobWorkAlertRecipients(ctx, tid)` = holders of `tenant.admin` + `p.Purchase.JobWork.Read` (`purchase.jobwork.read`); link `/purchase/job-work/{challanId}`; titles "Job work due back: {number}" / "Job work overdue: {number}"
- Migrations: purchase: `alert_emissions.kind` CHECK (from `main`) adds `job_work_return_due`; `CREATE INDEX idx_purchase_jw_tenant_open_date ON purchase.jobwork_challans (tenant_id, challan_date, id) WHERE state = 'open'`. Notifications: `notifications_category_check` (from `main`) adds the category.

- [ ] **Step 1: Write the failing tests**

```go
func TestScan_JobWorkSoonThenOverdueOncePerKey(t *testing.T)
func TestScan_ClosedChallanNeverAlerts(t *testing.T)
func TestPurchaseAlerts_JobWorkReachesJobWorkReaders(t *testing.T) // a role holding only purchase.jobwork.read receives it
func TestDueScan_ChallansDueBackPlan(t *testing.T)
func TestMigration_JobWorkAlertChecks(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; `task test:arch`.
- [ ] **Step 5: Commit** `feat(purchase): alert 30 days before job-work inputs are due back and when they are overdue`.

---

### Task 16: The list filters these features create

**Files:**

- Modify: `internal/purchase/app/query/queries.go` (`ReceiptFilter.Status`, `ListBillsQuery.Status`, `ListChallansQuery.ReturnDue`), `adapters/sql/{goods_receipts.sql,bills.sql,jobwork.sql}`, regenerate, the query adapters; `internal/purchase/ports/{receipts_http.go,bills_http.go,jobwork_http.go}`; `internal/purchase/adapters/list_pages_explain_integration_test.go`; migration `<version>_purchase_status_filter_indexes.sql`; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`; 3.1's `internal/purchase/ports/listspecs.go` `Filters` if present

**Interfaces:**

- Produces (single-valued; 3.1 widens to repeated values):
  - `GET /api/v1/purchase/goods-receipts?status=pending|received|failed|cancelling|cancelled` (unknown → 400 `invalid_filter`); `to_bill=true` with any `status` but `received` is an empty page without a read
  - `GET /api/v1/purchase/bills?status=live|cancelled`
  - `GET /api/v1/purchase/job-work-challans?return_due=soon|overdue` — walks the open partial index `idx_purchase_jw_open_created` (and `idx_purchase_jw_worker_open_created` for one worker) in created order, filtering `challan_date`
  - Each keeps its created-at keyset
- Migration: `idx_purchase_grn_tenant_status_created (tenant_id, status, created_at DESC, id DESC)`, `idx_purchase_grn_tenant_supplier_status_created (tenant_id, supplier_id, status, created_at DESC, id DESC)`, `idx_purchase_bills_tenant_status_created`, `idx_purchase_bills_tenant_supplier_status_created` (same shapes).

- [ ] **Step 1: Write the failing tests**

```go
func TestListReceipts_StatusFilter(t *testing.T) // unknown → ErrInvalid; to_bill + cancelled → empty without a query
func TestListBills_StatusFilter(t *testing.T)
func TestListChallans_ReturnDue(t *testing.T)
func TestListPages_StatusFiltersPlans(t *testing.T) // company and supplier shapes: exact indexes, no Seq Scan, no Sort; a rare status over a long tail reads only its rows
func TestE2E_PurchaseListFilters(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; `task ci:openapi`.
- [ ] **Step 5: Commit** `feat(purchase): filter goods in and bills by status and job work by return due`.

---

### Task 17: Purchase: debit notes follow a re-batched batch

**Files:**

- Create: `internal/purchase/app/command/batch_alias.go` (+ test), `internal/purchase/adapters/batch_alias_repository_pg.go`, `adapters/sql/batch_aliases.sql`, `internal/purchase/ports/subscribers/batch_aliases.go`, migration `<version>_purchase_batch_aliases.sql`
- Modify: `internal/purchase/app/command/debit_note_commands.go` (`goodsLine`'s receipt lookup), the `GetLatestWithBatch` read, wiring; `released_events.txt` (consumer only)

**Interfaces:**

- Consumes: T6 `inventory.batch_rebatched.v1`.
- Produces: `purchase.batch_aliases (tenant_id, batch_id, source_batch_id, PK (tenant_id, batch_id, source_batch_id))` written by `purchase.subscribers.BatchRebatched` (idempotent insert); `LatestGoodsReceiptWithBatch(supplier, batch)` falls back through the aliases (one hop per re-batch, transitively bounded by the alias chain) when the batch was on no receipt of that supplier; plan-gated.

- [ ] **Step 1: Write the failing tests**

```go
func TestIssueDebitNote_ReturnsUnitsOfARebatchedBatch(t *testing.T) // receipt on B123; re-batched to B124; a debit note on B124 finds the receipt line of B123
func TestBatchAliases_ReplayInsertsOnce(t *testing.T)
func TestLatestGoodsReceiptWithBatch_AliasPlan(t *testing.T)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(purchase): a re-batched batch can still go back to its maker on a debit note`.

---

### Task 18: Heavy verification

- [ ] **Step 1:** `gofmt -l .` → empty; `go build ./... ; echo BUILD=$?` and `go build -tags=integration ./... ; echo BUILDINT=$?` → 0.
- [ ] **Step 2:** `GOLANGCI_LINT_CACHE=$(mktemp -d) task lint` → 0 issues.
- [ ] **Step 3:** `task ci` → every step 0.
- [ ] **Step 4:** `task sqlc:check` and `task ci:openapi` → clean.
- [ ] **Step 5:** full integration `go test -shuffle=on -tags=integration -timeout=15m -p 1 ./... > int.log 2>&1; echo EXIT=$?` (read `EXIT=` and `grep -- "--- FAIL"` only) → `EXIT=0`, including the `pgtest.RequireQueued` proofs of the material lock (T1) and the batch-owned requests (T13).
- [ ] **Step 6:** `task ci:migrations` → the stack migrates up from empty with the versions assigned at merge.
- [ ] **Step 7:** Fix wave for any red (fix production, never a gate), re-run the failing gate, commit `chore: w1 purchase and stock verified` only if files changed, with the read numbers in the body.

---

## Self-review

- Spec coverage: C1-C3 → T1-T3; C4 → T4; C5-C6 → T5-T6, T17; C7 → T7; C8-C9 → T8; C10-C12 → T9-T12; C13 → T13; C14 → T14; C15 → T15; C16 → T16; C17 → T2, T6, T10, T13, T14; C18 → each route's permission; C19 → Global Constraints and every task's transaction shape; C20 → T1, T3.
- Every new write route has an e2e happy path, a refusal table and a replay test; every new list or read statement has a plan gate; every saga step is idempotent and has a replay test.
- Names consumed across tasks are produced earlier: `ReversedBatch`, `ReceiptMaterial`, the cancel topics (T1 → T2, T3); `PurchasedStockReversedV1` / `PurchaseReversalRefusedV1` with `ShortQty` (T2 → T3); `replaced_by_batch_id`, `rebatch_in_transit` (T5 → T6, T10); `BatchRebatchedV1` (T6 → T17, 3.1); `SalesReturnRequestedV1` (T9 → T10, T11, T12); `CustomerReturnReceivedV1` / `CustomerReturnRefusedV1` (T10 → T11); `p.Inventory.Stock.Approve` (T13 → T14).
- Outside names read at task start, never guessed: 1.8's line batches (T9), plan 2's customer P, `mintCreditNoteInTx` and `RefreshOpeningReceivable` (T9, T12), w1-documents T13's credit-note route and DTO (T11), 3.1's `listspecs.go` (T16), `main`'s CHECK lists (every migration that rewrites one).

### Pre-flight amendments (2026-12-17, `preflight-w1-purchase-stock.md`)

Applied: F1 (receipt cancel saga, one aggregate per step, material lock), F2 (bill cancel under P only; receipts by event, idempotent per bill), F3 (requests inside the batch aggregate; no stored refusal), F4 as pinned (count → `posting`; one `stock_count` request per batch line; `posted` when all adjust, back to `submitted` with the refused lines when any refuse; adjusted lines stand and are never resent), F5 (versions at merge), F6 (T11 adds `goods` to documents' route), F7 (re-batch in three one-batch transactions, in transit between, no release of held units), F8 (T17 aliases), F9 (T12 takes P; the credited-term rule is defined here), F10 (`invoice_id` nullable, stated), F11 (`purchase.jobwork.read`), F12 (`short_qty` stored and answered), F13 (CHECK lists from `main` at merge), F16 (T9 consumes sales-rules' reservation event through 1.8), F17 (supplier+status indexes; `to_bill` + non-received is empty), F18 (separate notifications migration); notes N1-N7, N13 applied here; N3 (counts answer the count), N4 (commit on return to maker), N5 (one hop), N7 (404 before 422).

Countered: none. Recorded, not changed here: the purchase reversal (T2) and the customer return (T10) still judge and write several batches of one request in one Inventory transaction, in batch-id order: the existing pivot shape of receive, reserve, ship and return to the maker; literal one batch per transaction there is an Inventory-wide change for the owner, not this slice (the count and the re-batch, pinned, are one batch per transaction); N10 (`GET /api/v1/inventory/batches` has two producers outside this slice: registers-exports and 3.1 plan 5 B4; the controller picks one; this slice hands L10a to B4), N11 (apply-credit plan 2's migration versions are older than `main`'s: outside this slice, solved by the assign-at-merge rule), N12 (mechanical merges listed under "Order and lanes").

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place (Global Constraints):

- Movement types (item 8) feed w4 go-4 `stockBuckets` symmetrically: `purchase_reversal` Out, `customer_return` / `customer_return_quarantine` In, `rebatch_out` / `rebatch_in` Adjusted, counts post `adjustment`.
- Registers (item 4): Tasks 4, 8, 9, 12 feed w1-registers Tasks 13, 14, 17 (bill status, charges / TCS, credit-note returns).
- w3 plan 5 D2/D3/D6/D8 list filters carry this slice's statuses and reasons; D3 reuses `bills.invoice_key` (no second key column).

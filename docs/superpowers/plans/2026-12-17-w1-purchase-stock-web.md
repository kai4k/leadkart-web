# W1 purchase and stock: web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Purchase, Stock, Orders, Payments, Approvals and Notifications apps offer what the Go plan ships: cancel a goods receipt (with its Inventory wait) and a bill, enter a supplier bill with discounts, charges and TCS, correct or re-batch a batch, correct a product, record a customer return per batch on a credit note (invoice or MARG opening bill), ask for and decide write-offs and adjustments, run a physical stock count, and see job-work inputs due back.

**Architecture:** Feature-first over the regenerated contract: gateways in `src/lib/features/{purchase,inventory,orders,payments}/api.ts`, pure view-models, `createResourceMutation` for every write (the answer is the refetch). Two new features: `src/lib/features/stock-changes/` (a section of the Approvals app, as `email-change-requests` is) and `src/lib/features/stock-counts/` (a view of Stock with its own route). Waits on Inventory reuse `createSettlingQuery` and `SettlingTray`; every "why" dialog is `ReasonConfirmDialog` (through Purchase's `ReasonAction` there).

**Tech Stack:** SvelteKit (adapter-node BFF), Svelte 5 runes, svelte-query, zod (generated contract), bits-ui via `ui/`, Vitest (server + client/jsdom, `mount` / `flushSync`), Playwright (e2e on the mock, a11y, live).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w1-purchase-stock-design.md` ("Screens", "Filters this piece ships", calls C1-C20).

**Repo:** `leadkart-web` (a `D:/tmp` clone per lane, branch `feat/w1-purchase-stock-web-<lane>`). Read `CLAUDE.md` and `docs/svelte-canon-prompt.md` first; run the Svelte MCP `svelte-autofixer` on every component you write.

**Depends on:** the Go plan `2026-12-17-w1-purchase-stock-go.md`: each task names the Go tasks merged on `leadkart-go` `main` before it starts (its contract and the live suite's backend).

**Order and lanes:**

| Lane                     | Tasks, in order                              | Go tasks merged first                                                                                   |
| ------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| WP (purchase and stock)  | W1 → W2 → W3 → W4 → W5 → W6 → W9 → W10 → W11 | W1: T1-T8, T13-T16                                                                                      |
| WO (orders and payments) | W7 → W8                                      | W7: T9-T11 and w1-documents' credit-note route (its Go Task 13, and its web gateway if merged); W8: T12 |

Merges with 3.1's web plan 6 to expect (mechanical): its Task 9 moves purchase filters into `list-configs.ts` and must carry W2's and W3's `status` and W11's `return_due` under these names; its Task 7 and W10 both edit `src/lib/features/inventory/views.ts`; its Task 4 (Approvals requester and date toolbar) is hidden for the `stock-changes` kind (W9).
| Join | W12 last | all |

Generated contract files (`src/lib/api/generated/**`) are never hand-merged: a lane that rebases over the other's regeneration re-runs `LEADKART_GO_DIR=<go checkout> npm run openapi:codegen -- --update` at the pinned Go commit.

## Global Constraints

- Copy (exact; strings in `src/lib/i18n/locales/en.json` under `purchase.*`, `inventory.*`, `orders.creditNotes.*`, `payments.openings.*`, `stockChanges.*`, `stockCounts.*`, `notifications.category.*`):
  - Goods in: "Cancel receipt", "Taking the packing material back out" (step `materials`), "Taking the stock back out" (step `stock`), "Cancelled"; refusals by the stored `failure_code` (each value Go stores, nothing invented): `stock_moved` "{short_qty} units of batch {batch} were sold, held back or sent back, so the receipt cannot be cancelled. Return them on a debit note instead.", `batch_not_found` "Batch {batch} is no longer in the stock records, so the receipt cannot be cancelled.", `material_used` "Some packing material from this receipt is used up, so it cannot go back."
  - Bills: "Cancel bill", "Undo its payments and credits first", "Cancelled", "Releasing its receipts"; bill form: "Disc %", "Scheme ₹", "CD %", "Charges", "Freight", "Packing", "Insurance", "Other", "Exempt", "TCS ₹", "Gross", "Discounts", "Taxable", "GST", "Round-off", "Supplier's total".
  - Batches: "Correct printed details", "Move stock to the right batch", "Moving {qty} to {batch}", "Replaced by {batch}", "Landed held back: {batch} is past its expiry". Medicines: "Correct HSN, pack or form", "Own brand".
  - Returns: "Credit note or return", "Packs returned", "Saleable", "Expired", "Damaged", "Back in stock", "Held back for the maker", "Taking in", "Not taken in: batch not found", "Not taken in: batch of another medicine", "Record a return".
  - Stock changes: "Ask for approval", "Stock changes to decide", "My stock changes", "Stock write-off", "Stock adjustment", "Approve", "Reject" (never a bare "Write off": Approvals already has the receivable "Write-offs" kind).
  - Counts: "Counts", "New count", "Submit for posting", "Post adjustments", "Posting {adjusted} of {total} adjustments", "Posted", "Send back", "Cancel count", "Add a batch", "Not counted", "With variance", "Batch {batch}: only {qty} left to take off. Recount it or send the count back."
  - Notifications: "Job work due back", "Job work overdue".
- Patterns: `ReasonAction` / `ReasonConfirmDialog` (`variant="danger"`, `reasonMaxLength={500}`) for cancels and rejections; `FormSheet` + `useForm` for every sheet; `DetailPane` / `ActionFooter`; `DataTable`; `ListToolbar` + `FilterBar` (Purchase's `SECTION_FILTERS` `FilterDef` kinds) for filters; `StatusPill` (cancelled: neutral, row struck through with `line-through`, its money not counted); `SettlingTray` + `createSettlingQuery` for every wait on Inventory; `Alert variant="tray"` for a refusal that stays; `EmptyState`, `LoadingState`, `LazyComponent` for every sheet and dialog; `EditableCell` for typed counts; `ListRow` on phones. No raw `<table> <input> <select> <textarea>`; tokens only; no px; one primary button per view.
- Errors: components match the typed subclass and the problem `code`, never the message (codes of the Go plan's Global Constraints); a line refusal's `errors["lines[i]…"]` shows on that line.
- Money: paise on the wire, rupees typed (`rupeesToPaise` / `paiseToRupees`); percentages typed, basis points on the wire; dates `CalendarDate` with `toDateOnly` / `fromDateOnly`. The browser never works out tax: the bill form shows gross and discounts it can add up, and GST only from Go's answer (C9).
- Filters added here are the single-valued ones of the design's table, URL state (statuses are not people); 3.1 turns them into multi-selects later.
- Rule 10: count, request, receipt, bill, batch and credit-note ids may be in the URL; no person id is.
- Reuse: a shared piece changed here (only `ReasonConfirmDialog` gains `messages.codes`) migrates every occurrence in the same commit and joins `/styleguide`; non-UI code whose two uses differ waits for a third (purchase and stock section tables stay apart).
- Every new route adds a check to `tests/a11y/routes.spec.ts`; every new route group view joins `src/lib/config/nav.ts` (the single source).
- Test data from the seeded schema-driven faker (`tests/support/fake/`): override only what a test cares about, assert only on overridden values.
- Protected files untouched (`(app)/+layout.svelte`, the hash-pinned server files, `.dependency-cruiser.cjs`, arch thresholds, `phase2-rebuild-pending.json`, tokens fixture, visual baselines).
- Commits: Conventional Commits, `git add <paths>`, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`, amend or push. Before each commit: `npm run check`, the touched Vitest files, `npm run lint:deps`, `npm run arch:check`, the touched Playwright spec.

## Review Focus

1. **A receipt cancel refused by Inventory while the person watches.** The settling tray turns into the refusal tray naming the batch, the footer offers "Cancel receipt" again, the lines are not struck through. Test: W2 `purchase-writes.spec.ts` "a refused receipt cancel names the batch and the receipt stays received".
2. **A bill whose payment was applied in another tab.** "Cancel bill" answers `bill_has_settlements`; the dialog shows "Undo its payments and credits first" and the detail refetches showing the payment. Test: W3 `bill cancel: bill_has_settlements explains and refetches`.
3. **The bill form's figures disagree with Go.** The form never shows its own GST; on `invoice_total_mismatch` it shows Go's `computed` parts beside the supplier's total. Test: W4 `BillFormSheet shows Go's computed parts on a mismatch`.
4. **A return typed above what a batch shipped, or a value above the line.** The packs field shows `return_exceeds_shipped` on that batch's row; the sheet keeps every typed value. Test: W7 `CreditNoteReturns puts return_exceeds_shipped on the batch row`.
5. **A count typed on two devices.** Each save sends only changed lines; a refetch keeps the lines typed and not yet saved (`createDraft`); posting from the approver's desk after a line changed reads the posted result. Test: W10 `count lines: a refetch keeps unsaved counts`.
6. **A count post where one line is refused.** The `posting` tray turns into the refusal tray listing that line; the other lines read "Posted" and are not editable; posting again sends only the rest. Test: W10 `a post with a refused line comes back with the line named`.
7. **A cancelled bill whose receipts are still being released.** The detail reads "Releasing its receipts" and settles by itself; nothing offers a second cancel. Test: W3 `cancel a bill: releasing its receipts, then released`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                                                                           | Responsibility                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `src/lib/api/generated/**` (regenerated)                                                                                                                                                                                                                                                                                                                                       | Contract                                                     |
| `src/lib/features/purchase/{api.ts,schemas.ts,queries.ts,view-models.ts}`, `components/{ReceiptDetail,BillDetail,BillFormSheet,ReasonAction,ChallanDetail,PurchaseApp}.svelte`, `components/BillChargesFields.svelte` (create)                                                                                                                                                 | Receipt and bill cancel, bill charges, filters, job-work due |
| `src/lib/components/feedback/ReasonConfirmDialog.svelte` (modify), `src/routes/(dev)/styleguide/` (modify)                                                                                                                                                                                                                                                                     | `messages.codes`                                             |
| `src/lib/features/inventory/{api.ts,schemas.ts,queries.ts,view-models.ts,views.ts}`, `components/{BatchesSection,ProductDetail,ProductEditSheet,MoveStockDialog}.svelte`, `components/{CorrectBatchSheet,RebatchSheet,CorrectProductSheet}.svelte` (create)                                                                                                                    | Corrections, re-batch, own brand, the request path           |
| `src/lib/features/stock-changes/{index.ts,api.ts,schemas.ts,queries.ts,view-models.ts}`, `components/StockChangeDetail.svelte` (create)                                                                                                                                                                                                                                        | Stock-change requests (Approvals section)                    |
| `src/lib/features/approvals/{view-models.ts,components/ApprovalsApp.svelte}`, `src/params.ts` (modify)                                                                                                                                                                                                                                                                         | Kind `stock-changes`                                         |
| `src/lib/features/stock-counts/{index.ts,api.ts,schemas.ts,queries.ts,view-models.ts,lines.svelte.ts,first-screen.ts}`, `components/{StockCountsApp,StockCountDetail,NewCountSheet,CountLines}.svelte` (create); `src/routes/(app)/inventory/counts/[[id=uuid]]/{+page.svelte,+page.ts}` (create)                                                                              | Stock counts                                                 |
| `src/lib/config/nav.ts` (modify: `stockCounts`)                                                                                                                                                                                                                                                                                                                                | Nav and guard                                                |
| `src/lib/features/orders/{api.ts,schemas.ts,queries.ts,view-models.ts}`, `components/{CreditNoteSheet,OrderDetail}.svelte` (mechanical edits only: mount the new pieces), `components/{CreditNoteGoods,CreditNoteReturns,OpeningReturnSheet}.svelte` (create, each its own file: orders is a pending-rebuild feature)                                                          | Returns on a credit note, goods status                       |
| `src/lib/features/payments/{api.ts,queries.ts}`, `components/OpeningDetail.svelte` (modify)                                                                                                                                                                                                                                                                                    | Opening-bill returns                                         |
| `src/lib/features/notifications/categories.ts` (modify)                                                                                                                                                                                                                                                                                                                        | Job-work category                                            |
| `src/lib/features/auth/permissions.ts` (modify: `inventoryStockApprove`)                                                                                                                                                                                                                                                                                                       | Permission                                                   |
| Tests: `tests/unit/features/{purchase,inventory,orders,payments,approvals,stock-changes,stock-counts,notifications}/…`, `tests/e2e/{purchase-writes,purchase,inventory,orders,payments,approvals,notifications}.spec.ts`, `tests/e2e/stock-counts.spec.ts` (create), `tests/a11y/routes.spec.ts`, `tests/live/purchase.live.spec.ts`, `tests/live/stock.live.spec.ts` (create) |                                                              |

---

### Task W1: Contract and gateways (purchase, stock, approvals)

**Files:**

- Run `LEADKART_GO_DIR=<go checkout> npm run openapi:codegen -- --update`
- Modify: `src/lib/features/purchase/{api.ts,schemas.ts}`, `src/lib/features/inventory/{api.ts,schemas.ts}`, `src/lib/features/auth/permissions.ts`
- Create: `src/lib/features/stock-changes/{api.ts,schemas.ts}`, `src/lib/features/stock-counts/{api.ts,schemas.ts}`
- Test: `tests/unit/features/purchase/api.test.ts`, `tests/unit/features/inventory/api.test.ts`, `tests/unit/features/stock-changes/api.test.ts`, `tests/unit/features/stock-counts/api.test.ts`; every e2e fixture the contract check now refuses (shape only, through the faker)

**Interfaces (produces):**

- Purchase: `cancelReceipt(id: string, reason: string): Promise<GoodsReceipt | null>` (`POST /v1/purchase/goods-receipts/{id}/cancellations`), `retryReceiptCancel(id: string): Promise<GoodsReceipt | null>` (`…/cancellations/retry`), `cancelBill(id: string, reason: string): Promise<PurchaseBillDto | null>` (`/bills/{id}/cancellations`); `BillBody` gains `charges`, `tcs_paise`, line discount fields; list params `status` (receipts, bills), `return_due` (challans)
- Inventory: `correctBatch(id: string, body: CorrectBatchBody): Promise<Batch | null>`, `rebatch(id: string, body: RebatchBody): Promise<Batch | null>`, `correctProduct(id: string, body: CorrectProductBody): Promise<Product | null>`; `UpdateProductBody.own_brand?: boolean`
- Stock changes: `listStockChanges(box: 'to_decide' | 'mine', p: { state?: string; cursor?: string }, signal?)`, `getStockChange(id, signal?)`, `requestStockChange(body): Promise<Created | null>`, `approveStockChange(id)`, `rejectStockChange(id, reason)`, `withdrawStockChange(id)` (Go's `/approve`, `/reject`, `/cancel`)
- Stock counts: `listStockCounts(p: { status?: string; q?: string; cursor?: string }, signal?)`, `getStockCount(id, signal?)`, `listCountLines(id, p: { show?: 'all' | 'uncounted' | 'variance'; q?: string; cursor?: string }, signal?)`, `createStockCount(body): Promise<{ id: string; number: string } | null>`; every write below answers `Promise<StockCount | null>` (the count, as its `GET`): `recordCounts(id, lines: { line_no: number; counted_qty: number }[])` (≤ 200; the caller splits), `addCountLine(id, batchId)`, `submitCount(id)`, `returnCount(id, note)`, `cancelCount(id, reason)`, `postCount(id)`, `retryCountPost(id)` (`…/post/retry`)
- Batches read `committed`, `replaced_by_batch_id`, `rebatch_in_transit`; receipts `cancellation.{step, failure_code, failure_batch_number, failure_short_qty, stalled}`; bills `status`, `cancellation.receipts_released`; the mismatch problem's `computed` includes `round_off_paise`
- `P.inventoryStockApprove = 'inventory.stock.approve'`; `ACTION.stockApprove = [P.inventoryStockApprove]`

- [ ] **Step 1: Write the failing tests** (`api.test.ts` per feature: each gateway hits its path and method, parses 200 with the generated schema, maps 204 → `null`; `recordCounts` refuses more than 200 lines before any call; `cancelReceipt` sends `{reason}`).
- [ ] **Step 2: Run** `npx vitest run tests/unit/features/purchase/api.test.ts tests/unit/features/inventory/api.test.ts tests/unit/features/stock-changes tests/unit/features/stock-counts` → FAIL.
- [ ] **Step 3: Implement**; regenerate; fix fixtures by shape only.
- [ ] **Step 4: Run** the tests, `npm run check`, `npm run openapi:check` → PASS.
- [ ] **Step 5: Commit** `feat(purchase,inventory): contract and gateways for corrections, charges, stock changes and counts`.

---

### Task W2: Goods in: cancel a receipt (and the status filter)

**Files:**

- Modify: `src/lib/components/feedback/ReasonConfirmDialog.svelte` (`messages.codes?: Record<string, string>`: a 409/422 whose `code` is listed shows that copy before the status copy), its styleguide entry; `src/lib/features/purchase/components/{ReasonAction.svelte,ReceiptDetail.svelte}`, `queries.ts` (`settling` takes the moving statuses; `cancelReceiptMutation`, `retryReceiptCancelMutation`), `view-models.ts` (receipt status map gains `cancelling`, `cancelled`; `SECTION_FILTERS.receipts` gains `{ key: 'status', label: 'Status', kind: 'options', options: RECEIPT_STATUSES }`; `receiptCancelView(receipt)`)
- Test: `tests/unit/features/purchase/view-models.test.ts`, `tests/unit/components/feedback/reason-confirm-dialog.test.ts`, `tests/e2e/purchase-writes.spec.ts`, `tests/e2e/purchase.spec.ts`

**Interfaces:**

- Consumes: W1 gateways; `createSettlingQuery` (`isMoving` now `status ∈ moving`, `moving` default `['pending']`, receipts `['pending', 'cancelling']`).
- Produces: `receiptCancelView(r: GoodsReceipt): { canCancel: boolean; moving: boolean; movingLabel: string | null; stalled: boolean; refusal: string | null; cancelled: { reason: string; who: string; when: string } | null }` (`canCancel`: `received`, every line unbilled, the caller holds `purchase.receipts.manage`; `movingLabel` by `cancellation.step`; `refusal` from `failure_code` through a keyed map, `stock_moved` filled with `failure_short_qty` and `failure_batch_number`, `batch_not_found` with the batch, `material_used` as is; an unknown code falls back to the generic refusal copy); `ReasonAction` gains `conflicts?: Record<string, string>` passed to `messages.codes` (`receipt_billed` "A bill already took this receipt. Cancel the bill first.", `material_used` (the early look) the same copy as the failure, `cancel_in_progress`, `already_cancelled`). Try again answering `not_cancelling` (the saga settled meanwhile) refetches the receipt with no toast.

- [ ] **Step 1: Write the failing tests**

```ts
it('receiptCancelView: received and unbilled may cancel; a billed line may not', ...)
it('receiptCancelView: cancelling is moving; stalled follows Go', ...)
it('receiptCancelView: a refusal names the batch in the pinned copy', ...) // failure_code stock_moved + failure_batch_number B123 + failure_short_qty 12
it('receiptCancelView: material_used and batch_not_found have their own copy', ...)
it('receiptCancelView: the settling label follows the step', ...) // materials → packing material copy; stock → stock copy
it('ReasonConfirmDialog shows the copy of a listed code before the 409 copy', ...)
// e2e purchase-writes.spec.ts
test('cancel a receipt: settling, then cancelled with reason and struck lines', ...)
test('a refused receipt cancel names the batch and the receipt stays received', ...)
test('a receipt whose packing material was used comes back with material_used', ...)
test('Try again while the cancel is stalled; not_cancelling refetches', ...)
// e2e purchase.spec.ts
test('goods in filters by status (cancelled)', ...) // the request carries status=cancelled; the chip shows "Cancelled"
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/features/purchase tests/unit/components/feedback && npx playwright test tests/e2e/purchase-writes.spec.ts tests/e2e/purchase.spec.ts -g "receipt|goods in"` → FAIL.
- [ ] **Step 3: Implement**; `svelte-autofixer` on each component.
- [ ] **Step 4: Run** → PASS; `npm run check`.
- [ ] **Step 5: Commit** `feat(purchase): cancel a goods receipt, its wait on Inventory and the status filter`.

---

### Task W3: Bills: cancel a bill (and the status filter)

**Files:**

- Modify: `src/lib/features/purchase/components/BillDetail.svelte`, `PurchaseApp.svelte` (bills rows: cancelled pill, struck money), `queries.ts` (`cancelBillMutation`), `view-models.ts` (`billCancelView`, `SECTION_FILTERS.bills` gains `status` live/cancelled; totals skip cancelled rows)
- Test: `tests/unit/features/purchase/view-models.test.ts`, `tests/e2e/purchase-writes.spec.ts`, `tests/e2e/purchase.spec.ts`

**Interfaces:**

- Produces: `billCancelView(b: PurchaseBillDto): { canCancel: boolean; blockedBy: 'settlements' | null; releasing: boolean; cancelled: { reason: string; who: string; when: string } | null }` (`blockedBy: 'settlements'` when paid or debited > 0: the footer says "Undo its payments and credits first" with links to the bill's payments and credit applications already on the detail; `releasing` = cancelled and `!cancellation.receipts_released`: the bill query is a `createSettlingQuery` moving while releasing, `SettlingTray` "Releasing its receipts", and the receipts' queries are invalidated when it settles); conflicts `bill_has_settlements`, `already_cancelled`.

- [ ] **Step 1: Write the failing tests**

```ts
it('billCancelView: paid or debited blocks with settlements', ...)
it('billCancelView: cancelled with receipts not yet released is releasing', ...)
it('bills list: a cancelled bill is struck through and not in the total', ...)
// e2e
test('cancel a bill: releasing its receipts, then released', ...) // mock answers receipts_released false, then true on refetch; the receipt reads to bill again
test('bill cancel: bill_has_settlements explains and refetches', ...)
test('bills filter by status cancelled', ...)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(purchase): cancel a bill with nothing paid or debited; cancelled bills leave the totals`.

---

### Task W4: The bill form: discounts, charges and TCS

**Files:**

- Create: `src/lib/features/purchase/components/BillChargesFields.svelte`
- Modify: `BillFormSheet.svelte` (line columns Disc %, Scheme ₹, CD % in its `LineItemsEditor`; the charges block; TCS; the summary), `BillDetail.svelte` (charges, discounts, TCS), `view-models.ts` (`billFormLine`, `toBillBody`, `billSummary`, `mismatchParts`)
- Test: `tests/unit/features/purchase/bill-form.test.ts`, `tests/e2e/purchase-writes.spec.ts`

**Interfaces:**

- Produces:
  - `billSummary(form): { grossPaise: number; discountPaise: number; taxablePaise: number; chargesPaise: number; tcsPaise: number }` (the order of C8: trade %, scheme ₹, cash %; half up; no GST)
  - `toBillBody(form): BillBody` (percent → bps; rupees → paise; exempt charge → `gst_rate_bps: null`; a charge's slab prefilled from the largest taxable line's rate)
  - `mismatchParts(err: ValidationError): { label: string; paise: number }[] | null` (reads the problem's `computed`, round-off included, so the parts add up to Go's total shown beside the supplier's)

- [ ] **Step 1: Write the failing tests**

```ts
it('billSummary applies trade, then scheme, then cash discount', ...) // 10 × ₹10, 10 %, ₹5, 2 % → taxable ₹83.30
it('toBillBody sends an exempt charge with a null slab and the prefilled slab otherwise', ...)
it('BillFormSheet shows Go\'s computed parts on a mismatch', ...) // mount; 422 invoice_total_mismatch with computed → the parts list, round-off row included
// e2e
test('enter a bill with freight, discounts and TCS', ...) // POST body carries the fields; detail shows them
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(purchase): bill discounts, charges and TCS in the bill form; a mismatch shows Go's parts`.

---

### Task W5: Stock: correct a batch, or move its stock to the right batch

**Files:**

- Create: `src/lib/features/inventory/components/{CorrectBatchSheet,RebatchSheet}.svelte`
- Modify: `BatchesSection.svelte` (row menu: "Correct printed details" while `!committed`, "Move stock to the right batch" while no re-batch is in transit, "Fill missing" as today; "Moving {qty} to {batch}" on a batch in transit; "Replaced by {batch}" on a replaced row), `queries.ts` (`correctBatchMutation`, `rebatchMutation`; the batches query is a `createSettlingQuery` moving while any row has `rebatch_in_transit`), `view-models.ts` (`batchActions`, `batchTransit`, `toCorrectBatchBody` sends changed fields only, `toRebatchBody`)
- Test: `tests/unit/features/inventory/batch-corrections.test.ts`, `tests/e2e/inventory.spec.ts`

**Interfaces:**

- Produces: `batchActions(b: Batch, caps): ('correct' | 'move' | 'fill')[]` (no `move` while `rebatch_in_transit`); `batchTransit(b: Batch): { label: string; stalled: boolean } | null`; `toCorrectBatchBody(before: Batch, form): CorrectBatchBody` (only changed fields; none changed → the sheet's submit is disabled); `toRebatchBody(form): RebatchBody` (target an existing batch of the same medicine from the batches list, or "New batch" with the printed fields of `AddBatchSheet`'s field set, reused through `ProductFields`-style shared field components already in the feature). Conflicts: `insufficient_free`, `insufficient_quarantined` on their quantity fields, `rebatch_in_transit` as the sheet's refusal, `not_same_product` on the target; a 404 target refetches the batches list. Free units into a target past its expiry are not refused: when the chosen target's expiry is past, the sheet says so beside it before submit ("Landed held back: {batch} is past its expiry"), from the batch the list already holds.

- [ ] **Step 1: Write the failing tests**

```ts
it('batchActions: committed batch offers move, not correct; none while in transit', ...)
it('toCorrectBatchBody sends only changed fields', ...)
it('RebatchSheet: held-back quantity capped by the held-back units; an expired target warns, never refuses', ...)
it('batchTransit: a batch in transit reads Moving N to B124', ...)
// e2e
test('correct a batch before use; move stock after use: moving, then Replaced by', ...)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(inventory): correct a batch's printed details or move its stock to the right batch`.

---

### Task W6: Stock: correct a product; own brand

**Files:**

- Create: `src/lib/features/inventory/components/CorrectProductSheet.svelte`
- Modify: `ProductDetail.svelte` ("Correct HSN, pack or form" beside Edit, `catalogManage`), `ProductEditSheet.svelte` ("Own brand" switch), `view-models.ts`, `queries.ts` (`correctProductMutation`)
- Test: `tests/unit/features/inventory/product-correction.test.ts`, `tests/e2e/inventory.spec.ts`

- [ ] **Step 1: Write the failing tests** (`toCorrectProductBody` changed fields only; the edit sheet sends `own_brand` only when touched; e2e: correct HSN with a reason, toggle own brand).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(inventory): correct a product's HSN, pack or form; own brand switch`.

---

### Task W7: Orders: credit note or return, and the goods status

**Files:**

- Create: `src/lib/features/orders/components/{CreditNoteGoods,CreditNoteReturns}.svelte` (each its own file; orders is a pending-rebuild feature, so the existing sheet and detail get only mechanical edits: phase-2 §9)
- Modify (mechanical): `src/lib/features/orders/components/CreditNoteSheet.svelte` (title "Credit note or return"; mounts `CreditNoteReturns` per invoice line: its shipped batches with packs returned and condition; the value prefills from packs, editable lower), `OrderDetail.svelte` (mounts `CreditNoteGoods` per note: `StatusPill` + `SettlingTray` while pending, Try again); `api.ts` (`getCreditNote` is w1-documents' gateway when it has merged: reuse it and read the optional `goods`; else add it here over the same route; `retryCreditNote`), `queries.ts` (`creditNoteQuery` via `createSettlingQuery`, `retryCreditNoteMutation`), `view-models.ts` (`creditLineChoices` gains batches, `toCreditNoteBody` sends `returns`, `creditNoteGoods`)
- Run the codegen (Go T9-T11 and w1-documents Go Task 13 merged)
- Test: `tests/unit/features/orders/credit-note-returns.test.ts`, `tests/e2e/orders.spec.ts`

**Interfaces:**

- Produces: `toCreditNoteBody(form)` → `{reason, lines:[{line, taxable_value_paise?, returns:[{batch_id, qty, condition}]}]}` (`taxable_value_paise` omitted when the person did not type a value and returns are given); `creditNoteGoods(n): { pill: { label: string; variant: StatusVariant } | null; moving: boolean; stalled: boolean; refusal: string | null; lines: { batch: string; qty: number; where: 'Back in stock' | 'Held back for the maker'; rerouted: boolean }[] }`

- [ ] **Step 1: Write the failing tests**

```ts
it('toCreditNoteBody: packs on two batches of one line, value left to Go', ...)
it('CreditNoteReturns puts return_exceeds_shipped on the batch row', ...) // mounted inside CreditNoteSheet
it('creditNoteGoods: received with a rerouted saleable unit says held back', ...)
// e2e
test('credit note with returns: settling, then back in stock', ...)
test('a refused return shows the batch and Try again is gone', ...)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(orders): credit note or return: packs per batch and condition, and the goods' status`.

---

### Task W8: Payments: a return against an imported opening bill

**Files:**

- Create: `src/lib/features/orders/components/OpeningReturnSheet.svelte` (its own file, `FormSheet`: medicine picker, batch of that medicine (expired ones included), packs, condition, value per pack; reuses `CreditNoteReturns`' condition field), exported through the orders barrel for payments
- Modify: `src/lib/features/payments/components/OpeningDetail.svelte` ("Record a return" while the opening is a bill with a number; its `credit_notes` with `CreditNoteGoods`; the outstanding refetched after a note), `api.ts` (`mintOpeningCreditNote`), `queries.ts`
- Run the codegen (Go T12 merged)
- Test: `tests/unit/features/payments/opening-return.test.ts`, `tests/e2e/payments.spec.ts`

- [ ] **Step 1: Write the failing tests** (an opening without a number shows no action and the to-fix note; `toOpeningCreditNoteBody` per line; `exceeds_opening` shows on the sheet; `batch_mismatch` refusal copy on the note's goods; e2e: record a return on an opening bill, goods back in stock, the opening's outstanding lower).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(payments): record a return against an imported MARG bill`.

---

### Task W9: Stock changes: ask for approval; Approvals › Stock changes

**Files:**

- Create: `src/lib/features/stock-changes/{index.ts,queries.ts,view-models.ts}`, `components/StockChangeDetail.svelte`
- Modify: `src/lib/features/inventory/components/MoveStockDialog.svelte` (Write off and Adjust: "Ask for approval", `requestStockChangeMutation`; Hold back and Release direct), `src/lib/features/approvals/view-models.ts` (`APPROVAL_KINDS['stock-changes']` with `boxLabel` "Stock changes to decide" / "My stock changes", `emptyMine` "Ask for a write-off or an adjustment from a batch's Move stock."), `components/ApprovalsApp.svelte` (the kind reads `stockChangeList` / `StockChangeDetail` from the new barrel, as email changes do; `mayDecide('stock-changes')` = `inventory.stock.approve`; the kind declares `filters: ['state']` so any requester or date toolbar, plan 6 Task 4's included, is hidden for it: Go serves `box` and `state` only), `first-screen.ts`; `src/params.ts` (`approvalkind` gains `stock-changes`)
- Test: `tests/unit/features/stock-changes/view-models.test.ts`, `tests/unit/features/approvals/approvals.test.ts`, `tests/e2e/inventory.spec.ts`, `tests/e2e/approvals.spec.ts`, `tests/a11y/routes.spec.ts` (`/approvals/queue/stock-changes`)

**Interfaces:**

- Produces (barrel): `STOCK_CHANGE_BOXES`, `stockChangeRow(r): StatusRow` (title "Stock write-off 12 · Paracetamol 500 B123" or "Stock adjustment +3 · …", sub "Asked by {name} · value at cost ₹X"), `stockChangeList(box, getState)`, `StockChangeDetail` (Approve / Reject with `ReasonConfirmDialog`, Withdraw for the requester (`/cancel`); `own_request` and `insufficient_stock` copy: an approve refused `insufficient_stock` leaves the request pending and refetches the batch line shown in the detail)

- [ ] **Step 1: Write the failing tests**

```ts
it('stockChangeRow names the change, the batch and the value, never a bare Write off', ...)
it('approvalSections shows Stock changes to decide only to an approver', ...)
it('the stock-changes kind shows no requester or date toolbar', ...)
// e2e
test('a write-off asks for approval and the approver approves it', ...)
test('approving your own request is refused with the pinned copy', ...)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; `npm run test:a11y -- -g stock-changes`.
- [ ] **Step 5: Commit** `feat(stock): write-offs and adjustments ask for approval; Approvals › Stock changes`.

---

### Task W10: Stock › Counts

**Files:**

- Create: `src/lib/features/stock-counts/{index.ts,queries.ts,view-models.ts,lines.svelte.ts,first-screen.ts}`, `components/{StockCountsApp,StockCountDetail,NewCountSheet,CountLines}.svelte`, `src/routes/(app)/inventory/counts/[[id=uuid]]/{+page.svelte,+page.ts}`, `tests/e2e/stock-counts.spec.ts`
- Modify: `src/lib/config/nav.ts` (`stockCounts`: href `/inventory/counts`, access `inventory.stock.read`, in the Stock section nav), `src/lib/features/inventory/views.ts` (`stockViews` lists `stockCounts` after the views), `tests/a11y/routes.spec.ts` (`/inventory/counts`)
- Test: `tests/unit/features/stock-counts/{view-models,lines}.test.ts`

**Interfaces:**

- Produces: `createCountLines(getCountId: () => string): CountLines` (`*.svelte.ts` factory: typed counts kept in a `createDraft` over the lines query; `save()` sends changed lines in chunks of 200 through one `createResourceMutation` per chunk, each answering the count; lines with `post_state` `adjusted` are read-only ("Posted"); `dirty`, `saving`); `countProgress(c): { counted: number; total: number; varianceValuePaise: number }`; `countPost(c): { moving: boolean; label: string; stalled: boolean; refusals: string[] }` (`posting` → `SettlingTray` "Posting {adjusted} of {total} adjustments" from `post_progress`, Try again → `retryCountPost`; back in `submitted` with `post_refusals` → an `Alert variant="tray"` listing each refused line in the pinned copy); the count query is a `createSettlingQuery` moving while `posting`; `countActions(c, caps, me): ('submit' | 'post' | 'return' | 'cancel')[]` (post only for an approver who did not submit; none while `posting`); list filter `status` (`open, submitted, posting, posted, cancelled`; URL), search number or title; lines filter all / not counted / with variance, search medicine or batch. Conflicts: `count_line_posted` on its line, `own_count`, `count_not_open`, `count_not_submitted`, `count_not_posting` (refetch).

- [ ] **Step 1: Write the failing tests**

```ts
it('count lines: a refetch keeps unsaved counts', ...)
it('count lines: save sends changed lines in chunks of 200', ...)
it('count lines: a posted line is read-only', ...)
it('countActions: the submitter cannot post; nothing while posting', ...)
it('countPost: posting shows progress; refusals list the lines', ...)
// e2e stock-counts.spec.ts
test('new count, type counts, submit, post: posting, then posted', ...)
test('a post with a refused line comes back with the line named', ...)
test('counts list filters by status and searches by number', ...)
test('phone: one line per row with a number field', ...)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (AppFrame; detail pane with `ActionFooter`; lines `DataTable` with `EditableCell`; fit checks with `FIT_SCREENS` / `SHORT_SCREENS`). **Step 4: Run** → PASS; `npm run test:a11y -- -g counts`.
- [ ] **Step 5: Commit** `feat(stock): physical stock counts`.

---

### Task W11: Job work due back

**Files:**

- Modify: `src/lib/features/notifications/categories.ts` (`purchase_job_work_return_due: entry(<icon from #lib/icons>, 'notifications.category.purchase_job_work_return_due')`), `src/lib/i18n/locales/en.json`; `src/lib/features/purchase/view-models.ts` (`SECTION_FILTERS['job-work']` gains `{ key: 'return_due', label: 'Due back', kind: 'options', options: [{ value: 'soon', label: 'Within 30 days' }, { value: 'overdue', label: 'Overdue' }] }`), `components/ChallanDetail.svelte` and the job-work rows (a `StatusPill` "Due back {date}" warning within 30 days, "Overdue" danger after)
- Test: `tests/unit/features/notifications/categories.test.ts`, `tests/unit/features/purchase/view-models.test.ts`, `tests/e2e/notifications.spec.ts`, `tests/e2e/purchase.spec.ts`

- [ ] **Step 1: Write the failing tests** (the category renders its label and links to the challan; `challanDue(c, today)` → none / soon / overdue; the filter sends `return_due=overdue`).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(purchase): job work due back: alert category, filter and pill`.

---

### Task W12: Live specs and heavy verification

**Files:**

- Modify: `tests/live/purchase.live.spec.ts` (cancel a receipt end to end through its material and stock steps; cancel a bill, then poll until `receipts_released` and the receipt reads to bill again (the release is eventual); a bill with freight, discounts and TCS)
- Create: `tests/live/stock.live.spec.ts` (correct a batch; re-batch: in transit, then replaced; ask for and approve a write-off as two people; a count posted by an approver: `posting`, then `posted` (settles by polling), ledger rows reference its number; a credit note with returns comes back into stock; a return on an opening bill)

- [ ] **Step 1:** `npm run verify` (lint, lint:css, lint:deps, arch:check, check, lint:dead, openapi:check) → 0.
- [ ] **Step 2:** `npm run test:coverage` → pass, floors held (statements 73, branches 72, functions 67, lines 75).
- [ ] **Step 3:** `npm run build && npm run size:critical` → the largest key route ≤ 408 kB gzip; `size:report` noted.
- [ ] **Step 4:** full e2e `npx playwright test` (chromium), `npm run test:a11y`, `npm run test:lhci` on the key routes.
- [ ] **Step 5:** `npm run test:live` against real Go at the pinned commit → all pass.
- [ ] **Step 6:** Screenshots in context (light, dark, desktop, phone, the fit sizes) of the receipt cancel, the bill form, the count sheet and Approvals › Stock changes (design rule 6).
- [ ] **Step 7:** Fix wave (production fixes, never a gate), re-run the red gate, commit `chore: w1 purchase and stock web verified` with the counts read if anything changed.

---

## Self-review

- Spec coverage: Screens "a receipt" → W2; "a bill" and the bill sheet → W3, W4; "batches", "a medicine" → W5, W6; "Credit note sheet", "an opening bill" → W7, W8; "Approvals › Stock changes", "Move stock" → W9; "Counts" → W10; "Notifications" and the job-work filter → W11; the filters table → W2, W3, W9, W10, W11.
- Every write is a `createResourceMutation`; every wait on Inventory is a settling query with Try again; every new route has an a11y check; the one shared component changed (`ReasonConfirmDialog`) joins the styleguide in its commit.
- Names consumed across tasks are produced earlier: W1's gateways (all), `inventoryStockApprove` (W9, W10), `CreditNoteReturns` and `CreditNoteGoods` (W7 → W8).

### Pre-flight amendments (2026-12-17, `preflight-w1-purchase-stock.md`)

Applied: F1 (W2: settling by step; `material_used` as a stored failure code), F2 (W3: "Releasing its receipts" settles by itself; W12 polls the eventual release), F4 (W10: `posting`, progress, Try again, refused lines; posted lines read-only; W12 settling post), F6 (W7: the credit-note read is w1-documents'), F7 (W5: in-transit state; no `batch_expired` refusal; 404 target), F12 (W2 copy from the stored `failure_short_qty`), F14 (plan 6 Task 9 / Task 7 / Task 4 merges named under "Order and lanes"), N2 (W4 round-off), N3 (W1: count writes answer the count), N8 (W9 "Stock write-off" copy), N9 (W9 hides the requester and date toolbar), N14 (W7, W8: new components in their own files; mechanical edits to the orders sheet and detail). Countered: none.

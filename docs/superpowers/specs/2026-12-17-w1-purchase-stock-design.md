# Purchase corrections, bill charges, customer returns, stock control and the purchase/stock lists

Status: draft for the controller (2026-12-17). Roadmap features **1.17**, **1.18**, **1.20**, quality items **PIQ2**,
**PIQ3**, **PIQ6**, **PIQ7**, **PIQ8**, **PIQ9**, gap **IN-05**, and the purchase and stock list rows **L9, L10, L12-L21**
of `docs/product/2026-12-17-gap-audit/05-cross-cutting-ux.md` §3. Covers leadkart-go (purchase, inventory, orders,
notifications, identity permission catalogue) and leadkart-web (purchase, inventory, orders, payments, approvals,
notifications).

Plans: `docs/superpowers/plans/2026-12-17-w1-purchase-stock-go.md` (18 tasks) and
`docs/superpowers/plans/2026-12-17-w1-purchase-stock-web.md` (12 tasks). Amended after the pre-flight
`D:/tmp/product-audit/preflight-w1-purchase-stock.md` (§"Pre-flight amendments" at the end).

## Intent

Every purchase and stock document LeadKart has is write-once. A typo in a goods receipt, a bill, a batch's printed
expiry or a product's HSN is permanent today, and a supplier invoice with freight over ₹100 cannot be entered at all
(`422 invoice_total_mismatch`). Goods a customer returns never come back into stock, so expired and broken returns
cannot go back to the maker. Any stock manager writes off any quantity with no second person, and a physical count is
one adjustment per batch. The purchase and stock lists filter by supplier and document number only.

This piece makes every one of those correctable the way an accountant expects (cancel, reverse, correct, with a reason,
audited, never deleted), lets real supplier bills in, brings customer returns into stock batch by batch, puts a second
person on stock losses, and gives every purchase and stock list the filters and sorts the audit lists.

## Standing rules that bind it

Never delete business records (cancel, reverse, re-batch; the old row stays, marked). Every write audited at the edge
(ADR 0087), Super Admin included. Go is the API source of truth. Pre-launch: no backfill, no compat shim. Modules talk
by events (outbox, typed cqrs handlers, ledgers, `released_events.txt`, ADR 0082 optional fields only, ADR 0083 one
event per fact); one aggregate and one lock per transaction, inside a module too; cross-aggregate work is a saga Pending → done/failed driven by events, with Inventory as the pivot (ADR 0086). Writes answer
per ADR 0074. Plan gates for every new list or read statement. Web: reuse first, Gateway → Service → ViewModel →
Component, tokens only, no px, people and tenants never in a URL.

## Roadmap decisions that apply

- D10: no new business-rule switch is added here; nothing in this piece reads a dead switch.
- D12 / 1.15: every list here gets the shared exporter's `/export` route and `ExportAction` when 1.15 lands (this piece
  names the column specs; 1.15 owns the exporter).
- D13 / 1.19: the purchase register excludes cancelled bills and counts header charges and TCS (stated here, built there).
- 3.1: the list framework (`docs/superpowers/specs/2026-12-17-w3-lists-daily-design.md`, plan
  `2026-12-17-w3-lists-daily-1-framework-go.md`) and its rollout plans **5B** (inventory) and **5D** (purchase) own
  rows L9-L21: every sort, date and amount range, multi-value filter, new search, the batch register, the movement
  register and Inventory's `product_stock_facts`. This piece does **not** build them twice. It ships only the filters
  its own features create (receipt and bill status with the cancel states, job-work return due, the stock-count and
  stock-change lists), as single-valued parameters with the names 3.1 will widen to repeated values (non-breaking),
  and hands 3.1 the additions its rows lack (§"Handed to 3.1").
- §6 owner rulings: field-rep location out; nothing here touches it.

## Scope

1. **Cancel a goods receipt** (PI-01): a received receipt that no bill has taken is cancelled with a reason; its stock
   comes back out of its batches through a new Inventory stock request; its purchase order lines and its delivery keys
   are released; its packing material leaves the material ledger. Never deleted: status `cancelled`.
2. **Cancel a purchase bill** (PI-02): a bill with nothing paid and nothing debited is cancelled with a reason; its
   receipts' billed quantities come back; its supplier invoice number may be entered again; it leaves payables, due
   alerts and the purchase register.
3. **Correct a batch's printed fields** (PI-03): before the batch's first reservation or sale, a direct correction of
   batch number, expiry, MFG, MRP, maker name and licence; after it, a guided **re-batch** that moves the free and
   held-back units into a corrected (new or existing) batch of the same medicine.
4. **Correct a product's HSN, pack size and dosage form** (PI-04) with a reason; **`own_brand` editable** (PIQ7).
5. **Bill charges and discounts** (PI-05, PIQ3): per line trade discount %, scheme discount amount, cash discount %;
   header charges (freight, packing, insurance, other) taxable at a slab or exempt; a TCS amount; the invoice-total match
   counts them all.
6. **Customer returns into stock** (IN-01, S15): a credit note may carry returned goods, batch by batch, each
   `saleable` (back to free stock), `expired` or `damaged` (into quarantine, ready for the existing debit-note return
   to the maker); a new Inventory stock-request kind `customer_return`; returns against imported MARG opening bills.
7. **Write-off and adjustment approval** (IN-06, PIQ6): every write-off and every stock adjustment is a request a
   second person decides (`inventory.stock.approve`).
8. **Physical stock count** (IN-05): a count sheet by medicine and batch, counts entered on phone or desk, variance
   review, the adjustments posted by an approver (each batch its own stock request; refused lines come back).
9. **Job-work return alerts** (PI-18, PIQ9): an inbox alert 30 days before a challan's inputs are due back (CGST
   s.143, one year) and on the day they are overdue.
10. **Lists** (PIQ8, PI-14, IN-13, L9, L10, L12-L21): the filters this piece's features need (below); the rest of the
    audit's filters, sorts, the batch and movement registers ship in 3.1's plans 5B and 5D with the additions handed
    to them here.

## Non-goals

- Landed cost (freight into batch cost, PI-26), GSTR-2B match (PI-11), TDS on payments (PI-10), service bills (PI-09).
- Editing a document in place. A wrong receipt or bill is cancelled and entered again; a wrong batch is corrected (before
  use) or re-batched (after).
- A refund to a customer (S22) or a sales debit note (S31); a return only credits.
- Undoing a cancellation. A cancelled receipt or bill stays cancelled; the person enters it again.
- Godowns (D7), recall traceability (IN-07), stock summary and valuation reports (IN-03, IN-04; wave 4).
- A threshold below which a write-off needs no approval (a business-rule key later, if the company asks).
- Printing the new documents (1.10, 1.11 own the engine and the documents; a cancelled bill or receipt prints
  "Cancelled" there).

## Calls made in writing this (the controller's; owner may overrule)

| #   | Call                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Why                                                                                                                                                                                                                                                                                                                                                         |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | A receipt cancel is a saga, one aggregate per step, in this order: (1) the receipt alone → `cancelling` (step `materials`, or `stock` when it brought no packing material); (2) its packing material out under the company material lock; (3) the receipt asks Inventory (`stock`); (4) Inventory answers; (5) the receipt alone → `cancelled` (its delivery keys released with it); (6) its purchase order alone, later, by event. A refusal at (2) or (4) puts the receipt back to `received` carrying the code (`material_used` or `stock_moved` / `batch_not_found`), the batch and the short quantity; material taken out at (2) comes back in its own transaction. Refused before the saga (409) when any line is billed (`receipt_billed`); an unlocked look at the materials answers `material_used` early (UX only; step 2 is the truth). Goods already sent back on a debit note need no check of their own: they left free stock, so Inventory refuses `stock_moved`. | Owner rule: one aggregate and one lock per transaction, cross-aggregate work a saga (2026-12-13/15). Materials first (compensatable), Inventory the pivot (ADR 0086), the purchase order last (retriable, `ReverseReceipt` never refuses). One step per transaction removes the deadlocks with posting a goods receipt (purchase order → materials → keys). |
| C2  | Inventory takes the units out of each batch's **free** stock only; if any batch has fewer free units (sold, reserved or held back) the whole reversal is refused `stock_moved`, naming the batch and how many units it is short. Batch cost and `item_last_purchases` stay as they are.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Units already sold cannot be "un-received"; the person then returns goods on a debit note. Moving-average cost after a reversal is the same average; the last-purchase row is a hint.                                                                                                                                                                       |
| C3  | Packing material is one aggregate per company with one lock (`LockMaterials`, the material analog of the supplier money lock); every material write takes it first and the material repository refuses a write without it. The cancel's material step takes it, withdraws every material the receipt brought or none (`material_used`), and answers by event; a later stock refusal puts them back under the same lock.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | A lock that can be taken early is taken early; a compensation that cannot refuse runs late; one lock for all materials means no material-order deadlock with posting, job work or adjustments.                                                                                                                                                              |
| C4  | A bill is cancelled only when `paid = 0` and `debited = 0` (`bill_has_settlements`): the person first undoes its credit applications (apply credit) and cancels its payments. One transaction: the supplier money lock, then the bill row only. Its receipts are released by an in-module event (`purchase.bill_cancelled.v1`), one receipt per transaction, idempotent per bill (the receipt keeps the ids of bills released). Until then the bill reads "Releasing its receipts". The invoice key becomes free again at once (partial unique index on live bills).                                                                                                                                                                                                                                                                                                                                                                                                             | Money rule R5: nothing holding P waits for a non-money row; one aggregate per transaction. The release is a compensation that cannot refuse, so a short eventual window costs nothing.                                                                                                                                                                      |
| C5  | A batch is **committed** from its first reservation, outbound or return-to-maker movement (`committed_at`, stored, never cleared). Uncommitted: direct correction. Committed: re-batch only. Purchase price is not a printed field and is not corrected here.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Once an order holds or ships a batch, or a debit note sends it back, its printed fields are on a quotation, an invoice or a debit note; changing them in place would make the record and the paper disagree.                                                                                                                                                |
| C6  | Re-batch moves a chosen quantity of free units and a chosen quantity of held-back units into the same buckets of a target batch (an existing batch of the same medicine, or a new one with the right printed fields), never two batches in one transaction: (1) out of the old batch alone (`rebatch_out` rows carrying the bucket; held units are never released, so an expired batch's held units move as held), the old batch shows "Moving N to B124" (`rebatch_in_transit`), event; (2) into the target alone through an Inventory request (`rebatch`, never refuses; free units into a target past its printed expiry land held back, "rerouted"); (3) the old batch alone records `replaced_by_batch_id`. Reserved units stay on the old batch. Purchase keeps an alias from the target to the old batch, so a debit note on the re-batched units still finds the supplier's receipt. One re-batch in transit per batch (`rebatch_in_transit` 409).                       | The mistyped record keeps its history; the stock is where the label says it is; owner rule (one lock per transaction); a release of expired stock (Rule 65(17)) never appears in the ledger.                                                                                                                                                                |
| C7  | Product correction (HSN, pack size, dosage form) is its own route with a required reason and its own event `inventory.product_corrected.v1`. Issued documents keep the values they stamped (quotations, invoices, receipts, bills); new ones read the corrected value. `own_brand` is set through the product PATCH (`true` or `false`; never back to unknown).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | A correction is a different fact from an edit (ADR 0083) and needs its reason in the record, not only the audit row.                                                                                                                                                                                                                                        |
| C8  | Bill line discounts apply in a fixed order: trade % of the gross, then the scheme amount, then cash % of what is left; each reduces the taxable value (CGST s.15(3)(a)). Charges: freight, packing, insurance, other; each either taxable at a GST slab the person picks (prefilled with the slab of the bill's largest taxable line) or exempt (no tax, still owed). TCS is a typed amount owed to the supplier, outside GST and ITC, at most 1% of the value with GST, rounded up to the rupee. The rate-variance hold compares the gross rate. A debit note values a bill line at its net unit rate (taxable / qty, half up).                                                                                                                                                                                                                                                                                                                                                 | Matches the MARG purchase columns (Disc%, Scheme, CD%, Freight, TCS) the company keys today. The first company's ten sample bills (§5 of the roadmap) confirm the order before the web task ships; a different order is one function.                                                                                                                       |
| C9  | No bill preview endpoint: when the totals disagree, the `invoice_total_mismatch` problem carries the computed parts (lines taxable, charges taxable, exempt charges, GST, TCS, total) and the form shows them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | The browser never works out tax (existing rule); one refusal carries what the person needs.                                                                                                                                                                                                                                                                 |
| C10 | A sales return rides the credit note: the money is credited when the note is issued (as today); the goods are a saga keyed by the credit note id. The mint enqueues `orders.sales_return_requested.v1` (its own fact: goods asked of Inventory, as a goods receipt asks) in the note's transaction; `orders.sales_returns` holds only what came back (`received` or `refused`) and a Try again's `requested_at`; no row = pending since the note was issued. Inventory never refuses for expiry: a `saleable` unit on a batch past its printed expiry goes to quarantine and the answer says so.                                                                                                                                                                                                                                                                                                                                                                                 | The credit note is append-only (arch gate) and the money must not wait for the godown; a request topic of its own lets Try again resend without re-announcing the money to every reader of `credit_note_issued` (1.9), and this piece does not wait on 1.9's event. Only `batch_not_found` and (opening bills) `batch_mismatch` remain as refusals.         |
| C11 | Returned quantity per invoice line and batch is at most what that batch shipped on that line less earlier returns of it. The credited taxable value defaults to quantity × the line's taxable value per unit (half up); a typed lower value is a claim settlement, never above what the line still stands for (existing cap).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Batch-wise returns need the invoice's batch allocation (1.8); the money cap stays the existing `creditnote.Price`.                                                                                                                                                                                                                                          |
| C12 | Returns against an imported opening bill: only `kind = bill` with a number (`opening_number_missing` otherwise). Each line names the medicine, an existing batch (an expired one too; "Add batch" with zero stock first when the batch is missing), quantity, condition and the taxable value per unit; GST at the product's rate on the customer's place of supply (the quotation's basis rule). The notes on one opening bill are capped at its imported bill amount, or its open amount when the import had none. The note is minted under the customer money lock P (read the opening unlocked, take P, then any money row). It lowers the opening's outstanding through the receivable's credited part: outstanding = open amount − applied (apply credit) − credited (Σ notes on it); below zero is credit the customer holds, applied like any opening credit. The note has no invoice (`invoice_id` null, `opening_receivable_id` set).                                  | GST law needs the original invoice's number and date on the credit note; the cap is the only value LeadKart knows of a MARG bill.                                                                                                                                                                                                                           |
| C13 | Every write-off and every adjustment is a request (`inventory.stock_change_requests`), decided by another person holding the new `inventory.stock.approve` (strict maker-checker, as bills). A request is part of its batch's aggregate: requested, approved, rejected and withdrawn under the batch lock only (one lock). Quarantine and release stay direct (nothing leaves the books). Approval applies the movement then; if it no longer fits, the approve is answered `insufficient_stock` and writes nothing (the request stays pending, nothing about the refusal is stored); the approver may reject it.                                                                                                                                                                                                                                                                                                                                                                | Shrinkage control is the point; bills already refuse a maker releasing their own hold. Seeded: Accounts Manager approves, Purchase Manager requests; owners through `tenant.admin`. A refusal is an answer, never a stored 409 (a replayed approve answers the same 409).                                                                                   |
| C14 | A stock count captures the system quantity of a line when its count is typed (`system_qty`), and posting adjusts each line by `counted − system_qty` on today's stock. A count is `open → submitted → posting → posted`, `submitted → open` (returned with a note), or `cancelled`; posted by an approver who did not submit it. Posting locks the count only (→ `posting`); each line with a variance is its own Inventory stock request (kind `stock_count`, one batch per transaction); the count turns `posted` when every line adjusted, or back to `submitted` with the refused lines and their reasons when any refused. Adjusted lines stand (real movements) and a later post sends only the rest.                                                                                                                                                                                                                                                                      | Goods sold after a line was counted are real movements and must stay; counting mid-day is normal in a small godown. Owner rule: one aggregate per transaction; a 5000-line count never holds its row while queueing behind shipments.                                                                                                                       |
| C15 | Job-work alert: one alert 30 days before `ReturnDueOn` and one on the day it passes, per challan (dedup key per kind and due date), to holders of `purchase.jobwork.read` (and `tenant.admin`); category `purchase_job_work_return_due`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Two alerts a year per challan inform without nagging.                                                                                                                                                                                                                                                                                                       |
| C16 | Lists: 3.1 (plans 5B, 5D) owns L9-L21. This piece ships only the filters its features create, single-valued with 3.1's names: goods in `status` (`pending, received, failed, cancelling, cancelled`), bills `status` (`live, cancelled`), job work `return_due` (`soon, overdue`), stock counts `status`, stock changes `box` and `state`. Each keeps its list's existing order (created, newest first; the queue oldest first).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Two slices building one list twice would collide in the same SQL, indexes and FilterBars; a filter that keeps the order needs no sort framework, and 3.1 widens each to repeated values without breaking the wire.                                                                                                                                          |
| C17 | New movement types: `purchase_reversal`, `customer_return`, `customer_return_quarantine`, `rebatch_out`, `rebatch_in`. A count posts `adjustment` rows whose `source_reference` is the count number (`SC-0003`); an approved request posts its own type (`write_off` or `adjustment`) whose `source_reference` is the request id (requests carry no number).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | The ledger says what happened to the units; the stock summary (wave 4) classifies by type.                                                                                                                                                                                                                                                                  |
| C18 | Permissions: cancel a receipt `purchase.receipts.manage`; cancel a bill `purchase.bills.manage`; correct or re-batch a batch `inventory.stock.manage`; correct a product `inventory.catalog.manage`; a sales return `orders.orders.manage` (as credit notes today); request a write-off, adjustment or count `inventory.stock.manage`; decide them `inventory.stock.approve` (new).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | No new permission where an existing one already names the act.                                                                                                                                                                                                                                                                                              |
| C19 | **One aggregate and one lock per transaction, inside a module too** (owner rule 2026-12-13/15). Cross-aggregate work is a saga driven by events (Pending → done or refused, each step idempotent, compensations that never refuse): receipt cancel (C1), bill cancel (C4), re-batch (C6), count posting (C14). Aggregates and their one lock: a goods receipt (with its delivery keys); a purchase order; the company's packing material (one lock, C3); a supplier's money (P); a customer's money (Orders' P); a batch (with its movements and stock-change requests, C13); a stock count (with its lines). Each saga shows its in-between state to the person (`cancelling`, "Releasing its receipts", "Moving N to B124", `posting`). Inventory's existing pivot unit (one request judging and writing the batches it names, in id order: receive, reserve, ship, return to the maker) is unchanged; the purchase reversal and the customer return use it.                   | Each in-between state is visible and settles by itself; no two writes here can deadlock, because no transaction waits for a second lock.                                                                                                                                                                                                                    |
| C20 | A goods receipt's packing material leaves through two new material movement kinds, `receipt_reversal` (out, at the cancel's material step) and `receipt_reversal_undone` (back, on refusal); neither checks the material is active (a step already taken must complete).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | The material ledger reads what happened, as the stock ledger does.                                                                                                                                                                                                                                                                                          |

## Data (each module owns its own)

**Purchase** (`purchase.*`):

- `goods_receipts`: `status` adds `cancelling | cancelled`; `cancel_reason` (≤ 500), `cancel_requested_at`,
  `cancel_requested_by_membership_id`, `cancel_attempt_id` (uuid, the stock request id of the current attempt),
  `cancel_step` (`materials | stock`), `cancel_materials_out`, `cancel_failure_code` (`''`, `material_used`, or a code
  of the reversal's closed list), `cancel_failure_batch_id`, `cancel_failure_batch_number`, `cancel_failure_short_qty`,
  `cancelled_at`; `released_bill_ids uuid[]` (bills whose cancel already released this receipt's billed quantities).
  A CHECK ties them to the status. A `cancelled` receipt's keys are released (`goods_receipt_keys.released_at`) in
  the receipt's own transaction.
- `material_movements.kind` CHECK adds `receipt_reversal`, `receipt_reversal_undone` (C20). Every material write holds
  the company material lock (C3).
- `batch_aliases` (new): a re-batched target batch → the batch it came from, written from
  `inventory.batch_rebatched.v1`, read when a debit note looks up the supplier's receipt of a batch (C6).
- `alert_emissions.kind` CHECK adds `job_work_return_due`.
- `bills`: `status` `live | cancelled` (new column), `cancel_reason`, `cancelled_at`, `cancelled_by_membership_id`;
  the unique invoice key becomes a partial unique index `WHERE status = 'live'`. Charges and discounts:
  `charges jsonb` (list of `{kind, label, amount_paise, gst_rate_bps|null, cgst, sgst, igst}`), `discount_paise`
  (sum of line discounts), `charges_taxable_paise`, `charges_exempt_paise`, `tcs_paise`; each line in `lines` gains
  `gross_paise`, `trade_discount_bps`, `scheme_discount_paise`, `cash_discount_bps`, `discount_paise`.

**Inventory** (`inventory.*`):

- `batches`: `committed_at timestamptz NULL`, `replaced_by_batch_id uuid NULL`, `rebatch_in_transit jsonb NULL`
  (the re-batch under way: id, target or new batch's printed fields, free and held quantities).
- `stock_movements.type` CHECK adds the five types of C17 (`rebatch_out` / `rebatch_in` carry the bucket, `free` or
  `held_back`). `stock_requests.kind` CHECK adds `purchase_reversal`, `rebatch`, `stock_count`, `customer_return`.
- `stock_change_requests` (new; rows of the batch's aggregate, written under the batch lock): id, tenant, batch,
  product, type (`write_off | adjustment`), direction, quantity, reason, state
  `pending | approved | rejected | withdrawn`, requested by/at, decided by/at, decision reason, movement id (when
  approved). No refusal is stored.
- `stock_counts` (new): id, tenant, number_seq (`SC-0001`), title, scope (category, manufacturer or all), status
  `open | submitted | posting | posted | cancelled`, submitted by/at, posted by/at, `post_attempt_id`,
  `post_requested_at`, returned note, cancel reason; and `stock_count_lines` (count id, line_no, product, batch,
  system_qty, counted_qty, counted by/at, `post_state` `none | pending | adjusted | refused`, post request id, post
  refusal code, adjustment movement id). `document_counters` (tenant, kind, last) for the count number.

**Orders** (`orders.*`):

- `credit_notes`: `invoice_id` becomes nullable with `opening_receivable_id`; a CHECK requires exactly one (a note on
  an opening bill has no invoice: every reader of credit notes, w1-documents' event and print included, must accept a
  null `invoice_id`). The opening's refresh gains the credited term (C12). Each credit
  note line gains `returns` (`[{batch_id, qty, condition}]`) for an invoice line, or, for an opening bill,
  `{product_id, batch_id, qty, condition, unit_taxable_paise, hsn, gst_rate_bps}`.
- `sales_returns` (new, the goods side; id = the credit note id): status `pending | received | refused` (`pending`
  only after a Try again; no row = pending since the note's `issued_at`), the lines as booked (batch, bucket, whether
  rerouted to quarantine), refusal code and batch, `requested_at` (stall and Try again, `messaging.SagaStalled`).

**Notifications** (`notifications.*`): the category CHECK adds `purchase_job_work_return_due`, in a migration of the
notifications schema of its own (one module schema per migration file).

Migration versions are assigned at merge time, monotonic on `main` (program-wide rule); any CHECK that lists values
(movement types, request kinds, material kinds, alert kinds, notification categories) is rewritten from `main`'s
current list at merge time, never from a copy in a plan or an older branch. ADR numbers likewise at merge.

## API (sketch; exact DTOs in the Go plan)

Purchase:

- `POST /v1/purchase/goods-receipts/{id}/cancellations` `{reason}` → 200 the receipt (`status: cancelling`; member
  `cancellation {reason, requested_at, requested_by_name, step, cancelled_at, failure_code, failure_batch_number,
failure_short_qty, stalled}`); 409 `receipt_billed`, `material_used` (early look), `receipt_not_received`,
  `already_cancelled`, `cancel_in_progress`. A materials-only receipt reads `cancelled` once its material step answers.
- `POST /v1/purchase/goods-receipts/{id}/cancellations/retry` → 200 (resend the current step's request, same attempt
  id, while `cancelling`); 409 `not_cancelling`.
- `POST /v1/purchase/bills/{id}/cancellations` `{reason}` → 200 the bill (`status: cancelled`, `cancellation
{reason, cancelled_at, cancelled_by_name, receipts_released}`; `receipts_released: false` until every receipt has
  been released); 409 `bill_has_settlements`, `already_cancelled`.
- `POST /v1/purchase/bills` gains `charges[]`, `tcs_paise`, and per line `trade_discount_bps`,
  `scheme_discount_paise`, `cash_discount_bps`; `422 invoice_total_mismatch` carries `computed` parts.

Inventory:

- `POST /v1/inventory/batches/{id}/corrections` `{reason, batch_number?, expiry_date?, manufacture_date?, mrp_paise?,
manufacturer_name?, manufacturing_licence_number?}` → 200 the batch (`committed`, `replaced_by_batch_id`,
  `rebatch_in_transit`); 409 `batch_committed`, `batch_number_taken`; 422 `nothing_to_correct`.
- `POST /v1/inventory/batches/{id}/rebatches` `{reason, free_qty, held_qty, target: {batch_id} | {new: {...}}}`
  → 200 the source batch with `rebatch_in_transit` set (`replaced_by_batch_id` once landed); 404 for a target of
  another company (before any refusal); 409 `insufficient_free`, `insufficient_quarantined`, `rebatch_in_transit`;
  422 `not_same_product`. Free units into an expired target are not refused: they land held back (C6).
- `POST /v1/inventory/products/{id}/corrections` `{reason, hsn_code?, pack_size?, dosage_form?}` → 200 the product.
  `PATCH /v1/inventory/products/{id}` accepts `own_brand`.
- `POST /v1/inventory/adjustment-requests` → 201 `{id}`; `GET /v1/inventory/adjustment-requests?box=to_decide|mine&state=`
  ; `GET …/{id}`; `POST …/{id}/approve`, `…/reject` `{reason}`, `…/cancel` → 200 (the verbs and boxes of Orders'
  approvals, so the Approvals app reads both the same way; operator scope refused as there); approve answers 403
  `own_request`, 409 `request_not_pending`, 409 `insufficient_stock` (nothing written). The movements route refuses
  `write_off` and `adjustment` with 409 `approval_required`.
- `POST /v1/inventory/stock-counts` → 201 `{id, number}`; `GET /v1/inventory/stock-counts?status=&q=`; `GET …/{id}`
  (`post_progress {adjusted, pending, refused}`, `post_refusals[]`, `stalled` while `posting`);
  `GET …/{id}/lines?show=all|uncounted|variance&q=` (each line's `post_state`); `POST …/{id}/counts`
  `{lines:[{line_no, counted_qty}]}` (≤ 200), `POST …/{id}/lines` `{batch_id}`, `POST …/{id}/submit`, `…/post`
  (approver; → `posting`), `…/post/retry` (resend the pending lines), `…/return` `{note}`, `…/cancel` `{reason}`
  → 200 the count, every one (ADR 0074: the resource as its `GET`). 409 `count_line_posted` for a line an earlier post
  already adjusted.
- (3.1 plan 5B, not here: `GET /v1/inventory/batches` (L10a), `GET /v1/inventory/movements` (L10b), ledger date
  ranges (IN-13).)

Orders:

- `POST /v1/orders/orders/{orderId}/credit-notes` lines gain `returns: [{batch_id, qty, condition}]`, and
  `taxable_value_paise` becomes optional on a line with returns (C11).
- `POST /v1/orders/opening-receivables/{id}/credit-notes` `{reason, lines:[{product_id, batch_id, qty, condition,
unit_taxable_paise}]}` → 201 `{id, number}`.
- `GET /v1/orders/credit-notes/{id}` is **w1-documents'** route (its Go Task 13 owns the route, the DTO and the
  lead-scope probe); this piece adds only the optional `goods` member (`{status, stalled, lines[], refusal_code,
refusal_batch_id}`, omitted on a note without returns). `POST /v1/orders/credit-notes/{id}/retry` is this piece's
  (scope probe first: 404 outside the caller's scope) → 200 the note.
- `GET /v1/orders/opening-receivables/{id}` gains `credit_notes` (id, number, amount, goods status).

## Events (ADR 0082 golden lines; ADR 0083 one per fact)

| Topic                                                                             | Producer  | Consumer                                                          | Fact                                                                      |
| --------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `purchase.goods_receipt_cancel_started.v1`                                        | purchase  | purchase (material step)                                          | A received receipt's cancel began; its packing material is to leave       |
| `purchase.receipt_materials_withdrawn.v1`                                         | purchase  | purchase (receipt)                                                | The receipt's packing material left the material ledger                   |
| `purchase.receipt_materials_withdraw_refused.v1`                                  | purchase  | purchase (receipt)                                                | A material is no longer on hand (`material_used`, short quantity)         |
| `purchase.goods_receipt_cancel_requested.v1`                                      | purchase  | inventory                                                         | The receipt asks its units out of their batches (resent by Try again)     |
| `inventory.purchased_stock_reversed.v1`                                           | inventory | purchase                                                          | The receipt's units left their batches                                    |
| `inventory.purchase_reversal_refused.v1`                                          | inventory | purchase                                                          | Refused `stock_moved` (batch, short quantity) or `batch_not_found`        |
| `purchase.goods_receipt_cancelled.v1`                                             | purchase  | purchase (purchase order step)                                    | The receipt is cancelled (carries its purchase order)                     |
| `purchase.goods_receipt_cancel_failed.v1`                                         | purchase  | purchase (material restore); hook for an alert                    | The cancel was refused; the receipt is received again                     |
| `purchase.bill_cancelled.v1`                                                      | purchase  | purchase (receipt release); registers                             | The bill is cancelled (carries the receipts and quantities to release)    |
| `purchase.goods_receipt_billing_reversed.v1`                                      | purchase  | (none yet)                                                        | One receipt's billed quantities came back from a cancelled bill           |
| `inventory.batch_corrected.v1`                                                    | inventory | 3.1's product facts refresh                                       | Printed fields corrected (fields, reason)                                 |
| `inventory.batch_rebatch_started.v1`                                              | inventory | inventory (land in the target)                                    | Units left the mistyped batch, in transit to the target                   |
| `inventory.batch_rebatched.v1`                                                    | inventory | inventory (finish), purchase (batch alias), 3.1's facts refresh   | Units landed in the corrected batch                                       |
| `inventory.product_corrected.v1`                                                  | inventory | (none yet)                                                        | HSN / pack size / dosage form corrected                                   |
| `orders.sales_return_requested.v1`                                                | orders    | inventory                                                         | A credit note's returned goods are asked into stock (resent by Try again) |
| `inventory.customer_return_received.v1`                                           | inventory | orders                                                            | Returned units booked, per line: batch, bucket, rerouted                  |
| `inventory.customer_return_refused.v1`                                            | inventory | orders                                                            | `batch_not_found` or `batch_mismatch`, naming the batch                   |
| `inventory.adjustment_requested.v1`, `…_approved.v1`, `…_rejected.v1`             | inventory | notifications (requested → approvers' inbox; decided → requester) | Approval lifecycle                                                        |
| `inventory.stock_count_adjust_requested.v1`                                       | inventory | inventory (one batch each)                                        | One count line's adjustment is asked (resent by Try again)                |
| `inventory.stock_count_line_adjusted.v1`, `inventory.stock_count_line_refused.v1` | inventory | inventory (the count)                                             | One line adjusted, or refused `insufficient_stock` / `batch_not_found`    |
| `inventory.stock_count_posted.v1`                                                 | inventory | (none yet)                                                        | Every line of a count is adjusted                                         |
| `purchase.job_work_return_due.v1`                                                 | purchase  | notifications                                                     | A challan's inputs are due back within 30 days, or overdue                |

Consumed, not produced here: `inventory.order_stock_reserved.v1` (owned by sales-rules Go Task 8: product, batch, qty,
batch_number, expiry_month, manufactured_on, mrp_paise, reservation_request_id), through 1.8's invoice line batches,
for the return caps (C11).

## Screens

**Purchase › Goods in › a receipt.** `ActionFooter`: "Cancel receipt" (`ReasonAction`), shown to `purchase.receipts.manage`
while `received` and nothing billed. Cancelling shows the `SettlingTray` by step ("Taking the packing material back
out…", then "Taking the stock back out…"; stalled → Try again). A refusal shows a tray with what Go stored: `stock_moved`
"{short_qty} units of batch {batch} were sold or held; return them on a debit note instead"; `batch_not_found` "Batch
{batch} is no longer in stock records"; `material_used` "Some packing material it brought has been used". Cancelled:
`StatusPill` neutral "Cancelled", reason, who and when; lines struck through.

**Purchase › Bills › a bill.** "Cancel bill" (`ReasonAction`) while live with nothing paid or debited; otherwise the
footer explains "Undo its payments and credits first" with links to them. Cancelled bills read "Cancelled" in the list
and detail, money struck through, never counted in totals; until its receipts are released the detail reads
"Releasing its receipts" (`SettlingTray`, refetches until `receipts_released`). **Enter bill sheet:** each line gains
Disc %, Scheme ₹, CD % columns (`LineItemsEditor`), a Charges block (kind, amount, GST slab or Exempt), TCS ₹; the summary
shows gross, discounts, taxable, charges, GST (once Go answered), TCS, round-off and the supplier's total. A mismatch
shows Go's parts, round-off included.

**Stock › a medicine › batches.** Batch row menu: "Correct printed details" (uncommitted) or "Move stock to the right
batch" (committed) and "Fill missing" (existing). Correct: `FormSheet` with the current values prefilled, reason
required. Move: target picker (an existing batch of the medicine or "New batch" with printed fields), free and held-back
quantities, reason. While in transit the old batch reads "Moving {n} to {batch}" (settling; it refetches until landed);
then "Replaced by B124"; a note says when free units landed held back because the target is past its expiry.
**A medicine:** "Correct HSN, pack or form" (`FormSheet`, reason required) beside Edit; "Own brand" switch in Edit.

**Orders › an order › Credit note sheet** becomes "Credit note or return": per invoice line, the batches it shipped,
packs returned per batch and their condition (Saleable, Expired, Damaged); the value prefills from packs (C11). The
returns part is a new component in its own file (orders is a pending-rebuild feature: the sheet only mounts it). The
order's credit notes list shows each note's goods: "Back in stock", "Held back for the maker", "Taking in…" (settling,
Try again), "Not taken in: batch not found". **Payments › an opening bill:** "Record a return" opens the opening-mode
sheet (its own component: medicine, batch, packs, condition, value per pack) and the bill's credit notes.

**Stock › Counts** (new view): list (filter status, search number or title; newest first), "New count" (title, scope);
a count: header with progress (counted / lines, variance value), lines `DataTable` with filters
(all / not counted / with variance), search by medicine or batch, counted quantity typed in an `EditableCell` (saved in
batches of 200), "Add a batch", footer actions "Submit for posting" / "Post adjustments" (approver) / "Send back" /
"Cancel count". While `posting`: `SettlingTray` "Posting {adjusted} of {total} adjustments…" (stalled → Try again).
Back from a post with refusals: a tray listing the refused lines ("Batch B123: only 4 left to take off; recount or send
back"); adjusted lines read "Posted" and are no longer editable. Phone: one line per row with a number field.

**Approvals › Stock changes** (new kind `stock-changes`, titled "Stock write-off" / "Stock adjustment" so it never reads
as the receivable "Write-offs" beside it): queue and mine boxes, each request (batch, medicine, write-off or adjust
up/down, quantity, value at cost, reason, who), Approve / Reject (reason). This kind hides the requester and date
toolbar (Go serves `box` and `state` only). **Stock › a batch › Move stock**: Write off and Adjust now say "Ask for
approval" and create a request; Hold back and Release stay direct.

**Stock › Batches** and **Stock › Movements** (the registers, L10) are 3.1's (plan 5B).

**Notifications:** category "Job work due back" with a link to the challan.

### Filters this piece ships

Single-valued, each keeping its list's existing order; 3.1 widens the same names to repeated values.

| List (route)                    | Filter (query key: values)                                                                                                                        | Search                        |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Goods in (L13)                  | `status`: `pending, received, failed, cancelling, cancelled` (beside `to_bill`, `supplier_id`; `to_bill` with any status but `received` is empty) | number, supplier (existing)   |
| Bills (L14)                     | `status`: `live, cancelled` (beside `supplier_id`)                                                                                                | number, supplier (existing)   |
| Job work (L21)                  | `return_due`: `soon` (due within 30 days), `overdue` (beside `open`, `job_worker_id`)                                                             | number, worker (existing)     |
| Stock › Counts (new)            | `status`: `open, submitted, posting, posted, cancelled`                                                                                           | number (`SC-…`), title prefix |
| Approvals › Stock changes (new) | `box`: `to_decide, mine`; `state`: `pending, approved, rejected, withdrawn`                                                                       | —                             |

Every list: `EmptyState` (no rows vs nothing matches), `LoadingState`, error with retry, phone layout (`ListRow`);
export via `ExportAction` once 1.15 ships.

### Handed to 3.1 (by plan; the controller forwards)

Go, plan 5 (`2026-12-17-w3-lists-daily-5*`):

- **D2** (goods in, L13): widen `status` to repeated values (`status[]`, the five values above) across every sort
  twin; keep T16's indexes `(tenant_id, status, created_at DESC, id DESC)` and
  `(tenant_id, supplier_id, status, created_at DESC, id DESC)`; `to_bill=true` with a non-`received` status stays empty.
- **D3** (bills, L14): add `status[]` (`live, cancelled`); cancelled bills count in no amount-range total; the invoice
  number search reads `invoice_key` (there is no `supplier_invoice_key` column).
- **D6** (debit notes, L17): add `reason[]` (`expired, damaged, short, rate_difference`) and "supplier credit note
  received" beside `statuses[]`.
- **D8** (job work, L21): drop `return_overdue`; widen T16's `return_due` (`soon, overdue`) and add the `return_due`
  sort (`return_due:asc`). One wire name only.
- **B1** (`product_stock_facts`): also subscribe to `inventory.batch_corrected.v1` (an expiry correction moves
  `nearest_expiry` with no movement) and `inventory.batch_rebatched.v1`.
- **B2** (medicines, L9): nothing to add (`own_brand`, `quarantined`, `out_of_stock` already there; own brand is now
  editable).
- **B4** (batch register, L10a): add `replaced` (`replaced_by_batch_id IS NOT NULL`); B4 is this piece's producer of
  `GET /v1/inventory/batches` (N10: the controller picks one producer against w1-registers-exports).
- **B5** (movement register, L10b): `types[]` accepts `purchase_reversal`, `customer_return`,
  `customer_return_quarantine`, `rebatch_out`, `rebatch_in`, validated against the CHECK list after T10.
- Counts (created, number) and stock changes (requested; the queue oldest first) sorts: add rows to plan 5 or record
  them as later; this piece ships them unsorted beyond their keyset.

Web, plan 6:

- **Task 9** (purchase filters into `list-configs.ts`): carry this piece's `status` filters on goods in and bills and
  `return_due` on job work, under these names.
- **Task 7** (`features/inventory/views.ts`): merges with this piece's Counts view (W10); mechanical.
- **Task 4** (Approvals requester and date toolbar): hidden for the `stock-changes` kind unless Go T13 gains those
  params.

### Handed to w1-registers-exports (the controller forwards)

- Purchase register (Task 17): predicate `status = 'live'` (the bills column is `status`, values `live | cancelled`;
  there is no `state`); taxable header charges (`charges jsonb`, each at its own GST slab) join the per-rate rows;
  exempt charges as exempt (rate 0); TCS as its own column, outside ITC (D13).
- GSTR-1 HSN summary: the returned quantity of a credit note is `lines[].returns[].qty` once Go T9 lands (N15).
- GSTR-1 CDNR / CDNUR: a credit note on an opening bill has `invoice_id` null and `opening_receivable_id` set; report
  it against the opening's number and bill date.
- `GET /v1/inventory/batches`: one producer (N10); this piece hands L10a to 3.1 B4.

## Dependencies on other slices

- **0.1 / 0.2** (apply credit plans 2 and 3): the customer money lock P, `mintCreditNoteInTx`, the opening refresh.
  Plan 2 must be on `main` before Go T2 (its `stock_requests.kind` list) and T9. Plan 3 has no rule for a credit note on
  an opening bill: this piece defines it (C12) and owns it in `RefreshOpeningReceivable`.
- **1.8** (invoice snapshot): each invoice line's shipped batches and quantities, recorded from
  `inventory.order_stock_reserved.v1`, whose one producer is sales-rules Go Task 8; the return caps read them.
- **1.9 / w1-documents**: the goods ride `orders.sales_return_requested.v1` (C10), independent of
  `orders.credit_note_issued.v1`. But 1.20 depends on 1.9 for `GET /v1/orders/credit-notes/{id}`: documents Go Task 13
  owns that route, DTO and scope probe; Go T11 adds `goods` after it. Documents is told: a credit note may have no
  invoice (opening bills; `invoice_id` null, `opening_receivable_id` set): `CreditNoteIssuedV1.invoice_id` `omitzero`
  with an optional `opening_receivable_id` from its first release; the print reads "Against bill {opening number}
  dated {bill date}"; its ledger projector posts opening notes.
- **Sales rules**: Go Task 8 owns `inventory.order_stock_reserved.v1` (payload above) and must keep calling
  `ApplyMovement` on reservation (the batch's `committed_at` hook, C5). It and T2/T10/T14 all edit `stockrequest.go`.
- **1.13 / 1.15** (report contract, exporter, `ExportAction`): the lists' export.
- **1.14 / 1.19** (registers): the hand-over above.
- **3.1** (list framework, plans 5 and 6): every sort, range, multi-value filter and register; the hand-over above.
- **D7** (single site): no location anywhere here.

## Left to the builder

Exact copy beyond the strings the web plan pins; the reason dialogs' examples; the variance colour (red only for a loss,
design rule).

## Pre-flight amendments (2026-12-17)

From `D:/tmp/product-audit/preflight-w1-purchase-stock.md` (F1-F18, N1-N15) and the controller's pinned rulings.

- Applied: F1 (C1, C3, C19: receipt cancel saga, materials then Inventory then purchase order, the company material
  lock), F2 (C4: money lock then the bill only; receipts by event), F3 (C13: requests in the batch aggregate; a refusal
  answered, never stored), F4 (C14: `posting`; one Inventory `stock_count` request per batch line; posted when all
  adjust, back with reasons when any refuse), F5 and F13 (Data: versions and CHECK lists at merge), F6 and F10 (API,
  Dependencies), F7 and F8 (C6: three one-batch transactions, visible in-transit state, no release of held units,
  purchase batch aliases), F9 (C12), F11 (C15), F12 (Screens copy from stored `short_qty`), F14 and F15 (the two
  hand-over lists), F16 (Events, Dependencies), F17 (filters table), F18 (Data, Notifications); N1-N9, N13-N15.
- Countered: none.
- Changed by the pinned F4 against the scan's proposal: the scan kept one multi-batch Inventory transaction for a count;
  the controller pinned one request per batch, so a count is no longer all-or-nothing (adjusted lines stand; a later
  post sends only the rest; refusal `count_line_posted` for a line already adjusted).
- Recorded, not changed: the purchase reversal (Go T2) and the customer return (Go T10) keep Inventory's existing pivot
  unit (several batches of one request, in id order, in one transaction), as receive, reserve, ship and return to the
  maker do today; making that literally one batch per transaction is an Inventory-wide owner decision. N10 (two
  producers of `GET /v1/inventory/batches`), N11 (apply-credit plan 2's migration versions), N12 (mechanical merges,
  listed in the Go plan).

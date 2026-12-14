# Apply credit: bill-wise settlement for customers and suppliers

Status: approved by the owner (2026-12-14); builder check done. Covers leadkart-go (orders, purchase) and leadkart-web (payments, purchase).

## Intent

A company's money with a party is kept **bill by bill**, the way Indian accountants work in Tally and Marg: every bill stays open until money, a credit note or an advance is **set against it**. Money that names no bill stays **on account** until someone applies it. Today:

- Customers: a receipt pays exactly one order or opening bill; there is no customer on-account receipt and no advance. Imported customer credits (on-account entries, negative opening bills and differences) cover opening bills only through `orders.opening_cover()`, a read-side oldest-first walk that records nothing and never reaches a LeadKart invoice.
- Suppliers: a payment is set against bills at entry ("Agst Ref") and its remainder kept on account; `POST /purchase/payments/{id}/allocations` applies that remainder later, with a "Settle oldest first" prefill. But imported supplier credits and debit notes with no bill can never be applied, an application cannot be undone, and the web sends an opening bill's id as `bill_id` (an imported opening bill cannot be paid from the payment form).

Nemo goes live with 612 customer and 327 supplier on-account entries from MARG. Before it invoices in LeadKart, both sides need one audited way to set any credit against any open bill.

## Owner decisions (2026-12-14)

1. **Approach 3:** an explicit "Apply credit" entry, saved and audited, undone only by a reversing entry, with a one-click **"Apply oldest first"** prefill the person confirms. It replaces `opening_cover()`: one source of truth for what is settled.
2. **A prefill on the receipt screen** too: recording customer money shows the customer's open bills with "Settle oldest first", the rest kept on account (as supplier payments already do).
3. **Customer advances and on-account receipts are in this piece.**
4. **Automatic matching** (QuickBooks' "automatically apply credits") is a later, opt-in company setting; not in this piece.

Standing rules that bind it: never delete business records (reverse instead); every write audited (ADR 0087); Go is the API source of truth; pre-launch, so no backfill or compat shim; event-driven, no cross-module transaction (ADR 0086); reuse first on the web (the second occurrence is a shared piece).

## Goals

- Any credit of a party can be set against any of that party's open bills, in one audited write, by amount per bill.
- What is owed per bill, per party, in ageing, on Home and in the due alerts reads **stored** settlement, never a virtual walk.
- A customer's money can be recorded with or without bills; what names no bill is an advance kept on account.
- Every application can be undone by a reversing application; the original stays visible.
- Customers and suppliers behave the same and share the web pieces.

## Non-goals

- Automatic matching without a person (later, opt-in).
- Cheques: the cheque register keeps its own order allocation and clearance; a cleared cheque's leftover going on account is a follow-up.
- Printing a GST receipt or refund voucher (Rules 50, 51) is a follow-up; this piece numbers receipts and refunds so the vouchers can come later. (Refunding an advance moved into this piece, 2026-12-15: it is one of the choices when an order with money is cancelled.)
- GST on advances: goods only (pharma), no tax on an advance (Notification 66/2017-CT).
- Writing off a small leftover credit.

## Anti-goals

- A balance that changes because another bill arrived (the read-side walk this replaces).
- A match nobody can see, attribute or undo.
- Two ways to record a customer's money for an invoice.

## Approaches considered

1. Read-side oldest-first everywhere (extend `opening_cover`): no clicks, but nothing saved, nothing undoable, balances shift; rejected.
2. An explicit apply entry, bills picked by hand: correct, slow on a party with many bills.
3. **Chosen:** 2 plus an oldest-first prefill the person confirms, on the apply sheet and on the receipt screen; replaces `opening_cover`.
4. Apply automatically on entry: later, as an opt-in setting on top of 3.
5. Running balance per party, no bills (Marg ledger style): loses ageing and alerts; rejected.
6. Credits as negative bills: every total special-cases them; rejected.
7. Status quo (match only at payment time): credits stay stuck; rejected.

## Design

### Terms

- **Credit (source):** what a party has paid or been credited beyond its bills. Customers: a receipt's on-account amount; an imported negative opening entry (on account, negative bill or difference) still standing; an invoice with negative outstanding (paid twice, or a credit note after payment). Suppliers: a payment's on-account amount; an imported negative opening payable still standing; an issued debit note with no bill.
- **Open bill (target):** customers: an invoice or an imported opening bill with outstanding > 0. Suppliers: a bill (not `needs_review`) or an imported opening bill with outstanding > 0.
- **Application:** amount set from one source against one target. **Reversal:** an application that undoes one earlier application in full.

### Data (each module owns its own; same shape)

`orders.credit_applications` and `purchase.credit_applications`, append-only (no UPDATE, no DELETE for the app role, as `orders.opening_receivables`):

| column                       |                                                                                                                                               |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `tenant_id`            | UUIDv7; PK `(tenant_id, id)`                                                                                                                  |
| `party_id`                   | customer lead / supplier                                                                                                                      |
| `source_kind`, `source_id`   | orders: `receipt` \| `opening` \| `invoice`; purchase: `payment` \| `opening` \| `debit_note`                                                 |
| `target_kind`, `target_id`   | orders: `invoice` \| `opening`; purchase: `bill` \| `opening`                                                                                 |
| `amount_paise`               | `> 0`                                                                                                                                         |
| `reverses_id`                | NULL, or the application this one undoes (same source, target, amount); unique, so one reversal per application; a reversal is never reversed |
| `applied_on`                 | the accounting date (defaults today; not before either document's date)                                                                       |
| `created_at`, author columns | `created_by_membership_id` / `operator_person_id`, `num_nonnulls = 1`, as the openings                                                        |

An application's net effect is `+amount`, a reversal's `-amount`. Same party on both sides; a source never applies to itself.

**Customers: `orders.receipts`** (new): `id, tenant_id, number` (company series `RCT-0001`, as `PAY-0001`), `customer_lead_id, amount_paise > 0, method` (the non-cheque methods; a cheque still goes to the register), `reference` (unique per company when not empty, as today), `received_on, notes, on_account_paise` (stored, `0..amount`, moved under the receipt's row lock), `version`, author columns. A receipt's bills at entry are applications from it, written in the same transaction.

**Retired:** recording a `full` payment straight against an order or an opening bill (`POST /orders/orders/{id}/payments` with kind `full`, `POST /orders/opening-receivables/{id}/payments`). Money for an invoice is a receipt with one application (anti-goal 3). Refunds and cheque returns stay `orders.payments` kinds; cheque clearance is unchanged.

**Tokens become receipts** (my call: one way to record customer money, Tally's "Advance" against an order). A token is a receipt **earmarked** to its order (`order_id` on the receipt, nullable). The order and the customer's money are separate aggregates that meet only by events (owner, 2026-12-15: one aggregate per transaction, events between them even inside a module), a saga with a visible Pending state:

- Recording a token saves the receipt with its earmark `pending`. The order reacts: `quotation_approved` → `token_paid`, and the earmark turns `held`. If the order refuses (cancelled meanwhile, a token already recorded), the earmark turns `released` with the reason, and the money stays on account as an advance; the receipt shows why.
- When the order's invoice is issued, the money side reacts and applies the held amount, up to what the invoice still owes, authored by whoever issued the invoice (the person chose the order when they took the money, so this is not silent matching). For the second or so in between, the invoice shows its full amount and the order "token being applied".
- `payments.kind = token` and `POST .../token-payment` retire.

**Correcting a receipt** (my call; SAP and ADR 0086 practice: reverse and re-post, never edit or delete). A receipt or supplier payment can be **cancelled** with a reason: in one transaction every live application from it is reversed and it is marked `cancelled` (kept with its number, shown struck through, its money no longer counted). No field edits: a wrong receipt is cancelled and a new one recorded. Endpoints `POST /v1/orders/receipts/{id}/cancellations` and `POST /v1/purchase/payments/{id}/cancellations` `{reason, …the choice below}`; events `orders.receipt_cancelled.v1`, `purchase.payment_cancelled.v1`; refusal `already_cancelled`.

**Cancelling with money on it: one step, the person decides** (owner, 2026-12-15; the pattern of Shopify's cancel dialog and Zoho Books' customer advances: the person picks what happens to the money and the order, nothing is decided silently). Each choice is a required field of the write; Go never picks a default. A company setting that prefills (or skips) the step is a later piece.

| The person cancels                                                    | They choose (one step, with a reason)                                                                                                                                              |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An order that has a token or other money on it                        | **Money:** keep it as an advance for the customer (credit to apply), or refund it now (method, reference, date). Reserved stock is always released (a cancelled order holds none). |
| A token receipt (wrong entry, money not received), order `token_paid` | **Order:** back to `quotation_approved`, or cancel the order too.                                                                                                                  |
| A token receipt, order `confirmed` or `packed` (no invoice yet)       | **Order:** keep it confirmed without a token; back to `quotation_approved` (its reserved stock is released); or cancel the order too.                                              |
| A token receipt whose order is invoiced                               | No order choice: the token's application is reversed and the invoice owes it again (the screen says so).                                                                           |

Moving an order back or cancelling it is the order's own step, started by the receipt's event and shown Pending until stock confirms the release (ADR 0086 saga). A refund of an advance is a numbered refund of the receipt's money on account (`on_account_paise` falls by it), event `orders.advance_refunded.v1`; it is capped at the money still on account.

**Refunds** (my call): a refund on an order is capped at that invoice's credit not yet applied (its negative outstanding; an order never invoiced: its money paid), checked under the customer's money lock together with applications, so one credit is never both refunded and applied. An advance (a receipt's money on account) is refunded as a numbered refund (`RFD-0001`), undone only by a reversing refund. Cancelling an order refuses while cheques allocated to it are still in hand or deposited: the person hands them back or re-allocates them first, so no money arrives on a cancelled order unasked.

**Suppliers:** `supplier_payments.allocations` (jsonb) is replaced by applications with `source_kind = payment` (the payment's bills at entry and every later apply). `on_account_paise` stays stored on the payment. A debit note with no bill gains a stored `unapplied_paise` the same way. Pre-launch: the jsonb column is dropped, dev data re-imported; no backfill.

### Outstanding

- `orders.receivables` gains `applied_in_paise` (credit set against the document) and `applied_out_paise` (the document's own credit used, for a negative opening or an overpaid invoice); `outstanding = billed - received - credited - written_off + charges - applied_in + applied_out`, the projection's adds-up check widened to match; the refresh SQL sums net applications.
- `orders.opening_cover()` is dropped and every reader (receivables list, due alerts scan, Home totals and overdue, customer accounts, exposure, opening balance, completeness) reads the stored outstanding.
- **Credit gate and exposure** (my call; Tally and SAP check a credit limit against the party's net balance): `CustomerExposure` and the order-confirm gate count outstanding **net of the credit to apply**, and the overdue hold counts overdue bills less the credit to apply, so an unapplied advance never holds a customer; the hold's message names the credit to apply. Ageing, Home and the due alerts stay bill-wise (gross), as Tally's outstanding reports.
- A party's **credit to apply** = unapplied receipt money + |negative outstanding| of its openings and invoices (customers); payment on-account + negative opening payables + unapplied bill-less debit notes (suppliers: `supplier_on_account_paise()` rewritten over applications).
- Purchase keeps its stored mutable columns (`bills.paid_paise / debited_paise / outstanding_paise`, `opening_payables.paid_paise / outstanding_paise`), moved by the domain under row lock; an application from a debit note counts as debited, from a payment or opening credit as paid.

### Writes (Go)

Both modules, same contract:

- `POST /v1/orders/receipts` `{customer_lead_id, amount_paise, method, reference?, received_on, notes?, applications: [{target_kind, target_id, amount_paise}]}` → `201 {id}`. Sum of applications ≤ amount; the rest is on account.
- `POST /v1/orders/credit-applications` and `POST /v1/purchase/credit-applications` `{party_id, source_kind, source_id, applied_on?, applications: [{target_kind, target_id, amount_paise}]}` → `200` the source as its `GET` (ADR 0074). Replaces `POST /purchase/payments/{id}/allocations`.
- `POST /v1/{orders|purchase}/credit-applications/{id}/reversals` `{reason}` → `200` the source.
- `POST /v1/purchase/payments` takes the same `applications` shape (`target_kind`, `target_id`) instead of `bill_id | opening_payable_id`.
- Reads: `GET .../credit-applications?party_id=&source_id=&target_id=` (keyset, newest first); the party's credits to apply (`GET /v1/orders/customers/{id}/credits`, `GET /v1/purchase/suppliers/{id}/credits`); receipts list and detail.

One write = one tenant transaction in one module, changing **one aggregate under one lock** (owner, 2026-12-15): a party's money (its receipts or payments, applications and bill balances) is one aggregate, serialised by the party's lock (`orders` already has the customer's; purchase gains the supplier's), so a money write takes exactly that lock and cannot deadlock. An order's lifecycle is its own aggregate under the order row's lock; order and money meet only by events (outbox), as above. Each module's schema is treated as a separate database: no cross-schema read or write. Refusals (RFC 9457, per-field where it is one line): `exceeds_credit`, `exceeds_outstanding`, `not_same_party`, `target_not_open` (incl. `bill_needs_review`), `source_not_credit`, `already_reversed`, `reversal_not_reversible`, `applied_before_document`. Idempotent on `X-Command-Id`. Permissions: `orders.payments.record` / `purchase.payments.record` for receipts, applications and reversals; reads under the existing read permissions. Each write is audited at the edge (ADR 0087) and publishes one event per fact (ADR 0083): `orders.receipt_recorded.v1`, `orders.credit_applied.v1`, `orders.credit_application_reversed.v1`, `purchase.credit_applied.v1`, `purchase.credit_application_reversed.v1` (`purchase.advance_applied.v1` retired by the ADR 0082 process). No cross-module step: a module's credits apply only to its own bills.

### Oldest first

One rule, both sides, prefill only: open bills by `due_on`, then bill date, then id; each takes `min(left, outstanding)`; the rest stays on account. The web computes it (the person sees and edits the amounts before saving); Go validates the result, never chooses.

### Web

- **Shared pieces** (reuse rule: the second occurrence): one `settleOldestFirst` (replaces purchase `allocateOldestFirst` and payments `fifoAllocate`); one **`ApplyCreditSheet`** (source summary, the party's open bills with an amount each, "Apply oldest first", "Kept on account" line, one primary "Apply"), and one **`CreditApplications`** list (on a bill, an opening bill, a receipt, a payment, a debit note: what was set against what, by whom, when; "Undo" opens a confirm with a reason). They replace `PaymentAllocations` and `AllocateOnAccountSheet` in purchase and serve payments.
- **Customers (payments app):** "Record receipt" (customer, amount, method, reference, date, then the open bills with "Settle oldest first" and the kept-on-account line) from the customer, the due list and an order's detail (prefilled with that invoice). The customer's detail shows **Credit to apply ₹X** with "Apply credit". The opening detail's on-account entry gains "Apply credit" where it now hides "Record payment". A receipts view joins the payments app (`SectionNav`).
- **Suppliers (purchase app):** the payment form and the apply sheet move to the shared pieces; opening bills and debit notes become sources and targets; the supplier detail shows **Credit to apply**.
- **To-fix note:** a party with credit to apply and an overdue bill shows a note on its detail and in the due lists ("₹X credit not applied"), so the company's staff settle their own data.
- Fit, tokens, a11y, styleguide entries and live tests per CLAUDE.md; the live suite records a receipt with and without bills, applies an opening credit oldest first and undoes one application.

## Cut-over of imported credits

Dropping `opening_cover()` makes every imported customer credit unapplied until someone applies it (supplier credits are applied nowhere today either). With the net credit gate no customer is held for it, but Home overdue, ageing and the due alerts show the covered opening bills as owed until applied.

**Owner decision (2026-12-14): a one-time "Apply oldest first for every party" on the import result page**, customers and suppliers alike. MARG's data stays as MARG recorded it; a person confirms the matches once.

- Where: the open-bills import result (payments app, `payments/import/open-bills`) and the opening-payables import result (purchase app), once the import is committed.
- Preview: Go proposes, per party, the imported credits of that import set oldest first against that import's opening bills of the same party (the oldest-first rule below); `GET /v1/{orders|purchase}/imports/{import_id}/credit-application-proposals` answers the totals (parties, credits, bills settled, amount, credit left on account) and the per-party lines, with a fingerprint of the state it read.
- Commit: `POST /v1/{orders|purchase}/imports/{import_id}/credit-applications` `{fingerprint}` writes them as ordinary applications authored by the confirmer, one transaction per party (a party whose bills or credits moved since the preview is skipped and listed, never half-applied); idempotent on `X-Command-Id`; refused once every credit of the import is applied (`nothing_to_apply`).
- Each party's result is undone per application like any other; the action stays offered while the import has unapplied credits.
- Go and the web each implement the one oldest-first rule; a shared table of cases (in the Go repo's testdata, read by both test suites) keeps them equal.

## Left to the builder

Exact migration split and names; refresh SQL shape (stored sums under the existing row locks); keyset and index choices under the plan-gate canon (realistic tails, `RequireProbes`, `GiveBack`); event payload fields; web component placement under the arch rules; copy within the voice guide.

## Calls made in writing this (owner may overrule)

- Tokens become receipts earmarked to their order, applied to its invoice on issue.
- A receipt or supplier payment is corrected by cancelling it (its applications reversed, kept with its number), never by editing.
- The credit gate and the overdue hold count outstanding net of the credit to apply; ageing, Home and alerts stay bill-wise.
- A refund is capped at the invoice's credit not yet applied (an order never invoiced: its money paid).
- Superseded 2026-12-15 by the owner: cancelling a token or an order with money asks the person what to do (table above); and each money write takes one party lock, with order and money meeting by events. Plan 1 (purchase, merged) moves to the one supplier lock in a follow-up.
- The "full" payment endpoints and the purchase `/allocations` route retire (pre-launch, no shim).

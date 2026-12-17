# Wave 1 sales rules: credit sales, live switches, short stock, e-way bill, manual IRN, schemes

Status: draft for the controller (2026-12-17). Covers roadmap wave 1 features **1.2, 1.3, 1.4, 1.21, 1.22, 1.23**
(`2026-12-17-product-roadmap.md` §3) under owner decisions D4, D6, D10 (§2, §6). Repos: leadkart-go (orders, inventory,
dispatch, common/commercepolicy, identity permissions) and leadkart-web (orders, dispatch, company-settings).
Plans: `../plans/2026-12-17-w1-sales-rules-go.md`, `../plans/2026-12-17-w1-sales-rules-web.md`.

**Builds on apply credit plan 2** (`2026-12-14-apply-credit-2-go-orders.md`, branch `feat/apply-credit-orders`, in
flight): tokens are receipts earmarked to their order (`pending → held → applied | released`), the order's token ref
(`token_receipt_id` / `token_payment_id`), one customer money lock P, `orders.invoice_issued.v1`, the order's
`reservation_request_id` / `stock_release_request_id`, Inventory's `order_reservation` / `order_release` decision rows,
`query.ChequesInHandForOrder`, the net credit gate. **That plan merges first; nothing here starts before it.** The web
half builds on apply credit plan 4 (`RecordReceiptSheet` with an order earmark). The invoice number fix (1.1) is
assumed landed (serial ≤ 16 chars, FY from the IST business day, `doc.*_prefix` read).

## Intent

Five switches on the Business rules page are promises Go does not keep, and three daily paths are wrong or missing:

- **Credit sales (S01, SQ1).** Every order must take a token before it confirms, so a 30-60 day credit sale needs fake
  money. `payment.advance_mode` (none / any amount / percent / fixed) and `payment.dispatch_gate` are stored, never read.
- **Dead switches (SQ2).** 17 keys are saved and read by nothing. Hiding them by hand in the web (`NOT_READ_YET`) drifts
  the moment Go starts or stops reading one.
- **Short stock (S12, SQ5).** A confirmed order Inventory could not reserve still packs and invoices (burning a gapless
  number) and fails only at dispatch; nothing consumes `inventory.stock_reservation_failed.v1`; the web shows no stock
  state.
- **E-way bill (S07).** Goods over ₹50,000 leave with no EWB recorded and no gate; `eway.enforcement` is unread.
- **E-invoice (S08).** Above ₹5 cr turnover an invoice without IRN is not a valid invoice; `einvoice.mode` is unread.
- **Schemes (S06).** "10 + 1 free" is standard PCD selling; `pricing.scheme_enabled` / `scheme_valuation` are unread and
  free units are neither reserved nor shown.

## Scope

1. **1.2** Advance mode read at confirm; an order confirms straight from `quotation_approved` when no advance is due,
   under the (net) credit gate; a short advance refused at the token; a waiver by `orders.credit.override` with a reason;
   `payment.dispatch_gate` and `payment.cheque_in_hand_meets_gate` judged when the goods are asked to leave; the web
   journey has no token step when no advance is due.
2. **1.3** Go owns "is this switch live": each setting's option metadata says `in_use`; an architecture test proves
   every in-use key is read outside the policy modules and every unused one is read nowhere; the web hides
   `in_use: false` and its hand list goes. Each feature below flips its keys in the commit that wires the read.
3. **1.4** Inventory decides each reservation request once (held or short, with the shortfall and any batch gap) and
   answers both by event; the order records its stock state; pack and invoice refuse unless stock is held; a person can
   ask again after restocking; the order list filters short orders.
4. **1.21** E-way bill details on the consignment note; Dispatch learns the invoice's e-way value by event and gates
   the dispatch press over ₹50,000 by `eway.enforcement` (warn: dispatch and flag; block: refuse).
5. **1.22** (only when `einvoice.mode = manual_irn`; D6 default off) IRN, ack number and time, signed QR recorded on
   an invoice or credit note, checked against the QR's own payload; a B2B invoice without IRN cannot be dispatched; an
   IRN-pending worklist; the IRP INV-01 JSON to upload by hand.
6. **1.23** A scheme master (buy x get y free, per product, company-wide or for named customers, dated window,
   active / inactive); quotation lines pick a scheme and Go computes the free units; free units are reserved, shipped
   and shown on the order and invoice at zero value; `scheme_valuation` sets how the invoice presents them.

## Non-goals

- The 3 payment keys to re-decide after apply credit (`part_payments`, `overpayment`, `completion_rule`), the 4
  `fulfilment.*` keys (partial dispatch, S17, P1) and `tax.credit_note_split`: stay `in_use: false`.
- Automatic re-reservation when goods arrive, backorders, partial dispatch (S17).
- A per-customer advance override (customer accounts keep limit, terms and hold; P1 if the first company asks).
- E-invoice and e-way **API** integration (GSP/IRP/NIC, S32), IRN cancellation within 24 h, EWB Part B updates by API.
- E-way bills for job-work challans and returns (PI-16).
- Buy-A-get-B-free schemes, slab schemes, ad-hoc free quantity without a scheme, a scheme report (4.5).
- Printing: the document engine (1.10/1.11) prints what this slice stores (EWB number, IRN and QR, free quantity).
- Sorting framework (3.1): lists here keep `created_at DESC, id DESC` and name the sorts they need.

## Decisions that apply

- **D4 (owner approved):** advance mode per company, default **none**; the credit-limit and overdue gates, net of the
  credit to apply (apply credit T12), protect the money.
- **D10 (approved):** wire in wave 1 `payment.advance_mode`, `payment.advance_value`, `payment.dispatch_gate`,
  `eway.enforcement`, `einvoice.mode`, `pricing.scheme_enabled`, `pricing.scheme_valuation` (+ the two `doc.*_prefix`
  keys in 1.1); the rest stay hidden.
- **D6 (waits on the company):** e-invoice built, default **off**.
- Standing rules: Go is the API truth; one aggregate per transaction, modules meet by events (ADR 0086); every write
  audited at the edge (ADR 0087); never delete business records (ADR 0071, 0073); writes answer per ADR 0074; one event
  per fact (ADR 0083), optional new fields only on released topics (ADR 0082); pre-launch, no backfill or shim.

## Data model (Go)

**commercepolicy** (`internal/common/commercepolicy`): `Setting.InUse` (registry), `SettingInfo.InUse` (`in_use` on the
wire). Defaults change: `payment.advance_mode` `any_amount` → **`none`**; `credit.enabled` `false` → **`true`** (limit 0
means no limit, so a new company holds only on overdue bills); `pricing.scheme_enabled` `true` → **`false`**. New pure
helper `AdvanceRequiredPaise(Payment, grandTotalPaise) int64`: none 0; any_amount 1 (any positive token); percent
⌈total × bps / 10 000⌉; fixed `min(value, total)`.

**orders.orders** (on top of plan 2's columns):

| column                                 | meaning                                                                                      |
| -------------------------------------- | -------------------------------------------------------------------------------------------- |
| `advance_required_paise bigint NULL`   | the advance the order was confirmed against, from the policy at confirm; NULL before confirm |
| `advance_waived boolean DEFAULT false` | confirmed short of it by `orders.credit.override`; CHECK it implies a credit override reason |
| `stock_state text DEFAULT 'none'`      | `none` (not confirmed) · `awaiting` · `held` · `short`                                       |
| `stock_requested_at timestamptz NULL`  | when the current reservation request was sent (stalled after `messaging.SagaStalled`)        |
| `stock_shortfalls jsonb DEFAULT '[]'`  | `[{product_id, requested_quantity, available_quantity}]` of the last short answer            |
| `stock_gap jsonb NULL`                 | `{batch_id, batch_number, field}`: a batch that could fill the order once a field is entered |
| `scheme_valuation text NULL`           | `free_quantity` · `discount_equivalent`, frozen at creation when any line has a scheme       |

Partial index `idx_orders_orders_tenant_stock_short (tenant_id, created_at DESC, id DESC) WHERE stock_state = 'short'`.

**orders.order_batch_allocations** (new, owned by this slice, read by w1-documents' invoice snapshot):
`reservation_request_id, batch_id` (key, with the tenant), `order_id, product_id, quantity, batch_number, expiry_month
(YYYY-MM), manufactured_on NULL, mrp_paise, reserved_at, superseded_at NULL`. Written by the one stock handler in the
transaction that sets `held`; a re-reservation supersedes the order's current rows and keeps them. No DELETE.

**quotation.LineItem** (jsonb in quotations, orders, invoices) gains `SchemeID string`, `FreeQuantity int32` (≥ 0);
taxable value stays `Quantity × UnitSalePaise` (free units carry no value). `order.ConfirmedPerProduct` and the HSN
summary quantity count `Quantity + FreeQuantity`.

**orders.schemes** (new): `id, tenant_id, name ≤ 120, product_id, sku, product_name` (copied from the catalogue at
creation), `buy_quantity 1..10 000, free_quantity 1..10 000, applies_to 'all' | 'customers', valid_from date,
valid_to date NULL (≥ valid_from), status 'active' | 'inactive', version, created_at, created_by` (author pair),
`updated_at, updated_by`, `customers_version int DEFAULT 1` (bumped only when the customer set changes). `orders.scheme_customers (tenant_id, scheme_id, customers_version, customer_lead_id)` PK all four, append-only: a scheme's customers are the rows at its `customers_version`; a change writes the whole new set (≤ 500 per
scheme), so a customer is dropped without a DELETE and past sets stay readable. Product, buy and free quantities never change after creation (a different deal is a new scheme); name, window,
customers and status change, versioned. No DELETE privilege on either (ADR 0073).

**orders.document_irns** (new, append-only): `id, tenant_id, document_kind 'invoice' | 'credit_note', document_id,
irn char(64), ack_no ≤ 20 digits, ack_at timestamptz, signed_qr ≤ 8 000, replaces_id NULL (unique), reason ≤ 500
('' iff not a replacement), author pair, created_at`. Unique `(tenant_id, irn)`; unique `(tenant_id, document_kind, document_id) WHERE replaces_id IS NULL` (one first record per document; a second concurrent first record is 409 `irn_already_recorded`). The live record of a document is the
one no other row replaces. **orders.einvoice_queue** (worklist): `(tenant_id, document_kind, document_id, issued_at,
registered_at NULL)`, PK the first three, written in the issuing transaction when the mode is `manual_irn` and the
buyer has a GSTIN, `registered_at` set when an IRN is recorded; partial index `WHERE registered_at IS NULL`.

**dispatch** (new): `dispatch.policy_replica` (as orders' and inventory's, ADR 0070). `consignment_notes` gains
`invoice_id, invoice_number, invoice_issued_at, eway_value_paise` (NULL until `orders.invoice_issued.v1` arrives),
`eway_bill_number char(12), eway_bill_date, eway_valid_until, vehicle_number ≤ 15, transporter_id` exactly 15 (GSTIN or TRANSIN), `
transporter_name ≤ 120, transport_mode 'road'|'rail'|'air'|'ship', distance_km 0..4000, eway_recorded_at,
eway_recorded_by` (author pair), `left_without_eway boolean DEFAULT false`. Partial index for the worklist:
`WHERE eway_value_paise > 5000000 AND eway_bill_number IS NULL AND status IN ('pending','dispatch_failed')`. `dispatch.order_invoices (tenant_id, order_id PK, invoice_id, invoice_number, issued_at, eway_value_paise)`: the invoice fact stored when `invoice_issued` arrives before the note exists (auto-invoice at pack races `order_packed`); note creation and the repack refresh copy it onto the note (as plan 2's `dispatch.order_reopens`). `left_without_eway` is set by the attempt that left without one and cleared by a later attempt that leaves with one.

**inventory.stock_requests**: `order_reservation` rows (plan 2) now also record a shortfall: outcome `refused`, reason
`stock_short`, the answer event stored, so a redelivered request is answered the same. Only rows holding a reservation answer are replayed; plan 2's rows with an empty answer (`{}`: its done rows and the `order_reopened` void) answer nothing. `reasonsOf[order_reservation]` gains `stock_short` (reasons are a domain list, no DB CHECK, no migration).

## API contract sketch (all under `/api/v1`)

| Route                                                                    | Answer                                    | Notes                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------ | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /company/commerce-settings` (existing)                              | `options: [{…, in_use}]`                  | 1.3 (`commercepolicy.Describe()`)                                                                                                                                                                                                               |
| `POST /orders/orders/{id}/confirm` (existing)                            | 200 order                                 | from `quotation_approved` too; 409 `advance_not_met {required_paise, paid_paise}`; `credit_override_reason` also waives it                                                                                                                      |
| `POST /orders/receipts` with `order_id` (plan 2)                         | 201                                       | 422 `errors.amount_paise = ["below_advance"]` (with `required_paise`)                                                                                                                                                                           |
| `GET /orders/orders/{id}` (existing)                                     | + `advance`, `dispatch_gate`, `stock`     | `advance {mode, required_paise, paid_paise, met, waived}`; `dispatch_gate {rule, met, needed_paise, counted_paise, cheques_in_hand_paise}` (cheques: this order's allocated share); `stock {state, requested_at?, shortfalls[], gap?, stalled}` |
| `GET /orders/orders?stock=short` (existing list)                         | page                                      | new filter                                                                                                                                                                                                                                      |
| `POST /orders/orders/{id}/stock-reservations`                            | 200 order                                 | ask again; only `confirmed` + `short`; else 409 `order_stock_not_short`                                                                                                                                                                         |
| `POST /orders/orders/{id}/pack`, `/invoice` (existing)                   | —                                         | 409 `order_stock_not_held` unless held                                                                                                                                                                                                          |
| `PUT /dispatch/consignment-notes/{id}/eway-bill`                         | 200 note                                  | record or replace; refused once delivered or failed (409 `note_closed`)                                                                                                                                                                         |
| `POST /dispatch/consignment-notes/{id}/dispatch` (existing)              | —                                         | 409 `eway_bill_required` (block, over threshold, none); 409 `invoice_pending` (value unknown); warn flags the note                                                                                                                              |
| `GET /dispatch/consignment-notes?eway=missing\|recorded` (existing list) | page                                      | `eway_value_paise`, `invoice_number`, `eway_bill` on every row                                                                                                                                                                                  |
| `GET/POST /orders/schemes`, `GET/PATCH /orders/schemes/{id}`             | list / 201 {id} / scheme / 200 scheme     | list filters `status=active\|inactive\|upcoming\|expired`, `product_id`, `customer_lead_id`, `q`                                                                                                                                                |
| `POST /orders/schemes/{id}/activation`, `/deactivation`                  | 200 scheme                                | never delete                                                                                                                                                                                                                                    |
| `GET /orders/schemes/applicable?customer_lead_id=&product_ids=&on=`      | `{items: [{product_id, schemes: [...]}]}` | the quotation editor's picker                                                                                                                                                                                                                   |
| quotation create / revise (existing)                                     | —                                         | line `scheme_id?`; 422 `errors["items[i].scheme_id"] = ["schemes_off" \| "scheme_not_applicable"]`                                                                                                                                              |
| `POST /orders/invoices/{id}/irn`, `POST /orders/credit-notes/{id}/irn`   | 200 the document as its GET               | `{irn, ack_no, ack_at, signed_qr, reason?}`; 409 `irn_already_recorded`, 422 `irn_does_not_match`, 409 `einvoice_off`                                                                                                                           |
| `GET /orders/credit-notes/{id}` (w1-documents T13)                       | credit note                               | owned by w1-documents; this slice adds `einvoice` to it; the IRN write answers it (ADR 0074)                                                                                                                                                    |
| `GET /orders/invoices/{id}/einvoice-json`, `/credit-notes/{id}/...`      | INV-01 JSON (attachment)                  | 409 `einvoice_off`                                                                                                                                                                                                                              |
| `GET /orders/invoices?einvoice=pending` (1.12's list)                    | page                                      | the worklist                                                                                                                                                                                                                                    |

Dispatch saga refusal reasons (Orders' `dispatchrequest.Reason` and Dispatch's `FailureCode`, kept equal) gain
`payment_gate_not_met` and `einvoice_pending`.

Permissions: new `orders.schemes.manage` (create, edit, activate) and `orders.invoices.einvoice` (record IRN, download
JSON); schemes read under `orders.quotations.read`; stock retry under `orders.orders.manage`; e-way under
`dispatch.consignment_notes.manage`.

## Events

| Topic                                                | New / changed                                | Producer → consumer                                                                                                                                                                                                                                                                |
| ---------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `inventory.order_stock_reserved.v1`                  | new                                          | Inventory → Orders (stock held); this slice owns it; `allocations[{product_id, batch_id, batch_number, expiry_month, manufactured_on?, mrp_paise, quantity}]`; one orders handler sets held and stores the allocations (this slice's `order_batch_allocations`) in one transaction |
| `inventory.stock_reservation_failed.v1`              | + `reservation_request_id`, `gap` (optional) | Inventory → Orders (stock short)                                                                                                                                                                                                                                                   |
| `orders.order_stock_reservation_retried.v1`          | new                                          | Orders → Inventory (reserve again)                                                                                                                                                                                                                                                 |
| `orders.invoice_issued.v1` (plan 2)                  | + `eway_value_paise` (optional)              | Orders → Dispatch (value, number, date)                                                                                                                                                                                                                                            |
| `orders.order_confirmed.v1`                          | `items[].free_quantity` (optional)           | Orders → Inventory (reserve free units); the retried event uses the same line shape                                                                                                                                                                                                |
| `companysettings.policy_changed.v1` / `_republished` | new consumer                                 | → Dispatch replica                                                                                                                                                                                                                                                                 |

No events for schemes, EWB or IRN records: nothing consumes them; the edge audits every write. A later consumer (the
invoice print needing the EWB number) adds its event then.

## Screens

**Business rules** (`/settings/tenant/rules`): shows only `in_use` settings. "Advance asked" reads as a percent under
percent mode and rupees under fixed (the stored value is bps or paise). A note under "Advance payment: Not asked" when
"Sell on credit" is off: "Orders will confirm with no money check."

**Order detail** (`OrderDetail`): the journey shows "Advance paid" only when an advance is due. Primary action:
`quotation_approved` → **Confirm order** (no advance due) or **Record advance** (due; the receipt sheet prefilled with
the required amount); a secondary **Confirm without advance** (override permission; reason dialog). At `token_paid` with a short advance: Confirm
order disabled with "The advance recorded is short: ₹X of ₹Y", Confirm without advance, and the cancel-the-token note. An advance tray
("Advance ₹X of ₹Y received", "Waived by N: reason"). A stock tray (`SettlingTray`): awaiting ("Reserving stock…",
stalled warning), short (per line "Paracetamol 500: 40 of 100 in stock", a gap as `MissingFieldNote` naming the batch and field)
with **Try again** and the existing Cancel; Pack disabled with the reason while not held. A dispatch-gate tray
while `invoiced` ("Dispatch waits for full payment: ₹X due"). Lines show free units ("10 + 1 free") and, under discount-equivalent, the
scheme discount. The invoice block shows the e-invoice status (Not needed / IRN pending / Registered with ack number),
**Record IRN** and **Download e-invoice JSON** under `manual_irn`.

**Orders list**: filter chip "Stock short" (with the state filter); row pill "Stock short". Sorts named for 3.1: placed
(default), total, customer.

**Dispatch** (`ConsignmentNoteDetail`, list): the note shows invoice number, e-way value and an **E-way bill** block
(number, date, valid until, vehicle, transporter, mode, distance) with **Add e-way bill** / **Change** (`dispatch.consignment_notes.manage`); over the
threshold without one, a tray (warn: "Over ₹50,000: add the e-way bill"; block: "…before dispatch", Dispatch disabled).
List: filter "E-way bill: missing / recorded", value and invoice number columns, a "Left without e-way bill" pill.
Failure copy for `payment_gate_not_met`, `einvoice_pending`. Sorts named for 3.1: created (default), value, expected
delivery.

**Schemes** (`/orders/schemes/[[id]]`, a `SectionNav` view of the Orders app): `AppFrame` list + `DetailPane`.
Filters: status (active / inactive / upcoming / expired), product, customer; search by name; sort: newest (default;
name and valid-from with 3.1); export with 1.15. Create / edit `FormSheet` (name, product, buy, free, window, applies
to all or chosen customers); Activate / Deactivate in the `ActionFooter`. Empty, loading, error states; phone layout.

**Quotation editor** (`QuoteLinesEditor`): per line a scheme picker (applicable schemes, the customer's own first),
the computed free units shown before saving; schemes hidden when `scheme_enabled` is off.

**Invoices app** (1.12): filter "E-invoice: pending".

## Controller's calls (owner may overrule)

1. `any_amount` stays a fourth advance mode (today's behaviour: any positive token); the default becomes `none`.
2. `credit.enabled` defaults to on (limit 0 = no limit, overdue blocks), so D4's "the gates protect the money" holds for
   a new company out of the box.
3. The advance due is computed at confirm from the live policy and snapshotted on the order; percent rounds up to the
   paisa, fixed is capped at the order total.
4. A token below the advance due is refused when it is recorded (422 `below_advance`); the confirm re-checks; only
   `orders.credit.override` with a reason waives it, stored as `advance_waived` beside the existing override. A reason
   sent when nothing is short (a token met the advance meanwhile, the gate is clear) is ignored: no override is recorded and
   the order confirms.
5. The advance paid is the order's token amount while plan 2's token-liveness rule holds it live (receipt pending, held
   or applied and not cancelled; cleared cheque line with no `cheque_return`): one reader, plan 2's `IsTokenLive` extended
   to answer the live amount. A cancelled, released or bounced token counts nothing.
6. Money taken after confirm is an ordinary advance on account (apply credit), never a second token.
7. The dispatch gate is judged by Orders at the dispatch request on a plain read (no money lock): `full_payment` means
   the invoice owes nothing; `cheque_in_hand_meets_gate` is wired with it (the share of each cheque in hand or deposited
   allocated to this order counts, never the whole cheque), so every unread key is accounted for: the 16 the audit
   listed plus `tax.annual_return_filed`, read nowhere, hidden by the same rule and reported to the owner (19 with the two
   `doc.*_prefix` keys if 1.1 has not landed).
8. Switch liveness moves to Go (`in_use` + an architecture test); the web's hand list is deleted.
9. Short stock is retried by hand only (a new request id); automatic re-reservation on goods in is S17. A cancelled
   order's stock state returns to `none` (Inventory releases and never answers a cancelled request).
10. A shortfall is a decided request in Inventory's ledger, answered again on redelivery; the reserved answer carries
    batch allocations with their printed facts (batch number, expiry month, manufacture date, MRP), so 1.8 needs no second
    event; one orders handler records held and the allocations together (cross-slice rulings R-B1, R-B2).
11. Pack and invoice refuse unless stock is held, before any number is taken.
12. One e-way threshold of ₹50,000 for every movement (some states allow ₹1 lakh inside the state: stricter, and warn is
    the default); the value is the taxable value of taxed lines plus their GST (exempt and nil lines and round-off out).
13. The e-way gate lives in Dispatch (a synchronous 409 at the press), with its own policy replica and the value from
    `orders.invoice_issued.v1`, stored as a fact when it arrives before the note; under warn a note leaving without an EWB
    is flagged and filterable, the flag cleared by a later attempt that leaves with one.
14. EWB details may be replaced until the note is delivered, failed or withdrawn (plan 2's reopen; a repack makes a
    fresh pending note); no event yet.
15. Schemes are same-product x + y; party schemes by a customer list versioned by its own counter
    (`customers_version`), append-only; product, x and y are fixed once created. A reader sees only the customers in their
    lead scope (`customers_hidden: n` for the rest); a customer filter outside scope answers an empty page.
16. Free units are zero-value (CBIC circular 92/11/2019); the valuation setting only changes presentation and is frozen
    on the order at creation; the HSN summary quantity counts free units.
17. `pricing.scheme_enabled` defaults to off.
18. An IRN is recorded append-only (a replacement carries a reason); the signed QR's payload is decoded (not
    signature-checked) and must name the same IRN, document number and company GSTIN.
19. Under `manual_irn` a B2B invoice without IRN cannot be dispatched; B2C never needs one. IRN cancellation is not
    tracked (S32).
20. The INV-01 JSON download is in scope: entering an invoice by hand on the IRP is not practical. It is sent through
    `tablehttp.SendFile` (only the exporter and the document engine set `Content-Disposition`, R-B4).
21. The web says "advance" for the token everywhere (the setting already does); Go keeps `token_paid`.
22. 1.22 waits for 1.8 (buyer GSTIN and the INV-01 fields live in the invoice snapshot) and 1.12 (the worklist filter).
23. At `token_paid` with a short advance (a cheque token, or the policy raised since) the web offers no "Record advance"
    (Go earmarks a receipt only at `quotation_approved`): Confirm order is disabled with the shortfall, Confirm without
    advance is the override, and the tray says the short token can be cancelled from its receipt to record a full one.
24. The dispatch refusals are judged in this order: the existing ones, then `payment_gate_not_met`, then
    `einvoice_pending`.
25. Migration versions are assigned at merge time, monotonic on main: a lane rebasing onto main renumbers its unmerged
    migrations above main's highest (goose runs without allow-missing on persistent databases).

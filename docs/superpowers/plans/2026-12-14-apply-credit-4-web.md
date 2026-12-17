# Apply credit 4: web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Payments, Orders and Purchase apps record customer money as receipts, set any credit against any open bill, undo it, refund it, cancel a wrong receipt or payment, and ask what happens to the money when an order is cancelled; an import's credits are applied oldest first for every party in one confirmed run.

**Architecture:** A new shared feature `src/lib/features/credit/` (gateway, keyed side config, pure view-models, components) serves `orders`, `payments`, `purchase` and `imports` through its `index.ts` barrel and imports none of them. Every write is `createResourceMutation`; what settles by event in Go (token, stock release, settlement, receipt effect) is shown as it is and read again by the shared settling poll.

**Tech Stack:** SvelteKit (adapter-node BFF), Svelte 5 runes, svelte-query, zod (generated contract), bits-ui via `ui/`, Vitest (server + jsdom client projects), Playwright (e2e on the mock, a11y, live).

**Spec:** `docs/superpowers/specs/2026-12-14-apply-credit-design.md`. **Contract (wins over the spec):** leadkart-go `main` `a7bdeb7c`, `api/openapi.yaml` and `docs/BFF_API_CHANGES.md` 5ad, 5ae, 5af. Rewritten 2026-12-17 against the merged Go code; the web was pinned at `0decdc14`.

**Branch:** `feat/apply-credit-4-web` from web `main` with the list framework (`8205d858` or later). Read `CLAUDE.md` and `docs/svelte-canon-prompt.md` first; run the Svelte MCP `svelte-autofixer` on every component you write.

**Release gate:** this Go must not be deployed before this branch is. The branch merges whole: between Task 1 and Task 9 an order with money on it cannot be cancelled from the web (Go asks for a choice the old dialog does not have).

## Order and parallelism

| Task                                      | After            | Lane     |
| ----------------------------------------- | ---------------- | -------- |
| 1 Re-pin to Go main, everything green     | —                | serial   |
| 2 Credit core, `OpenBillsSettlement`      | 1                | serial   |
| 3 Apply and undo, on Purchase             | 2                | purchase |
| 4 Supplier: cancel a payment, credit note | 3                | purchase |
| 5 `RecordReceiptSheet`                    | 2                | customer |
| 6 Receipts view, the customer's credit    | 3, 5             | customer |
| 7 Refunds                                 | 6                | customer |
| 8 The order's money and waits             | 6                | customer |
| 9 Cancel an order with money              | 7, 8             | customer |
| 10 Cancel a receipt                       | 9                | customer |
| 11 Dispatch: withdrawn and packed again   | 1                | dispatch |
| 12 Import: apply for every party          | 2, Go AC3 merged | import   |
| 13 Browser suites: e2e, a11y, fit         | all above        | serial   |
| 14 Live suite and the heavy run           | 13               | serial   |

Lanes purchase, customer, dispatch and import run in parallel in their own `D:/tmp` clones, on branches off this one. Within the customer lane 7 and 8 may run in parallel (7 edits Payments, 8 edits Orders). `en.json` and `Patterns.svelte` are append-only across lanes.

## Global Constraints

- **Copy (exact, English, in `en.json` under `credit.*` where shared):** "Apply credit", "Settle oldest first", "Kept on account", "Apply", "Record receipt", "Record token", "Credit to apply", "₹X credit not applied", "Undo", "Refund", "Cancel receipt", "Cancel payment", "Cancel order", "Keep it as an advance for the customer", "Refund it now", "Apply oldest first for every party". A negative balance reads "In credit ₹X", never "Owes -₹X".
- **The person decides, Go never defaults:** a money or order choice has no preselected option; submitting without one says "Choose what happens to the money" / "Choose what happens to the order" on the field.
- **Refuse nothing silently:** an action the state forbids is shown disabled with its reason, or its refusal is said where the person acted. An action the caller has no permission for is absent.
- **One primary button per view.** Never delete: cancelled receipts and payments stay in their lists, struck through (`line-through`), badge "Cancelled", their money not counted.
- **Errors:** match the typed subclass and `code`, never the message. Go sends line refusals as `errors["applications[i].amount_paise" | "applications[i].target_id"]`, often on a **409**.
- **Money writes carry `X-Command-Id`** (receipt, refund, apply, supplier payment, import run), from Task 2's `createCommandIds`.
- **Dates and money:** paise on the wire, rupees typed (`rupeesToPaise` / `paiseToRupees`); `CalendarDate` with `toDateOnly` / `fromDateOnly`; a date defaults to today.
- **Patterns:** `FormSheet` / `FormDialog` + `useForm`, `ReasonConfirmDialog` (`reasonMaxLength={500}`), `ListPane` / `ListRow`, `DetailPane` with its footer, `SettlingTray` for every wait, `LazyComponent` for every sheet and dialog, `LinkedRecords`. No raw form or table elements; tokens only; no px.
- **Permissions:** customer read `orders.payments.read`, write `orders.payments.record`; supplier read `purchase.payments.read`, write `purchase.payments.record`; cancelling an order `orders.orders.manage`.
- Laptop layouts only: no phone-specific work; the shared responsive layouts stay as they are. No saved views. No size caps (sizes are reported only).
- A new shared component joins `/styleguide` in its commit. Test data comes from `tests/support/fake`. Protected files stay untouched.
- Commits: Conventional Commits, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`, amend or push.

## Review Focus

1. **A refusal on the second bill sent lands on the wrong line.** Only lines with an amount are sent, so Go's index is not the form's. Tests: Task 2 `settlementRefusal: Go's index is mapped back to the form's line`.
2. **The bills change while the person is typing** (another person applies, a refetch runs). Typed amounts stay, a bill that closed leaves the list with "1 bill was settled meanwhile and is no longer listed". Test: Task 2 `a refetch keeps typed amounts and says which bill left`.
3. **Pressing Record twice, or after a lost answer, records the customer's money twice.** The button is busy while sending; pressing again after a network failure sends the same `X-Command-Id`, which Go answers with the first result; a changed form is a new command. Ordinary web writes send no command id today, so the money writes are the first. Tests: Task 2 `command ids`, Task 5 `a resend after a network failure keeps the command id`.
4. **A party with more than 100 open bills.** Go takes 100 lines a write: "Settle oldest first" fills the first 100 and says "100 bills at a time. Save, then apply the rest." Test: Task 2 `settles at most 100 bills and says so`.
5. **Cancelling an order whose money the web counted wrong** (a token arrived meanwhile, or the caller may not read payments). Go's 422 on `money` opens the choice with "Money has come in for this order"; nothing is lost and the reason typed stays. Test: Task 9 `Go asking for a money choice the screen did not show opens it`.

## Calls made

| Call                                                                                                                         | Cost if wrong                                               |
| ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Bills are never pre-filled on opening; "Settle oldest first" is one press (an invoice the sheet was opened from is filled)   | one extra press per receipt                                 |
| "Record receipt" is offered on an invoiced order as soon as it owes, not only after delivery (customers pay before delivery) | a button shown early                                        |
| `applied_on` is not asked: an application is dated today                                                                     | a backdated match needs a field later                       |
| An overpaid invoice's credit goes to other bills by "Apply credit", or back by "Refund"; both sit on the invoice             | —                                                           |
| On cancel, an order's refund is whole, never part (Go takes no amount)                                                       | keep as an advance, then refund part of it from the receipt |
| Cheques in hand are listed after Go refuses, not checked before                                                              | one extra press in a rare case                              |
| A stalled wait says it is slow and keeps reading; no retry button (Go offers none)                                           | support has to look                                         |
| An import run continues by itself through `next_fingerprint` after one confirm, with a Stop                                  | a setting to confirm each batch                             |
| "Token" stays the word on orders; the sales-rules web plan renames it "advance" everywhere                                   | —                                                           |
| Receipts have no search or sort yet (Go has neither); they filter by customer                                                | the lists lane adds them with Go                            |

## Contract walk (every change since `0decdc14` in orders, payments, purchase, dispatch)

| Change                                                                                                                                                                                                                                                                                         | Where                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Retired: opening payments, token payment, purchase allocations; payment `kind` is `refund` only; renamed and removed DTO fields; negative balances; new codes; 9 audit routes                                                                                                                  | 1                                         |
| Credit applications, reversals and credits, both sides; `applications` on a purchase payment                                                                                                                                                                                                   | 2, 3, 6                                   |
| Purchase payment `cancelled_at`, cancellations; debit note `unapplied_paise`; opening `applied_paise`                                                                                                                                                                                          | 3, 4                                      |
| `POST /orders/receipts`; `order_not_awaiting_token`                                                                                                                                                                                                                                            | 5                                         |
| Receipts list and detail; `customer_credit_to_apply_paise`; `credit_to_apply_paise` on accounts and the credit hold                                                                                                                                                                            | 6 (hold: 1)                               |
| Advance refunds and reversals; refund on an order                                                                                                                                                                                                                                              | 7                                         |
| Order `token`, `stalled_receipts`, `stock_release`; token by event; receivable a moment after the invoice; `order_stock_release_pending`, `order_token_withdrawn`, `order_not_packed`; `cheque_order_cancelled`                                                                                | 8                                         |
| Cancel with `money` / `refund`, cheques in hand, `order_settling`, `cancellation`                                                                                                                                                                                                              | 9                                         |
| Receipt cancellation, `order_effect`, order `receipt_effects`                                                                                                                                                                                                                                  | 10                                        |
| Dispatch `withdrawn`, `packed_at`, `pending_repack`                                                                                                                                                                                                                                            | 11                                        |
| Import proposals and applications (AC3)                                                                                                                                                                                                                                                        | 12                                        |
| Credit notes and invoice `number_series_full` (5af)                                                                                                                                                                                                                                            | 1 (copy only; prefixes are already built) |
| **Left out:** `InvoiceDto.issued_by_support` (the web shows no issuer); the list query framework 5ag (cursor restart is built, no list here has keys yet); inventory batches and company policy (descriptions only); Home totals (same shape, Go's meaning); pack answered twice (same screen) | —                                         |

---

## File Structure

| Path                                                                                                                                                                                                                                                       | Responsibility                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `src/lib/features/credit/{sides,settle,api,schemas,queries,view-models}.ts`, `index.ts` (create)                                                                                                                                                           | Side config, the oldest-first rule, gateway, keys and mutations, render shapes                             |
| `src/lib/features/credit/components/` `OpenBillsSettlement`, `ApplyCreditSheet`, `CreditApplications`, `CreditToApply`, `RecordReceiptSheet`, `RefundFields`, `RecordRefundSheet`, `MoneyChoiceFields`, `ImportCreditAction`, `ImportCreditSheet` (create) | Shared UI                                                                                                  |
| `src/lib/features/payments/components/{ReceiptDetail,CancelReceiptDialog}.svelte` (create)                                                                                                                                                                 | Receipt record                                                                                             |
| `src/lib/features/orders/{order-money.ts,components/{OrderMoney,OrderSettlement,CancelOrderDialog}.svelte}` (create)                                                                                                                                       | What an order's money says; keeps `view-models.ts` (664 lines) and `OrderDetail.svelte` (458) from growing |
| `src/lib/utils/balance-text.ts` (create)                                                                                                                                                                                                                   | "Owes ₹X" / "In credit ₹X" / "Owes nothing"                                                                |
| `src/lib/api/{errors,on-field,code-copy}.ts`, `src/lib/utils/field-error-copy.ts` (modify)                                                                                                                                                                 | 409 line refusals, new codes                                                                               |
| Deleted: `orders/components/PaymentDialog.svelte` (Task 5), `purchase/components/PaymentAllocations.svelte`, `allocateOldestFirst`, `fifoAllocate` (Task 2)                                                                                                |                                                                                                            |

---

### Task 1: Re-pin to Go main, everything green

Measured with today's code on `a7bdeb7c`: 34 type errors in 17 files, 23 failing unit tests (one, `legal-placeholders`, only wants a fresh build). This task leaves zero of each and keeps tokens, balances and opening payments recordable.

**Files:**

- Modify: `scripts/openapi-codegen.mjs`; `src/lib/api/generated/*` (by codegen only); `src/lib/i18n/locales/en.json`; `src/lib/api/{errors,on-field,code-copy}.ts`; `src/lib/utils/field-error-copy.ts`; `orders/{api,queries,schemas,view-models}.ts`, `orders/components/{PaymentDialog,OrderDetail,CreditHoldTray}.svelte`; `payments/view-models.ts`, `payments/components/{OpeningDetail,DueDetail,CustomerAccountTray}.svelte`; `purchase/{api,view-models}.ts`, `purchase/components/PaymentDetail.svelte`; `dispatch/{schemas,view-models}.ts`; `docs/contract-matrix-web-vs-go.md`
- Create: `src/lib/features/credit/{api,schemas,queries,index}.ts` (receipt write only), `src/lib/utils/balance-text.ts`
- Test: `tests/unit/api/{contract-resync,on-field,errors}.test.ts`, `tests/unit/utils/balance-text.test.ts`, the failing tests of `orders`, `payments`, `purchase`, `audit`, `contract`; `tests/e2e/{orders,payments,purchase,purchase-writes}.spec.ts`; `tests/live/dispatch.live.spec.ts:118`

**Interfaces:**

- Produces:
  - `credit/api.ts`: `recordReceipt(req: RecordReceiptBody): Promise<CreatedNumber>` (`POST /v1/orders/receipts`; types from the generated `RecordReceiptRequest`, `CreatedNumberResponse`); `credit/queries.ts`: `recordReceiptMutation()` → invalidates `queryRoots.orders`, `queryRoots.payments`, `queryRoots.home`; toast `Receipt RCT-0001 recorded` (the answered number); `inlineErrors: true`
  - `onLines(err: unknown, list: string, formIndex?: (sent: number) => number): unknown` reads `fields` of a `ConflictError` too, answering a `ValidationError` with the same `code` and status
  - `CreditHold` gains `creditToApplyPaise: number`; `exposurePaise` may be negative. `ConflictError.chequesInHand?: readonly ChequeInHand[]`, `ChequeInHand = { id: string; number: string; amountPaise: number; status: 'in_hand' | 'deposited' }`, read on `order_has_cheques_in_hand`
  - `balanceText(paise: number): string`
  - `orderPaid(order, payments): number | undefined`: uninvoiced = the token (`receipt`, `pending` or `held`) + `paidTotal(payments)`; invoiced = `received_paise + applied_in_paise`. `amountDue` uses it. `paidTotal`: `full` adds, `refund`, `cheque_return`, `transfer_out` subtract
  - codegen also copies `internal/common/settlement/testdata/oldest_first_cases.json` at the pinned commit to `src/lib/api/generated/oldest-first-cases.json`; `--check` covers it as it covers the spec
  - `tests/support/fake`: `fakeCreatedNumber(over?)`; the 21 `{ id, number }` literals `dto-literals.test.ts` now refuses use it (the gate is not loosened)

- [ ] **Step 1: Re-pin.** `LEADKART_GO_DIR=<checkout at main> npm run openapi:codegen -- --update`. If Go AC3 is already merged, pin that commit (its two routes then need Task 12's two audit lines here).
- [ ] **Step 2: Write the failing tests**

```ts
// balance-text
expect(balanceText(4500_00)).toBe('Owes ₹4,500.00');
expect(balanceText(-200_00)).toBe('In credit ₹200.00');
expect(balanceText(0)).toBe('Owes nothing');
// on-field: a 409 line refusal is a field error
const e = conflict({
	code: 'exceeds_outstanding',
	errors: { 'applications[1].amount_paise': ['exceeds_outstanding'] }
});
expect((onLines(e, 'applications', (i) => [2, 5][i]) as ValidationError).fields).toEqual({
	applications: 'exceeds_outstanding',
	'applications.5': 'exceeds_outstanding'
});
// errors
expect(creditHold({ exposure_paise: -500, credit_to_apply_paise: 900 })).toMatchObject({
	exposurePaise: -500,
	creditToApplyPaise: 900
});
expect(chequesOf409).toEqual([
	{ id: U(1), number: '004512', amountPaise: 50_000_00, status: 'in_hand' }
]);
// orders
it('counts a held token in what is paid before the invoice, although it is no payment row');
it('counts applied credit in what is paid on an invoiced order');
// payment dialog: one route for all three
it('a token posts a receipt with order_id and no applications');
it('a balance posts a receipt applied to the invoice, what is over kept on account'); // 500 typed, 300 owed → applications [{invoice, 300}]
it('an opening payment posts a receipt applied to the opening');
// purchase: the opening-bill bug
it('toPaymentBody sends an opening bill as target_kind opening and a bill as bill');
```

- [ ] **Step 3: Run** `npx vitest run tests/unit/utils tests/unit/api tests/unit/features/{orders,payments,purchase,audit} tests/unit/contract` → FAIL.
- [ ] **Step 4: Implement.**
  - `PaymentDialog` keeps its look and sends `recordReceipt` (`received_on` today; `reference` from its reference field); `recordTokenPayment`, `recordPayment` (`full`), `recordOpeningPayment` and their mutations go. `OrderDetail` passes `invoiceId={order.invoice_id}`.
  - `OpeningDetail` and `PaymentDetail` lose their per-payment lists; they say "Credit applied ₹X" / "Applied to bills ₹X" until Tasks 3 and 6 list them.
  - `customerRow`, `CustomerAccountTray`, `CreditHoldTray` use `balanceText`; the hold tray adds "₹X credit to apply is already counted." when there is any.
  - Dispatch `withdrawn`: label "Withdrawn", `neutral`, no next step (Task 11 does the rest).
  - Audit copy, added: `post:/orders/receipts` "Recorded a customer receipt"; `post:/orders/receipts/{}/cancellations` "Cancelled a customer receipt"; `post:/orders/receipts/{}/refunds` "Refunded a customer's advance"; `post:/orders/advance-refunds/{}/reversals` "Undid a refund of an advance"; `post:/orders/credit-applications` "Set a customer's credit against bills"; `post:/orders/credit-applications/{}/reversals` "Undid a customer's credit set against a bill"; `post:/purchase/payments/{}/cancellations` "Cancelled a supplier payment"; `post:/purchase/credit-applications` "Set credit with a supplier against bills"; `post:/purchase/credit-applications/{}/reversals` "Undid credit set against a supplier's bill". Changed: `post:/orders/orders/{}/payments` "Recorded a refund on an order". Removed: the three retired routes.
  - Code copy, added (`CODES` + `en.json`; those that can land on a field also in `FIELD_KEYS`):

| Code                            | Copy                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------- |
| `exceeds_credit`                | That is more than the credit left. Part of it may have just been used.                             |
| `exceeds_outstanding`           | That is more than this bill owes.                                                                  |
| `target_not_open`               | This bill has nothing left to pay, or is held for review.                                          |
| `source_not_credit`             | There is no credit left here to use.                                                               |
| `not_same_party`                | That bill is another customer's or supplier's.                                                     |
| `applied_before_document`       | The date is before the bill or the money came in.                                                  |
| `already_reversed`              | This was already undone.                                                                           |
| `reversal_not_reversible`       | An undo cannot be undone. Apply the credit again instead.                                          |
| `already_cancelled`             | This was already cancelled.                                                                        |
| `receipt_token_pending`         | The order is still taking this money as its token. Try again in a moment.                          |
| `receipt_refunded`              | Part of this receipt was refunded. Undo the refund first.                                          |
| `order_choice_not_allowed`      | The order has moved on. Check it and choose again.                                                 |
| `order_has_cheques_in_hand`     | Cheques for this order are still with you. Hand them back or use them elsewhere first.             |
| `order_transfer_not_returned`   | This advance is money kept from a cancelled order. It can be refunded, not cancelled.              |
| `order_settling`                | This order's cancellation is still being settled. Try again in a moment.                           |
| `receivable_opening`            | The invoice was issued a moment ago. Try again in a moment.                                        |
| `order_not_awaiting_token`      | This order is no longer waiting for its token.                                                     |
| `order_stock_release_pending`   | This order's stock is still being released. Try again in a moment.                                 |
| `order_token_withdrawn`         | This order's token was taken back, so it cannot be confirmed.                                      |
| `order_not_packed`              | Pack the order before invoicing it.                                                                |
| `cheque_order_cancelled`        | The order this cheque was for is cancelled. Change what the cheque pays first.                     |
| `before_money` (field)          | This is before the money came in.                                                                  |
| `not_allowed` (field)           | This cannot be chosen here.                                                                        |
| `number_series_full` (reworded) | This year's document numbers are used up. A shorter prefix in Business rules leaves room for more. |

`on_account_not_payable` goes. Check the existing table before adding: a code already there keeps its line.

- [ ] **Step 5: Run** the tests, then `npm run verify` and `npm test` → PASS; `npm run build`, then `npx playwright test --project=chromium tests/e2e/{orders,payments,purchase,purchase-writes,dispatch}.spec.ts` → PASS.
- [ ] **Step 6: Commit** `feat(api): re-pin to leadkart-go main (apply credit); customer money is recorded as receipts, supplier payments settle opening bills`.

---

### Task 2: Credit core and the one open-bills editor

**Files:**

- Create: `credit/{sides,settle,view-models}.ts`, `credit/components/OpenBillsSettlement.svelte`, `src/lib/utils/command-id.ts`; extend `credit/{api,schemas,queries,index}.ts`
- Modify: `purchase/components/PaymentFormSheet.svelte`, `purchase/{schemas,view-models,queries}.ts`; `payments/{allocation.svelte,view-models}.ts`, `payments/queries.ts` (`MONEY_KEYS`); `src/lib/api/query-keys.ts`; `Patterns.svelte`
- Delete: `purchase/components/PaymentAllocations.svelte`, `allocateOldestFirst`, `owingBillsQuery`, `fifoAllocate`
- Test: `tests/unit/utils/command-id.test.ts`, `tests/unit/features/credit/{settle,api,settlement,open-bills-settlement}.test.ts`; update `purchase/{forms,view-models,purchase}.test.ts`, `payments/{allocation,allocation-editor}.test.ts`

**Interfaces:**

- Consumes: Task 1's `onLines`, the case table.
- Produces:

```ts
// sides.ts
export type CreditSide = 'customer' | 'supplier';
export const CREDIT_SIDES: Record<CreditSide, { base: '/v1/orders' | '/v1/purchase'; party: 'customer' | 'supplier'; read: Permission; record: Permission; root: QueryKey; invalidates: readonly QueryKey[] }>;
// settle.ts (pure)
export interface OpenBill { id: string; kind: 'invoice' | 'bill' | 'opening'; number: string; due_on: string; bill_date: string; outstanding_paise: number }
export function fillInOrder<T extends { id: string; outstanding_paise: number }>(paise: number, bills: readonly T[]): { takes: { id: string; amount_paise: number }[]; left_paise: number };
export function settleOldestFirst(paise: number, bills: readonly OpenBill[]): ReturnType<typeof fillInOrder>; // sorts a copy by due_on, bill_date, id, each compared with < (Go compares bytes; never localeCompare), then fillInOrder
export const MAX_APPLICATIONS = 100;
// utils/command-id.ts: one per open sheet. The same body keeps its id until settled() (a 2xx); a changed body gets a new one
export function createCommandIds(): { idFor(body: unknown): string; settled(): void };
// view-models.ts
export interface SettlementLine { kind: OpenBill['kind']; id: string; amount_rupees: number }
export function toApplications(lines: readonly SettlementLine[]): ApplicationLine[]; // only lines above 0, in order
export function settlementRefusal(err: unknown, lines: readonly SettlementLine[], field: string): unknown; // onLines with the sent index mapped back, keys under `field`
// queries.ts (keys under `${CREDIT_SIDES[side].root}, 'credit'`, so a side's own money writes re-read them)
export const openBillsQuery: (side: CreditSide, getPartyId: () => string) => CreateQueryResult<OpenBill[]>; // every page of GET /orders/receivables?customer_lead_id= or /purchase/payables?supplier_id= (page_size 200), without `needs_review` bills; read once while open (staleTime Infinity, no focus refetch)
export const partyCreditsQuery: (side, getPartyId, enabled?) => CreateQueryResult<PartyCredits>;
export const applicationsList: (side, getFilter: () => { source_id: string } | { target_id: string } | { party_id: string }) => InfiniteList<CreditApplication>;
export const applyCreditMutation: (side) => …; export const reverseApplicationMutation: (side) => …; // invalidate the side's `invalidates` (customer: payments, orders, home; supplier: purchase, home)
// every money gateway takes the id last: recordReceipt(req, commandId), applyCredit(side, req, commandId), purchase recordPayment(req, commandId); mutation vars are { req, commandId }
```

- `OpenBillsSettlement.svelte` props `{ owing: QueryLike<OpenBill[]>; lines: SettlementLine[] (bindable); amountPaise: number; name: string; errors?: Record<string, string | undefined>; emptyText: string; leftLabel?: string }`: today's `PaymentAllocations` generalised (the same `LineItemsEditor`, the "Settle oldest first" secondary button, the sum line "Kept on account ₹X" or "Beyond the amount ₹X"); a line above what its bill owes shows `exceeds_outstanding` before saving; `data-density` on its root.
- The cheque allocation editor keeps its own order (the order the cheque is for, then due dates, then tokens) and seeds through `fillInOrder`.

- [ ] **Step 1: Write the failing tests**

```ts
import table from '#lib/api/generated/oldest-first-cases.json';
for (const c of table.cases)
	it(`Go's case: ${c.name}`, () => {
		const got = settleOldestFirst(
			c.credit_paise,
			c.bills.map((b) => ({ ...b, kind: 'bill' as const, number: b.id }))
		);
		expect(got.takes).toEqual(c.want);
		expect(got.left_paise).toBe(c.left_paise);
	});
it('command ids: the same body keeps its id, a changed body or a success gives a new one');
it('settlementRefusal: Go’s index is mapped back to the form’s line'); // lines [0, 100, 0, 250]; refusal applications[1] → lines.3
it('settlementRefusal: a refusal on target_id marks the line too');
it('a refetch keeps typed amounts and says which bill left'); // "1 bill was settled meanwhile and is no longer listed."
it('never reconciles against bills that are not read yet'); // a pre-filled line survives the loading state
it('settles at most 100 bills and says so');
it('over the amount: says by how much and blocks saving');
it('GET open bills follows next_cursor to the end and drops a bill held for review');
it('the supplier payment form posts applications in bill order with the opening bill as opening');
it('a cheque still pays its own order first, then due dates, then tokens');
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/features/{credit,purchase,payments}` → FAIL. **Step 3: Implement.** **Step 4: Run** the tests, `npm run check`, `npm run lint:deps`, `npm run lint:dead` → PASS.
- [ ] **Step 5: Commit** `feat(credit): the shared oldest-first rule on Go's case table and one open-bills editor, on the supplier payment form`.

---

### Task 3: Apply credit and undo it, on Purchase

**Files:**

- Create: `credit/components/{ApplyCreditSheet,CreditApplications}.svelte`
- Modify: `purchase/components/{PaymentDetail,OpeningPayableDetail,DebitNoteDetail,BillDetail}.svelte`, `Patterns.svelte`
- Test: `tests/unit/features/credit/{apply-credit-sheet,credit-applications}.test.ts`, `tests/unit/features/purchase/details.test.ts`

**Interfaces:**

- Consumes: Task 2.
- Produces:
  - `ApplyCreditSheet` props `{ side; open; onOpenChange; party: { id: string; name: string }; source: { kind: string; id: string; number: string; availablePaise: number } }`: title "Apply credit", line "{number} · {party} · ₹X to apply", `OpenBillsSettlement`, primary "Apply" (disabled at zero or over). Empty: "Nothing is owing to set this credit against." Success toast "₹X set against N bills".
  - `CreditApplications` props `{ side; filter: { source_id: string } | { target_id: string } | { party_id: string }; heading: string; emptyText?: string; canUndo: boolean }`: a row per application: the other document's number and kind as a link, amount, date, who ("LeadKart support" when `created_by_support`, else the member's name as the app already resolves attribution). An undone one is struck through with "Undone {date}: {reason}"; a reversal row is folded into the one it undoes. "Undo" opens `ReasonConfirmDialog` ("Undo this? The bill will owe ₹X again.").
- Where: payment, credit-kind opening and bill-less debit note detail → "Apply credit" as the footer's primary while money is left; "Set against" list. Bill and owing opening detail → "Paid by" list. Filtered by `target_id` the link goes to the source, else to the target.

- [ ] **Step 1: Write the failing tests**

```ts
it('posts party, source and only the lines with an amount');
it('shows Go’s refusal on the line it names and keeps what was typed'); // 409 exceeds_outstanding
it('source_not_credit closes nothing: says there is no credit left and re-reads');
it('an undone application is struck through with its reason and offers no Undo');
it('already_reversed closes the dialog, says "This was already undone" and re-reads');
it('a reader without the record permission sees the list and no action');
it('a debit note with a bill, a pending one and a used-up payment offer no Apply credit');
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the tests, `npm run check`, `npm run lint:deps` → PASS.
- [ ] **Step 5: Commit** `feat(credit): apply a credit and undo it, on supplier payments, opening balances, debit notes and bills`.

---

### Task 4: Supplier payments can be cancelled; a supplier's credit is visible

**Files:**

- Create: `credit/components/CreditToApply.svelte`
- Modify: `purchase/{api,queries,view-models}.ts`, `purchase/components/{PaymentDetail,SupplierDetail}.svelte`, the payments section row, `Patterns.svelte`
- Test: `tests/unit/features/credit/credit-to-apply.test.ts`, `tests/unit/features/purchase/{details,mutations,view-models}.test.ts`

**Interfaces:**

- Produces:
  - `cancelPayment(id: string, reason: string): Promise<SupplierPayment | null>`, `cancelPaymentMutation()` (writes the payment; invalidates the supplier side)
  - `CreditToApply` props `{ side; party: { id: string; name: string }; overdue: boolean; canApply: boolean }`: reads `partyCreditsQuery`; nothing while zero. A tray "Credit to apply ₹X" listing each credit (number, date, what is left) with "Apply credit" on its row; `overdue` turns it to warning with "₹X credit not applied. Some bills are overdue." A credit without a number reads "Opening credit".
- `SupplierDetail`: the "Held on account" tile becomes "Credit to apply"; overdue from the supplier's open bills. Cancel sits at the footer's start: "Cancel payment", "The bills it paid will owe again. The payment keeps its number." A cancelled payment: badge "Cancelled", facts "Cancelled {date}" and "Why", no actions.

- [ ] **Step 1: Write the failing tests**

```ts
it('lists each credit oldest first and opens the sheet on the one pressed');
it('is a warning only when a bill is overdue; nothing at zero credit');
it('cancels with a reason; already_cancelled closes, says so and re-reads');
it('a cancelled payment is struck through in the list and offers nothing in its record');
it('the godown (no money read) asks for no credits');
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `feat(purchase): cancel a wrong supplier payment; a supplier's credit to apply with a note when bills are overdue`.

---

### Task 5: `RecordReceiptSheet`, the one way to record a customer's money

**Files:**

- Create: `credit/components/RecordReceiptSheet.svelte`
- Modify: `orders/components/OrderDetail.svelte`, `orders/{index,queries,schemas,view-models}.ts`, `payments/components/{DueDetail,OpeningDetail,CustomerDetail}.svelte`, `src/lib/config/nav.ts` (Payments `create`), `Patterns.svelte`
- Delete: `orders/components/PaymentDialog.svelte`, its schema and test
- Test: `tests/unit/features/credit/record-receipt-sheet.test.ts`, `tests/unit/features/orders/order-detail.test.ts`, `tests/unit/features/payments/{details,payments-app}.test.ts`

**Interfaces:**

- Produces `RecordReceiptSheet` props (the sales-rules web plan builds on these names):
  - `{ open; onOpenChange; customer?: { lead_id: string; name: string }; earmarkOrderId?: string; prefill?: { amountPaise?: number; target?: { kind: 'invoice' | 'opening'; id: string }; orderId?: string }; chequeAt?: string; onRecorded?: (made: CreatedNumber) => void }`
  - Without `customer`: a customer picker (`createLeadPicker`). With `earmarkOrderId`: title "Record token", no bills section, "The order takes this as its token in a moment." Otherwise title "Record receipt", fields amount, method, reference, received on, notes, then `OpenBillsSettlement`; the `target` bill is filled from `amountPaise` and follows the amount until the person edits a line.
  - Method "Cheque" hands over to the register as today (`openChequeHandoff`, with `earmarkOrderId ?? prefill.orderId`); it is not offered on an opening bill.
  - The body: `order_id` alone, or `applications`; never both. Lines over the amount block saving.
- Where: order `quotation_approved` next action (token, `suggested` none), order "Record receipt" whenever `receivable.outstanding_paise > 0`, due, opening bill, customer (footer primary), New menu "Record receipt" → `/payments/customers?new=1` (above "Record cheque"; `?new=1` on that view opens the sheet).
- Field errors: `payment_duplicate_reference` → reference; `date_in_future` → received on; `order_not_awaiting_token` (with the order re-read), `receivable_opening`, `order_settling` → banner or their line.

- [ ] **Step 1: Write the failing tests**

```ts
it('a token posts order_id and no applications');
it('from an invoice: that bill is filled, the rest of the customer’s bills are listed at zero');
it('changing the amount moves the untouched pre-filled line, never an edited one');
it('more than the bills owe is kept on account and says so before saving');
it('choosing another customer clears the lines');
it('cheque hands customer, order and amount to the register and closes');
it('a resend after a network failure keeps the command id'); // same X-Command-Id on both requests
it('a duplicate reference is said on the reference field');
it('order_not_awaiting_token re-reads the order and says it no longer waits');
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the tests, `npm run check`, `npm run lint:dead` → PASS.
- [ ] **Step 5: Commit** `feat(credit): Record receipt, one sheet for a token, a bill or money on account; the payment dialog is gone`.

---

### Task 6: Receipts view and the customer's credit

**Files:**

- Create: `payments/components/ReceiptDetail.svelte`
- Modify: `payments/{views,schemas,view-models}.ts`, `src/params.ts` (`paymentview` + `receipts`), `credit/{api,queries}.ts`, `payments/components/{PaymentsApp,CustomerDetail,CustomerAccountTray,DueDetail,OpeningDetail}.svelte`
- Test: `tests/unit/features/payments/{payments-app,details,view-models,customers}.test.ts`, `tests/unit/features/credit/api.test.ts`

**Interfaces:**

- Produces:
  - `receiptsList(getFilter: () => { customer_lead_id?: string; order_id?: string }, enabled?): InfiniteList<ReceiptRow>`, `receiptQuery(getId): settling query` (moving while `earmark === 'pending'` or `order_effect?.status === 'pending'`; on settle invalidates `queryRoots.orders`, `queryRoots.payments`)
  - `receiptRow(r): PaymentRowVm`; `earmarkText(r): string | null`: pending "Waiting for its order" · held "Token of its order" · applied "Token, set against the invoice" · released + `order_cancelled` "The order was cancelled. The money is on account." · `token_already_recorded` "The order already had a token. The money is on account." · `order_not_awaiting_token` "The order had moved on. The money is on account." · `receipt_cancelled` "The receipt was cancelled."
- `PaymentsApp`: view `receipts`, label "Receipts", after "Customers"; action "Record receipt" (primary) here and on Customers beside Import; the per-view boolean chain becomes a keyed table of view → list, detail, empty words (the third kind of list is the trigger). Row: `RCT-0001 · customer`, method and reference, date, amount, badge (Cancelled / Waiting / On account ₹X / Applied).
- `ReceiptDetail`: facts (amount, on account, refunded, method, reference, received on, notes, recorded by), `SettlingTray` for pending and stalled, `CreditApplications` by source, links to its order, its source order ("Kept from cancelled order SO-0042") and the customer. Footer: "Apply credit" primary while money is on account and it is not cancelled, pending or held. "This order" for the link (Go sends no number on `order_id`).
- `CustomerDetail`: `CreditToApply`, footer "Record receipt", link "Their receipts". `DueDetail`: "Paid by" applications; `customer_credit_to_apply_paise > 0` on an overdue row adds "₹X credit not applied" to its line in the list and the tray in the record; an invoice below zero reads "In credit ₹X" and offers "Apply credit" as `source_kind: 'invoice'`. `OpeningDetail`: an on-account or negative entry offers "Apply credit", an owing one "Record receipt".

- [ ] **Step 1: Write the failing tests**

```ts
it.each(/* the seven earmark rows above */)('earmarkText %s');
it('lists receipts newest first, filtered to the customer in the address');
it('a pending token offers no Apply credit and says it waits; a stalled one says it is slow');
it('an on-account receipt offers Apply credit as the only primary');
it('a due row of a customer with credit says so only when overdue');
it('an overpaid invoice is a source of credit, an opening bill a target');
it('a customer in credit reads "In credit", with no Owes line');
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the tests, `npm run check` → PASS. **Step 5: Commit** `feat(payments): receipts view, a customer's credit to apply, and what paid each bill`.

---

### Task 7: Refunds

**Files:**

- Create: `credit/components/{RefundFields,RecordRefundSheet}.svelte`
- Modify: `credit/{api,queries}.ts`, `payments/components/{ReceiptDetail,DueDetail}.svelte`, `Patterns.svelte`
- Test: `tests/unit/features/credit/refund.test.ts`, `tests/unit/features/payments/details.test.ts`

**Interfaces:**

- Produces:
  - `RefundFields` (method incl. cheque, reference, refunded on), bindable `{ method; reference; refunded_on }`, `errors`, `prefix` for field names (`refund.` inside a cancel)
  - `RecordRefundSheet` props `{ open; onOpenChange; from: { kind: 'receipt'; id: string } | { kind: 'order'; id: string }; customerName: string; maxPaise: number }`: amount starts at `maxPaise`, "At most ₹X"; primary "Refund". Receipt → `POST /orders/receipts/{id}/refunds`; order → `POST /orders/orders/{id}/payments` `{ kind: 'refund' }`. Keyed config, no branches in markup.
  - `refundAdvanceMutation`, `refundOrderMutation`, `undoRefundMutation` (invalidate as Task 1's receipt write)
- Receipt: "Refund" secondary beside "Apply credit"; a "Refunds" section (`RFD-0001`, date, method, amount, "Undone: {reason}" or "Undo" with a reason). Invoice in credit: "Refund" with `from: order`, `maxPaise = -outstanding`.
- Errors: `exceeds_credit` → amount; `date_in_future`, `applied_before_document` → refunded on; `source_not_credit`, `receivable_opening`, `order_settling` → banner.

- [ ] **Step 1: Write the failing tests**

```ts
it('refunds part of an advance: the amount typed, the number in the toast');
it('exceeds_credit is said on the amount and the receipt is read again');
it('an undone refund is struck through and cannot be undone again');
it('a refund on an overpaid invoice goes to its order as kind refund');
it('no Refund on a cancelled, pending or held receipt');
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `feat(credit): refund an advance or an overpaid invoice, and undo a refund`.

---

### Task 8: The order says what its money and stock are waiting for

**Files:**

- Create: `orders/order-money.ts`, `orders/components/OrderMoney.svelte`
- Modify: `orders/queries.ts` (`orderQuery` → `createSettlingQuery`), `orders/components/OrderDetail.svelte`, `orders/view-models.ts` (order row), `payments/components/ChequeDetail.svelte`, `payments/queries.ts` (clear toast)
- Test: `tests/unit/features/orders/{order-money,order-detail}.test.ts`, `tests/unit/features/payments/cheque-errors.test.ts`

**Interfaces:**

- Produces:
  - `orderWait(o: OrderDto, canSeeMoney: boolean): 'token' | 'applying' | 'stock' | 'settlement' | 'receivable' | null` (first that holds: token `pending`; token `applying`; `stock_release`; `cancellation.settlement === 'pending'`; invoiced, not cancelled, no `receivable` for a caller who reads invoices) — `orderQuery` polls while it is not null
  - `orderWaitTray(o): { waiting: string; stalled: boolean } | null`: "Taking the token…" · "Setting the token against the invoice…" · "Releasing stock…" · "Settling the customer's money…" · "Opening the invoice's balance…"
  - `moneyOnOrder(order, payments, receipts): number | undefined`: live earmarked receipts (`pending` + `held`) plus: no receivable → `max(0, paidTotal)`; `invoiced`/`dispatching`/`dispatched` → `max(0, billed − credited − written_off − outstanding)`; `delivered` or later → `max(0, −outstanding)`; `undefined` while a part is unread or forbidden (Go's `order.FreedMoney`)
- `OrderMoney` replaces the Payments section: receipts of the order (`receiptsList({ order_id })`, each linking to its record with `earmarkText`), then the order's payments (cheques, refunds, "Cheque returned", "Moved to an advance" for `transfer_out`); stalled receipts as "RCT-0007 · still waiting since …". The invoice section gains "Paid by" (`CreditApplications` by `target_id`).
- Order list row: "Releasing stock" when `stock_release`.
- Confirm: `order_stock_release_pending`, `order_token_withdrawn` show in the existing confirm alert and re-read the order. "Confirm" is disabled with "Stock is still being released" while `stock_release`.
- `cheque_order_cancelled` (present again): its copy with "Change what it pays" opening `ChequeAllocateSheet`. Clearing a cheque: "Cheque cleared. An order waiting for its token moves on in a moment."

- [ ] **Step 1: Write the failing tests**

```ts
it.each(/* one row per wait, and a settled order → null */)('orderWait %s');
it.each(
	/* quotation_approved, token held, invoiced and part paid, delivered and overpaid, written off in part */
)('moneyOnOrder %s');
it('polls while the token is pending and stops once it is held'); // fake timers: 2 s, 3 s
it('a stalled wait says it is taking longer than usual, with no button');
it('reads neither receipts nor payments without orders.payments.read');
it('order_token_withdrawn reads the order again and drops Confirm when it went back');
it('a cheque of a cancelled order offers to change what it pays');
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the tests, `npm run check` → PASS. **Step 5: Commit** `feat(orders): an order shows its token, receipts and what it is still waiting for`.

---

### Task 9: Cancelling an order asks what happens to the money

**Files:**

- Create: `credit/components/MoneyChoiceFields.svelte`, `orders/components/{CancelOrderDialog,OrderSettlement}.svelte`
- Modify: `orders/{api,queries,schemas}.ts` (`cancelOrder(id, body: CancelOrderBody)`), `orders/components/OrderDetail.svelte`, `Patterns.svelte`
- Test: `tests/unit/features/orders/cancel-order.test.ts`, `tests/unit/features/credit/money-choice.test.ts`

**Interfaces:**

- Consumes: `moneyOnOrder`, `RefundFields`, `RecordRefundSheet`, `ConflictError.chequesInHand`.
- Produces:
  - `MoneyChoiceFields` props `{ amountPaise: number | undefined; value (bindable): { money: '' | 'keep_as_advance' | 'refund'; refund: RefundValue }; canRefund: boolean; errors }`: heading "₹X has come in for this order" (or "Money has come in for this order"), two radio options from the copy list; "Refund it now" opens `RefundFields`; without `orders.payments.record` it is disabled with "You need permission to record payments."
  - `CancelOrderDialog` props `{ order; open; onOpenChange }` (`FormDialog`, danger): reason, then the choice only when `moneyOnOrder` is above 0 or Go asked for it; what happens: before the invoice "Stock held for it is released."; `invoiced` to `dispatched` "Its invoice is reversed by a credit note."; `delivered` or later "Its invoice stays. Make a credit note if goods came back."
  - Refusals: 422 `money` `required` → the choice appears, the reason kept; `money` `not_allowed` → re-read, the choice goes, "No money is on this order any more. Cancel again."; `refund.*` → their fields; 409 `order_has_cheques_in_hand` → the cheques listed (number, amount, "In hand" / "Deposited") each linking to its record; 403 → "You cannot refund this money. Keep it as an advance, or ask someone who records payments."
  - `OrderSettlement` on a cancelled order: pending → `SettlingTray`; settled → "₹X kept as an advance for the customer." / "₹X refunded." (both lines when both); failed → "The order is cancelled, but the money did not move: {the refund's date is before the money came in | more was asked than is left | this reference is already used}. Refund it or use it by hand." with "Refund" (Task 7, the order's money) and a link to the customer's credit; `returned_after_settlement_paise` → warning "The bank returned ₹X after this order was settled." with "Open the advance" to the `transfer_receipt_id` receipt.

- [ ] **Step 1: Write the failing tests**

```ts
it('asks nothing about money when none is on the order'); // body { reason }
it('refuses to send until a choice is made, on the field');
it('sends keep_as_advance with no refund, and refund with method, reference and date');
it('Go asking for a money choice the screen did not show opens it'); // reason still typed
it('lists the cheques in hand with links and changes nothing');
it('a refund dated before the money is said on the refund date'); // errors["refund.refunded_on"] = [before_money]
it.each(/* pending, stalled, settled kept, settled refunded, failed ×3, returned after */)(
	'settlement %s'
);
it('a person without the money read cancels, and is asked only if Go asks');
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `feat(orders): cancelling an order asks whether its money is kept or refunded, and shows how it settled`.

---

### Task 10: Cancelling a receipt asks what its order does

**Files:**

- Create: `payments/components/CancelReceiptDialog.svelte`
- Modify: `credit/{api,queries,view-models}.ts`, `payments/components/ReceiptDetail.svelte`, `orders/index.ts` (`orderQuery`, `paymentsQuery`, `moneyOnOrder`), `orders/components/OrderMoney.svelte`
- Test: `tests/unit/features/payments/cancel-receipt.test.ts`, `tests/unit/features/orders/order-detail.test.ts`

**Interfaces:**

- Produces:
  - `cancelReceipt(id: string, body: CancelReceiptBody): Promise<Receipt | null>`, `cancelReceiptMutation()` (writes the receipt; invalidates as a receipt write)
  - `orderChoices(receipt, orderState: OrderState | undefined): OrderChoice[]`: earmark `held` only: `token_paid` → `back_to_quotation`, `cancel_order`; `confirmed`, `packed` → `keep`, `back_to_quotation`, `cancel_order`; state unreadable → all three (Go decides); else none
  - Labels: "Keep the order without a token", "Send the order back to its quotation" (hint on confirmed and packed: "Its stock is released."), "Cancel the order too" (then `MoneyChoiceFields` for money on the order besides this receipt).
- Dialog: "The bills it paid will owe again. The receipt keeps its number." A token applied to an invoice: "The invoice will owe ₹X again." `pending` → "Cancel receipt" disabled, "Its order is still taking it."; refunded → disabled, "Undo its refund first."; an `order_transfer` receipt reads its source order (`from_order_id`) and offers "Cancel receipt" only when that order's `cancellation.transfer_receipt_id` is this receipt, else disabled with the `order_transfer_not_returned` copy.
- `order_choice_not_allowed` re-reads the order and shows the new choices with the code's line.
- After: `order_effect` pending → `SettlingTray` "Changing the order…"; applied → "The order went back to its quotation." / "The order was cancelled." / "The order stays without a token."; failed → "The order did not change: {it had moved on | its money had changed}." with "Open the order". The order shows the same from `receipt_effects` in `OrderMoney`: "RCT-0007 was cancelled on {date}, but this order did not follow."

- [ ] **Step 1: Write the failing tests**

```ts
it.each(/* held×3 states, applied, released, none, unreadable */)('orderChoices %s');
it('sends only a reason for a receipt of no order');
it('requires a choice for a held token and sends it');
it('cancel_order with other money on the order asks keep or refund; with none it does not');
it('order_choice_not_allowed shows the choices the order offers now');
it('money kept from a cancelled order is cancellable only when the bank returned it');
it.each(/* pending, applied, failed ×2 */)('order effect %s');
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `feat(payments): cancel a wrong receipt and choose what its order does`.

---

### Task 11: Dispatch: withdrawn notes and packed again

**Files:** Modify `dispatch/{schemas,view-models}.ts`, `src/params.ts` (`dispatchview` + `withdrawn`), `dispatch/components/ConsignmentNoteDetail.svelte`; Test `tests/unit/features/dispatch/dispatch.test.ts`

**Interfaces:** Go withdraws a note when its order goes back to its quotation; the next pack makes the same note `pending` again. A cancelled order's note is `failed`, as today.

- View "Withdrawn" last, empty "No withdrawn notes" / "A note is here when its order went back to its quotation before dispatch." No transition from `withdrawn`; tray "Withdrawn {date}. Its order went back to its quotation, so it must not leave. Packing the order again opens this note again."
- Timeline: "Packed" from `packed_at`, "Withdrawn" from `withdrawn_at`.
- `pending_repack` (the order was packed again while this note was `dispatching`): "Packed again at {time}: {n} boxes, {weight}, {carrier}." While `dispatching` it adds "Used if this dispatch does not go through."; on a `dispatched` or `failed` note it stays as a record, the line alone.
- `invalid_status_transition` on a note withdrawn meanwhile: re-read, the tray says it.

- [ ] **Step 1: Write the failing tests**

```ts
it('withdrawn has no next step, its own view and the date it was withdrawn');
it('names the second packing from pending_repack, without replacing the first');
it('a press on a note withdrawn meanwhile reads it again and offers nothing');
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `feat(dispatch): withdrawn notes have their own view; a second packing is named`.

---

### Task 12: Import: apply oldest first for every party

Waits for Go AC3 (`feat/apply-credit-import-proposal` with its fix wave). Re-pin to that merge first, in its own commit, with the audit lines `post:/orders/imports/{}/credit-applications` "Applied an import's customer credits" and `post:/purchase/imports/{}/credit-applications` "Applied an import's supplier credits".

**Files:**

- Create: `credit/components/{ImportCreditAction,ImportCreditSheet}.svelte`, `credit/import-credit.svelte.ts`
- Modify: `credit/{api,queries}.ts`; `imports/workbook/land.ts` (`creditImportsOf`), `imports/components/{WorkbookImport,BookRunStep,PastImports}.svelte`, `imports/book/book-run.svelte.ts` (expose `importIdOf`)
- Test: `tests/unit/features/credit/import-credit.test.ts`, `tests/unit/features/imports/{workbook-plan,book-run}.test.ts`

**Interfaces:**

- Produces:
  - `previewImportCredits(side, importId, signal?)`, `applyImportCredits(side, importId, fingerprint)`
  - `creditImportsOf(sheetKind, importId): { side: CreditSide; importId: string }[]`: an open-bills file lands `opening_receivables` under the import's own id and `opening_payables` under `derivedId(importId, 'opening_payables')` → both sides; other kinds → `[]`. Past imports carry Go's own id and kind per row: one side.
  - `createImportCreditRun(o: { apply: (fingerprint: string) => Promise<ApplyImportCreditsResponse> })`: `{ state: 'idle' | 'running' | 'stopped' | 'failed' | 'done'; applied; skipped; remaining; error; start(fingerprint); stop() }`. It sends `next_fingerprint` again while Go answers one; `stop()` ends after the batch in flight; each batch has its own command id.
  - `ImportCreditAction` props `{ side; importId }`: needs read and record; nothing while the preview is loading, empty or 404. Button "Apply oldest first for every party" ("Customers" / "Suppliers" named when both sides show).
- Sheet: totals ("₹X of credit on N bills of M customers. ₹Y stays on account."), the parties with their lines (50 shown, "Show all"), primary "Apply to M customers". Running: "214 of 612 done", "Stop". Done: "Applied ₹X for M customers", the skipped by name ("changed since the preview" / "could not be applied"), "Preview again" when any was skipped or it stopped.
- Errors: 422 on `fingerprint` and 409 `nothing_to_apply` → the preview is read again ("Every credit of this import is already applied." when empty); a network failure → failed, counts kept, "Preview again" (what was applied is no longer proposed, so nothing is applied twice).

- [ ] **Step 1: Write the failing tests**

```ts
it('creditImportsOf names both sides of an open-bills file with the derived payables id');
it('confirms exactly the fingerprint shown, then follows next_fingerprint to the end');
it('adds applied, skipped and remaining over the batches: they sum to the parties previewed');
it('Stop ends after the batch in flight and offers a fresh preview');
it('a network failure keeps the counts and never re-sends by itself');
it('a fingerprint Go refuses takes a new preview and asks again');
it(
	'is offered on the open-bills result, the whole-book result and a past import, and nowhere else'
);
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** the tests, `npm run verify` → PASS. **Step 5: Commit** `feat(imports): apply an import's credits oldest first for every customer and supplier`.

---

### Task 13: Browser suites

**Files:** Create `tests/e2e/credit.spec.ts`; modify `tests/e2e/{orders,payments,purchase-writes,dispatch,new-menu,workbook-import}.spec.ts`, `tests/a11y/routes.spec.ts` (`/payments/receipts`, a receipt, a cancelled order, `/dispatch/withdrawn`)

- [ ] **Step 1: Write the specs**, each on its own mock state:

```ts
test('a receipt over two bills: settle oldest first, edit one, the rest on account');
test('a refusal on the second bill sent shows on that bill');
test('apply an opening credit, undo it with a reason, the bill owes again');
test('token: recorded, pending, then the order moves to token paid without a reload');
test('cancel an order with a token: no choice refused, refund chosen, settled');
test('cancel refused by cheques in hand lists them');
test('cancel a held token and send the order back');
test('cancel a supplier payment: its bills owe again');
test('keyboard only: open, settle oldest first, save');
```

- Fit: the receipt, apply and cancel surfaces and the Receipts view at `FIT_SCREENS` with `expectScreenFits`, and `SHORT_SCREENS` with `expectScreenReachable`. `request-budget.spec.ts` unchanged: an order detail adds one read (its receipts).

- [ ] **Step 2: Run** `npm run build`, then the touched specs on chromium and `npm run test:a11y` → PASS. **Step 3:** screenshot each new surface, light and dark, at 1366×768 and 1920×945. **Step 4: Commit** `test(credit): browser coverage of receipts, credit, refunds and cancels`.

---

### Task 14: Live suite and the heavy run

**Files:** Create `tests/live/credit.live.spec.ts`

- [ ] **Step 1: Write the live spec** (real Go, its own customer and supplier; what it recorded is cancelled afterwards, nothing deleted): a receipt with no bills, one over two bills, apply and undo; a token until the order is `token_paid`, invoiced until it is `applied`; refund part of an advance and undo it; cancel an order with a held token, both choices; cancel a held token receipt with each order choice; cancel a supplier payment that paid an opening bill; apply an import's credits. Assert Go's figures (`credit_to_apply_paise`, `outstanding_paise`) before and after each.
- [ ] **Step 2: Heavy run once:** `npm run verify`, `npm test`, `npm run build`, full chromium e2e, `test:a11y`, `test:live`, `test:lhci`; visual baselines by `[regen-visuals]` in the merge's subject. One review of the whole branch, one fix wave.
- [ ] **Step 3: Commit** `test(live): customer and supplier credit against real Go`.

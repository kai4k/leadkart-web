# Wave 1 sales rules: web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Business rules page shows only the switches Go reads; an order confirms without an advance when none is due, says what advance is due and paid, offers "Record advance" and "Confirm without advance", shows whether its stock is held (with Try again when short) and whether the dispatch gate is met; Dispatch records the e-way bill and words the ₹50,000 gate; the Orders app gains a Schemes view and quotation lines take a scheme; invoices and credit notes carry a manual IRN with the INV-01 JSON download.

**Architecture:** Each feature extends the feature that owns its screen (`company-settings`, `orders`, `dispatch`), plus one new feature `src/lib/features/schemes/` (gateway, schemas, queries, view-models, components) that `orders` imports through its `index.ts` barrel. Gateway → Service → ViewModel → Component; every write is `createResourceMutation({ fn, writes, invalidate })` and the answer is the refetch; components match the typed error subclass and the problem `code`. New render logic goes into new small view-model files (`orders/advance.ts`, `orders/stock.ts`, `dispatch/eway.ts`, `orders/einvoice.ts`) because `orders/view-models.ts` is already 664 lines (`check-loc-budgets`).

**Tech Stack:** SvelteKit (adapter-node BFF), Svelte 5 runes, svelte-query, zod (generated contract), bits-ui via `ui/`, Vitest (server + client/jsdom projects, `mount` / `flushSync`), Playwright (e2e on the mock, a11y, live).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w1-sales-rules-design.md` ("Screens", "API contract sketch", "Controller's calls"). Go plan: `D:/Development/leadkart-web/docs/superpowers/plans/2026-12-17-w1-sales-rules-go.md` (the wire names below are its Produces).

**Repo:** `leadkart-web`, one branch per lane in a `D:/tmp` clone (no worktrees). Read `CLAUDE.md` and `docs/svelte-canon-prompt.md` first; run the Svelte MCP `svelte-autofixer` on every component you write.

**Depends on:**

- Apply credit plan 4 (web) merged: `RecordReceiptSheet` (props `customer`, `earmarkOrderId?`, `prefill?: { amountPaise? }`, `open`, `onOpenChange`) from `#lib/features/credit/index.ts`; the orders `PaymentDialog` deleted.
- Each lane's Go lane merged on `leadkart-go` `main` (Go lanes merge only after their heavy run, so a web lane pins the whole Go lane, never a single Go task), then `npm run openapi:codegen` at that commit (the contract and the live suite's backend): WL0 ← Go L0; WL1 ← Go L1; WL2 ← Go L2; WL3 ← Go L3; WL4 ← Go L4, roadmap 1.8 web (the invoice snapshot block) and 1.12 web (the Invoices app and its list).
- The 1.3 quick-fix lane (hides the 17 dead switches today, by hand) is superseded by Task 1: its hand list is deleted, not extended.

## Lanes, order, parallelism

| Lane                     | Tasks | Branch                           | Starts                                                                                |
| ------------------------ | ----- | -------------------------------- | ------------------------------------------------------------------------------------- |
| WL0 switches             | 1     | `feat/w1-web-switch-liveness`    | after Go L0 merges                                                                    |
| WL1 credit sales + stock | 2-7   | `feat/w1-web-credit-sales-stock` | after Go L1 and apply credit 4 merge; after WL0                                       |
| WL2 e-way bill           | 8-9   | `feat/w1-web-eway-bill`          | after Go L2 merges (parallel to WL1)                                                  |
| WL3 schemes              | 10-13 | `feat/w1-web-schemes`            | after the Go L3 lane merges; Tasks 12-13 after WL1 merges (both edit `OrderDetail`)   |
| WL4 e-invoice            | 14-15 | `feat/w1-web-einvoice-irn`       | after Go L4, 1.8 web and 1.12 web merge; rebases on WL1 and WL2 (shared failure copy) |
| Heavy run                | 16    | each lane's branch               | last task of each lane                                                                |

## Global Constraints

- **Copy (exact, English only, through `src/lib/i18n/locales/en.json`):** "Advance", "Advance paid" (the `token_paid` label in `src/lib/utils/wire-labels.ts`), "Record advance", "Confirm order", "Confirm without advance", "Advance ₹X of ₹Y received", "No advance asked", "Waived by N: reason", "Orders will confirm with no money check.", "Reserving stock…", "Stock is short", "Try again", "X of Y in stock", "Pack waits until the stock is held.", "Stock short", "Dispatch waits for full payment: ₹X due", "Dispatch waits for the advance: ₹X due", "E-way bill", "Add e-way bill", "Change", "Over ₹50,000: add the e-way bill", "Over ₹50,000: add the e-way bill before dispatch", "Left without e-way bill", "Schemes", "New scheme", "Activate", "Deactivate", "10 + 1 free", "E-invoice", "Not needed", "IRN pending", "Registered", "Record IRN", "Paste the IRP response", "Download e-invoice JSON". The web says "advance" wherever Go says token (spec call 21); Go's `token_paid` and routes are unchanged.
- **Errors** (typed subclass + `code`, never the message): `advance_not_met` (409, body `required_paise`, `paid_paise`), `below_advance` (422 on `amount_paise`, body `required_paise`), `order_stock_not_held`, `order_stock_not_short`, `eway_bill_required`, `invoice_pending`, `note_closed`, `schemes_off` / `scheme_not_applicable` (on `items[i].scheme_id`), `scheme_not_found`, `irn_already_recorded`, `irn_does_not_match` (on `irn` / `signed_qr`), `einvoice_off`, `irn_not_required`; dispatch failure codes `payment_gate_not_met`, `einvoice_pending`. Reused codes the screens also handle: `order_token_withdrawn` (plan 2's confirm refusal: refetch, the token is gone) and `version_conflict` (schemes). Each new code joins `CODES` in `src/lib/api/code-copy.ts` (the `errors.code.*` registry) and gains a line in `en.json`'s error copy block (beside `order_stock_not_held`, line ~556, whose copy is generalised to "This order's stock is not held yet, so it can't be packed, invoiced or dispatched.").
- **Patterns:** `AppFrame` / `ListPane` / `ListToolbar` (filters, search) / `ListRow` / `DetailPane` / `ActionFooter` (one primary button per view) / `SectionNav`; `FormSheet` + `useForm` for every sheet; `ReasonConfirmDialog` (`reasonMaxLength={500}`) for a reasoned action; `SettlingTray` (`#lib/components/feedback/SettlingTray.svelte`) for a saga wait; `Alert variant="tray"` for a gate; `MissingFieldNote` for a record's gap; `StatusPill` for row states; `EmptyState` / `LoadingState`; `LazyComponent` for every sheet and dialog. No raw `<table> <input> <select> <textarea>`; tokens only; no px; `CalendarDate` + `toDateOnly` / `fromDateOnly`; money paise on the wire, rupees typed (`rupeesToPaise` / `paiseToRupees`).
- **Lists:** every list this plan adds or changes has filters, search where Go searches, empty / loading / error states and a phone layout (`AppFrame` gives it). Sorting waits for roadmap 3.1; the sorts it must add are named in each list task. Export waits for 1.15 (its `ExportAction` joins these lists there).
- **Audit copy:** every write path a lane's codegen brings gains its `audit.request.<method>:<path>` line in `en.json` in that lane (`scripts/arch/check-i18n-keys.mjs` fails a missing or unused key): WL1 `post:/orders/orders/{}/stock-reservations`; WL2 `put:/dispatch/consignment-notes/{}/eway-bill`; WL3 `post:/orders/schemes`, `patch:/orders/schemes/{}`, `post:/orders/schemes/{}/activation`, `post:/orders/schemes/{}/deactivation`; WL4 `post:/orders/invoices/{}/irn`, `post:/orders/credit-notes/{}/irn`. The retired `post:/orders/orders/{}/token-payment` line is apply credit plan 4's to remove, not this plan's to edit.
- **Routes and nav:** people and tenants never in a URL; schemes are business records (`/orders/schemes/{id}`). `src/lib/config/nav.ts` is the one source; a new route adds an a11y check to `tests/a11y/routes.spec.ts`; a new shared component joins `/styleguide` (`src/routes/(dev)/styleguide/Patterns.svelte`) in its commit (this plan adds none: every new component is feature-local).
- **Shared test files:** WL1 Task 7 creates `tests/live/sales-rules.live.spec.ts`; WL2, WL3 and WL4 append to it (and to `tests/a11y/routes.spec.ts`, `tests/e2e/orders.spec.ts`) and never create it again; the merges are textual.
- **Tests:** schema faker over `src/lib/api/generated` (`tests/support/fake/`): override only what a test cares about, assert only on overridden values; the mock server (`tests/e2e/mock-server/server.mjs`, fixtures registered by each spec) for e2e; `tests/live/` against real Go for the contract.
- **Protected files untouched:** `src/routes/(app)/+layout.svelte`, the hash-pinned server files, `.dependency-cruiser.cjs`, arch thresholds, `scripts/arch/allowlists/phase2-rebuild-pending.json`, the tokens fixture, visual baselines.
- **Reuse:** `RecordReceiptSheet` is the one way to record money (the advance included); the orders stock tray and the dispatch note tray use `SettlingTray`, never a copy.
- **Commits:** Conventional Commits, `git add <paths>`, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`, amend or push.

## Review Focus

1. **An order with no advance due shows "Confirm order" at `quotation_approved`; the stones skip "Advance paid".** A policy change between page load and press answers 409 `advance_not_met`: the detail refetches and shows the advance tray with "Record advance" as the primary. Tests: Task 2 `orderJourney: no advance due skips the Advance paid stone`, Task 3 `OrderDetail: advance_not_met refetches and offers Record advance`.
2. **"Confirm without advance" only for `orders.credit.override`, always with a reason.** Without the permission the button is absent; the reason travels as `credit_override_reason`; the waived line names who and why. Test: Task 3 `OrderDetail: confirm without advance sends the reason`.
3. **Pack is disabled while stock is not held, and a stale screen pressing it meets 409 `order_stock_not_held`.** The tray, not a toast, carries the answer after the refetch. Tests: Task 5 `stockTray: short names each line`, `OrderDetail: pack 409 refetches into the stock tray`.
4. **Under block the Dispatch action is disabled while `eway_needed`; under warn it is enabled with the tray.** A stale screen meets 409 `eway_bill_required` and opens the e-way sheet. Test: Task 8 `ConsignmentNoteDetail: block disables Mark dispatched until the e-way bill is added`.
5. **The IRP response pasted is parsed client-side into the four fields; Go still judges the match.** A mismatch shows on `irn` or `signed_qr`. Tests: Task 14 `parseIrpResponse` table, `RecordIrnSheet: irn_does_not_match marks the field`.
6. **Free units never change the money shown.** "10 + 1 free" on the line; totals and taxable value from Go unchanged. Test: Task 12 `lineQuantityText: free units` and `QuoteLinesEditor: the scheme's free units show before saving`.

---

## File Structure

| Path                                                                                                                                                                                                                        | Responsibility                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `src/lib/api/generated/*` (regenerated per lane)                                                                                                                                                                            | Contract                                                               |
| `src/lib/features/company-settings/view-models.ts` (modify)                                                                                                                                                                 | `in_use` filter; `NOT_READ_YET` deleted; the no-money-check note       |
| `src/lib/features/orders/{advance.ts,stock.ts,einvoice.ts}` (create)                                                                                                                                                        | Advance / journey / dispatch-gate, stock tray, e-invoice render shapes |
| `src/lib/features/orders/{api.ts,queries.ts,schemas.ts,view-models.ts,filter-fields.ts,index.ts}` (modify)                                                                                                                  | Confirm body, retry stock, list `stock` filter, row pill, IRN gateway  |
| `src/lib/features/orders/components/{OrderDetail,OrdersApp,QuoteLinesEditor}.svelte` (modify); `{AdvanceTray,StockTray,DispatchGateTray,EinvoiceBlock,RecordIrnSheet}.svelte` (create)                                      | Order screens                                                          |
| `src/lib/features/dispatch/{eway.ts,api.ts,queries.ts,schemas.ts,view-models.ts,filter-fields.ts}`, `components/{ConsignmentNoteDetail,DispatchApp,EwayBillSheet}.svelte`                                                   | E-way bill                                                             |
| `src/lib/features/schemes/{index.ts,api.ts,schemas.ts,queries.ts,view-models.ts,filter-fields.ts}`, `components/{SchemesList,SchemeDetail,SchemeFormSheet,SchemePicker}.svelte` (create)                                    | Schemes                                                                |
| `src/params.ts`, `src/lib/config/nav.ts`, `src/lib/features/auth/permissions.ts`, `src/lib/utils/wire-labels.ts`, `src/lib/i18n/locales/en.json` (modify)                                                                   | Route kind, nav, permissions, labels, copy                             |
| `tests/unit/features/{company-settings,orders,dispatch,schemes}/*`, `tests/e2e/{company-settings,orders,dispatch}.spec.ts`, `tests/e2e/schemes.spec.ts`, `tests/a11y/routes.spec.ts`, `tests/live/sales-rules.live.spec.ts` | Tests                                                                  |

---

### Task 1 (WL0): The Business rules page shows only what Go reads

**Files:**

- Modify: `src/lib/features/company-settings/view-models.ts` (delete `NOT_READ_YET`; `isEditable` reads `option.in_use`), `components/CompanySettingsForm.svelte` (the note), `en.json`
- Test: `tests/unit/features/company-settings/{view-models,advance-field,settings-form}.test.ts`, `tests/e2e/company-settings.spec.ts`

**Interfaces:**

- Consumes `in_use: boolean` (required; Go Task 1) on the openapi schema `CompanySettingOption` (the web's alias `CompanySettingOptionDto`).
- `settingGroups(options)` drops every option with `in_use === false` (and read-only kinds as today); `draftOf` holds no draft for them, so they are never sent.
- `export function noMoneyCheck(draft: Draft): boolean` — `draft['payment.advance_mode'] === 'none' && draft['credit.enabled'] === false`; the form shows "Orders will confirm with no money check." (`Alert variant="tray"`, neutral) under the advance field while true.
- `advanceFieldOf` unchanged (the percent / rupee unit already follows the mode); its tests gain the `none` default.
- On real Go the note can show only once Go L1 is on main: until Go Task 4 the advance keys are `in_use: false` and hidden. The mock tests cover it now; WL1 Task 7's live spec checks it on real Go.

- [ ] **Step 1: Write the failing tests**

```ts
it('settingGroups shows only settings Go reads', ...) // two options, one in_use false → one field; a group left empty is dropped
it('draftOf holds no draft for a setting not in use', ...)
it('noMoneyCheck: advance none and credit off', ...) // none+off true; none+on false; percent+off false
it('the form says orders confirm with no money check', ...) // mount, flushSync: the note shows, then hides when credit is switched on
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/features/company-settings` → FAIL.
- [ ] **Step 3: Implement**; `npm run openapi:codegen` at Go L0's merge commit.
- [ ] **Step 4: Run** Step 2, `npx playwright test tests/e2e/company-settings.spec.ts` (an option fixture with `in_use: false` is absent from the page) → PASS.
- [ ] **Step 5: Commit** `feat(company-settings): show only the business rules Go reads (in_use); say when orders confirm with no money check`.

---

### Task 2 (WL1): The order's advance, journey and next action

**Files:**

- Create: `src/lib/features/orders/advance.ts`
- Modify: `orders/view-models.ts` (move `JOURNEY`, `orderStones`, `NEXT`, `nextOrderAction` into `advance.ts`, re-exported), `orders/schemas.ts` (the regenerated `OrderDto.advance`, `dispatch_gate`), `src/lib/utils/wire-labels.ts` (`token_paid: 'Advance paid'`), every importer of the moved names (mechanical)
- Test: `tests/unit/features/orders/advance.test.ts`, update `view-models.test.ts`

**Interfaces:**

- Consumes `OrderDto.advance?: { mode: 'none'|'any_amount'|'percent'|'fixed'; required_paise: number; paid_paise: number; met: boolean; waived: boolean }` and `OrderDto.dispatch_gate?: { rule: 'none'|'advance_met'|'full_payment'; met: boolean; needed_paise: number; counted_paise: number; cheques_in_hand_paise: number }` (Go Task 5).
- `export const advanceDue = (o: Pick<OrderDto, 'advance'>): boolean` — `advance` present and `required_paise > 0`.
- `export function orderStones(o: Pick<OrderDto, 'state' | 'advance'>): Stone<OrderState>[]` — the journey without `token_paid` when no advance is due and the order never passed it; otherwise as today.
- `export type OrderActionKey = 'advance' | 'confirm' | 'pack' | 'invoice' | 'complete'`; `export function nextOrderAction(o: Pick<OrderDto, 'state' | 'advance' | 'stock_state'>): { key: OrderActionKey; label: string; disabledReason?: string } | null`:
  - `quotation_approved`: advance due and not met → `{ advance, 'Record advance' }`; else `{ confirm, 'Confirm order' }`;
  - `token_paid`: advance met (or none due) → `{ confirm, 'Confirm order' }`; short (a cheque token, or the policy raised since) → `{ confirm, 'Confirm order', disabledReason: 'The advance recorded is short: ₹X of ₹Y' }` — never "Record advance": Go earmarks a receipt only at `quotation_approved` (a second one is `order_not_awaiting_token`) (pre-flight S10);
  - `confirmed`: `{ pack, 'Pack order', disabledReason: 'Pack waits until the stock is held.' }` unless `stock_state === 'held'`;
  - the rest as today.
- `export interface AdvanceTrayVm { line: string; waived?: string; tone: 'neutral' | 'warning' }`; `export function advanceTray(o): AdvanceTrayVm | null` — null when no advance is due; "Advance ₹X of ₹Y received" (`any_amount`: "Any advance received: ₹X"); `waived` from the existing `creditOverrideText`.
- `export function dispatchGateTray(o): string | null` — null unless the order is `invoiced` and `dispatch_gate` is present and not met (Go also sends it after dispatch; a delivered order never says "Dispatch waits"); `full_payment` → "Dispatch waits for full payment: ₹X due" (X = `needed_paise − counted_paise`), `advance_met` → "Dispatch waits for the advance: ₹X due".

- [ ] **Step 1: Write the failing tests**

```ts
it('orderJourney: no advance due skips the Advance paid stone', ...) // quotation_approved, advance required 0 → no token_paid stone
it('orderJourney: an advance due keeps the Advance paid stone', ...)
it('nextOrderAction: Record advance while the advance is short', ...)
it('nextOrderAction: Confirm order when no advance is due', ...)
it('nextOrderAction: a short advance at token_paid disables Confirm and never offers Record advance', ...)
it('nextOrderAction: Pack is disabled until the stock is held', ...) // awaiting / short → disabledReason; held → none
it('advanceTray: received of due, any amount, waived', ...)
it('dispatchGateTray: full payment and advance wording; met → null', ...) // and delivered with the gate unmet → null
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/features/orders` → FAIL.
- [ ] **Step 3: Implement**; regenerate the contract at Go L1's merge commit.
- [ ] **Step 4: Run** Step 2, `npm run check`, `npm run arch:check` → PASS.
- [ ] **Step 5: Commit** `feat(orders): the journey and next action follow the advance due; "advance" replaces "token" on screen`.

---

### Task 3 (WL1): Record advance, confirm without advance, the advance and dispatch-gate trays

**Files:**

- Create: `orders/components/{AdvanceTray,DispatchGateTray}.svelte`
- Modify: `orders/components/OrderDetail.svelte` (primary action from `nextOrderAction`; "Record advance" opens `RecordReceiptSheet` with `earmarkOrderId` and `prefill.amountPaise = required − paid` (none under `any_amount`); "Confirm without advance" in `ActionFooter` as a secondary when the advance is short and `session.canAny(P.ordersCreditOverride)`, opening `ReasonConfirmDialog`; at `token_paid` with a short advance the `AdvanceTray` adds "To record a full advance, cancel this one from its receipt first." linking the token receipt in Payments), `orders/api.ts` (`confirmOrder(id, { credit_override_reason? })` unchanged in shape; `AdvanceNotMetProblem` parsed), `orders/queries.ts` (`confirmOrderMutation` invalidates the order, list and the customer's account), `src/lib/api/{errors.ts,code-copy.ts}`, `en.json`
- Test: `tests/unit/features/orders/{order-detail,mutations,api}.test.ts`

**Interfaces:**

- 409 `advance_not_met` → the mutation's refetch; at `quotation_approved` the detail shows `AdvanceTray` with "Record advance" as the primary; at `token_paid` it lands in the short-advance state (Confirm disabled with the shortfall, Confirm without advance), never the receipt sheet; no toast. 409 `order_token_withdrawn` → refetch (the order is back at `quotation_approved`).
- `src/lib/api/errors.ts` `copyValuesOf` reads `required_paise` (and `paid_paise`) from the problem body, so the copy can say the amounts; the extended problem schema gains them.
- `RecordReceiptSheet` (credit feature) maps 422 `below_advance` on `amount_paise` to the field with "At least ₹X (the advance due)" from `required_paise` — one line added to its error map in `src/lib/features/credit/` (owned there; this task adds the copy and the test).
- `DispatchGateTray` shows from `invoiced` on when `dispatchGateTray(o)` is not null.

- [ ] **Step 1: Write the failing tests**

```ts
it('OrderDetail: Record advance opens the receipt sheet prefilled with the advance due', ...) // earmarkOrderId = order id, amount = required − paid
it('OrderDetail: confirm without advance sends the reason', ...) // with orders.credit.override; body { credit_override_reason }
it('OrderDetail: no override permission, no Confirm without advance', ...)
it('OrderDetail: advance_not_met refetches and offers Record advance', ...)
it('OrderDetail: advance_not_met at token_paid lands in the short-advance state, not the receipt sheet', ...)
it('OrderDetail: order_token_withdrawn refetches', ...)
it('copyValuesOf reads required_paise and paid_paise', ...)
it('OrderDetail: the dispatch gate tray on an invoiced order', ...)
it('RecordReceiptSheet: below_advance marks the amount with the advance due', ...)
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/features/orders tests/unit/features/credit` → FAIL.
- [ ] **Step 3: Implement**; `svelte-autofixer` on each component.
- [ ] **Step 4: Run** Step 2 → PASS.
- [ ] **Step 5: Commit** `feat(orders): record the advance from the order, confirm without it under override, and show the advance and dispatch gate`.

---

### Task 4 (WL1): Dispatch failure copy for the payment gate

**Files:** Modify `src/lib/features/dispatch/view-models.ts` (`dispatchFailure` copy table gains `payment_gate_not_met`), `en.json` ("Payment due before dispatch: the order's invoice is not paid as the company's dispatch rule asks. Record the payment on the order, then dispatch again."); Test `tests/unit/features/dispatch/dispatch.test.ts`.

- [ ] **Step 1: Write the failing test** `it('dispatchFailure: payment_gate_not_met says what to do and offers retry', ...)` (`canRetryDispatch` true).
- [ ] **Step 2-4:** FAIL → implement → PASS (`npx vitest run tests/unit/features/dispatch`).
- [ ] **Step 5: Commit** `feat(dispatch): explain a dispatch refused by the payment gate`.

---

### Task 5 (WL1): The order's stock: reserving, held, short, Try again

**Files:**

- Create: `orders/stock.ts`, `orders/components/StockTray.svelte`
- Modify: `orders/api.ts` (`retryStockReservation(id): Promise<OrderDto | null>` → `POST /v1/orders/orders/{id}/stock-reservations`), `orders/queries.ts` (`retryStockReservationMutation()`; `packOrderMutation` and `generateInvoiceMutation` map 409 `order_stock_not_held` to a refetch), `orders/components/OrderDetail.svelte`, `en.json`
- Test: `tests/unit/features/orders/{stock,order-detail,mutations,api}.test.ts`

**Interfaces:**

- Consumes `OrderDto.stock?: { state: 'none'|'awaiting'|'held'|'short'; requested_at?: string; shortfalls: { product_id; sku; description; requested_quantity; available_quantity }[]; gap?: { batch_id; batch_number; field }; stalled: boolean }` and `OrderDto.stock_state` (Go Task 11).
- `export type StockTrayVm = { kind: 'moving'; stalled: boolean } | { kind: 'short'; lines: { label: string; detail: string }[]; gap?: { batch: string; field: string } } | null`; `export function stockTray(o): StockTrayVm` — `held` / `none` → null; `awaiting` → moving ("Reserving stock…", the stalled warning when `stalled`); `short` → each line "SKU description: X of Y in stock".
- `StockTray` renders `SettlingTray` for moving and an `Alert variant="tray"` (warning) for short with **Try again** (`orders.orders.manage`) and a `MissingFieldNote` naming the batch and field when `gap` is present (text only: the Stock app routes by product, and the gap names a batch).
- 409 `order_stock_not_short` on Try again → refetch (another person retried).

- [ ] **Step 1: Write the failing tests**

```ts
it('stockTray: awaiting, stalled, held, short', ...)
it('stockTray: short names each line', ...)
it('StockTray: Try again posts and the answer is the order', ...)
it('OrderDetail: pack 409 refetches into the stock tray', ...)
it('OrderDetail: Pack disabled with its reason while stock is not held', ...)
```

- [ ] **Step 2-4:** FAIL → implement (`svelte-autofixer`) → PASS (`npx vitest run tests/unit/features/orders`).
- [ ] **Step 5: Commit** `feat(orders): show whether the order's stock is held; a short order says what is missing and can try again`.

---

### Task 6 (WL1): The orders list filters short stock

**Files:** Modify `orders/filter-fields.ts` (`RecordUrlFilters.stock?: string`; `ORDER_FILTER_FIELDS` gains `{ key: 'stock', label: 'Stock', type: 'select', options: [{ value: 'short', label: 'Stock short' }] }`), `orders/view-models.ts` (`orderListParams` passes `stock`; `orderRow` gains a `StatusPill` "Stock short" when `stock_state === 'short'`), `orders/api.ts` (list param), `components/OrdersApp.svelte` (nothing beyond the fields: `filterAccept` already reads them); Test `tests/unit/features/orders/view-models.test.ts`, `tests/e2e/orders.spec.ts`.

**Sorts named for 3.1:** placed (default), grand total, customer name.

- [ ] **Step 1: Write the failing tests** `it('orderListParams passes stock=short', ...)`, `it('orderRow: a short order carries the Stock short pill', ...)`, e2e `orders list filters short stock` (the chip shows; the mock sees `stock=short`).
- [ ] **Step 2-4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(orders): filter the orders list by short stock; short orders carry a pill`.

---

### Task 7 (WL1): End to end, a11y and live for credit sales and stock

**Files:** Modify `tests/e2e/orders.spec.ts`, `tests/a11y/routes.spec.ts` (the order detail with the advance and stock trays: no new route, a new state of an existing check), Create `tests/live/sales-rules.live.spec.ts` (helpers from `tests/live/{flows,company,api}.ts`).

- [ ] **Step 1: Write the specs**

```ts
// e2e (mock)
test('a credit sale confirms with no advance step', ...) // advance required 0 → "Confirm order" → confirmed; stones without Advance paid
test('an advance due is recorded from the order, then confirmed', ...)
test('confirm without advance asks a reason', ...)
test('a short order shows its lines and tries again', ...) // stock short → Try again → awaiting → (fixture swap) held → Pack enabled
test('the order detail fits with every tray', ...) // FIT_SCREENS with expectScreenFits; SHORT_SCREENS with expectScreenReachable; phone
// live (real Go)
test('live: mode none confirms from quotation approved', ...)
test('live: advance_not_met carries required and paid', ...)
test('live: stock-reservations on a held order is order_stock_not_short', ...)
```

- [ ] **Step 2: Run** `npm run build`, `npx playwright test tests/e2e/orders.spec.ts tests/a11y/routes.spec.ts` → PASS; `npm run test:live -- sales-rules` → PASS against Go L1 on `main`.
- [ ] **Step 3: Commit** `test(orders): credit sales, the advance and the stock gate end to end, a11y and live`. Then Task 16 on `feat/w1-web-credit-sales-stock`.

---

### Task 8 (WL2): The e-way bill on the consignment note

**Files:**

- Create: `src/lib/features/dispatch/eway.ts`, `dispatch/components/EwayBillSheet.svelte`
- Modify: `dispatch/{api.ts,queries.ts,schemas.ts,view-models.ts}` (`recordEwayBill(id, body): Promise<ConsignmentNote | null>` → `PUT /v1/dispatch/consignment-notes/{id}/eway-bill`; `recordEwayBillMutation()`; failure copy `eway_bill_required`, `invoice_pending`, `note_closed`), `components/ConsignmentNoteDetail.svelte` (invoice number and e-way value facts; the E-way bill block with "Add e-way bill" / "Change" for `dispatch.consignment_notes.manage` while not delivered, failed or withdrawn; the tray; Mark dispatched disabled under block while `eway_needed`), `en.json`
- Test: `tests/unit/features/dispatch/{eway,mutations,dispatch}.test.ts`

**Interfaces:**

- Consumes `ConsignmentNoteDto.{invoice_id?, invoice_number?, eway_value_paise?, eway_bill?, eway_needed, left_without_eway, eway_enforcement}` (Go Task 16).
- `export function ewayTray(n): { tone: 'warning' | 'danger'; line: string } | null` — `eway_needed` and warn → warning "Over ₹50,000: add the e-way bill"; block → danger "… before dispatch"; else null. `export const dispatchBlockedByEway = (n): boolean` — block and `eway_needed`.
- `EwayBillSheet` (`FormSheet` + `useForm`): number (12 digits), date and valid until (`CalendarDate`, typed entry + calendar), vehicle number (uppercased), transporter id (15 chars) and name, mode (`road|rail|air|ship`, the generated enum), distance km; client checks mirror Go's (12 digits, valid until ≥ date); a Go 422 lands per field.
- 409 `eway_bill_required` on Mark dispatched → refetch and open `EwayBillSheet`; `invoice_pending` → the tray "The invoice value has not reached Dispatch yet. Try again in a moment." with the existing retry.

- [ ] **Step 1: Write the failing tests**

```ts
it('ewayTray: warn, block, at the threshold, recorded', ...)
it('EwayBillSheet: 11 digits is refused before saving', ...)
it('EwayBillSheet: saves and the answer is the note', ...)
it('ConsignmentNoteDetail: block disables Mark dispatched until the e-way bill is added', ...)
it('ConsignmentNoteDetail: eway_bill_required opens the e-way sheet', ...)
it('ConsignmentNoteDetail: no Add e-way bill without dispatch.consignment_notes.manage', ...)
it('dispatchFailure: none of the new codes falls to the generic line', ...)
```

- [ ] **Step 2-4:** FAIL → implement (`svelte-autofixer`; regenerate the contract at Go L2's merge commit) → PASS (`npx vitest run tests/unit/features/dispatch`).
- [ ] **Step 5: Commit** `feat(dispatch): record the e-way bill on a consignment note; the ₹50,000 rule warns or blocks the dispatch`.

---

### Task 9 (WL2): The notes list filters by e-way bill; e2e, a11y, live

**Files:** Create `dispatch/filter-fields.ts` (`DISPATCH_FILTER_FIELDS = [{ key: 'eway', label: 'E-way bill', type: 'select', options: missing → "Missing", recorded → "Recorded" }]`). Modify `dispatch/api.ts` (`ListNotesParams.eway?`), `queries.ts`, `view-models.ts` (`noteRow` gains the invoice number, the e-way value and a "Left without e-way bill" `StatusPill`), `components/DispatchApp.svelte` (a `ListToolbar` with the field and `filterAccept`, beside the existing `SectionNav` views; Go has no text search on notes, so no search box), `tests/e2e/dispatch.spec.ts`, `tests/a11y/routes.spec.ts` (the note with the e-way block and the sheet open), `tests/live/sales-rules.live.spec.ts` (`live: PUT eway-bill answers the note; 11 digits is 422 on number`).

**Sorts named for 3.1:** created (default), e-way value, expected delivery.

- [ ] **Step 1: Write the failing tests** `it('noteRow: value, invoice number, left without e-way pill', ...)`, `it('listConsignmentNotes passes eway', ...)`, e2e `dispatch list filters notes missing their e-way bill`, `an over-threshold note under block is dispatched after adding the e-way bill`, the fit checks for the note detail (FIT_SCREENS, SHORT_SCREENS, phone).
- [ ] **Step 2-4:** FAIL → implement → PASS (`npx vitest run tests/unit/features/dispatch`, `npm run build`, `npx playwright test tests/e2e/dispatch.spec.ts tests/a11y/routes.spec.ts`, `npm run test:live -- sales-rules`).
- [ ] **Step 5: Commit** `feat(dispatch): filter notes by e-way bill; rows show the invoice and its value`. Then Task 16 on `feat/w1-web-eway-bill`.

---

### Task 10 (WL3): Schemes: gateway, list, filters, route

**Files:**

- Create: `src/lib/features/schemes/{index.ts,api.ts,schemas.ts,queries.ts,view-models.ts,filter-fields.ts}`, `components/SchemesList.svelte`
- Modify: `src/params.ts` (`orderkind: oneOf(['orders', 'quotations', 'schemes'])`), `src/lib/config/nav.ts` (a `schemes` entry `href: '/orders/schemes'`, `access: anyOf(P.ordersQuotationsRead)`, the Orders app's `routes` gains `'schemes'`), `src/lib/features/auth/permissions.ts` (`ordersSchemesManage: 'orders.schemes.manage'`), `orders/components/OrdersApp.svelte` (the `kinds` list gains Schemes; the kind renders `SchemesList` from `#lib/features/schemes/index.ts`), `tests/a11y/routes.spec.ts` (`/orders/schemes` empty and with rows)
- Test: `tests/unit/features/schemes/{api,view-models,queries}.test.ts`, `tests/unit/config/nav.test.ts` (or the existing nav test file)

**Interfaces:**

- Gateway over Go Task 19: `listSchemes(params: { status?; product_id?; customer_lead_id?; q?; cursor?; page_size? })`, `getScheme(id)`, `createScheme(body) → { id }`, `changeScheme(id, body)`, `activateScheme(id)`, `deactivateScheme(id)`, `applicableSchemes({ customer_lead_id, product_ids, on })`; zod from the generated contract.
- `SCHEME_FILTER_FIELDS`: status (`active|inactive|upcoming|expired`, from `display_status`), product (typeahead through the existing product picker's search), customer (the existing customer typeahead); search by name (`q`).
- `schemeRow(s): RecordRowVm` — title name, meta "SKU · buy + free free", `StatusPill` by `display_status`, window "From … to …".
- Empty: `EmptyState` "No schemes yet" with "New scheme" for `orders.schemes.manage`; filtered empty: the shared "nothing matches" state; loading `LoadingState`; error the list's retry.

**Sorts named for 3.1:** newest (default), name, valid from, product.

- [ ] **Step 1: Write the failing tests** `it('listSchemes sends the filters Go reads', ...)`, `it('schemeRow: deal, window and status', ...)`, `it('orderkind admits schemes', ...)`, `it('nav: Schemes needs orders.quotations.read', ...)`.
- [ ] **Step 2-4:** FAIL → implement (regenerate at Go Task 19's merge) → PASS (`npx vitest run tests/unit/features/schemes tests/unit/config`, `npm run check`, `npm run arch:check`).
- [ ] **Step 5: Commit** `feat(schemes): the Schemes view of the Orders app with filters and search`.

---

### Task 11 (WL3): Scheme detail, create, edit, activate, deactivate

**Files:** Create `schemes/components/{SchemeDetail,SchemeFormSheet}.svelte`; modify `schemes/{queries.ts,view-models.ts,index.ts}`, `OrdersApp.svelte` (the schemes kind opens `SchemeDetail` through `createPaneSelection` on the route's `[[id]]`; "New scheme" in the list toolbar's actions for `orders.schemes.manage`), `en.json`; Test `tests/unit/features/schemes/{scheme-detail,scheme-form-sheet,mutations}.test.ts`.

**Interfaces:**

- `SchemeDetail` (`DetailPane`): facts (product, deal "Buy 10 get 1 free", window, applies to all or the customers listed, created by); `ActionFooter`: Edit (secondary), Activate or Deactivate (primary by state), for `orders.schemes.manage`.
- `SchemeFormSheet` (`FormSheet` + `useForm`): name, product (the existing product picker; fixed after create), buy and free quantities (fixed after create), valid from / to (`CalendarDate`), applies to (all / chosen customers; the customer multi-pick, ≤ 500); edit sends `expected_version`; 409 `version_conflict` → "Someone changed this scheme; it has been reloaded." and the draft is kept by `createDraft`. `SchemeDetail` lists only the customers Go returns (the caller's lead scope) and, when `customers_hidden > 0`, "+ N customers outside your list".
- Mutations: `createSchemeMutation`, `changeSchemeMutation`, `activateSchemeMutation`, `deactivateSchemeMutation` — each invalidates the scheme, the list and `applicableSchemes`.

- [ ] **Step 1: Write the failing tests** `it('SchemeFormSheet: buy 0 is refused before saving', ...)`, `it('SchemeFormSheet: edit hides product, buy and free', ...)`, `it('SchemeDetail: Deactivate is the primary of an active scheme', ...)`, `it('SchemeFormSheet: a version conflict keeps the draft', ...)`.
- [ ] **Step 2-4:** FAIL → implement (`svelte-autofixer`) → PASS.
- [ ] **Step 5: Commit** `feat(schemes): create, edit, activate and deactivate schemes`.

---

### Task 12 (WL3): Quotation lines take a scheme; free units on order and invoice lines

**Files:** Create `schemes/components/SchemePicker.svelte`; modify `orders/components/QuoteLinesEditor.svelte` (per line the picker when `pricing.scheme_enabled` is on — known from `applicableSchemes` answering items; the free units computed before saving), `orders/view-models.ts` (`lineFormToRequest` sends `scheme_id`; `lineTableRows` quantity cell via `lineQuantityText`), `orders/schemas.ts`, invoice lines in `OrderDetail` (under `discount_equivalent` the `scheme_discount_paise` line), `en.json`; Test `tests/unit/features/orders/{quote-lines-editor,line-items-table,view-models}.test.ts`, `tests/unit/features/schemes/scheme-picker.test.ts`.

**Interfaces:**

- `export const freeFor = (qty: number, buy: number, free: number): number` — `Math.floor(qty / buy) * free` (a preview; Go stamps the truth).
- `export const lineQuantityText = (l: { quantity: number; free_quantity?: number }): string` — "10" or "10 + 1 free".
- Whether schemes are on is not inferred from the picker: an empty `applicableSchemes` answer means "no scheme applies" (the picker shows nothing for that line), whatever the switch; the 422 `schemes_off` on save is the only "switched off" signal.
- `SchemePicker` props `{ customerLeadId: string; productId: string; quantity: number; value: string | null; onChange(id: string | null): void }`: options from `applicableSchemes` (the customer's own first, as Go orders them), "No scheme" first; shows "+N free" for the current quantity.
- 422 `schemes_off` / `scheme_not_applicable` on `items[i].scheme_id` → that line's picker shows the error.

- [ ] **Step 1: Write the failing tests** `it('freeFor', ...)`, `it('lineQuantityText: free units', ...)`, `it('QuoteLinesEditor: the scheme's free units show before saving', ...)`, `it('QuoteLinesEditor: no picker when no scheme applies', ...)`, `it('QuoteLinesEditor: scheme_not_applicable lands on its line', ...)`.
- [ ] **Step 2-4:** FAIL → implement (regenerate at Go Task 20's merge) → PASS.
- [ ] **Step 5: Commit** `feat(orders,schemes): quotation lines take a scheme; free units show on orders and invoices at zero value`.

---

### Task 13 (WL3): Schemes end to end, a11y, live

**Files:** Create `tests/e2e/schemes.spec.ts`; modify `tests/e2e/orders.spec.ts`, `tests/a11y/routes.spec.ts`, `tests/live/sales-rules.live.spec.ts`.

- [ ] **Step 1: Write the specs:** `schemes: create, filter by status, deactivate`, `schemes: phone layout opens the detail as a sheet`, `schemes list fits` (FIT_SCREENS, SHORT_SCREENS), `a quotation line with a scheme shows 10 + 1 free`; live `live: a scheme is created and applies to its product`, `live: schemes off answers no applicable schemes`.
- [ ] **Step 2: Run** `npm run build`, `npx playwright test tests/e2e/schemes.spec.ts tests/e2e/orders.spec.ts tests/a11y/routes.spec.ts`, `npm run test:live -- sales-rules` → PASS.
- [ ] **Step 3: Commit** `test(schemes): schemes and scheme lines end to end, a11y and live`. Then Task 16 on `feat/w1-web-schemes`.

---

### Task 14 (WL4): E-invoice status, Record IRN, the INV-01 JSON

**Files:**

- Create: `orders/einvoice.ts`, `orders/components/{EinvoiceBlock,RecordIrnSheet}.svelte`
- Modify: `orders/{api.ts,queries.ts,schemas.ts}` (`recordInvoiceIrn(invoiceId, body)`, `recordCreditNoteIrn(creditNoteId, body)`; `einvoiceJsonHref(kind, id): string` = the BFF proxy path `/api/v1/orders/{invoices|credit-notes}/{id}/einvoice-json`, used as a download link, not fetched by a component), `OrderDetail.svelte` (the invoice block) and the credit notes list in it, `src/lib/features/auth/permissions.ts` (`ordersInvoicesEinvoice: 'orders.invoices.einvoice'`), `dispatch/view-models.ts` (failure copy `einvoice_pending`: "This invoice needs its IRN before dispatch. Record the IRN on the order, then dispatch again."), `en.json`
- Test: `tests/unit/features/orders/{einvoice,record-irn-sheet,api}.test.ts`, `tests/unit/features/dispatch/dispatch.test.ts`

**Interfaces:**

- Consumes `einvoice: { status: 'not_required'|'pending'|'registered'; irn?; ack_no?; ack_at?; signed_qr?; recorded_by_name?; recorded_at?; replaced_count }` on the invoice and credit-note DTOs (Go Task 23).
- `export function einvoiceStatus(e): { label: 'Not needed' | 'IRN pending' | 'Registered'; tone; detail?: string }` — registered detail "Ack N · date".
- `export function parseIrpResponse(text: string): { ok: true; value: { irn; ack_no; ack_at; signed_qr } } | { ok: false; code: 'not_json' | 'missing_fields' }` — reads the IRP's `Irn`, `AckNo`, `AckDt` (`yyyy-MM-dd HH:mm:ss`, IST, to an ISO instant), `SignedQRCode`, at the top level or under `data` / `Data`; pure.
- `RecordIrnSheet` (`FormSheet`): "Paste the IRP response" (a `Textarea` from `ui/`) fills the four fields, which stay editable; a replacement (status registered) requires a reason; 422 `irn_does_not_match` → `errors.irn` / `errors.signed_qr` on the field; 409 `irn_already_recorded`, `einvoice_off`, `irn_not_required` → a sheet-level message and refetch.
- `EinvoiceBlock`: the status pill; "Record IRN" (primary while pending) and "Download e-invoice JSON" for `orders.invoices.einvoice`; absent under `not_required`.

- [ ] **Step 1: Write the failing tests**

```ts
it('parseIrpResponse', ...) // top-level, under data, AckDt to ISO, not JSON → not_json, no Irn → missing_fields
it('einvoiceStatus: not needed, pending, registered', ...)
it('RecordIrnSheet: pasting fills the fields', ...)
it('RecordIrnSheet: irn_does_not_match marks the field', ...)
it('RecordIrnSheet: a replacement needs a reason', ...)
it('EinvoiceBlock: the download link goes through the BFF', ...)
it('dispatchFailure: einvoice_pending', ...)
```

- [ ] **Step 2-4:** FAIL → implement (`svelte-autofixer`; regenerate at Go L4's merge) → PASS (`npx vitest run tests/unit/features/orders tests/unit/features/dispatch`).
- [ ] **Step 5: Commit** `feat(orders): e-invoice status on invoices and credit notes; record the IRN by hand; download the INV-01 JSON`.

---

### Task 15 (WL4): IRN-pending filter in the Invoices app; e2e, a11y, live

**Files:** Modify the Invoices app's filter fields and list params from 1.12 (`einvoice=pending`, label "E-invoice", option "IRN pending"; the row pill "IRN pending"), `tests/e2e/` (the 1.12 invoices spec and `orders.spec.ts`), `tests/a11y/routes.spec.ts` (the invoice block with the sheet open), `tests/live/sales-rules.live.spec.ts`.

**Sorts named for 3.1:** issued (default) for the e-invoice worklist.

- [ ] **Step 1: Write the specs:** `invoices list filters IRN pending`, `record the IRN from the order and the pill turns Registered`, `a dispatch refused for einvoice_pending explains it`; live `live: record IRN with a QR of another invoice is irn_does_not_match`, `live: the INV-01 JSON downloads with its file name`.
- [ ] **Step 2: Run** `npm run build`, the touched Playwright specs, `npm run test:live -- sales-rules` → PASS.
- [ ] **Step 3: Commit** `feat(invoices): filter invoices waiting for their IRN; e-invoice end to end`. Then Task 16 on `feat/w1-web-einvoice-irn`.

---

### Task 16: Heavy verification (each lane, last)

- [ ] **Step 1:** `npm run verify` (lint, lint:css, lint:deps, arch:check, check, lint:dead, openapi:check) → EXIT 0.
- [ ] **Step 2:** `npx vitest run` (both projects, coverage floors held) → EXIT 0.
- [ ] **Step 3:** `npm run build`, `npm run size:critical` (≤ 408 kB), the full chromium e2e (`npx playwright test --project=chromium` to a log), `npm run test:a11y`, `npm run test:live` against `leadkart-go` `main` with the lane's Go merged → EXIT 0 each.
- [ ] **Step 4:** Screenshot the changed screens in light and dark, desktop and phone, at the fit sizes (design rule 6); attach to the lane's review.
- [ ] **Step 5:** One review of the lane's diff against this plan's Review Focus; one fix wave; re-run the failing steps only. The owner pushes.

---

## Self-review

- Every Go wire name used here is a Produces of the Go plan (Tasks 1, 4, 5, 10, 11, 16, 17, 19, 20, 23, 24); `eway_enforcement` on the note read was added to Go Task 16 for this screen.
- No task edits a protected file; `nav.ts`, `params.ts` and `permissions.ts` changes are additive.
- Each new list (schemes) and each changed list (orders, consignment notes, invoices) has filters, search where Go searches, states and phone layout, and names its 3.1 sorts; export is 1.15's.
- The one new route value (`/orders/schemes`) has its a11y check (Task 10); no new shared component, so `/styleguide` is unchanged.

## Self-review notes (pre-flight amendments, 2026-12-17)

Pre-flight scan `D:/tmp/product-audit/preflight-w1-sales-rules.md` folded in; every proposed ruling adopted, none countered.

- S10 → Tasks 2-3: no "Record advance" past `quotation_approved`; a short advance at `token_paid` disables Confirm with the shortfall, offers Confirm without advance, and points to cancelling the token receipt.
- S11 → Global Constraints: each lane adds the `audit.request.*` lines for its new write paths and its codes to `CODES`; Task 2 no longer edits the retired token-payment audit line.
- S12 (web side) → Task 11: the scheme detail shows only visible customers and the hidden count.
- Notes fixed: N10 (Task 1 says when the note shows on real Go), N12 (`CODES`), N13 (one creator of the shared spec files), N14 (schema name), N15 (`copyValuesOf`), N16 (gate tray only while `invoiced`), N18 (the e-way button needs `dispatch.consignment_notes.manage`; withdrawn notes closed), N19 (no "switched off" inference), N20 (`order_token_withdrawn`), N21 (web lanes pin whole Go lanes), N26 (`version_conflict`).
- Cross-slice: the stock tray and Pack's disabled reason read one state and one refusal code (`order_stock_not_held`, R-B2); the INV-01 download link is unchanged by R-B4 (Go sends it through `tablehttp.SendFile`; the BFF proxy passes `content-disposition`).

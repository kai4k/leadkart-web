# Apply credit 4: web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Payments and Purchase apps record, apply, undo and cancel customer and supplier credit through shared pieces (`settleOldestFirst`, `OpenBillsSettlement`, `ApplyCreditSheet`, `CreditApplications`, `RecordReceiptSheet`), show each party's credit to apply with a to-fix note, list receipts, and offer "Apply oldest first for every party" on the open-bills import result.

**Architecture:** A new shared feature `src/lib/features/credit/` (gateways for both sides over `lib/api/client.ts`, a keyed side config instead of branches, pure view-models, `*.svelte.ts` state, components) is imported by `payments`, `purchase`, `orders` and `imports` only through its `index.ts` barrel (`no-cross-feature-imports`). Every write is `createResourceMutation({ fn, writes, invalidate })`; the answer is the refetch. The old pieces (`allocateOldestFirst`, `fifoAllocate`, `PaymentAllocations`, `AllocateOnAccountSheet`, `orders` `PaymentDialog`) are migrated off and deleted in the commits that replace them.

**Tech Stack:** SvelteKit (adapter-node BFF), Svelte 5 runes, svelte-query, zod (generated contract), bits-ui via `ui/`, Vitest (server + client/jsdom projects, `mount` / `flushSync`), Playwright (e2e on the mock, a11y, live).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-14-apply-credit-design.md` ("Web", "Cut-over of imported credits", "Oldest first", "Terms").

**Repo:** `leadkart-web` (branch `feat/apply-credit-4-web`). Read `CLAUDE.md` and `docs/svelte-canon-prompt.md` first; run the Svelte MCP `svelte-autofixer` on every component you write.

**Depends on:** Go plans 1-3 merged on `leadkart-go` `main` (the contract this plan regenerates from, and the live suite's backend).

## Global Constraints

- Copy (exact): "Apply credit", "Apply oldest first", "Settle oldest first", "Kept on account", "Apply", "Record receipt", "Credit to apply ₹X", "₹X credit not applied", "Undo", "Cancel receipt", "Cancel payment", "Apply oldest first for every party". English only; strings through `src/lib/i18n/locales/en.json` under `credit.*`, `payments.receipts.*`, `purchase.payments.*`.
- One oldest-first rule: `settleOldestFirst` (open bills by `due_on`, then `bill_date`, then `id`; each takes `min(left, outstanding)`; the rest kept on account). It is a prefill: the person sees and edits every amount before saving; Go validates. Its tests read Go's case table (`src/lib/api/generated/oldest-first-cases.json`, copied by the codegen at the pinned commit).
- Sides are config, not branches: `CREDIT_SIDES: Record<CreditSide, SideConfig>` with `CreditSide = 'customer' | 'supplier'` (base path `/v1/orders` | `/v1/purchase`, source and target kinds and their labels, the party noun, the read and record permissions, the query keys to invalidate).
- Patterns: `FormSheet` + `useForm` for the sheets, `ReasonConfirmDialog` (`variant="danger"`, `reasonMaxLength={500}`) for Undo and the two cancellations, `DetailPane` / `ActionFooter` for details, `DataTable` for lists, `StatusPill` (a cancelled receipt or payment: neutral "Cancelled", its row struck through with the `line-through` utility, its money not counted), `EmptyState`, `LoadingState`, `LazyComponent` for every sheet and dialog, `SectionNav` for the receipts view, `MissingFieldNote`-style `Alert variant="tray"` for the to-fix note. No raw `<table> <input> <select> <textarea>`; tokens only; no px; one primary button per view ("Apply" in the apply sheet, "Record receipt" in its sheet).
- Errors: components match the typed subclass and the problem `code`, never the message: `exceeds_credit`, `exceeds_outstanding`, `not_same_party`, `target_not_open`, `source_not_credit`, `already_reversed`, `reversal_not_reversible`, `applied_before_document`, `already_cancelled`, `nothing_to_apply`, `invalid_fingerprint`; a line refusal's `errors["applications[i].amount_paise"]` shows on that line.
- Money: paise on the wire, rupees typed (`rupeesToPaise` / `paiseToRupees`), dates `CalendarDate` and `toDateOnly` / `fromDateOnly`.
- Reuse rule: each shared piece migrates every occurrence in the same commit; payments and purchase are rebuilt onto them; orders gets only the mechanical swap of `PaymentDialog` and the credit-hold line.
- Every new shared component joins `/styleguide` in its commit; every new route (none: the receipts view is a new value of the existing `[view=paymentview]` route) still adds an a11y check to `tests/a11y/routes.spec.ts`.
- Protected files untouched (`(app)/+layout.svelte`, hash-pinned server files, `.dependency-cruiser.cjs`, arch thresholds, `phase2-rebuild-pending.json`, tokens fixture, visual baselines).
- Commits: Conventional Commits, `git add <paths>`, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`, amend or push.

## Review Focus

1. **The person edits a prefilled line above what the bill owes, or the lines above the credit.** The line shows its own error before saving and "Apply" is disabled; a Go `exceeds_outstanding` on line i (a bill paid meanwhile) lands on line i after saving. Test: Task 2 `settlement lines: an edit over the bill marks the line`, Task 3 `ApplyCreditSheet shows Go's line refusal on that line`.
2. **The credit or the bills change while the sheet is open (another tab applies).** The refetch updates what each bill owes without wiping the person's typed amounts; a line whose bill is no longer open is dropped with a note. Test: Task 2 `settlement lines: a refetch keeps typed amounts and drops a closed bill`.
3. **Undo pressed twice, or on a row someone else already undid.** The second answers `already_reversed`; the dialog closes with "This was already undone" and the list refetches. Test: Task 4 `CreditApplications: already_reversed closes and refetches`.
4. **An imported opening bill paid from the supplier payment form.** It is sent as `target_kind: "opening"` with its own id (the `bill_id` bug fixed). Test: Task 1 `toPaymentBody sends an opening bill as an opening target`.
5. **The import action pressed after another person already applied some parties.** The commit lists the skipped parties by name with "changed since the preview"; "Preview again" proposes afresh; with nothing left the action is gone. Test: Task 8 `import apply: skipped parties are named and the preview can be taken again`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                 | Responsibility                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scripts/openapi-codegen.mjs` (modify)                                                                                                                                                                                                                                               | Also copies `internal/common/settlement/testdata/oldest_first_cases.json` at the pinned commit to `src/lib/api/generated/oldest-first-cases.json`; `--check` compares it |
| `src/lib/api/generated/*` (regenerated)                                                                                                                                                                                                                                              | Contract                                                                                                                                                                 |
| `src/lib/features/credit/{index.ts,sides.ts,api.ts,schemas.ts,queries.ts,settle.ts,view-models.ts,settlement-lines.svelte.ts}` (create)                                                                                                                                              | Shared gateway, side config, rule, render shapes, line state                                                                                                             |
| `src/lib/features/credit/components/{OpenBillsSettlement,ApplyCreditSheet,CreditApplications,RecordReceiptSheet,CreditToApplyNote,ImportApplyAction,ImportApplySheet}.svelte` (create)                                                                                               | Shared UI                                                                                                                                                                |
| `src/lib/features/purchase/{api.ts,queries.ts,view-models.ts}`, `components/{PaymentFormSheet,PaymentDetail,BillDetail,OpeningPayableDetail,DebitNoteDetail,SupplierDetail,PayablesOverview}.svelte` (modify); `PaymentAllocations.svelte`, `AllocateOnAccountSheet.svelte` (delete) | Purchase on the shared pieces                                                                                                                                            |
| `src/lib/features/payments/{api.ts,queries.ts,schemas.ts,views.ts,view-models.ts,allocation.svelte.ts}`, `components/{PaymentsApp,CustomerDetail,DueDetail,OpeningDetail,ReceiptsList,ReceiptDetail}.svelte` (modify/create); `src/params.ts`                                        | Receipts view, customer credit                                                                                                                                           |
| `src/lib/features/orders/{api.ts,queries.ts,index.ts}`, `components/OrderDetail.svelte`, credit-hold tray (modify); `components/PaymentDialog.svelte` (delete)                                                                                                                       | Mechanical swap                                                                                                                                                          |
| `src/lib/features/imports/components/WorkbookImport.svelte`, `PastImports.svelte` (modify)                                                                                                                                                                                           | The import action                                                                                                                                                        |
| `src/lib/i18n/locales/en.json`, `src/routes/(dev)/styleguide/Patterns.svelte` (modify)                                                                                                                                                                                               | Copy, catalogue                                                                                                                                                          |
| `tests/unit/features/credit/*`, `tests/unit/features/{payments,purchase,orders,imports}/*`, `tests/e2e/{payments,purchase-writes,orders,import-inbox}.spec.ts`, `tests/e2e/credit.spec.ts`, `tests/a11y/routes.spec.ts`, `tests/live/credit.live.spec.ts`                            | Tests                                                                                                                                                                    |

---

### Task 1: Contract, the oldest-first rule, the credit gateway, mechanical rewiring

**Files:**

- Modify: `scripts/openapi-codegen.mjs`; run `LEADKART_GO_DIR=<go checkout> npm run openapi:codegen -- --update`
- Create: `src/lib/features/credit/{index.ts,sides.ts,api.ts,schemas.ts,queries.ts,settle.ts}`
- Modify (mechanical, to keep `npm run check` green): `src/lib/features/purchase/{api.ts,view-models.ts,queries.ts}` (`toPaymentBody` → `applications`; `toAllocateBody` and the `/allocations` call removed; `AllocateOnAccountSheet` calls `applyCreditMutation('supplier')` until Task 3 replaces it), `src/lib/features/orders/{api.ts,queries.ts}` + `PaymentDialog.svelte` (`recordTokenPayment`, `recordPayment` kind full, `recordOpeningPayment` removed; the dialog records through `recordReceiptMutation` with `order_id` for a token and one application for a balance, until Task 6 deletes it), `src/lib/features/payments/view-models.ts` (`credit_applied_paise` → `applied_in_paise` "Credit applied", `applied_out_paise` "Credit used"), every e2e fixture that the contract check now refuses (shape only)
- Test: `tests/unit/features/credit/settle.test.ts`, `tests/unit/features/credit/api.test.ts`, `tests/unit/scripts/openapi-codegen-cases.test.ts`, update `tests/unit/features/purchase/{wiring,view-models,purchase}.test.ts`

**Interfaces:**

- Produces:
  - `type CreditSide = 'customer' | 'supplier'`; `type SideConfig = { base: '/v1/orders' | '/v1/purchase'; sourceKinds: readonly string[]; targetKinds: readonly string[]; partyNoun: 'customer' | 'supplier'; read: Permission; record: Permission; keys: { party(id: string): QueryKey; source(kind: string, id: string): QueryKey; lists: QueryKey[] } }`; `export const CREDIT_SIDES: Record<CreditSide, SideConfig>`
  - `export interface OpenBill { id: string; kind: 'invoice' | 'bill' | 'opening'; number: string; due_on: string; bill_date: string; outstanding_paise: number }`
  - `export function settleOldestFirst(creditPaise: number, bills: readonly OpenBill[]): { takes: Array<{ id: string; amount_paise: number }>; left_paise: number }` (sorts a copy; non-integer credit is rounded; negative → nothing)
  - `api.ts`: `applyCredit(side, body: ApplyCreditBody)`, `reverseApplication(side, id: string, reason: string)`, `listApplications(side, filter: { party_id?: string; source_id?: string; target_id?: string }, cursor?, signal?)`, `getPartyCredits(side, partyId, signal?)`, `previewImportCredits(side, importId, signal?)`, `applyImportCredits(side, importId, fingerprint)`, `recordReceipt(body: RecordReceiptBody)`, `cancelReceipt(id, reason)`; `ApplyCreditBody = { party_id; source_kind; source_id; applied_on?; applications: ApplicationLine[] }`, `ApplicationLine = { target_kind; target_id; amount_paise }` (types from the generated contract)
  - `queries.ts`: `partyCreditsQuery(side, () => partyId)`, `applicationsQuery(side, () => filter)`, `importCreditPreviewQuery(side, () => importId)`; mutations `applyCreditMutation(side)`, `reverseApplicationMutation(side)`, `recordReceiptMutation()`, `cancelReceiptMutation()`, `applyImportCreditsMutation(side)`, each `createResourceMutation({ fn, writes, invalidate })` with the side's keys
  - `scripts/openapi-codegen.mjs`: `CASES_PATH_IN_REPO = 'internal/common/settlement/testdata/oldest_first_cases.json'`, written to `${OUT}/oldest-first-cases.json`; `--check` fails when the copy differs from the pinned commit's

- [ ] **Step 1: Write the failing tests**

```ts
// settle.test.ts
import cases from '#lib/api/generated/oldest-first-cases.json';
describe('settleOldestFirst: Go’s shared cases', () => {
	for (const c of cases.cases)
		it(c.name, () => {
			const got = settleOldestFirst(c.credit_paise, c.bills.map((b) => ({ ...b, kind: 'bill', number: b.id })));
			expect(got.takes).toEqual(c.want);
			expect(got.left_paise).toBe(c.left_paise);
		});
	it('does not reorder the caller’s bills', () => { /* input order unchanged */ });
});
// api.test.ts
it('applyCredit posts to the side’s base', ...) // supplier → POST /v1/purchase/credit-applications; customer → /v1/orders/credit-applications; answer parsed by the source's schema, 204 → null
it('reverseApplication posts {reason} to /credit-applications/{id}/reversals', ...)
it('previewImportCredits reads /imports/{id}/credit-application-proposals', ...)
// purchase
it('toPaymentBody sends an opening bill as an opening target', () => {
	expect(toPaymentBody({ ...form, lines: [{ kind: 'opening', id: U(5), amount_paise: 1250 }] }).applications)
		.toEqual([{ target_kind: 'opening', target_id: U(5), amount_paise: 1250 }]);
});
// codegen
it('--check fails when the case table copy differs from the pinned commit', ...)
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/features/credit tests/unit/features/purchase tests/unit/scripts` → FAIL.
- [ ] **Step 3: Implement**; regenerate; rewire mechanically; delete `allocateOldestFirst` only in Task 2 (still used by `PaymentAllocations`).
- [ ] **Step 4: Run** the tests, `npm run check`, `npm run openapi:check`, `npm run lint:deps` → PASS.
- [ ] **Step 5: Commit** `feat(credit): contract for apply credit, the shared oldest-first rule on Go's case table, the credit gateway; purchase pays opening bills as opening targets`.

---

### Task 2: `OpenBillsSettlement`: the shared lines editor, on the purchase payment form

**Files:**

- Create: `src/lib/features/credit/settlement-lines.svelte.ts`, `components/OpenBillsSettlement.svelte`, `view-models.ts` (line shapes)
- Modify: `src/lib/features/purchase/components/PaymentFormSheet.svelte`, `purchase/view-models.ts` (delete `allocateOldestFirst`, payment form lines are `SettlementLine`s); delete `purchase/components/PaymentAllocations.svelte`; `src/lib/features/payments/allocation.svelte.ts` + `view-models.ts` (`fifoAllocate` deleted; the cheque editor seeds from `settleOldestFirst`; `AllocationTarget` gains `due_on` and `bill_date`: an invoice's own, a token order's `FAR_DUE = '9999-12-31'` and its order date, so tokens still come after every invoice); `src/routes/(dev)/styleguide/Patterns.svelte`
- Test: `tests/unit/features/credit/settlement-lines.test.ts`, `tests/unit/features/credit/open-bills-settlement.test.ts`, update `tests/unit/features/payments/allocation*.test.ts`, `tests/unit/features/purchase/forms.test.ts`

**Interfaces:**

- Produces:
  - `export interface SettlementLine { bill: OpenBill; amount_paise: number; error?: 'exceeds_outstanding' | string }`
  - `export interface SettlementLines { readonly lines: SettlementLine[]; readonly appliedPaise: number; readonly keptOnAccountPaise: number; readonly over: boolean; readonly valid: boolean; edit(id: string, paise: number): void; settleOldestFirst(): void; clear(): void; markRefusal(index: number, code: string): void; toApplications(): ApplicationLine[] }`
  - `export function createSettlementLines(o: { bills: () => readonly OpenBill[]; credit: () => number; prefill?: () => 'oldest-first' | Record<string, number> | undefined }): SettlementLines` (the cheque editor's seeding rule: lines rebuilt only when the set of bills changes; a refetch updates `outstanding_paise` in place; a typed line stays the person's)
  - `OpenBillsSettlement.svelte` props `{ lines: SettlementLines; creditLabel: string; caption?: string }`: a `DataTable` (bill number, due date, owes, an amount `NumberInput` per line), the "Settle oldest first" button (secondary), the "Kept on account ₹X" line, a line's error under its input; sets `data-density` on its root
  - `toApplications()` sends only lines with `amount_paise > 0`, `target_kind` from the bill's kind (`bill`/`invoice`/`opening`)

- [ ] **Step 1: Write the failing tests**

```ts
it('settlement lines: Settle oldest first fills the oldest bills and keeps the rest on account', ...) // credit 1000, bills 600/800 → 600, 400, kept 0; credit 2000 → kept 600
it('settlement lines: an edit over the bill marks the line', ...) // edit 900 on a 600 bill → error 'exceeds_outstanding', valid false
it('settlement lines: lines above the credit make it over', ...)
it('settlement lines: a refetch keeps typed amounts and drops a closed bill', ...) // flushSync after bills() changes outstanding; a bill gone → its line gone, note shown
it('OpenBillsSettlement renders a line per bill and the kept-on-account line', ...) // mount + flushSync: role=table rows, "Kept on account ₹6.00"
it('purchase payment form prefills oldest first and posts applications', ...)
it('the cheque editor still settles invoices before tokens', ...) // settleOldestFirst over targets with FAR_DUE tokens
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement**; styleguide entry "Open bills settlement" (demo data from `tests/support/fake` factories, never hand DTOs). **Step 4: Run** the tests + `npm run check` + `npm run lint:deps` → PASS.
- [ ] **Step 5: Commit** `feat(credit): OpenBillsSettlement, the one open-bills editor; the supplier payment form and the cheque allocation settle oldest first through it`.

---

### Task 3: `ApplyCreditSheet`

**Files:**

- Create: `src/lib/features/credit/components/ApplyCreditSheet.svelte`
- Modify: `src/lib/features/purchase/components/{PaymentDetail,OpeningPayableDetail,DebitNoteDetail,SupplierDetail}.svelte` (open it lazily); delete `AllocateOnAccountSheet.svelte`; `styleguide/Patterns.svelte`
- Test: `tests/unit/features/credit/apply-credit-sheet.test.ts`, update `tests/unit/features/purchase/{details,mutations}.test.ts`

**Interfaces:**

- Consumes: Tasks 1-2.
- Produces: `ApplyCreditSheet.svelte` props `{ side: CreditSide; partyId: string; partyName: string; source?: { kind: string; id: string; number: string; availablePaise: number; date: string }; open: boolean; onOpenChange: (open: boolean) => void }`. Without `source` it first lists the party's credits (`partyCreditsQuery`) to pick one (a `RadioGroup`); then the source summary ("PAY-0012 · ₹4,000 to apply"), the party's open bills (`OpenBillsSettlement`; the customer side reads `GET /orders/receivables?customer_lead_id=` first page, the supplier side `GET /purchase/payables?supplier_id=`, 100 rows, oldest due first), "Apply oldest first" (prefill on open), the "Kept on account" line, the one primary "Apply" (`FormSheet`). Saving calls `applyCreditMutation(side)`; a `ValidationError` / `ConflictError` with `errors["applications[i].…"]` marks line i; a source-level code shows in the sheet's alert. Opening bill dates come from the open-bills read; applied_on is omitted (Go's today).

- [ ] **Step 1: Write the failing tests**

```ts
it('ApplyCreditSheet prefills oldest first from the source', ...)
it('ApplyCreditSheet without a source asks which credit to apply', ...)
it('ApplyCreditSheet posts the edited lines and closes on success', ...) // body { party_id, source_kind, source_id, applications }
it('ApplyCreditSheet shows Go’s line refusal on that line', ...) // 409 exceeds_outstanding with errors["applications[1].amount_paise"]
it('ApplyCreditSheet names exceeds_credit and source_not_credit in its alert', ...)
it('purchase: a payment with money on account offers Apply credit; a cancelled one does not', ...)
it('purchase: an opening credit and a bill-less debit note offer Apply credit', ...)
```

- [ ] **Step 2-4:** FAIL → implement (+ styleguide "Apply credit sheet") → PASS, `npm run check`.
- [ ] **Step 5: Commit** `feat(credit): ApplyCreditSheet; purchase applies payments, opening credits and debit notes through it`.

---

### Task 4: `CreditApplications` with Undo

**Files:**

- Create: `src/lib/features/credit/components/CreditApplications.svelte`, `view-models.ts` (`applicationRow`)
- Modify: `purchase/components/{BillDetail,OpeningPayableDetail,PaymentDetail,DebitNoteDetail}.svelte`; `styleguide/Patterns.svelte`
- Test: `tests/unit/features/credit/credit-applications.test.ts`, `view-models.test.ts`

**Interfaces:**

- Produces:
  - `export function applicationRow(a: CreditApplicationDto, names: Map<string, string>, perspective: 'source' | 'target'): { id; when: string; what: string /* "PAY-0012 → INV 4411" */; amount: string; by: string /* never names LeadKart support */; reversed: boolean; isReversal: boolean; reason: string; canUndo: boolean }`
  - `CreditApplications.svelte` props `{ side: CreditSide; filter: { source_id: string } | { target_id: string }; canRecord: boolean }`: a `DataTable` newest first (what was set against what, by whom, when; a reversal shows "Undone" with its reason under the original, struck through); "Undo" per live application when `canRecord`, opening `ReasonConfirmDialog` ("Undo this application?", reason required, 500) → `reverseApplicationMutation(side)`; `already_reversed` closes with "This was already undone" and refetches; `EmptyState` "Nothing applied yet".

- [ ] **Step 1: Write the failing tests**

```ts
it('applicationRow names both documents and hides support’s name', ...)
it('CreditApplications lists newest first with the reversal under its original', ...)
it('CreditApplications: Undo asks for a reason and posts it', ...)
it('CreditApplications: already_reversed closes and refetches', ...)
it('CreditApplications: no Undo without payments.record', ...)
```

- [ ] **Step 2-4:** FAIL → implement (+ styleguide) → PASS.
- [ ] **Step 5: Commit** `feat(credit): CreditApplications with Undo (a reversing entry, reason required) on purchase bills, openings, payments and debit notes`.

---

### Task 5: Supplier credit to apply, the to-fix note, payment cancellation

**Files:**

- Create: `src/lib/features/credit/components/CreditToApplyNote.svelte`
- Modify: `purchase/components/{SupplierDetail,PayablesOverview,PaymentDetail}.svelte`, `purchase/{api.ts,queries.ts,view-models.ts}` (`cancelSupplierPayment`, `cancelPaymentMutation`; payment rows carry `cancelled`), `styleguide/Patterns.svelte`
- Test: `tests/unit/features/credit/credit-to-apply-note.test.ts`, `tests/unit/features/purchase/{details,mutations}.test.ts`

**Interfaces:**

- Produces:
  - `CreditToApplyNote.svelte` props `{ creditPaise: number; overdue: boolean; onApply?: () => void }`: renders only when `creditPaise > 0 && overdue`: an `Alert variant="tray"` "₹X credit not applied" with "Apply credit" (when `onApply`)
  - Supplier detail: a `StatCard` "Credit to apply ₹X" (from `GET /purchase/suppliers/{id}/credits`) with "Apply credit" (opens `ApplyCreditSheet` without a source), and the note when an open bill is overdue; the payables list row shows "₹X credit not applied" under the supplier name when that supplier has credit and the row is overdue (credit read once per supplier on the page through `partyCreditsQuery`, at most one per distinct supplier on the page)
  - Payment detail: "Cancel payment" (`ReasonConfirmDialog`, danger, "Its applications are undone and its money no longer counts.") → `POST /v1/purchase/payments/{id}/cancellations`; a cancelled payment shows `StatusPill` "Cancelled", its reason, no Apply credit, no Undo

- [ ] **Step 1: Write the failing tests**

```ts
it('CreditToApplyNote shows only with credit and an overdue bill', ...)
it('supplier detail shows Credit to apply and opens the apply sheet', ...)
it('payment detail: Cancel payment asks for a reason; already_cancelled refetches', ...)
it('payables row names the supplier’s unapplied credit when overdue', ...)
```

- [ ] **Step 2-4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(purchase): credit to apply on the supplier, the to-fix note, cancel a payment`.

---

### Task 6: `RecordReceiptSheet` replaces the orders `PaymentDialog`

**Files:**

- Create: `src/lib/features/credit/components/RecordReceiptSheet.svelte`
- Modify: `orders/components/OrderDetail.svelte` (token: "Record token" opens it with `orderId` earmark, no bills; balance: prefilled with that invoice), `orders/index.ts` (drop `PaymentDialog`), the credit-hold tray in orders (shows "Credit to apply ₹X" from `credit_to_apply_paise`), `payments/components/{DueDetail,OpeningDetail}.svelte`; delete `orders/components/PaymentDialog.svelte`; `styleguide/Patterns.svelte`
- Test: `tests/unit/features/credit/record-receipt-sheet.test.ts`, update `tests/unit/features/orders/*`, `tests/unit/features/payments/{details,dialogs}.test.ts`

**Interfaces:**

- Produces: `RecordReceiptSheet.svelte` props `{ customer: { lead_id: string; name: string }; earmarkOrderId?: string; prefill?: { invoiceId?: string; openingId?: string; amountPaise?: number }; open: boolean; onOpenChange: (open: boolean) => void }`: `PaymentFields` (amount, method without cheque, reference, received on), notes; without an earmark, the customer's open bills (`OpenBillsSettlement`, "Settle oldest first", the kept-on-account line; with `prefill.invoiceId` that one bill takes `min(amount, owed)` and the rest is untouched); with an earmark, a line "Held for order SO-…: applied to its invoice when it is issued" and no bills. Choosing "Cheque" hands off to the cheque register as `PaymentDialog` did (`openChequeHandoff`). Saves through `recordReceiptMutation()`; `payment_duplicate_reference` marks the reference field.

- [ ] **Step 1: Write the failing tests**

```ts
it('RecordReceiptSheet with no bills chosen keeps the whole amount on account', ...) // body applications []
it('RecordReceiptSheet prefilled with an invoice settles that invoice', ...)
it('RecordReceiptSheet for a token earmarks the order and shows no bills', ...) // body { order_id, applications: [] }
it('RecordReceiptSheet hands a cheque to the register', ...)
it('order detail opens Record receipt where it opened the payment dialog', ...)
it('credit hold names the credit to apply', ...)
```

- [ ] **Step 2-4:** FAIL → implement → PASS; `grep -rn "PaymentDialog\|recordTokenPayment\|recordOpeningPayment" src` → nothing.
- [ ] **Step 5: Commit** `feat(credit): RecordReceiptSheet, a customer's money with or without bills; orders and payments record receipts through it`.

---

### Task 7: Payments: receipts view, customer credit, applications on invoices and openings

**Files:**

- Create: `payments/components/{ReceiptsList,ReceiptDetail}.svelte`
- Modify: `src/params.ts` (`paymentview` gains `receipts`), `payments/{schemas.ts,views.ts,api.ts,queries.ts,view-models.ts}`, `payments/components/{PaymentsApp,CustomerDetail,DueDetail,OpeningDetail}.svelte`, the payments page's `+page.ts` first-screen plan (the receipts list read when `view = receipts`), `src/lib/config/nav.ts` only if the views list lives there
- Test: `tests/unit/features/payments/{receipts,customers,details,payments-app}.test.ts`

**Interfaces:**

- Produces:
  - `PAYMENT_VIEWS` gains `{ view: 'receipts', label: 'Receipts' }` after "Customers"; `PaymentView` gains `'receipts'`
  - `listReceipts(params: { customer_lead_id?: string }, cursor?, signal?)`, `getReceipt(id, signal?)`; `receiptsListQuery`, `receiptQuery`; `receiptRow(r)` view-model (`RCT-0001`, customer, amount, on account, method, date, "Cancelled")
  - `ReceiptsList` in `AppFrame` (record id in the route's `[[id]]`, `createPaneSelection`), "Record receipt" in the list header (one primary per view)
  - `ReceiptDetail` (`DetailPane`): facts, the earmarked order, `CreditApplications` (`filter: { source_id }`), "Apply credit" while on account > 0 and not held, "Cancel receipt" (`ReasonConfirmDialog`, "Its applications are undone; a token's order goes back to awaiting its token while it has no invoice.")
  - `CustomerDetail`: `StatCard` "Credit to apply ₹X" + "Apply credit" + "Record receipt"; `CreditToApplyNote` when overdue
  - `DueDetail` (an invoice or opening bill): "Record receipt" prefilled with it; `CreditApplications` (`filter: { target_id }`); the to-fix note when its customer has credit to apply (`customer_credit_to_apply_paise` on the row)
  - `OpeningDetail`: an on-account entry (or a negative opening) shows "Apply credit" (`ApplyCreditSheet` with that source) where it hid "Record payment"; `CreditApplications` (source or target by its sign)
  - The Due list rows show "₹X credit not applied" under an overdue row whose `customer_credit_to_apply_paise > 0`

- [ ] **Step 1: Write the failing tests**

```ts
it('receipts is a payments view in the section nav', ...)
it('receipts list: newest first, a cancelled receipt struck through and not counted', ...)
it('receipt detail: Apply credit while on account; Cancel receipt asks a reason', ...)
it('customer detail: Credit to apply and its actions', ...)
it('opening on-account entry offers Apply credit, not Record payment', ...)
it('due row names the customer’s unapplied credit when overdue', ...)
```

- [ ] **Step 2-4:** FAIL → implement → PASS; `npm run check`.
- [ ] **Step 5: Commit** `feat(payments): receipts view, a customer's credit to apply, applications on invoices and opening bills`.

---

### Task 8: The import result: "Apply oldest first for every party"

**Files:**

- Create: `src/lib/features/credit/components/{ImportApplyAction,ImportApplySheet}.svelte`, `credit/view-models.ts` (`previewSummary`, `commitSummary`)
- Modify: `imports/components/WorkbookImport.svelte` (for `open_bills`: `afterLinks` renders one `ImportApplyAction` per landed leg: customers with `importId = draft.importId`, suppliers with `derivedId(draft.importId, 'opening_payables')`, each only when the caller holds that side's `record` permission), `imports/components/PastImports.svelte` (an "Apply oldest first" row action for `opening_receivables` / `opening_payables` entries, same component), `styleguide/Patterns.svelte`
- Test: `tests/unit/features/credit/import-apply.test.ts`, update `tests/unit/features/imports/*`

**Interfaces:**

- Produces:
  - `ImportApplyAction.svelte` props `{ side: CreditSide; importId: string }`: reads `importCreditPreviewQuery`; renders nothing while loading or when `parties` is empty; else a secondary button "Apply oldest first for every party" with "N customers · ₹X" (or suppliers)
  - `ImportApplySheet.svelte`: the totals (`StatCard`s: parties, credits, bills settled, amount, credit left on account) and the per-party lines (`DataTable`, party then its lines), one primary "Apply" → `applyImportCreditsMutation(side)` with the preview's `fingerprint`; the answer: "Applied for N parties"; skipped parties listed by name with "changed since the preview" (or "could not be applied") and "Preview again"; `nothing_to_apply` → "Everything is already applied" and the action disappears after the refetch; `invalid_fingerprint` → "Preview again"
  - `previewSummary(p: ImportCreditPreviewDto, side)` and `commitSummary(r, names)` pure

- [ ] **Step 1: Write the failing tests**

```ts
it('import apply: no action when the preview proposes nothing', ...)
it('import apply: open bills offers one action per side the caller may record', ...)
it('import apply: the sheet shows the totals and each party’s lines', ...)
it('import apply: Apply posts the fingerprint and reports applied parties', ...)
it('import apply: skipped parties are named and the preview can be taken again', ...)
it('import apply: nothing_to_apply ends it', ...)
```

- [ ] **Step 2-4:** FAIL → implement (+ styleguide) → PASS.
- [ ] **Step 5: Commit** `feat(credit): "Apply oldest first for every party" on the open-bills import result and in past imports`.

---

### Task 9: End-to-end on the mock, a11y and fit

**Files:**

- Create: `tests/e2e/credit.spec.ts`
- Modify: `tests/e2e/{payments,purchase-writes,purchase,orders}.spec.ts` (fixtures and steps off the retired routes and shapes), `tests/a11y/routes.spec.ts` (`/payments/receipts`, `/payments/receipts/{id}`, the apply sheet open on a supplier payment, the import apply sheet), fixtures from `tests/support/fake` (override only what each test asserts)

**Interfaces:** consumes everything above; fixtures validated by `assertFixtures` against the regenerated contract.

- [ ] **Step 1: Write the failing specs**

```ts
test('a supplier payment settles oldest first and keeps the rest on account', ...) // the POST body's applications in order, "Kept on account"
test('a supplier on-account payment is applied to an opening bill, then one application is undone', ...)
test('a customer receipt with and without bills', ...)
test('an imported customer credit is applied oldest first from the opening entry', ...)
test('the open-bills import offers Apply oldest first for every party and reports a skipped party', ...)
test('receipts view fits: FIT_SCREENS expectScreenFits, SHORT_SCREENS expectScreenReachable, phone', ...)
test('apply sheet fits at 1366×768 125% and 200% zoom; nothing clipped', ...)
```

and in `routes.spec.ts` the four a11y checks (zero serious/critical).

- [ ] **Step 2: Build and run** `npm run build && npx playwright test tests/e2e/credit.spec.ts tests/e2e/payments.spec.ts tests/e2e/purchase-writes.spec.ts tests/e2e/purchase.spec.ts tests/e2e/orders.spec.ts && npm run test:a11y` → FAIL first, then implement fixes → PASS.
- [ ] **Step 3: Screenshot** each new surface in light and dark, desktop and phone, at the fit sizes (design rule 6), attach to the PR notes (no baselines committed).
- [ ] **Step 4: Commit** `test(credit): e2e, a11y and fit for apply credit, receipts and the import action`.

---

### Task 10: Live specs against real Go

**Files:** Create `tests/live/credit.live.spec.ts`; extend `tests/live/import-flows.ts` only with a helper the spec needs twice (`importOpenBills(page, rows)` if not already there).

**Interfaces:** the live harness (`tests/live/{api,flows,import-flows,company}.ts`); Go plans 1-3 running.

- [ ] **Step 1: Write the specs**

```ts
test('live: a customer receipt with bills settles them, without bills it is credit to apply', ...) // Record receipt on the Due list: one invoice settled, rest kept; a second receipt with no bills → customer "Credit to apply" equals it
test('live: an imported opening credit is applied oldest first', ...) // import open bills (on-account -1000, bills 600 older, 800) → opening on-account "Apply credit" → Apply oldest first → Apply → the 600 bill gone, the 800 at 400
test('live: undo one application', ...) // Undo with a reason → the 800 bill back to 800, a reversal row "Undone"
test('live: a supplier payment applied to an opening bill and cancelled', ...)
test('live: Apply oldest first for every party on the open-bills import', ...) // import with two customers and one supplier with credits → action per side → Apply → applied N, none skipped; second preview proposes nothing
```

- [ ] **Step 2: Run** `npm run test:live -- tests/live/credit.live.spec.ts` against the owner's local Go (`docs/LOCAL_BACKEND.md` in leadkart-go) → PASS.
- [ ] **Step 3: Commit** `test(live): apply credit, receipts, undo, cancellation and the import action on real Go`.

---

### Task 11: Heavy verification

- [ ] **Step 1:** `npm run verify` (lint, lint:css, lint:deps, arch:check, check, lint:dead, openapi:check) → 0.
- [ ] **Step 2:** `npm run test:coverage` → pass, floors held (statements 73, branches 72, functions 67, lines 75).
- [ ] **Step 3:** `npm run build && npm run size:critical` → the largest key route ≤ 408 kB gzip; `size:report` noted.
- [ ] **Step 4:** full e2e `npx playwright test` (chromium), `npm run test:a11y`, `npm run test:lhci` on the key routes.
- [ ] **Step 5:** the owner live suite `npm run test:live` against real Go (Go plans 1-3 at the pinned commit) → all pass.
- [ ] **Step 6:** Fix wave (production fixes, never a gate), re-run the red gate, commit `chore(credit): apply-credit web verified` with the counts read if anything changed.

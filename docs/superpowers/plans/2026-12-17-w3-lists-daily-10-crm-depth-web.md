# W3 lists 10: CRM depth, Web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The lead's pane shows and edits its full story and shape: history, notes, lost reason codes with reopen, undo convert, contacts, duplicates and merge, channel and campaign, drug licences; the Log call dialog takes a callback window and suggests the next step from the outcome; quotations show the licence warning and orders explain a licence block.

**Architecture:** All in `features/leads` (and a small `features/orders` edit): gateways in `api.ts`, mutations through `createResourceMutation`, view-models pure, components inside `LeadDetail` as `DetailPane` sections and `LazyComponent` sheets. A shared `RecordHistory` component (`components/data/`) renders audit rows by record; its second user (the Activity list's record view) migrates in the same commit (reuse rule).

**Tech Stack:** SvelteKit, Svelte 5 runes, svelte-query, zod (generated contract), Vitest, Playwright.

**Spec:** design §7.11.

**Repo:** `leadkart-web`, branch `feat/w3-lists-10-crm-depth` in a `D:/tmp` clone. Read `CLAUDE.md`, `docs/svelte-canon-prompt.md`; `svelte-autofixer` on every component.

**Depends on:** plan 9 merged on Go `main` (contract regenerated); plan 4 merged (Leads on the list framework, `ContactActions`). Task 2 (notes) needs only plan 3 (Go notes moved there, plan 3 Task 13). Task 3's callback window uses plan 3 Task 8's `callback_window_start_at` / `_end_at`. Task 1 migrates the Activity list's record rows, so it follows plan 6 Task 10.

## Global Constraints

- Plan 2's Global Constraints hold. Leads is a rebuild app: sections go inside `LeadDetail` (`DetailPane`), actions in its `ActionFooter` or the header menu; one primary button per view.
- Never delete: no remove control for a note, contact or licence; contacts "Deactivate", licences "Replace" or "Deactivate".
- One notes concept (controller, pre-flight A X6): the lead's append-only Notes; there is no editable profile notes field.
- Copy (exact, `en.json`): "History", "Notes", "Add note", "Contacts", "Add contact", "Make primary", "Deactivate", "Licences", "Add licence", "Replace", "Expired", "Expires in {days} days", "Expiry not known", "Possible duplicates", "Merge into this lead", "Merged into {name}", "Reopen", "Undo conversion", "Undo requested: checking orders", "Could not undo: this customer already has quotations, orders or dues", "Could not undo: the customer account is not ready yet, try again in a minute", "Lost reason", "Channel", "Campaign", "Call back between", "Next step"; lost reason labels: "Price", "Went with a competitor", "No requirement", "Could not reach", "Wrong contact", "Credit terms", "Product not available", "Duplicate", "Other"; channel labels: "Walk-in", "Phone", "WhatsApp", "Website", "Referral", "Exhibition", "Field", "Other"; licence block: "Add this customer's drug licence before ordering Schedule H or H1 medicines" (consolidation item 10).
- Error codes matched (never messages): `conversion_too_old`, `conversion_undo_pending`, `merge_loser_converted`, `lead_merged`, `licence_expired`, `licence_missing`, `customer_not_active`, `invalid_callback_window`; the undo outcome is read from the lead's `conversion_undo` state and `conversion_undo_failed_reason` (`has_commerce`, `account_not_ready`).
- The `merged` stage never appears in stage pickers or the stage filter; a merged lead (opened by an old link) shows "Merged into {name}" with a link to the winner.

## Review Focus

1. **Undo conversion on a lead with a quotation.** The request is accepted (`pending`), Orders refuses, the lead shows "Could not undo: this customer already has quotations, orders or dues" with a link to the quotation list filtered to the customer; nothing else changed. Test: Task 4 `UndoConvert shows the saga's refusal`.
2. **Merge: the person picks the wrong direction.** The dialog names which lead survives and which is merged, with both summaries side by side, and needs a typed confirmation of the loser's name. Test: Task 6 `MergeDialog names the survivor`.
3. **Log call "Interested" with no next step chosen.** The dialog suggests "Move to Interested" and "Add follow-up", neither applied without a tap; the call logs either way. Test: Task 3 `next step suggestions are offers, not actions`.
4. **History over a merged lead.** Rows whose `record_id` is a merged lead's appear with a "from {name}" tag. Test: Task 1 `RecordHistory tags merged rows by record_id`.

---

## File Structure

| Path                                                                                                                                                                                                                                               | Responsibility            |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `src/lib/components/data/RecordHistory.svelte` (create), `src/lib/features/audit/*` (migrate record rows)                                                                                                                                          | History                   |
| `src/lib/features/leads/{api.ts,queries.ts,schemas.ts,view-models.ts,lost-reasons.ts,channels.ts,licences.ts,next-step.ts}` (create/modify)                                                                                                        | Gateways, VMs, config     |
| `src/lib/features/leads/components/{LeadDetail,LogCallDialog,LeadFormSheet}.svelte` (modify), `components/{LeadNotes,LeadContacts,ContactSheet,LeadLicences,LicenceSheet,DuplicatesTray,MergeDialog,LoseDialog,UndoConvertDialog}.svelte` (create) | UI                        |
| `src/lib/features/orders/components/*` (quotation detail warning; order placement error)                                                                                                                                                           | Licence warning and block |
| `src/routes/(dev)/styleguide/*` (`RecordHistory`)                                                                                                                                                                                                  | Catalogue                 |
| `tests/unit/features/leads/*`, `tests/e2e/{lead-depth,lead-merge,lead-licences}.spec.ts`, `tests/e2e/mock-server/*`, `tests/live/lead-depth.live.spec.ts`                                                                                          | Tests                     |

---

### Task 1: `RecordHistory`

**Files:** create `components/data/RecordHistory.svelte` (props `{ list: InfiniteList<HistoryRowVm>; recordNames?: Record<string, string>; empty?: string }`; `HistoryRowVm` is declared in `components/data/record-history.ts` (components never import a feature), and a row whose `record_id` is in `recordNames` is tagged "from {name}"; rows: when (relative + exact on hover), who, what, changed fields as "from → to"; `PagedTimeline` under it); `features/leads/api.ts` (`getLeadHistory(id, cursor)`), `view-models.ts` (`historyRow(dto): HistoryRowVm`); `LeadDetail.svelte` (History section, lazy; `recordNames` from the merged losers the lead answers); migrate `features/audit`'s record-scoped rows to `RecordHistory`; styleguide.

- [ ] **Step 1:** Tests `RecordHistory tags merged rows by record_id`, `historyRow formats from and to`. **Step 2:** fail. **Step 3:** implement. **Step 4:** pass; e2e in `lead-depth.spec.ts`. **Step 5:** Commit `feat(leads): a lead's history`.

### Task 2: Notes

**Files:** `LeadNotes.svelte` (list newest first, "Add note" with the shared multiline field, Ctrl+Enter submits), `api.ts` (`listLeadNotes`, `addLeadNote`), `queries.ts`.

- [ ] **Step 1–4** (`notes never show edit or delete`, e2e). **Step 5:** Commit `feat(leads): notes on a lead`.

### Task 3: Lost reasons, reopen, Log call next step

**Files:** `lost-reasons.ts` (codes → labels), `LoseDialog.svelte` (`reason_code` required, text required for Other; the bulk stage dialog keeps sending text only, which Go maps to `other`), `next-step.ts` (`nextStepFor(outcome, stage): NextStep[]`: interested → move to Interested + add follow-up; callback_requested → callback window prefilled; not_interested → offer Lose with code `no_requirement`; converted → offer Convert; no_answer / busy → add follow-up tomorrow 10:00), `LogCallDialog.svelte` (callback window: start and end date-times sent as `callback_window_start_at` / `callback_window_end_at`, both or neither, `invalid_callback_window` mapped to the end field; the suggestions after save as buttons), `LeadDetail.svelte` (Reopen on a lost lead).

- [ ] **Step 1:** Tests `next step suggestions are offers, not actions`, `LoseDialog needs text for Other`, `Reopen shows only on a lost lead`. **Step 2–4.** **Step 5:** Commit `feat(leads): coded lost reasons, reopen and next steps after a call`.

### Task 4: Undo conversion

**Files:** `UndoConvertDialog.svelte` (shown on a converted lead within 7 days for a `crm.leads.manage` holder; maps `conversion_too_old` and `conversion_undo_pending`; after the `200` the lead shows "Undo requested: checking orders" and its query refetches every 3 s while `conversion_undo` is `pending`, at most 10 times, then on focus; the outcome reads the lead's state and failed reason), `LeadDetail.svelte` (the pending and failed states as `ui/alert variant="tray"`), `api.ts`, `queries.ts` (invalidates the lead, lists and the customer account).

- [ ] **Step 1–4** (`UndoConvert shows the saga's refusal`, `UndoConvert shows pending then the reverted stage`, `a second request maps conversion_undo_pending`, e2e). **Step 5:** Commit `feat(leads): undo a conversion`.

### Task 5: Contacts

**Files:** `LeadContacts.svelte` (the lead's own contact first, then secondary contacts, each with `ContactActions`), `ContactSheet.svelte` (`FormSheet`), `api.ts`, `queries.ts` ("Make primary" runs the lead edit, then the contact edit, as two mutations with one refetch; a failure of the second leaves the lead edit and says so).

- [ ] **Step 1–4** (`primary contact first`, `deactivate never removes`, e2e). **Step 5:** Commit `feat(leads): several contacts on a lead`.

### Task 6: Duplicates and merge

**Files:** `DuplicatesTray.svelte` (`ui/alert variant="tray"` in `LeadDetail` when Go answers candidates; `hidden_matches` named as a count only), `MergeDialog.svelte` (two summaries, survivor named, typed confirmation), `LeadFormSheet.svelte` (on phone/GSTIN blur: `GET /crm/lead-duplicates` warning under the field, never blocking), `api.ts`, `queries.ts`.

- [ ] **Step 1–4** (`MergeDialog names the survivor`, `create form warns but saves`, e2e `lead-merge.spec.ts`). **Step 5:** Commit `feat(leads): spot duplicates and merge them`.

### Task 7: Channel and campaign

**Files:** `channels.ts`, `LeadFormSheet.svelte` (channel select, campaign text), `LeadDetail.svelte` (shown in the profile), `features/leads/list-config.ts` (filters `channel` multi, `campaign` text, `lost_reason` multi (options exactly plan 9 Task 2's codes `price, competitor, no_requirement, not_reachable, wrong_contact, credit_terms, product_not_available, duplicate, other`, labelled from `lost-reasons.ts`; the wire sends codes, never the text; consolidation item 2), `licence` select).

- [ ] **Step 1–4.** **Step 5:** Commit `feat(leads): channel and campaign`.

### Task 8: Licences, and their effect on quotations and orders

**Files:** `licences.ts` (`licenceState(validTo: CalendarDate | null, today)` → `expired` | `expiring` | `valid` | `unknown`; form labels from the generated `DrugLicenceForm` enum of w1-documents' shared vocabulary), `LeadLicences.svelte`, `LicenceSheet.svelte` (number, forms (multi-select, 1–4), valid from and valid to (`CalendarDate`, both optional)), `api.ts`, `queries.ts`; `features/orders` quotation detail shows `licence_warning` (`expired`, `expiring_soon`, `unknown_expiry`, `missing`) as `ui/alert variant="tray"` ("This customer's drug licence expired on {date}", "…expires on {date}", "This customer's drug licence has no expiry date on record", "No drug licence on record for this customer"); order placement maps `licence_expired` to a form message naming the licence with a link to the lead's Licences, `licence_missing` (a Schedule H/H1 order to a customer with no licence on file is blocked: controller ruling 2026-12-17, plan 9 Task 9) to "Add this customer's drug licence before ordering Schedule H or H1 medicines" with the same link (a licence with no expiry date only warns: the quotation tray, never a block), and `customer_not_active` to "This customer's account is closed".

- [ ] **Step 1–4** (`licenceState on the company day`, `licence_missing maps to the add-licence message with a link`, e2e `lead-licences.spec.ts` (a Schedule H1 order to a customer with no licence shows the block; an undated licence only warns), live `tests/live/lead-depth.live.spec.ts`). **Step 5:** Commit `feat(leads): drug licences, warned on quotations and enforced on Schedule H/H1 orders`.

### Task 9: One heavy run

- [ ] `npm run verify`, `npm run check`, full e2e, `test:a11y`, `test:live`. Fix wave; hand the branch to the owner.

---

## Self-review

- Coverage: every item of design §7.11.
- Order: 1 after plan 6 Task 10; 2, 3, 4, 5, 7 independent; 6 after 5; 8 independent; 9 last.

### Pre-flight amendments (2026-12-17)

Applied (`preflight-w3-lists-a.md`, controller pins): A-B2 (pinned: the callback window posts plan 3's fields), A-B3 (pinned: undo convert reads the saga's pending and outcome states), A-X3 (pinned: licence forms and `valid_from` / `valid_to` from w1-documents' vocabulary; unknown expiry warns), A-X6 (pinned: one notes concept; Go notes in plan 3), A-S13 (pinned: the lose dialog sends a code; bulk stage sends text), A-S17 (history rows tagged by `record_id`), A-N6 (channel list without Marketplace and Import), A-N7 (`merged` never offered; a merged lead links to its winner), A-N25 (`HistoryRowVm` in `components/data`).

Countered: none.

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- `licence_missing` mapped with its copy and a link to add the licence (item 5); test added.
- Lost-reason filter options are exactly plan 9's codes (item 2).

# W3 lists 4: Leads, Follow-ups and the leads workbook, Web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Leads app adopts the list framework with its complete filter and sort set (row L1), finds a lead by phone, gains a Follow-ups view (row L2) with Done and Reschedule, calls and WhatsApps from any lead, customer or supplier in one tap, polls the bell, changes leads in bulk, and imports the company's lead workbook.

**Architecture:** `features/leads/list-config.ts` is the Leads `ListConfig` (plan 2 Task 5); `leadListParams` maps it to Go's params and is read by the first screen. Follow-ups is a `leadview` value with its own config in `features/leads/followups/`. `ContactActions` (`components/data/`) over `src/lib/utils/contact-links.ts` replaces the payments WhatsApp link builder. The whole-workbook reader (`features/imports/book/`) is generalised to a `BookSpec` so the v1 workbook and the leads workbook share it (second use).

**Tech Stack:** SvelteKit (adapter-node BFF), Svelte 5 runes, svelte-query, zod (generated contract), Vitest, Playwright.

**Spec:** design §6 rows L1, L2; §7.1–7.4, §7.6, §7.9 (Leads); §10 calls 4, 11, 13.

**Repo:** `leadkart-web`, branch `feat/w3-lists-4-crm` in a `D:/tmp` clone. Read `CLAUDE.md`, `docs/svelte-canon-prompt.md`; `svelte-autofixer` on every component.

**Depends on:** plan 2 merged (framework, including Task 8's `DetailPane.keys`); plan 3 merged on Go `main` (contract regenerated from it). Task 6 owns bulk on Leads, Unassigned included (controller, pre-flight A X2): one bar through `ListPane.bulkActions` with Reassign through the existing `handover/api.ts bulkAssign`; the marketplace slice adds Distribute as one more action in the same array (its `BulkAssignDialog` becomes a `ReassignDialog` variant), whichever lands second converts.

## Global Constraints

- Plan 2's Global Constraints hold (rule 10 page state, Gateway → Service → ViewModel → Component, typed error codes, money and dates, reuse rule, tokens and no px, no raw inputs, styleguide, faker, commits).
- Leads and Follow-ups are the phase 2 rebuild apps (CLAUDE.md "Page rebuilds" §9): structure follows `AppFrame`, `ListPane`, `DetailPane`, `ActionFooter`, `createPaneSelection` (`[[id]]` in the path).
- A typed phone and a member id are page state; `due`, `stage`, dates, places, flags and `sort` are URL state.
- Owner params (plan 3): the web sends `owner` (repeated), `team`, `owner=none`, never `assignee` or `unassigned`. View `unassigned` sends `owner=none`; view `mine` sends `owner=<the caller's membership>`; reminders' `owner` is the reminded member.
- Place values: `state` options come from the one static India state list the leads feature already uses (the marketplace filters reuse the same module); city, district and pincode are free-entry multi-selects (plan 2 Task 3 `freeEntry`).
- Reminder types: one `reminderTypeLabel(type)` in `features/leads/view-models.ts` over the generated `ReminderType` (which includes marketplace's `first_call`); Home imports it, and the label maps in `home/view-models.ts` and `leads/view-models.ts` and the hand union in `leads/api.ts` go (reuse rule).
- Export: the leads `ExportAction` (w1-registers-exports) moves into `ListToolbar`'s `export` slot, its params from `leadListParams` plus `sort`.
- Copy (exact, `en.json`): sorts "Newest first", "Oldest first", "Last contacted (recent first)", "Last contacted (longest ago first)", "Next follow-up (soonest first)", "Name A to Z", "Name Z to A", "Hottest first"; reminders "Due soonest first", "Due latest first"; Follow-ups "Follow-ups", "Overdue", "Today", "Upcoming", "Done", "Reschedule", "Open lead", "New due time"; contact "Call", "WhatsApp", "Log this call"; bulk "Change stage", "Change temperature", "Add follow-up", "{count} changed", "{count} skipped"; import "Import leads", "Leads workbook".
- WhatsApp texts (exact templates in `en.json` under `contact.whatsapp.*`): lead greeting "Hello {name}, this is {member} from {company}.", follow-up "Hello {name}, following up on our conversation. When is a good time to talk?", payment reminder (moved unchanged from `payments`).
- New routes add a11y checks (`tests/a11y/routes.spec.ts`): `/leads/followups`, `/leads/import`, `/leads/import-inbox`.

## Review Focus

1. **A rep types a phone number.** The box sends `phone` (digits) not `name`, the number never reaches the URL or `sessionStorage`, Back restores the results. Test: Task 2 `leadSearchParams: digits search phone, text searches name`, e2e `leads-phone-search.spec.ts`.
2. **Reschedule a reminder that someone else marked done a second ago.** The dialog shows Go's `reminder_not_pending` as its own message and the list refetches. Test: Task 4 `RescheduleDialog maps reminder_not_pending`.
3. **Bulk stage over 30 selected leads where 4 are converted.** The toast says "26 changed, 4 skipped", the skipped stay selected, the list refetches once. Test: Task 6 `bulk stage keeps the skipped selected`.
4. **A leads workbook whose Follow-ups name a lead key the Leads sheet lacks.** The reader warns on that row; Go answers `waiting_for` for rows whose lead is held. Test: Task 7 `leads book: a follow-up to an unknown lead key warns`.
5. **The v1 workbook still reads byte for byte as before after the `BookSpec` change.** Test: the existing `tests/unit/features/imports/book*.test.ts` pass unchanged.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                                                                        | Responsibility                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `src/lib/api/generated/*` (regenerated)                                                                                                                                                                                                                                                                                                                                     | Contract from plan 3            |
| `src/lib/features/leads/{list-config.ts,filter-fields.ts,view-models.ts,api.ts,queries.ts,first-screen.ts,search.ts}` (create/modify)                                                                                                                                                                                                                                       | L1 config, params, phone search |
| `src/lib/features/leads/components/{LeadsApp,LeadDetail,LeadActivity}.svelte` (modify), `bulk-actions.ts`, `components/{BulkStageDialog,BulkTemperatureDialog,BulkReminderDialog}.svelte` (create)                                                                                                                                                                          | List, detail, bulk              |
| `src/lib/features/leads/followups/{list-config.ts,api.ts,queries.ts,view-models.ts,first-screen.ts}`, `followups/components/{FollowUpsList,FollowUpRow,RescheduleDialog}.svelte` (create)                                                                                                                                                                                   | L2                              |
| `src/params.ts` (modify: `leadview` gains `followups`)                                                                                                                                                                                                                                                                                                                      | Route matcher                   |
| `src/lib/utils/contact-links.ts` (create), `src/lib/components/data/ContactActions.svelte` (create), `src/lib/hooks/use-call-return.svelte.ts` (create), `src/lib/features/payments/view-models.ts` (modify), purchase supplier and payments customer rows/details (modify)                                                                                                 | Tap to call and WhatsApp        |
| `src/lib/features/notifications/{queries.ts,api.ts}` (modify)                                                                                                                                                                                                                                                                                                               | 60 s poll                       |
| `src/lib/features/imports/book/{book.ts,book-file.ts,raw.ts}`, `src/lib/features/imports/workbook/sheets.ts` (modify), `src/lib/features/imports/leads-book/{spec.ts,team.ts,follow-up-keys.ts}` (create), `src/lib/features/imports/{templates.ts,reasons.ts,lazy.ts}` (modify), `static/import-templates/leads.xlsx` (generated by `scripts/imports/build-templates.mjs`) | Leads workbook                  |
| `src/routes/(app)/leads/import/{+page.svelte,+page.ts}`, `src/routes/(app)/leads/import-inbox/[[id=uuid]]/{+page.svelte,+page.ts}` (create), `src/lib/features/imports/workbook/sheets.ts`, `src/lib/features/auth/permissions.ts` (modify), `src/lib/config/nav.ts` (modify: `leadsImport` route entry)                                                                    | Import page                     |
| `src/lib/features/home/components/MyRemindersCard.svelte` (modify)                                                                                                                                                                                                                                                                                                          | "View all" → Follow-ups         |
| `tests/unit/features/leads/*`, `tests/unit/utils/contact-links.test.ts`, `tests/unit/features/imports/leads-book*.test.ts`, `tests/e2e/{leads-list,leads-phone-search,follow-ups,contact-actions,leads-bulk,leads-import}.spec.ts`, `tests/e2e/mock-server/*`, `tests/a11y/routes.spec.ts`, `tests/live/{leads-list,follow-ups,leads-import}.live.spec.ts`                  | Tests                           |

---

### Task 1: Contract and the Leads list config (L1)

**Files:** regenerate the contract; create `features/leads/list-config.ts`; modify `filter-fields.ts` (fields: `stage`, `temperature`, `source`, `state`, `business_type`, `medicine_system`, `product_range`, `dosage_form` as `multi-select`; `city`, `district`, `pincode` as `multi-select` with `freeEntry`; `created`, `converted`, `last_contacted` as `date-range`; `not_contacted_since` as `date`; `follow_up` `select` (Overdue, Today, This week, None); `has_phone`, `has_gst`, `has_drug_licence` `boolean`; `missing` as today), `view-models.ts` (`LeadUrlFilters` gains each key; `leadListParams(url, page, sort, view)` maps to Go's params; `LeadRowVm` gains `lastContacted` and `nextFollowUp` lines, "Never contacted" when null), `queries.ts` (`leadsKeys.list` keyed by params incl. sort), `first-screen.ts` (reads `readListSort`), `LeadsApp.svelte` (one `createListState(LEADS_LIST)`; owner, team and Unassigned page filters through `createPageFilters` replacing the app's own owner state).

**Interface:** `export const LEADS_LIST: ListConfig<LeadUrlFilters, LeadPageFilters>` with `key: 'crm.leads'`, `sort: (view, url) => dedicated(view, url) ? NEWEST_ONLY : LEAD_SORT` where `dedicated` is true for the `unassigned` and `handover` views and for `source=manual` and `missing` in the URL (Go's `x-view-sorts`: only `created:desc` there, so the menu shows only "Newest first"); `LeadPageFilters = { owner?: string[]; team?: string; phone?: string; name?: string }` (only `owner` and `team` are ever saved with a view); `member` fields inject `MemberFilterField` (plan 2 Task 3).

- [ ] **Step 1:** Tests `tests/unit/features/leads/list-config.test.ts`: `leadListParams sends every URL filter as Go's param`, `leadListParams sends owners and team from page state only, never assignee`, `the unassigned view sends owner=none and mine sends the caller`, `Unassigned, handover, manual source and missing offer only Newest first`, `a lead never contacted reads Never contacted`. **Step 2:** fail. **Step 3:** implement. **Step 4:** pass; e2e `tests/e2e/leads-list.spec.ts` (filter by two stages and a city, sort by next follow-up, Back restores; phone layout at 390 px: sort and filters in their menus). **Step 5:** Commit `feat(leads): every filter and sort on the leads list`.

### Task 2: Phone search (3.3)

**Files:** create `features/leads/search.ts`; modify `LeadsApp.svelte` (the search box's text goes through it).

**Interface:** `export function leadSearchParams(text: string): { phone?: string; name?: string }`: digits after stripping `+91`, a leading `0`, spaces and dashes; 4 or more digits and nothing else → `phone`; fewer than 4 digits only → no search and the hint "Type at least 4 digits"; otherwise `name`.

- [ ] **Step 1:** Tests `leadSearchParams: digits search phone, text searches name`, `strips +91 and a leading zero`, `three digits search nothing`. **Step 2–4.** e2e `tests/e2e/leads-phone-search.spec.ts` (the URL never holds the digits; `sessionStorage` holds no digits). **Step 5:** Commit `feat(leads): find a lead by phone`.

### Task 3: Tap to call and WhatsApp (3.5)

**Files:** create `src/lib/utils/contact-links.ts`, `src/lib/components/data/ContactActions.svelte`, `src/lib/hooks/use-call-return.svelte.ts`; modify `features/payments/view-models.ts` only if w1-documents web W1 has not already moved `whatsappReminderLink` onto `waMeLink` (one wa.me builder: `waMeLink` in `#lib/utils/whatsapp.ts`, owned by w1-documents web W1 by controller ruling; whichever of the two lands first creates that file with exactly documents' signature, the second imports it; consolidation sweep), lead rows (`LeadsApp` row trailing slot) and `LeadDetail.svelte` (header actions; `DetailPane` keys `c`, `w`, `l` from plan 2 Task 8), payments customer row and detail, purchase supplier row and detail, styleguide `Components.svelte`; remove Q-3's dead copy (the audit's named string in `LeadDetail`).

**Interfaces:** `nationalDigits(phoneE164: string): string | null`; `telLink(phoneE164: string): string | null` (`tel:+91…`); no wa.me builder of its own: WhatsApp links come from `waMeLink(text, phoneE164)` (`#lib/utils/whatsapp.ts`, w1-documents web W1; `https://wa.me/<digits>?text=…`, a null phone gives the pick-a-chat link, which `ContactActions` never renders because it renders nothing without a phone); `ContactActions` props `{ phone: string | null; name: string; whatsappText: string; size?: 'sm' | 'md'; onCall?: () => void }` (renders nothing when the phone is null; links, not buttons; `aria-label` "Call {name}" / "WhatsApp {name}"); `createCallReturn(onReturn: () => void): { called(): void }` (after `called()`, the next `visibilitychange` to visible within 30 minutes calls `onReturn` once).

- [ ] **Step 1:** Tests `contact-links: national digits from E.164 only for +91`, `ContactActions builds its WhatsApp href through waMeLink`, `ContactActions renders nothing without a phone`, `createCallReturn offers once on return`, payments' existing `whatsappReminderLink` tests pass unchanged. **Step 2–4.** e2e `tests/e2e/contact-actions.spec.ts` (lead detail: Call link `href` starts `tel:+91`; after a simulated hide/show the pane offers "Log this call", which opens `LogCallDialog`). **Step 5:** Commit `feat(contact): call and WhatsApp in one tap from leads, customers and suppliers`.

### Task 4: Follow-ups view (L2, 3.4)

**Files:** `src/params.ts` (`leadview` adds `followups`); `features/leads/views.ts` and `view-models.ts` (`LeadView` gains `followups`, label "Follow-ups", shown to every Leads user); create `features/leads/followups/*`; modify `features/leads/api.ts` (`listReminders` takes `due`, `due_from`, `due_to`, `type`, `owner`, `team`, `phone`, `name`, `sort`; `rescheduleReminder(id, { due_at, notes })` → `api.postResource` answering the reminder); `queries.ts` (`rescheduleReminderMutation` via `createResourceMutation`, invalidating the reminders lists and the lead); `LeadsApp.svelte` (the `followups` view renders `FollowUpsList` in the list pane; an open row's `[[id]]` is the lead's id, so the pane is the lead's `LeadDetail`); `MyRemindersCard.svelte` (`viewAll` to `/leads/followups?due=today`).

**Interfaces:** `FOLLOW_UPS_LIST: ListConfig<FollowUpUrlFilters, FollowUpPageFilters>` (`key: 'crm.follow_ups'`; URL `due`, `due_from`, `due_to`, `type`, `responsible` (`me` default for a person without the team read)); `followUpRow(dto, nameOf, now): FollowUpRowVm` (`{ id, leadId, leadName, city, phone, dueLabel, overdue: boolean, typeLabel, notes, ownerName }`, `typeLabel` through the one `reminderTypeLabel`; the type filter offers every generated type, `first_call` included); reschedule's `200` answer is the row DTO, so the row updates in place before the list refetch; `RescheduleDialog` props `{ reminder: FollowUpRowVm; open: boolean; onclose }` (date + time fields, quick picks "In 1 hour", "Tomorrow 10:00", "Next Monday 10:00"; `due_in_past` and `reminder_not_pending` mapped to field and form messages).

- [ ] **Step 1:** Tests `followUpRow: overdue is red only when past due`, `FOLLOW_UPS_LIST: a rep defaults to mine`, `RescheduleDialog maps reminder_not_pending`, `RescheduleDialog maps due_in_past to the time field`. **Step 2–4.** e2e `tests/e2e/follow-ups.spec.ts` (Today / Overdue / Upcoming; Done removes the row; Reschedule moves it to Upcoming; row Call link; Home "View all" lands on Today); a11y `/leads/followups`; live `tests/live/follow-ups.live.spec.ts` (a reminder created through Go is listed with its lead's name and phone, rescheduled, then done). **Step 5:** Commit `feat(leads): the follow-ups worklist with done and reschedule`.

### Task 5: The bell polls (3.6 web)

**Files:** `features/notifications/queries.ts` (`unreadCountQuery` gains `refetchInterval: 60_000`, `refetchIntervalInBackground: false`; the inbox list refetches when the count rises); its header comment's "Nothing polls" corrected.

- [ ] **Step 1:** Test `unreadCountQuery polls every minute only while visible` (fake timers, `document.visibilityState`). **Step 2–4.** e2e `tests/e2e/notifications-poll.spec.ts` (mock count rises; the badge updates within the interval under the `running` clock). **Step 5:** Commit `feat(notifications): the bell refreshes every minute while the tab is open`.

### Task 6: Bulk on leads (3.14)

**Files:** create `features/leads/bulk-actions.ts` (`leadBulkActions(access, open): BulkAction[]`: the `ListPane` `bulkActions` array of plan 2 Task 4: Reassign, Change stage, Change temperature, Add follow-up; no bespoke bar component), `BulkStageDialog.svelte` (stage + lost reason text, required when lost), `BulkTemperatureDialog.svelte`, `BulkReminderDialog.svelte` (due date-time + notes); modify `features/leads/api.ts` (`bulkStage`, `bulkTemperature`, `bulkReminders` → `{ batch_id: string; changed: number; skipped: { lead_id: string; code: string }[] }`), `queries.ts` (mutations, one invalidate of the lists); `LeadsApp.svelte` (selection from `createListState`'s `scopeKey`; the Unassigned view uses the same array).

- [ ] **Step 1:** Tests `bulk stage keeps the skipped selected`, `stage, temperature and follow-up refuse more than 200 selected before sending` (message "Select at most 200 leads"), `reassign allows up to 500`, `bulk result toast names changed and skipped`, `skipped rows are read by code`. **Step 2–4.** e2e `tests/e2e/leads-bulk.spec.ts` (desktop bar in the pane head; phone: the bar replaces the tab bar). **Step 5:** Commit `feat(leads): change stage, temperature and add follow-ups for selected leads`.

### Task 7: The book reader takes a `BookSpec`

**Files:** modify `features/imports/book/book.ts` (`readBook(raw, spec: BookSpec)`), `book-file.ts`, `raw.ts` (the worker reads the spec's sheet names), `workbook/sheets.ts` (exports `V1_BOOK: BookSpec`); every caller passes `V1_BOOK`.

**Interface:** `export interface BookSpec { readme: string; versionHeader: string; version: string; cutOverHeader?: string; sheets: readonly BookSheetSpec[]; lookups?: readonly BookLookupSpec[] }` where `BookSheetSpec = { key: string; sheet: string; columns: readonly SheetColumn[]; kind: string; linkParent?: { sheet: string; column: string } }` and `BookLookupSpec = { sheet: string; columns: readonly string[] }` (read, never sent). The v1 values are today's constants (`README`, `VERSION`, `CUT_OVER`, `SHEET_ORDER` over `WORKBOOK_SHEETS`).

- [ ] **Step 1:** Run the existing book tests (they must stay unchanged); add `readBook reads a lookup sheet and sends nothing from it`. **Step 2–4.** **Step 5:** Commit `refactor(imports): the book reader takes its book's spec`.

### Task 8: The leads workbook (3.8 web)

**Files:** create `features/imports/leads-book/spec.ts` (`LEADS_BOOK: BookSpec`: Read me "Workbook version" 1; sheets Leads → kind `leads`, Follow-ups → kind `lead_follow_ups` with `linkParent { sheet: 'Leads', column: 'Source key' }`; lookup Team; the Lists sheet ignored with no warning), `team.ts` (`teamLookup(rows): (name: string) => { mobile?: string; email?: string } | undefined`, case- and space-insensitive), `follow-up-keys.ts` (`followUpSourceKeys(rows): string[]`: `<Lead key>|<Date ISO>|<n>`); modify `templates.ts` (the leads book's template, headers exactly as design §7.6, two synthetic example leads and three follow-ups), `reasons.ts` (kind labels "Leads", "Follow-ups"), `lazy.ts` (`loadLeadsBookImport`); run `node scripts/imports/build-templates.mjs` to write `static/import-templates/leads.xlsx`; create route `src/routes/(app)/leads/import/+page.svelte` (`LazyPage` over `BookImport` with `LEADS_BOOK`), `+page.ts`; `nav.ts` route entries `leadsImport` (`/leads/import`, access `crm.leads.import`, own company only, as the customers import) and `leadsImportInbox` (`/leads/import-inbox/[[id=uuid]]`, the held rows of kinds `leads` and `lead_follow_ups`, over `features/imports/inbox` as `payments/import-inbox` does); `ImportAction` in the Leads app header; `features/imports/workbook/sheets.ts` kind → route registry (`KIND_ORDER`, `kindRoute`) gains `leads` → `crm/leads/bulk` and `lead_follow_ups` → `crm/follow-ups/bulk`; `features/auth/permissions.ts` gains `crm.leads.import`. Dates: an Excel date serial in `Next follow-up` or `Date` becomes ISO (`YYYY-MM-DD`, or the date-time when the cell holds a time) in the reader, as the v1 workbook's date cells do.

**Row mapping (exact members, plan 3 Task 9/10):** Leads headers → `source_key`, `name`, `contact_person`, `phone`, `email`, `address_line1`, `address_line2`, `city`, `district`, `pincode`, `state`, `gstin`, `pan`, `drug_licence_numbers`, `has_drug_licence`, `has_gst`, `business_type`, `medicine_system`, `order_value`, `buy_timeline`, `product_ranges`, `dosage_forms`, `stage`, `temperature`, `lost_reason`, `next_follow_up`, `owner_mobile`, `owner_email`, `notes`; `Owner name` resolves through `teamLookup` when mobile and email are both empty; `Filled from` ignored. Follow-ups → `source_key` (made), `lead_key`, `date`, `outcome`, `notes`, `by_mobile`, `by_email`, `by_name` (`By` resolved through `teamLookup`, its text kept as `by_name`).

- [ ] **Step 1:** Tests `tests/unit/features/imports/leads-book.test.ts`: `owner name resolves through the Team sheet`, `follow-up source keys are stable and count same-day rows`, `a follow-up to an unknown lead key warns`, `the Lists sheet is ignored silently`, `an Excel date serial becomes ISO`, `the kind registry routes leads and follow-ups`, `templates: the leads template reads back with the exact headers` (the existing template test reads the file). **Step 2–4.** e2e `tests/e2e/leads-import.spec.ts` (upload a synthetic workbook built in the test from the template rows; review; run; done step counts; a held row opens in the Leads import inbox); a11y `/leads/import`, `/leads/import-inbox`; live `tests/live/leads-import.live.spec.ts` (a two-lead, three-follow-up workbook lands; a replay is all `already_there`). **Step 5:** Commit `feat(imports): import the company's lead workbook`.

### Task 9: One heavy run

- [ ] `npm run verify`, `npm run check`, full e2e (chromium), `test:a11y`, `test:live` on a Go built from plan 3's `main`. Fix wave, then hand the branch to the owner.

---

## Self-review

- Coverage: L1 (Tasks 1, 2), L2 (Task 4), 3.3 (Task 2), 3.4 (Task 4), 3.5 (Task 3), 3.6 web (Task 5), 3.8 web (Tasks 7, 8), 3.14 leads (Task 6), 3.17 record keys (Task 3).
- Order: 1 → 2 → 4 → 6; 3 after 1; 5 independent; 7 → 8 independent of 1–6. Two lanes: (1, 2, 3, 4, 6) and (5, 7, 8); 9 last.

### Pre-flight amendments (2026-12-17)

Applied: A-S1 (owner params; views map to `owner`), A-S3 (dedicated views and filters offer only Newest first), A-S4 (bulk answer `code`, caps 200 / 500), A-S11 (`date`, `freeEntry`), A-S15 (kind registry, `crm.leads.import`, Leads import inbox), A-S16 (one `reminderTypeLabel`, `first_call`), A-X2 (pinned: one `bulkActions` array; Unassigned owned here; Distribute joins it), B-S18 (no bespoke bar), B-S8 (leads export in the toolbar slot), A-S13 (pinned: bulk stage sends lost text; Go maps it to `other`), A-N11 (depends on plan 2 merged), A-N17 (reschedule answers the row), A-N21 (one place source), A-N24 (`name` prop), A-N27 (Excel serial dates).

Countered: none.

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Contact links: no own `whatsappLink`; WhatsApp hrefs go through documents' `waMeLink` (`#lib/utils/whatsapp.ts`, w1-documents web W1 owns it); the first lander creates it with documents' signature.

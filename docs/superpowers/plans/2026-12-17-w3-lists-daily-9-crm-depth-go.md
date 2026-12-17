# W3 lists 9: CRM depth, Go Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A lead carries its full story and its real shape: a history of every change, a coded lost reason with reopen, an undo of a conversion that is safe against a concurrent sale, several contacts and phones, duplicate detection and merge, a channel and campaign, and the customer's drug licences with expiry that warn on a quotation and block a Schedule H/H1 order to a customer with no licence on file or only known-expired licences (controller ruling, consolidation item 10). (Append-only notes moved to plan 3 Task 13.)

**Architecture:** Each capability is its own aggregate or a method on the lead, one aggregate per transaction, an event per fact. Undo convert is a saga (controller, pre-flight A B3): CRM marks the lead pending, Orders' customer-account aggregate decides (refuses if the account has any quotation, order or receivable, else moves to `closed`, a state that refuses new quotations and orders), then CRM reverts the stage; a refusal leaves both untouched. Orders learns licences through an event-carried replica (`orders.customer_licence_replica`) and a product's drug schedule through the existing `CatalogPrices` bridge. History is Identity's audit rows for the lead's record ids (plan 5 Task E2), read through a bridge behind the lead's scope probe. The licence vocabulary is w1-documents' shared `internal/common/druglicence` (controller, pre-flight A X3).

**Tech Stack:** Go 1.26, sqlc, pgx/v5, goose, Watermill cqrs + outbox, testify, testcontainers.

**Spec:** design §7.11; §8 (crm 3.16 columns, orders replica and account state); §9 (3.16 events); §10 call 16.

**Repo:** `leadkart-go`, **one lane**, branch `feat/w3-lists-9-crm-depth` in a `D:/tmp` clone; tasks run in the order listed (controller, pre-flight A S19: every task but 9 touches `crmlead.go`, `crm_leads.sql`, the `crm_leads` migrations, the leads `ListSpec` or `api/openapi.yaml`, so no two run in parallel). Task 9 (Orders licence checks) may run on its own branch once Task 8 is merged.

**Depends on:** plan 3 merged (projection columns, phone and GSTIN keys, notes, ListSpecs for leads, bulk-stage). Task 1 needs plan 5 Task E2 (audit `record_id`, repeated). Task 8 needs w1-documents' `internal/common/druglicence` (forms list, `valid_to`). Tasks 3 and 9 touch Orders' quotation create and order confirm: sequence after roadmap 0.3 (apply credit Go orders) and w1-documents Track B (controller's merge order).

## Global Constraints

- Plan 3's Global Constraints hold (one aggregate per transaction, house event fields `tenant_id` and `occurred_at_utc`, gate modes, migration and ADR numbers assigned at merge time). Never delete: a merged lead is `merged` (terminal, `merged_into_id` set), a contact is deactivated (`active=false`), a licence is deactivated, a customer account is `closed` (reopened on a later conversion), never deleted.
- Lost reasons (closed set, exact codes): `price`, `competitor`, `no_requirement`, `not_reachable`, `wrong_contact`, `credit_terms`, `product_not_available`, `duplicate`, `other` (free text required, ≤ 200). `lost_reason` text stays the person's words; `lost_reason_code` is new and required on every new move to lost (controller, pre-flight A S13); the leads import and bulk-stage, which carry only text, map to `other` with that text (or "Not given (imported)" when blank).
- Channels (closed set, "how the customer came to the company"): `walk_in`, `phone`, `whatsapp`, `website`, `referral`, `exhibition`, `field`, `other`; `source` stays "how the lead entered LeadKart" (`purchased`, `manual`, `imported`), so `marketplace` and `import` are not channels. `campaign` free text ≤ 80 with generated `campaign_key` COLLATE "C".
- Licences: the forms and validity of `internal/common/druglicence` (w1-documents): `forms text[]` (1–4 codes from its `Form` list), `number`, `valid_from date NULL`, `valid_to date NULL`; lifecycle active / inactive. "Expired" is `valid_to < company business day`. A licence imported from the profile's `drug_licence_numbers` lands with `valid_to` null (unknown, not expired).
- Undo convert: only by a holder of `crm.leads.manage`, within 7 days of `converted_at` (company day), at most one pending undo per lead. Codes: `409 conversion_too_old`, `409 conversion_undo_pending`, and, as the saga's outcome on the lead, `conversion_has_commerce` / `account_not_ready`.
- Merge: winner and loser both visible to the caller, loser not converted (a prospect has no customer account, so no quotation, order or receivable can hang on it; Task 6 Step 1 proves this against Orders' create paths), not the same lead, neither merged. Codes `409 merge_loser_converted`, `409 lead_merged`.
- New events (ADR 0082 golden lines): `crm.lead_reopened.v1` {lead_id, from_stage, to_stage, by}, `crm.lead_conversion_undo_requested.v1` {lead_id, by}, `orders.customer_account_closed.v1` {lead_id, account_id}, `orders.customer_account_close_refused.v1` {lead_id, reason: `has_commerce` | `account_not_ready`}, `crm.lead_conversion_undone.v1` {lead_id, to_stage, by}, `crm.leads_merged.v1` {winner_id, loser_id, by}, `crm.lead_licences_changed.v1` {lead_id, licences: [{number, forms, valid_from, valid_to, active}]}; optional new fields `lost_reason_code` on `crm.lead_lost.v1` and `from_lead_id`, `lead_id` on `crm.reminder_reassigned.v1` (plan 3 declares them; Task 6 fills them). All carry `tenant_id` and `occurred_at_utc`.
- Plan gates for every new statement (SortGate; readers not on custom plans gated `Custom` and `Generic`: notes, contacts, licences, duplicates, history, merged-ids reads).
- Commits as plan 1.

## Review Focus

1. **Undo a conversion while a quotation is being created.** Orders serialises both on the customer-account row: either the quotation commits first and the close is refused (`has_commerce`, the lead stays converted), or the account closes first and the quotation is refused `409 customer_not_active`. Never both. Test: Task 3 `TestE2E_UndoConvert_RacesAQuotation`.
2. **A refused undo.** The lead stays converted, its pending marker clears, the reason shows; the account is untouched. Test: Task 3 `TestUndoConvert_RefusedLeavesBothUntouched`.
3. **Merge two leads with pending reminders on the loser.** The loser's pending reminders move to the winner (one reminder per transaction through an in-module subscriber of `crm.leads_merged.v1`, each raising `crm.reminder_reassigned.v1` with `from_lead_id`, so both leads' next follow-up recomputes), its notes and calls read in the winner's history, the loser leaves the lists. Test: Task 6 `TestMerge_RemindersFollowTheWinner`.
4. **An order with a Schedule H1 line to a customer whose only licence expired yesterday (company day), or who has no active licence on file.** `422 licence_expired` naming the licence, or `422 licence_missing`; a licence with unknown `valid_to` warns but does not block; a Schedule-free order places. Tests: Task 9 `TestPlaceOrder_KnownExpiredLicenceBlocksScheduleH1Only`, `TestPlaceOrder_NoLicenceOnFileBlocksScheduleH1`.
5. **A phone that is a secondary contact's.** The phone search finds the lead. Test: Task 4 `TestPhoneSearch_FindsASecondaryContact`.
6. **History of a lead read by a rep outside its scope.** `404 lead_not_found` before any audit read. Test: Task 1 `TestLeadHistory_ScopeProbeFirst`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                                                                               | Responsibility                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| migrations (`<next>_…`): `crm_lead_contacts`, `crm_lead_licences`, `crm_leads` (`lost_reason_code`, `converted_from_stage`, `conversion_undo_requested_at`, `conversion_undo_failed_reason`, `merged_into_id`, `merged_at`, `channel`, `campaign`, `campaign_key`, stage CHECK adds `merged`), `orders_customer_accounts` (state adds `closed`), `orders_customer_licence_replica` | Data                                                          |
| `internal/crm/domain/{contactperson,leadlicence}/*` (create; `contactperson`, not `leadcontact`, which would shadow the kernel leaf `internal/common/leadcontact`), `internal/crm/domain/crmlead/{crmlead.go,lost_reason.go,channel.go,merge.go,conversion_undo.go}` (modify/create)                                                                                               | Aggregates and rules                                          |
| `internal/crm/adapters/sql/{lead_contacts,lead_licences,crm_leads}.sql`, adapters (create/modify)                                                                                                                                                                                                                                                                                  | Statements                                                    |
| `internal/crm/app/command/{reopen_lead,undo_convert,merge_leads,contact_persons,lead_licences,set_channel}.go`, `app/query/{lead_history,lead_duplicates}.go` (create)                                                                                                                                                                                                             | Commands and queries                                          |
| `internal/crm/ports/{http_history,http_contacts,http_licences,http_merge,http_transitions}.go` (create/modify), `ports/subscribers/{conversion_undo,merge_reminders}.go`                                                                                                                                                                                                           | Routes, subscribers                                           |
| `cmd/internal/bridges/lead_history.go` (create), `catalog_prices.go` (modify: `Schedule`)                                                                                                                                                                                                                                                                                          | Cross-module reads                                            |
| `internal/orders/domain/{customeraccount,quotation,order}/*`, `internal/orders/app/command/*` (quotation create, order confirm), `internal/orders/ports/subscribers/{conversion_undo_requested,licences_replica,lead_converted}.go`, `internal/orders/adapters/sql/{customer_accounts,licence_replica}.sql`                                                                        | Account `closed` and its refusals; licence replica and checks |
| `internal/inventory/app/query/product_prices.go` (modify: answers the drug schedule)                                                                                                                                                                                                                                                                                               | Schedule for Orders                                           |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`                                                                                                                                                                                                                                                                                                                                      | Contract                                                      |

---

### Task 1: Record history

**Files:** `cmd/internal/bridges/lead_history.go` (CRM port `HistoryReader.ForRecords(ctx, tenant, recordIDs []string, cursor, limit)` over Identity's audit list with `record_id` repeated, at most 20: the lead plus its merged losers through `ListMergedLeadIDs` (index `(tenant_id, merged_into_id)`, added in Task 6; until then the lead alone)), `internal/crm/app/query/lead_history.go` (probe the lead in the caller's scope, then read; rows: when, who (name), action label key, changed fields, `record_id`), route `GET /api/v1/crm/leads/{leadId}/history` (cursor paged, `crm.leads.read`; each row carries `record_id` so the web can tag a merged lead's rows).

- [ ] **Step 1:** Tests `TestLeadHistory_ScopeProbeFirst` (fakes), `TestE2E_LeadHistory_ListsEveryWrite` (create, assign, stage, call, reminder: five rows newest first). **Step 2:** fail. **Step 3:** implement. **Step 4:** `go test ./internal/crm/... ./cmd/internal/bridges/...`, the e2e. **Step 5:** Commit `feat(crm): a lead's history from the audit trail`.

### Task 2: Coded lost reason and reopen

**Files:** `crmlead/lost_reason.go` (`LostReasonCode` closed set, `ParseLostReasonCode`), `crmlead.go` (`Lose(code, text, by, now)`, `Reopen(by, now)`: lost → contacted only, raises `ReopenedEvent`); migration `lost_reason_code`; `lead_transitions.go` (lose takes the code; new `ReopenLeadHandler`); the callers that carry only text (plan 3's leads import and `bulk-stage`) pass `other` with the text, or "Not given (imported)" when blank; routes: `POST …/lose` body gains `reason_code` (required), `POST /api/v1/crm/leads/{leadId}/reopen` (200 the lead); `crm.lead_lost.v1` gains `lost_reason_code` (optional field, ADR 0082); leads list filter `lost_reason` (multi, values exactly the closed set above; `invalid_filter` otherwise; plan 10's filter sends these codes) with a gate row. **w4 lost-reasons report (consolidation item 2, symmetric):** w4 go-4 Task 6's `lost-reasons` rows group by `lower(btrim(lost_reason))` until this task lands; whichever of this task and w4 go-4 Task 6 merges second switches those rows to `lost_reason_code` (label from the closed set; a null code reads "No reason given"), names it in its PR, and re-runs that report's plan gate (the index gains `lost_reason_code` in its INCLUDE).

- [ ] **Step 1:** Tests `TestLead_LoseNeedsACode`, `TestLead_ReopenOnlyFromLost`, `TestBulkStage_LostMapsToOther`, `TestImportLeads_LostMapsToOther`, e2e. **Step 2–4.** **Step 5:** Commit `feat(crm): coded lost reasons and reopening a lost lead`.

### Task 3: Undo a conversion, as a saga over the customer account

**Files (CRM):** migration (`converted_from_stage` stored at conversion; `conversion_undo_requested_at`, `conversion_undo_failed_reason`); `crmlead/conversion_undo.go` (`RequestConversionUndo(by, now, businessDay)`: converted, within 7 days, none pending → sets the marker, raises `ConversionUndoRequestedEvent`; `CompleteConversionUndo(by, now)`: pending → stage back to `converted_from_stage`, marker cleared, raises `ConversionUndoneEvent`; `FailConversionUndo(reason)`: pending → marker cleared, reason kept (shown until the next change)); `app/command/undo_convert.go`; route `POST /api/v1/crm/leads/{leadId}/undo-convert` (200 the lead with `conversion_undo: "pending"`); `ports/subscribers/conversion_undo.go` (on `orders.customer_account_closed.v1` → `CompleteConversionUndo`; on `orders.customer_account_close_refused.v1` → `FailConversionUndo`; an in-module subscriber of `crm.lead_conversion_undone.v1` cancels the conversion's pending `mature_lead` reminder, one reminder per transaction).

**Files (Orders):** `customeraccount` gains state `closed` (`Close(reason)`, `Reopen()`; never deleted); `ports/subscribers/conversion_undo_requested.go`: in one transaction locks the account row (`FOR UPDATE` through the repository's `UpdateByID`), then within the same schema checks for any quotation, order or receivable of the customer lead; any → raises `orders.customer_account_close_refused.v1` (`has_commerce`), none → `Close` and `orders.customer_account_closed.v1`; no account yet → `close_refused` with `account_not_ready`. Quotation create and order confirm read the account row `FOR SHARE` in their own transaction and refuse `409 customer_not_active` when it is `closed` (this is the race guard). The existing `lead_converted` subscriber reopens a `closed` account on a later conversion.

- [ ] **Step 1:** Tests: CRM domain `TestLead_UndoOnlyWithin7DaysAndOncePending`; Orders `TestCloseAccount_RefusesWithCommerce`, `TestCloseAccount_NotReadyWithoutAccount`, `TestQuotationCreate_RefusesAClosedAccount`, `TestOrderConfirm_RefusesAClosedAccount`, `TestConversion_ReopensAClosedAccount`; `TestUndoConvert_RefusedLeavesBothUntouched`; e2e `TestE2E_UndoConvert_RacesAQuotation` (two goroutines over many runs; never a reverted lead with a quotation). **Step 2–4.** **Step 5:** Commit `feat(crm,orders): undo a conversion through the customer account, safe against a concurrent sale`.

### Task 4: Several contacts and phones

**Files:** migration `crm.lead_contacts (id, tenant_id, lead_id, name, role, phone_e164, email, active bool, created_at, updated_at)` + generated `phone_key` + RLS + indexes `(tenant_id, lead_id, id)`, `(tenant_id, phone_key, lead_id)`; `domain/contactperson` (`New`, `Update`, `Deactivate`; secondary contacts only: the lead's own phone and contact person stay on the lead, changed by the lead's edit; `MakePrimary` swaps by one lead edit plus one contact edit in two commands, the web sequencing them); `contact_persons.go` commands; routes `GET/POST /api/v1/crm/leads/{leadId}/contacts`, `PATCH …/contacts/{contactId}`, `POST …/contacts/{contactId}/deactivate`; phone search (plan 3 Task 4) adds `SearchLeadIDsByContactPhone` (company and scoped `LATERAL` forms) unioned in the query handler (ids deduplicated, ≤ 500). When the lead's own phone changes and w2's `crm.lead_phone_changed.v1` exists, the lead edit raises it (secondary phones are not in w2's `in_crm` projection; backlog line).

- [ ] **Step 1:** Tests `TestPhoneSearch_FindsASecondaryContact`, `TestContactPerson_DeactivateNeverDeletes`, gate rows, e2e. **Step 2–4.** **Step 5:** Commit `feat(crm): several contacts and phones on a lead`.

### Task 5: Duplicate detection

**Files:** `app/query/lead_duplicates.go` (candidates for a lead or for a draft: same `phone_key` (lead or contact), same `gstin_key` (plan 3's index), same `contact_name_key` prefix of 12 and same `city_key`; at most 10, each with the match reasons), statements on those indexes (gate rows, `Custom` and `Generic`), routes `GET /api/v1/crm/leads/{leadId}/duplicates` and `GET /api/v1/crm/lead-duplicates?phone=&gstin=&name=&city=` (for the create form: a warning, never a refusal: "No lead is a bad lead").

- [ ] **Step 1:** Tests per reason, scope (candidates outside the caller's scope are counted only: `hidden_matches: n`), e2e. **Step 2–4.** **Step 5:** Commit `feat(crm): find likely duplicate leads`.

### Task 6: Merge

**Files:** migration (`merged_into_id`, `merged_at`, stage CHECK adds `merged`, index `(tenant_id, merged_into_id) WHERE merged_into_id IS NOT NULL`); `crmlead/merge.go` (`MergeInto(winnerID, by, now)` on the loser: stage → `merged`; refused for a converted loser), `merge_leads.go`, route `POST /api/v1/crm/leads/{leadId}/merge {loser_id}` (200 the winner); event `crm.leads_merged.v1`; subscriber `merge_reminders.go` (moves each pending reminder of the loser to the winner and its owner, one reminder per transaction, raising `crm.reminder_reassigned.v1` with `from_lead_id` and `lead_id`, idempotent by reminder state); reads: lead detail, calls, notes, history of the winner include its merged losers (`ListMergedLeadIDs`); lists exclude `merged` (every leads statement folds `stage <> 'merged'` into its stage arm; gates re-run; **symmetric with w4 (consolidation item 2):** if w4 go-4 Tasks 5–7 (`funnel`, `lost-reasons`, `lead-ageing`, `calls-by-hour`, the company calls list) or w4 go-5 Task 2's CRM Home facts are on `main` when this task lands, "every leads statement" includes those report and Home statements and this PR names them; if they land after, they carry `stage <> 'merged'` themselves (w4 go-4 Global Constraints)); the `stage` filter refuses `merged` (`invalid_filter`); `crm.lead_stage_changed.v1` consumers (Home, reports, marketplace projections) are listed and each handles `merged` as terminal (a test per consumer).

- [ ] **Step 1:** Tests `TestMerge_RemindersFollowTheWinner`, `TestMerge_LoserLeavesTheLists`, `TestMerge_RefusesAConvertedLoser`, `TestMerge_ProspectHasNoCommerce` (Orders' quotation create and order confirm refuse a lead with no customer account: the premise of the merge rule), consumer tests, e2e with replay. **Step 2–4.** **Step 5:** Commit `feat(crm): merge a duplicate lead into another`.

### Task 7: Channel and campaign

**Files:** migration (`channel text CHECK`, `campaign`, generated `campaign_key`, index `(tenant_id, channel, created_at, id)`), `crmlead/channel.go`, `set_channel.go` (also on create and on the manual lead command), route `PATCH /api/v1/crm/leads/{leadId}` body gains `channel`, `campaign`; leads list filters `channel` (multi) and `campaign` (prefix) with gate rows; imported and purchased leads have no channel until a person sets one.

- [ ] **Step 1:** Tests domain, list filters integration, gate rows, e2e. **Step 2–4.** **Step 5:** Commit `feat(crm): a lead's channel and campaign`.

### Task 8: Drug licences on a lead

**Files:** migration `crm.lead_licences (id, tenant_id, lead_id, number, forms text[], valid_from date NULL, valid_to date NULL, active bool, created_at, updated_at)` + RLS + indexes `(tenant_id, lead_id) WHERE active`, `(tenant_id, valid_to, id) WHERE active AND valid_to IS NOT NULL`; `domain/leadlicence` (the lead's licence set is one aggregate `LeadLicences` keyed by lead: `Add`, `Replace` (deactivates the old, adds the new), `Deactivate`; forms validated by `druglicence.ParseForm`); `lead_licences.go`; routes `GET/PUT /api/v1/crm/leads/{leadId}/licences` (PUT the whole active set; 200 the set); event `crm.lead_licences_changed.v1` (the whole active set); leads list filter `licence` (`expired`, `expiring_30`, `unknown_expiry`, `none`) with gate rows; the leads importer's `drug_licence_numbers` become licences with `valid_to` null through this aggregate (an in-module subscriber of `crm.leads_imported.v1`, idempotent by lead and number).

- [ ] **Step 1:** Tests domain, list filter integration and gate, e2e. **Step 2–4.** **Step 5:** Commit `feat(crm): a customer's drug licences with expiry`.

### Task 9: Orders: licence replica, warn on quotation, block Schedule H/H1

**Files:** migration `orders.customer_licence_replica (tenant_id, lead_id, licences jsonb, updated_at, event_occurred_at)` (event-order guard: a newer `occurred_at_utc` wins); `ports/subscribers/licences_replica.go` on `crm.lead_licences_changed.v1`; `internal/inventory/app/query/product_prices.go` answers `DrugSchedule` (the one schedule read, shared with w4 go-3 Task 1's invoice-time snapshot: whichever lands first adds it; consolidation sweep); `bridges/catalog_prices.go` maps it to `quotation.CatalogPrice.Schedule` (typed `internal/common/drugschedule`); `domain/quotation` snapshots the schedule into each line item of `orders.quotations.line_items` (JSON; no migration); the quotation's answer gains `licence_warning` (`none`, `expired`, `expiring_soon`, `unknown_expiry`, `missing`) computed in the query from the replica on the company day; `domain/order` confirm, when any line is `H` or `H1`: refuses `422 licence_missing` when the customer has no active licence on file (no replica row, or an empty active set: a sale without the buyer's licence is not allowed; controller ruling 2026-12-17, consolidation item 10), and `422 licence_expired` (naming the licence) when every active licence has a known `valid_to` before the company day; at least one active licence with unknown `valid_to` (and none valid) warns and does not block; other schedules unchanged. The quotation still only warns (`missing` included); the block is at order confirm. Both codes are in `api/openapi.yaml` (Task 10) and matched by plan 10's web.

- [ ] **Step 1:** Tests `TestLicenceReplica_NewerEventWins`, `TestQuotation_WarnsOnExpiredOrMissingLicence`, `TestPlaceOrder_KnownExpiredLicenceBlocksScheduleH1Only`, `TestPlaceOrder_NoLicenceOnFileBlocksScheduleH1` (no replica row and an empty active set both refuse `licence_missing`; the same order without an H/H1 line places), `TestPlaceOrder_UnknownExpiryWarnsOnly`, e2e across CRM and Orders. **Step 2–4.** **Step 5:** Commit `feat(orders): warn on a quotation; block a Schedule H/H1 order without a licence on file or to a known-expired licence`.

### Task 10: Contract

- [ ] `api/openapi.yaml` (every route, enum, field, error code of Tasks 1–9), `docs/BFF_API_CHANGES.md`, `released_events.txt` lines; `task test:arch`. Commit `docs(api): CRM depth in the contract`.

---

## Self-review

- One aggregate per transaction: undo convert is three transactions over two aggregates (lead, account) joined by events; merge writes the loser only and reminders move by subscriber; licence replace is one `LeadLicences` aggregate.
- The race guard of undo convert is Orders' own: account row lock plus the `closed` refusal in quotation create and order confirm.
- Order (one lane): 1 (after plan 5 E2), 2, 3, 4, 5, 6, 7, 8, then 9 (may branch off after 8), 10 last.

### Pre-flight amendments (2026-12-17)

Applied (`preflight-w3-lists-a.md`, controller pins):

- A-B3 (pinned): undo convert is a saga on Orders' customer-account aggregate with a `closed` state and the refusals in quotation create and order confirm; the command-time `CommerceChecker` bridge is gone.
- A-X3 (pinned): licences adopt `internal/common/druglicence` (forms list, `valid_from`, `valid_to`, active / inactive); block only on a known-expired licence; unknown expiry and none warn.
- A-X6 (pinned): append-only notes moved to plan 3 Task 13.
- A-S7 (merge raises `reminder_reassigned` with lead fields), A-S13 (pinned: code required; import and bulk-stage map to `other`), A-S17 (history over repeated `record_id`, rows carry `record_id`), A-S18 (schedule snapshot in `line_items` JSON), A-S19 (pinned: one sequential lane), A-S20 (GSTIN index from plan 3), A-N5 (`contactperson`), A-N6 (channel vs source; `marketplace` and `import` dropped from channels), A-N7 (`merged` across consumers; stage filter refuses it), A-N13 (house fields), A-N14 (undo cancels the `mature_lead` reminder), A-X7 (phone change raises w2's event when present).

Countered: none. Design note (not a scan finding):

- Merge guard — what: no command-time commerce check for merge; the loser must be unconverted. Why: a prospect has no customer account and Orders' create paths need one (Task 6's `TestMerge_ProspectHasNoCommerce` proves the premise), so there is no commerce to race. Cost if wrong: if Orders can quote a prospect, a merged loser could carry a quotation; the test fails first, and then merge reuses Task 3's saga.

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Task 9 (item 5): a Schedule H / H1 order is refused `422 licence_missing` with no active licence on file and `422 licence_expired` when every active licence is known-expired; an undated licence warns; quotations only warn. The schedule read (`product_prices.go` `DrugSchedule`) is shared with w4 go-3 Task 1.
- Task 2 (item 2): `lost_reason` values are the closed code set; symmetric with w4 go-4 Task 6 (second lander switches to `lost_reason_code`).
- Task 6: merged-lead exclusion symmetric with w4 go-4 Tasks 5–7 and go-5 Task 2.

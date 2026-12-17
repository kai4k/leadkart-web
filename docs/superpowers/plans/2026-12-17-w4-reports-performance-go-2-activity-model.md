# W4 reports and performance, Go 2: the activity model (analytics module) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new `analytics` module keeps an event-fed projection of what every member did per business day (calls, connected rate, leads touched / new / converted / lost, first response, follow-ups on time / late / missed, tasks, quotations, orders, invoiced, collections, days to collect, pack and dispatch lead time) and per company month (sales, collections, customers new / active / lapsed, leads, marketplace, team size), and answers scorecards with the reporting tree's roll-up, leaderboards, activity targets, the growth dashboard and four analytics reports.

**Architecture:** `internal/analytics/{domain,app,ports,adapters}`, schema `analytics`. Domain: the pure metric rules (`activity`: connected outcomes, follow-up verdict, lead-time buckets; `growth`: lapsed rule, month keys; `activitytarget`: the one aggregate). App: one projection command handler per source fact (`app/command`) writing through a `Projection` port in one tenant transaction (`pg.TenantUnitOfWork`), query handlers over `…ReadModel` ports (`app/query`). Ports: `ports/subscribers` (one typed cqrs handler per source event, ADR 0067), `ports/http.go`. Adapters: sqlc/pgx. Idempotency: the router's `IdempotencyMiddleware` and a natural key per fact row; a counter moves only when its fact row is inserted or changes state. Names and the reporting tree come from Identity's query handlers through `cmd/internal/bridges` (ADR 0085), like Targets (`cmd/internal/bridges/targets.go`).

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 (`go tool sqlc generate`) + pgx/v5, goose, Watermill cqrs + outbox, river (none needed), testify + go-cmp, testcontainers (`//go:build integration`, pgtest).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w4-reports-performance-design.md` §6 (model, attribution, tables, events, reach), §7 rows 22–25, §8, §10 calls 1, 2, 4, 5, 11, 12, 14, 18.

**Repo:** `leadkart-go`, branch `feat/w4-analytics` off `main` **after apply credit plan 2 is merged** (its `orders.invoice_issued.v1`, `receipt_recorded`, `receipt_cancelled`, `order_paid_by_cheque`, `cheque_payment_returned`, `advance_refunded`, `advance_refund_reversed`, `credit_applied`, `credit_application_reversed`, `order_reopened` are inputs here). Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md`; invoke tdl-discipline before touching `domain/ app/ ports/ adapters/`.

**Depends on:** apply credit plan 2 (events above); w1-documents Go Task 13 (`orders.credit_note_issued.v1`: Task 2 widens it if it exists, else Task 7 subscribes later in a follow-up commit named in the PR); w3-lists-daily plan 3 Task 5 (`crm.reminder_rescheduled.v1`, Task 5 consumes it when merged); go-1 Task 3 (the `reports.performance.*`, `reports.leaderboard.*`, `reports.growth.*`, `reports.marketplace.*` and `analytics.activity_targets.manage` permissions) before Task 10; go-1 Tasks 1, 2, 4, 5, 6 (`tablehttp` v1, PDF, `ReportDef` / `RegisterReports`, `reporttest`) for Task 14 only; w2-marketplace-go Task 6 (`pricing_mode`, `list_price_paisa`, `assign_to_membership_id` and `tier` on `platform.lead_purchased.v1`), Task 12 (`RegisteredLead.PurchaseID "purchase_id"`) and Task 13 (`crm.purchase_attached.v1 {purchase_id, platform_lead_id, lead_id}`) for Task 9's tier and links (without them Task 9 stores blanks and links nothing).

## Global Constraints

- No statement in `internal/analytics` names another module's schema; `TestArch_NoCrossSchemaSQL` (or the existing schema gate in `internal/architecture/db_schema_arch_test.go`) covers `analytics`. Every projection table is listed in that file's projection map with "event-fed projection (w4 design §6), no human author".
- Tables: FORCE RLS with the four tenant policies of `migrations/20261130020002_orders_sales_ledger_and_seller.sql`; the application role gets SELECT, INSERT, UPDATE on projections and on `activity_targets` (no DELETE anywhere; `internal/common/pg/privileges.go` pins them).
- Days: the company's business day from `analytics.policy_replica.offset_minutes` (`expiry.BusinessDay(at, offset)`); a fact for a tenant with no replica returns an error (retried, then dead-lettered), never bucketed in UTC.
- Attribution exactly as design §6.2; connected outcomes `connected, interested, not_interested, callback_requested, converted`.
- Idempotency: every subscriber's command inserts its fact with `ON CONFLICT DO NOTHING RETURNING` (or a state guard `WHERE state = 'open'`) and moves `member_days` / `company_months` only when that returned a row. Tests replay every event twice with different message ids and assert one count.
- **Order independence (pre-flight A B1).** Topics are per module and the router retries, then dead-letters (`internal/common/messaging/eventprocessor.go`); a dead-letter replay arrives after later events. Every projection gives the same numbers whatever the arrival order and however often an event is redelivered: (1) every fact, reversal included, is keyed by its source id and upserted by key (`refunds (refund_id)`, `refund_reversals (reversal_id)`, `cheque_payments (payment_id)`, `cheque_returns (payment_id, presentation)`, `applications (application_id)`, `application_reversals (reversal_id)`, `order_bookings (order_id, booking_key)`, `order_reopens (order_id, reservation_request_id)`); (2) a fact whose predecessor row is absent is stored as a tombstone state that the later predecessor honours (cancelled before confirmed → `orders.state = 'cancelled'` and the confirm counts nothing; a reminder done or cancelled before created → the row holds the outcome and the create computes the verdict once), or, only where no tombstone can carry it, returns an error (retried, then dead-lettered and replayed); (3) every move between members or days is guarded by the stored value it moves from (`WHERE assignee = $previous`, `WHERE due_day = $from_day`) or by an event sequence / time (`assignment_version`, `occurred_at` for membership status); (4) derived "first" values (first response, a customer's first day) are recomputed from the stored facts whichever fact lands first, and their counters move with them. Nothing relies on dead-letter ordering. Task 15 replays the whole flow out of order.
- Reach (pre-flight A S4): every read (scorecards, member scorecard, leaderboard team board, Home `team_activity`, the four analytics reports) resolves `authn.ResolveLeadScope(ctx, leadscope.Perms{ReadAll: tenant.admin, ReadTeam: reports.performance.view_team})` → `leadscope.Scope` (`Scope.Members()` the subtree, leavers included; own otherwise); `authn.ResolveReach` is used only by the activity-target write (Task 12). Out of reach = 404 (ADR 0075 opacity). Other members' names and numbers on the leaderboard need `reports.leaderboard.view` (managers and Owner, owner decision 2026-12-17); a rep sees their own rank and numbers only.
- Periods (pre-flight A S12): every `from`/`to` read parses through `tablehttp.ParsePeriod` (366 days; `invalid_period` 400 / `period_too_long` 422) and `tablehttp.ParseReportParams` / `CompareMode` for `compare`; growth's month range (≤ 36 months) refuses with the same family (`invalid_period`, `period_too_long`, `errors.from_month|to_month|fy`).
- One meaning of "collected" (pre-flight A B2): orders' Home rule (`HomeCollectedByDay`, apply credit plan 2 Task 11): receipts not cancelled and not transfers, by `received_on` on the business-day grid, plus cheque payments (by `paid_at_utc`'s business day) minus cheque returns (by `returned_at_utc`'s business day); advance refunds and their reversals are not collections and live in a separate `refunded_paise` counter. Task 7 pins analytics' month total equal to Home's for one fixture.
- New bounded context (pre-flight A S15): one ADR "ADR-ANALYTICS" (number assigned at merge, monotonic on main) records `analytics` (event-fed projections, activity targets, cross-module reports) and go-5's `home` schema; `CLAUDE.md` (leadkart-go) context list gains `analytics` (after the people slice's own addition, whichever lands second rebases the count); `pg.ApplicationSchemas` gains `analytics`.
- Reads: every new list/read statement has a plan gate beside `pgtest.SeedTail` (5 companies, 60 members each, 400 days of `member_days`, 20 000 customers): `pgtest.ShippedStatement(t, file, name).PlanBoth(...)` (custom and generic plans), exact index sets named in the test, no Seq Scan, no Sort over a multi-page set, gates own their `ANALYZE`; no hints or `enable_*`.
- Events added or widened only by ADR 0082's rule: new fields optional (`omitempty` / `omitzero`), golden lines recorded with `LK_RECORD_EVENTS=1 go test -run '^TestArch_ReleasedEventSchemasAreStable$' ./internal/architecture`; a new topic is one fact (ADR 0083).
- Writes (activity targets only) answer per ADR 0074 (200 the board as its GET), `X-Command-Id` replays, audited at the edge (ADR 0087): routes in `api/openapi.yaml`.
- Migrations `migrations/20261223xxxxxx_analytics_*.sql` (after every w1 / w3 block; renumbered to the next free stamps at merge); `go tool sqlc generate`; `task sqlc:check` clean. Gates per commit: `gofmt`, `go build ./...`, `go vet ./...`, `task test:arch`, `task test:int:compile`, `task lint`.
- Commits: Conventional Commits, `git add <paths>` only, message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; verify-green before every commit; never `--no-verify`, amend or push.

## Review Focus

1. **The same call event delivered twice with different message ids.** One `calls` row, `member_days.calls` +1 once. Test: Task 4 `TestProjectCall_ReplayCountsOnce` (integration).
2. **A reminder done a day late after its due day was counted missed.** The due day's row moves missed → late; totals stay one per reminder. Test: Task 5 `TestProjectReminder_DoneLateMovesMissedToLate`.
3. **A receipt cancelled after its day's collections were counted.** `collected_paise` of the receipt's day falls by its amount on the credited member and the company month; a second cancel moves nothing. Test: Task 7 `TestProjectReceipt_CancelReversesOnce`.
4. **A team lead asks for a member outside their subtree.** 404, not 403, not an empty card. Test: Task 10 `TestE2E_Scorecard_MemberOutsideReachIs404`.
5. **A fact arriving before the company's policy replica.** The handler errors (retry), stores nothing; after the replica lands the retry counts once. Test: Task 3 `TestProjection_NoPolicyReplicaIsRetried`.
6. **Credit-note sales in a month with no invoice.** Net invoiced goes negative for the seller and month; the scorecard shows it, never clamps. Test: Task 7 `TestProjectCreditNote_NegativeNetIsKept`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                               | Responsibility                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `migrations/20261223000001_analytics_schema.sql` … `…000006` (create)                                                                                                                                                                                                                              | Schema, replicas, facts, roll-ups, activity targets; RLS; indexes       |
| `internal/analytics/doc.go`, `domain/activity/{rules.go,rules_test.go}`, `domain/growth/{growth.go,growth_test.go}`, `domain/activitytarget/{activitytarget.go,repository.go,*_test.go}` + `activitytargettest/fake_repository.go` (create; no `events.go`: analytics emits nothing)               | Pure rules and the one aggregate                                        |
| `internal/analytics/app/{app.go}`, `app/command/{ports.go,project_*.go,apply_policy.go,set_activity_targets.go,*_test.go}`, `app/query/{ports.go,read_models.go,scorecards.go,scorecard_member.go,leaderboards.go,activity_targets.go,growth.go,reports.go,*_test.go}` (create)                    | Projection commands, queries                                            |
| `internal/analytics/ports/{http.go,dto.go,errcodes.go,route_spec_test.go,*_test.go}`, `ports/subscribers/{registration.go,<one file per source>.go,*_test.go}` (create)                                                                                                                            | HTTP and subscribers                                                    |
| `internal/analytics/adapters/{projection_pg.go,read_model_pg.go,activity_target_repository_pg.go,policy_replica_pg.go}`, `adapters/sql/*.sql`, `adapters/db` (generated), `*_integration_test.go`, `*_explain_integration_test.go` (create)                                                        | Persistence and plan gates                                              |
| `internal/orders/integrationevents/{quotation_created.go,order_confirmed.go,mapping.go,catalogue.go,cheque_payment_events.go}`, `internal/orders/app/command/{quotation_commands.go,invoice_commands.go,receipt commands per plan 2}` and plan 2's `clearanceWriter` / `reverseClearance` (modify) | Quotation event; seller / taxable / due / received-on / credited fields |
| `internal/crm/integrationevents/{registered.go,mapping.go}` (modify only if w2-marketplace-go Task 12 has not merged)                                                                                                                                                                              | `purchase_id` on registered items, w2's exact name and type             |
| `internal/architecture/testdata/released_events.txt`, `internal/architecture/{db_schema_arch_test.go,url_api_arch_test.go,event_schema_arch_test.go,session_policy_arch_test.go}`, `internal/common/pg/privileges.go` (`ApplicationSchemas()` gains `analytics`; table privileges) (modify)        | Gates learn the module                                                  |
| `docs/adr/<n>-analytics-and-home-schemas.md` (create, number at merge), `CLAUDE.md` (leadkart-go context list) (modify)                                                                                                                                                                            | ADR-ANALYTICS and the context map                                       |
| `cmd/api/wire_analytics.go`, `cmd/worker/wire_analytics.go`, `cmd/internal/bridges/analytics_people.go` (create); `cmd/api/main.go`, `cmd/worker/main.go` (modify)                                                                                                                                 | Wiring, the people bridge                                               |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, `docs/MODULES.md` (modify)                                                                                                                                                                                                                          | Contract, BFF log, module map                                           |
| `cmd/api/analytics_e2e_test.go` (create)                                                                                                                                                                                                                                                           | Event-to-scorecard flow, reach, replays                                 |

---

### Task 1: Module skeleton, schema and the pure rules

**Files:**

- Create: `migrations/20261223000001_analytics_schema.sql` (schema, `policy_replica`, `sales_targets`, `members`), `internal/analytics/doc.go`, `domain/activity/rules.go` + test, `domain/growth/growth.go` + test
- Modify: `internal/common/pg/privileges.go` (`ApplicationSchemas()` + `analytics`; `migrations_test.go`'s schema diff then passes), `internal/architecture/{db_schema_arch_test.go,url_api_arch_test.go}`, `docs/MODULES.md` (one section: Analytics, owner of the activity projection, activity targets, growth and cross-module reports), `CLAUDE.md` (leadkart-go: the bounded-context list gains `analytics`)
- Create: `docs/adr/<n>-analytics-and-home-schemas.md` (ADR-ANALYTICS, number assigned at merge: Context (wave 4 needs cross-module per-member numbers; modules share no tables, ADR 0085); Decision (an event-fed `analytics` context, order-independent projections per the Global Constraint, no human author on projections, activity targets its one aggregate; Home gains its own `home` schema for member layouts, go-5 Task 5); Consequences (no backfill: history starts at deploy; a tenant without a policy replica dead-letters until republished); Fitness functions (`TestE2E_Analytics_EveryEventReplayedOutOfOrder`, `TestMigration_AnalyticsTablesForceRLS`))

**Interfaces:**

- `package activity`: `func IsConnected(outcome string) bool`; `type Verdict string` (`VerdictOnTime`, `VerdictLate`, `VerdictMissed`, `VerdictNotCounted`); `func FollowUpVerdict(dueDay civil, doneDay *civil, cancelledDay *civil, today civil) Verdict` (civil = `time.Time` at UTC midnight, the repo's date convention); `func WeightedDays(issuedDay, appliedDay time.Time, amountPaise int64) int64` (amount × whole days, never negative)
- `package growth`: `const LapseDays = 90`; `func MonthKey(day time.Time) string` (`YYYY-MM`); `func LapsedIn(lastInvoiceDay time.Time) string` (the month the 90 days end)

- [ ] **Step 1: Write the failing tests**

```go
func TestIsConnected_TheFiveOutcomes(t *testing.T) // true for connected, interested, not_interested, callback_requested, converted; false for no_answer, busy, wrong_number, other, ""
func TestFollowUpVerdict_Table(t *testing.T) // done before due → on_time; done on due → on_time; done after → late; cancelled before due → not_counted; cancelled after due → missed; open and today > due → missed; open and today == due → not_counted (still due today)
func TestWeightedDays_SameDayIsZeroAndNeverNegative(t *testing.T)
func TestLapsedIn_NinetyDaysAfterTheLastInvoice(t *testing.T) // last 2026-01-15 → "2026-04" (2026-04-15)
func TestMigration_AnalyticsTablesForceRLS(t *testing.T) // integration, in internal/common/pg: every analytics.* table has relforcerowsecurity and the four policies
```

- [ ] **Step 2: Run** `go test ./internal/analytics/... && go test -tags=integration -run AnalyticsTablesForceRLS ./internal/common/pg/...` → FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** → PASS; `task test:arch`.
- [ ] **Step 5: Commit** `feat(analytics): module skeleton, schema and the metric rules`.

---

### Task 2: Source events carry the credited member

**Files:**

- Create: `internal/orders/integrationevents/quotation_created.go` (+ test)
- Modify: `internal/orders/integrationevents/{order_confirmed.go,mapping.go,catalogue.go,cheque_payment_events.go}`, the invoice-issued and receipt-recorded event files added by apply credit plan 2, the credit-note-issued event file of w1-documents Go Task 13 (if present), `internal/orders/app/command/{quotation_commands.go,order_commands.go,invoice_commands.go}`, plan 2's receipt command and its cheque `clearanceWriter.write` / `reverseClearance` (resolve `credited_membership_id` through the existing `LeadSource.AssigneeOf` port, `quotation_commands.go:440`); `internal/crm/integrationevents/{registered.go,mapping.go}` only when w2-marketplace-go Task 12 is not on main (then this task adds `RegisteredLead.PurchaseID string "purchase_id,omitzero"`, w2's exact name and type, and w2 reuses it); `internal/architecture/testdata/released_events.txt` (record mode)

**Interfaces:**

- Produces (go-2 subscribers consume exactly these; every new field optional, ADR 0082; the orders lane, after plan 2 merges):
  - `orders.quotation_created.v1` `QuotationCreatedV1{ TenantIDClaim "tenant_id"; QuotationID "quotation_id"; CustomerLeadID "customer_lead_id"; CreatedByMembershipID "created_by_membership_id"; TotalPaise int64 "total_paise"; LineItemCount int64 "line_item_count"; CreatedAtUTC "created_at_utc" }` (drain-mapped from `quotation.CreatedEvent`; total is the quotation's grand total at creation)
  - `OrderConfirmedV1` + `SellerMembershipID string "seller_membership_id,omitempty"` (plan 2 already adds `reservation_request_id`)
  - `InvoiceIssuedV1` + `SellerMembershipID "seller_membership_id,omitempty"`, `TaxablePaise int64 "taxable_paise,omitempty"`, `DueOn string "due_on,omitempty"` (`YYYY-MM-DD`) (w1-sales-rules adds `eway_value_paise` to the same struct: additive, the second lander rebases the golden file)
  - `CreditNoteIssuedV1` + `SellerMembershipID`, `TaxablePaise` (the credit note's pre-tax total as a positive number; a note against an opening receivable has no seller and counts on the company month only)
  - `orders.receipt_recorded.v1` + `ReceivedOn string "received_on,omitempty"` (`YYYY-MM-DD`, the receipt's `received_on` column, the day Home buckets by) and `CreditedMembershipID "credited_membership_id,omitempty"` (the customer lead's assignee when recorded; empty when unassigned)
  - `orders.order_paid_by_cheque.v1` + `CreditedMembershipID "credited_membership_id,omitempty"`, `CustomerLeadID "customer_lead_id,omitempty"`
  - `orders.cheque_payment_returned.v1` + `CreditedMembershipID "credited_membership_id,omitempty"` (the one stored on the cleared payment's analytics fact is authoritative; this copy lets a return that arrives first credit the right member), `CustomerLeadID "customer_lead_id,omitempty"`, `AmountPaise int64 "amount_paise,omitempty"`
  - `crm.leads_registered.v1` item `purchase_id` (w2's field; pre-flight A B3)

- [ ] **Step 1: Write the failing tests**

```go
func TestMapping_QuotationCreatedIsPublished(t *testing.T) // FromDomainEvent(quotation.CreatedEvent{...}) → QuotationCreatedV1 with every field; Revised/Approved/Rejected still nil
func TestConfirmOrder_EventCarriesTheSeller(t *testing.T) // order with seller S → OrderConfirmedV1.SellerMembershipID == S
func TestIssueInvoice_EventCarriesSellerTaxableAndDue(t *testing.T)
func TestRecordReceipt_EventCarriesTheCustomersOwnerAndReceivedOn(t *testing.T) // fake AssigneeOf answers R → CreditedMembershipID R, ReceivedOn = the receipt's received_on; unassigned → ""
func TestChequeEvents_CarryTheCreditedMemberAndCustomer(t *testing.T) // paid by cheque and returned
func TestPurchasedLeadIngest_RegisteredItemCarriesThePurchase(t *testing.T) // crm subscriber test; only if this task adds purchase_id (w2 Task 12 not merged)
func TestArch_ReleasedEventSchemasAreStable(t *testing.T) // existing; re-recorded: only additions, every new field optional
```

- [ ] **Step 2: Run** `go test ./internal/orders/... ./internal/crm/... ./internal/architecture/...` → FAIL.
- [ ] **Step 3: Implement**; record the golden file; `docs/BFF_API_CHANGES.md` needs no entry (events are not the BFF's).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(orders,crm): quotation_created event; seller, taxable, due and credited member on sales events; purchase id on registered leads`.

---

### Task 3: Replicas: business day, sales targets, members

**Files:**

- Create: `internal/analytics/app/command/{ports.go,apply_policy.go,project_targets.go,project_members.go}` + tests; `adapters/{policy_replica_pg.go,projection_pg.go}`, `adapters/sql/{replicas.sql}`; `ports/subscribers/{registration.go,policy.go,targets.go,members.go}` + tests; `cmd/worker/wire_analytics.go`; `cmd/worker/main.go`

**Interfaces:**

- `ApplyPolicyHandler` (the purchase pattern, `internal/purchase/app/command/apply_policy.go`): stores `offset_minutes` and `targets.basis` when the version is newer; consumes `companysettings.policy_changed.v1` and `policy_republished.v1`.
- `ProjectTargetHandler` on `orders.target_plan_set.v1`: upsert `sales_targets(membership, period)` = `value_paise` (null clears), guarded by the event's `version` (store only newer).
- `ProjectMembersHandler` on `identity.members_registered.v1` (insert each item, `joined_at` = occurred; an item whose row a status event already created keeps that status), `membership_left.v1` and `membership_reactivated.v1`: the two carry no version, so the row stores `status_at` (the event's `occurred_at_utc`) and a status event applies only when its `occurred_at_utc` is later than the stored `status_at` (`left` sets `left_at`, `reactivated` clears it); a status event for an unknown member inserts the row with that status (a tombstone the registration honours).
- `Projection` port (app/command, written by the adapter): `BusinessDay(ctx, tenantID, at time.Time) (time.Time, error)` returning `ErrNoPolicyReplica` when absent, plus the fact methods each later task adds.
- Handler names `analytics.subscribers.<Event>` (CI-stable constants).
- Deploy (pre-flight A N2): tenants that exist at deploy have no replica until a `companysettings.policy_republished.v1`; the PR adds a step to `docs/deploy/production-checklist.md`: run the existing policy republish for every tenant once after the worker with the analytics subscribers is up (facts dead-lettered before it are replayed from the dead-letter queue afterwards, the documented replay). Pre-launch: no backfill of earlier facts.

- [ ] **Step 1: Write the failing tests**

```go
func TestApplyPolicy_StoresOnlyNewer(t *testing.T)
func TestProjectTarget_OlderVersionIgnored(t *testing.T)
func TestProjectMembers_LeftThenReactivated(t *testing.T)
func TestProjectMembers_StatusEventsOutOfOrder(t *testing.T) // reactivated (t2) then left (t1) → not left; left before registered → registered keeps left
func TestProjection_NoPolicyReplicaIsRetried(t *testing.T) // integration: BusinessDay errors ErrNoPolicyReplica; the subscriber returns the error
func TestWorker_WiresEveryAnalyticsHandlerOnce(t *testing.T) // in cmd/worker/main_test.go, the existing pattern
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** unit + `go test -tags=integration -run 'Analytics' ./internal/analytics/...` → PASS.
- [ ] **Step 5: Commit** `feat(analytics): policy, sales-target and member replicas`.

---

### Task 4: CRM facts: calls, touches, first response, leads

**Files:**

- Create: `migrations/20261223000002_analytics_crm_facts.sql` (`calls`, `lead_touches`, `lead_assignments`, `leads`, `member_days`); `app/command/{project_call.go,project_assignment.go,project_lead.go}` + tests; `adapters/sql/crm_facts.sql`; `ports/subscribers/{call_logged.go,lead_assigned.go,leads_registered.go,lead_converted.go,lead_lost.go,lead_stage_changed.go}` + tests

**Interfaces:**

- `calls (tenant_id, call_id) PK` stores `lead_id`, `logged_by`, `at`, `outcome`, `day`; index `(tenant_id, lead_id, logged_by, at)` (the first-response recompute). `lead_assignments` stores `assignee`, `version`, `assigned_at`, `first_call_at`, `first_call_day`.
- `ProjectCallCommand{ TenantID, CallID, LeadID, LoggedBy, Outcome string; At time.Time }`: insert `calls`; if inserted: `member_days` += calls, `calls_<outcome>`, `calls_connected` when `activity.IsConnected`; insert `lead_touches(LoggedBy, day, LeadID)` and +1 `leads_touched` when new; then `RecomputeFirstResponse(LeadID)`.
- `RecomputeFirstResponse(LeadID)` (one function, called by the call and the assignment commands; pre-flight A B1, the old S3): the first response = the earliest stored call on the lead by the current assignee at or after `assigned_at`. When it differs from the stored `first_call_at`, the counters move with it in the same transaction: −1 `first_responses` and − its seconds on the old `first_call_day` for the old assignee (when one was stored), +1 and + seconds on the new call's day for the current assignee. So a call projected before its assignment counts once the assignment lands, and a reassignment moves the first response to the new owner's first call.
- `ProjectAssignmentCommand{ LeadID, Assignee, Version int, Handover bool, At }`: upsert `lead_assignments` only when `Version` is newer than the stored one (`assignment_version`); +1 `leads_new` for the assignee's day when not `Handover` and the stored assignee changed; then `RecomputeFirstResponse`.
- `ProjectLeadCommand` for registered (source, `purchase_id`, `registered_at`; registered items never project an assignment, pre-flight A S2: CRM always follows with `lead_assigned` in the same write, `crmlead/events.go:46`, so `leads_new` moves only from `ProjectAssignmentCommand`), converted (`converted_at`; +1 `leads_converted` for `converted_by`; +1 `company_months.leads_converted`), lost (+1 `leads_lost` for `lost_by`), stage changed (a touch for `changed_by`). `company_months.leads_new` +1 per registered lead (keyed by `leads (lead_id)`). Imported follow-up history (`crm.follow_ups_imported.v1`) is not counted (no backfills); the scorecard's help text says "from the day LeadKart logged it".

- [ ] **Step 1: Write the failing tests**

```go
func TestProjectCall_CountsOutcomeAndConnected(t *testing.T) // unit with the fake projection: interested → calls 1, calls_interested 1, calls_connected 1
func TestProjectCall_ReplayCountsOnce(t *testing.T) // integration: same CallID twice → calls 1
func TestProjectCall_SecondCallSameLeadSameDayIsOneTouch(t *testing.T)
func TestProjectCall_FirstResponseOnlyForTheAssigneeAfterAssignment(t *testing.T) // a call by someone else, or before assigned_at, sets nothing
func TestProjectAssignment_OlderVersionIgnored(t *testing.T)
func TestProjectAssignment_HandoverIsNotNew(t *testing.T)
func TestFirstResponse_CallBeforeAssignmentCountsWhenTheAssignmentLands(t *testing.T)
func TestFirstResponse_ReassignMovesItToTheNewOwnersFirstCall(t *testing.T)
func TestProjectLead_RegisteredWithAnAssigneeThenAssignedIsOneNewLead(t *testing.T) // w2 Task 14's bought lead: registered item with assignee + lead_assigned → leads_new 1
func TestProjectLead_ConvertedCreditsTheRecorder(t *testing.T)
func TestSubscribers_DecodeEveryCRMTopic(t *testing.T) // each subscriber maps its event's fields into the command
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS (unit + integration).
- [ ] **Step 5: Commit** `feat(analytics): project calls, touches, first response and lead outcomes`.

---

### Task 5: Follow-ups and tasks

**Files:**

- Create: `migrations/20261223000003_analytics_reminders.sql` (`reminders`, index `(tenant_id, state, due_day)` partial `WHERE state = 'open'`); `app/command/{project_reminder.go,close_due_days.go}` + tests; `ports/subscribers/{reminders.go,work_item_completed.go}` + tests

**Interfaces:**

- `reminders (tenant_id, reminder_id) PK` holds `assignee`, `due_day`, `created_seen bool`, `outcome` (`open | done | cancelled`), `outcome_day`, `counted` (the verdict already applied to `member_days`, or null). Every reminder event upserts the row with what it knows; counters move only from the row's state, once, by one function `settleReminder(row)` that compares the verdict the row now implies with `counted` and applies the difference (so any arrival order ends in the same counters).
- `ProjectReminderCommand` per event: created (`assignee`, `due_day`, `created_seen`; `followups_due` +1 on the due day for the assignee unless the row is already cancelled-before-due), reassigned (guarded `WHERE assignee = $previous_assignee`; a reassign whose `previous` is not the stored assignee returns an error, retried, so reassigns apply in their chain order; for a row that is not yet `created_seen` the reassign stores the new assignee and the create keeps it; an open counted reminder moves `followups_due` −1 on the old assignee's due day, +1 on the new), rescheduled (w3 plan 3 Task 5 `crm.reminder_rescheduled.v1 {from_due_at, to_due_at}`, pre-flight A S1: guarded `WHERE due_day = day(from_due_at)`, else error and retry; moves `followups_due` from the old day to the new and the verdict is computed against the new due day), marked sent (outcome `done`, `outcome_day`; verdict by `activity.FollowUpVerdict` on the **due day**; a reminder already counted missed moves missed → late), cancelled (after the due day → missed if not yet; before → `followups_due` −1, not counted). An outcome that lands before the create is kept on the row and settled when the create lands (tombstone, B1).
- Missed-while-open is computed at read time for open reminders whose due day has passed (`ReadModel.OpenOverdue(members, asOf)`), so no job is needed and a later completion moves it to late.
- `tasks.work_item_completed.v1` → +1 `tasks_completed` for the actor, keyed by `work_item_id` (fact table `tasks_done`).

- [ ] **Step 1: Write the failing tests**

```go
func TestProjectReminder_DoneOnTime(t *testing.T)
func TestProjectReminder_DoneLateMovesMissedToLate(t *testing.T) // cancelled-after-due counted missed, then a done for the same id is ignored; open past due counts missed at read, done next day → late on the due day
func TestProjectReminder_ReassignMovesTheDueCount(t *testing.T)
func TestProjectReminder_CancelledBeforeDueIsNotCounted(t *testing.T)
func TestProjectReminder_OutcomeBeforeCreateSettlesOnCreate(t *testing.T) // marked sent, then created → one on_time; cancelled then created → nothing due
func TestProjectReminder_ReassignChainOutOfOrderIsRetried(t *testing.T) // B→C before A→B errors; after A→B, B→C applies; counts as in order
func TestProjectReminder_RescheduleMovesTheDueDay(t *testing.T)
func TestProjectWorkItemCompleted_ReplayCountsOnce(t *testing.T)
```

- [ ] **Step 2–4:** run → FAIL, implement, run → PASS.
- [ ] **Step 5: Commit** `feat(analytics): follow-up verdicts and completed tasks`.

---

### Task 6: Quotations, orders, packs, dispatches

**Files:**

- Create: `migrations/20261223000004_analytics_order_facts.sql` (`quotations`, `orders`, `order_bookings`, `order_reopens`); `app/command/{project_quotation.go,project_order.go}` + tests; `ports/subscribers/{quotation_created.go,order_confirmed.go,order_packed.go,order_dispatched.go,order_cancelled.go,order_reopened.go}` + tests

**Interfaces:**

- Quotation: +1 `quotations`, + `quotations_paise` for the creator on the creation day.
- Order confirmed: a booking keyed `order_bookings (order_id, booking_key)` where `booking_key` = the event's `reservation_request_id` (plan 2's optional field; when absent, the event's `occurred_at_utc` as text): seller, paise, `confirmed_at`, `state`. A booking counts (+1 `orders`, + `orders_paise` for the seller on its confirm day) only while it is `booked` and the order is not cancelled and the booking not reopened.
- Reopened (pre-flight A S1; `orders.order_reopened.v1 {reservation_request_id, …, reopened_at_utc}`): `order_reopens (order_id, reservation_request_id)` keyed; the booking with that key is un-booked on its confirm day (−1, −paise), once; a reopen that lands before its booking stores the tombstone and the booking then counts nothing. The next confirm books under its own new key.
- Cancelled: the order row is stored as `cancelled` (a tombstone when no booking exists yet); every booked booking is un-booked on its confirm day (the order did not stand), and a confirm that lands later counts nothing; packs and dispatches already counted stay (the work was done).
- Packed: `packed_at`, `packed_by`; +1 `packs`, + seconds (packed − the current booking's confirmed) on the pack day for the packer, once a booking is known; when packed arrives first the seconds are added when the confirm lands (the command that completes the pair adds them, once, guarded by a `pack_counted` flag). A re-pack after a reopen is a new pack fact keyed `(order_id, packed_at)`.
- Dispatched: the same with `dispatched_at` − `packed_at`, `dispatch_counted`.

- [ ] **Step 1: Write the failing tests**

```go
func TestProjectOrder_ConfirmCreditsTheSeller(t *testing.T)
func TestProjectOrder_PackBeforeConfirmStillCountsLeadTimeOnce(t *testing.T)
func TestProjectOrder_DispatchLeadTimeFromPack(t *testing.T)
func TestProjectOrder_CancelUndoesTheBookingNotTheWork(t *testing.T)
func TestProjectOrder_CancelBeforeConfirmCountsNothing(t *testing.T)
func TestProjectOrder_ReopenThenReconfirmBooksOnce(t *testing.T) // confirm r1, reopen r1, confirm r2 → orders 1 on r2's day; any arrival order
func TestProjectQuotation_ReplayCountsOnce(t *testing.T)
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(analytics): project quotations, orders and pack and dispatch lead times`.

---

### Task 7: Money facts: invoiced, credit notes, collections, days to collect, customers

**Files:**

- Create: `migrations/20261223000005_analytics_money_facts.sql` (`invoices`, `credit_notes`, `receipts`, `cheque_payments (payment_id)`, `cheque_returns (payment_id, presentation)`, `refunds (refund_id)`, `refund_reversals (reversal_id)`, `applications (application_id)`, `application_reversals (reversal_id)`, `customers`, `customer_months`, `company_months`; indexes `customers (tenant_id, last_day)`, `customer_months (tenant_id, month)`); `app/command/{project_invoice.go,project_receipt.go,project_cheque.go,project_refund.go,project_application.go}` + tests; `ports/subscribers/{invoice_issued.go,credit_note_issued.go,receipt_recorded.go,receipt_cancelled.go,order_paid_by_cheque.go,cheque_payment_returned.go,advance_refunded.go,advance_refund_reversed.go,credit_applied.go,credit_application_reversed.go}` + tests

**Interfaces:**

- Invoice: + `invoiced_paise` (taxable) for the seller on the issue day; `company_months.sales_paise`; `customers` first / last day; `customer_months` insert (+1 `customers_active` when new). `customers_new` is derived, not incremented blindly: when an invoice moves a customer's `first_day` (first invoice, or a late-arriving earlier one), `customers_new` −1 in the old first month (if any) and +1 in the new one, in the same transaction (B1).
- Credit note: + `credited_paise` for the seller (net = invoiced − credited), `company_months.credited_paise`; a note against an opening receivable has no seller: company month only.
- Collected (B2, one definition with orders' `HomeCollectedByDay`):
  - receipt recorded, not a transfer (`method <> 'order_transfer'` / no `from_order_id`): + `collected_paise` on the business day of `received_on` (the widened field) for `credited_membership_id` (empty → the company month only) and `company_months.collected_paise`; cancelled: the reverse once (state guard; a cancel that lands first is a tombstone and the receipt then counts nothing);
  - cheque paid (`orders.order_paid_by_cheque.v1`, keyed `payment_id`): + on the business day of `paid_at_utc` for its `credited_membership_id`;
  - cheque returned (`orders.cheque_payment_returned.v1`, keyed `(payment_id, presentation)`): − the paid fact's amount on the business day of `returned_at_utc` for the member stored on the paid fact (the event's own copy when the payment has not landed yet; the paid fact then counts on its own day, so the pair nets to zero across days exactly as Home);
  - advance refunded / refund reversed (keyed `refund_id` / `reversal_id`): never collections; + / − a separate `refunded_paise` counter on the company month (and the credited member), shown as its own metric.
- Application to an invoice (`credit_applied.v1` with `source_kind = 'receipt'` and `target_kind` invoice only, pre-flight A S1: invoice credits and openings are not collections): `applications (application_id)` row; + `collect_applied_paise` and + `activity.WeightedDays(invoice.issued_day, day, amount)` to `collect_weighted_paise_days` for the **invoice's seller** on the application day; an application whose invoice is not projected yet returns an error (retried); opening receivables are skipped. `credit_application_reversed.v1` (keyed `reversal_id`) removes exactly what its application added, on the application's day; a reversal that lands first is a tombstone and the application then counts nothing.

- [ ] **Step 1: Write the failing tests**

```go
func TestProjectInvoice_FirstInvoiceMakesANewCustomer(t *testing.T)
func TestProjectInvoice_SecondInvoiceSameMonthIsOneActiveCustomer(t *testing.T)
func TestProjectCreditNote_NegativeNetIsKept(t *testing.T)
func TestProjectReceipt_TransferIsNotACollection(t *testing.T)
func TestProjectReceipt_CancelReversesOnce(t *testing.T)
func TestProjectApplication_WeightedDaysToTheInvoicesSeller(t *testing.T) // invoice day 1 Dec, applied 31 Dec, ₹1,000 → 30 × 100000 added; avg days = weighted / applied = 30
func TestProjectApplication_InvoiceNotYetProjectedIsRetried(t *testing.T)
func TestProjectApplication_OnlyReceiptSourcesCount(t *testing.T)            // source_kind opening / invoice → nothing
func TestProjectApplication_ReversalRemovesItOnceInAnyOrder(t *testing.T)
func TestProjectReceipt_BucketsByReceivedOn(t *testing.T)                     // recorded 2 Dec, received_on 30 Nov → November
func TestProjectCheque_PaidMinusReturnedAndKeyed(t *testing.T)                 // replay of either event moves nothing
func TestProjectRefund_NotACollectionAndKeyed(t *testing.T)                    // refunded_paise moves; collected_paise does not; replay with a new message id moves nothing
func TestProjectInvoice_LateEarlierInvoiceMovesCustomersNew(t *testing.T)      // Dec invoice, then a Nov invoice → customers_new Nov 1, Dec 0
func TestCollected_EqualsHomeCollectedByDay(t *testing.T)                      // integration, cmd/api: plan 2's fixture (receipt 5000 + cheque 3000 − return 1000 + cancelled receipt + refund 700 + transfer pair) → analytics month 7000 = Home's sum over the month
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(analytics): project invoiced, credit notes, collections and days to collect`.

---

### Task 8: Read model and plan gates

**Files:**

- Create: `internal/analytics/app/query/{ports.go,read_models.go}`; `adapters/read_model_pg.go`; `adapters/sql/reads.sql`; `adapters/reads_integration_test.go`, `adapters/reads_explain_integration_test.go`

**Interfaces:**

- `ActivityReadModel` (app/query): `MemberTotals(ctx, tenantID, members []string, from, to time.Time) (map[string]Metrics, error)` (one `GROUP BY membership_id` over the PK range); `CompanyTotals(ctx, tenantID, from, to) (Metrics, error)`; `MemberSeries(ctx, tenantID, member string, from, to time.Time, bucket Bucket) ([]SeriesPoint, error)` (`Bucket` day / week / month; weeks start Monday); `OpenOverdue(ctx, tenantID, members []string, asOf time.Time) (map[string]int64, error)`; `SalesTargets(ctx, tenantID, members []string, fromPeriod, toPeriod string) (map[string]int64, error)`; `CompanyMonths(ctx, tenantID, fromMonth, toMonth string) ([]MonthRow, error)`; `LapsedByMonth(ctx, tenantID, fromMonth, toMonth string, asOf time.Time) (map[string]int64, error)`; `TeamSizeAt(ctx, tenantID, monthEnds []time.Time) (map[string]int64, error)`; `MemberSparks(ctx, tenantID, members []string, from, to time.Time, bucket Bucket) (map[string][]int64, error)` (pre-flight A S13: net invoiced per bucket per member, one `GROUP BY membership_id, bucket` over the PK range; buckets with no row are 0).
- `Metrics` = every `member_days` counter (`refunded_paise` included, never subtracted from `collected_paise`) plus derived `ConnectedBps`, `AvgFirstResponseSeconds`, `OnTimeBps`, `AvgDaysToCollect`, `NetInvoicedPaise`, `AvgPackSeconds`, `AvgDispatchSeconds` (derived in Go, nil when the denominator is 0).

- [ ] **Step 1: Write the failing tests**

```go
func TestReadModel_MemberTotalsSumTheRange(t *testing.T) // integration
func TestReadModel_SeriesByWeekStartsMonday(t *testing.T)
func TestReadModel_LapsedCountedInTheMonthNinetyDaysEnd(t *testing.T)
func TestExplain_MemberTotals(t *testing.T) // plan uses the member_days PK; no Seq Scan; generic plan too
func TestExplain_MemberSparksOneGroupBy(t *testing.T) // the member_days PK, 60 members × 12 months
func TestExplain_CompanyTotalsUsesDayIndex(t *testing.T) // idx_analytics_member_days_tenant_day
func TestExplain_LapsedUsesLastDayIndex(t *testing.T)
func TestExplain_OpenOverdueUsesThePartialIndex(t *testing.T)
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(analytics): activity read model with plan gates`.

---

### Task 9: Marketplace facts

**Files:**

- Create: `migrations/20261223000006_analytics_purchased_leads.sql`; `app/command/project_purchase.go` + test; `ports/subscribers/lead_purchased.go` + test

**Interfaces:**

- `platform.lead_purchased.v1` → `purchased_leads(purchase_id)`: state, district from `lead_snapshot`, `amount_paisa`, `tier` / `list_price_paisa` / `pricing_mode` when present (w2-marketplace-go Task 6 carries all four, `tier` included since consolidation item 1; pre-flight A S6), `purchased_at`; `company_months.purchased_leads` +1.
- Links (pre-flight A B3): `crm.leads_registered.v1` item with `purchase_id` (w2 Task 12's field) and `crm.purchase_attached.v1 {purchase_id, platform_lead_id, lead_id}` (w2 Task 13, a bought lead attached to an existing CRM lead) each upsert `purchase_links (purchase_id) → crm_lead_id`, whichever lands first; the purchase row reads its lead through the link.
- Lead converted (Task 4's command) also sets `purchased_leads.converted_at` and +1 `company_months.purchased_converted` when the lead is linked; invoices (Task 7) add `revenue_paise` when the customer lead is linked. A link that lands after the conversion or the invoice recomputes the purchase's `converted_at` and `revenue_paise` from Task 4's `leads` row and Task 7's `invoices` rows for that lead (B1), and moves `purchased_converted` once.

- [ ] **Step 1: Write the failing tests**

```go
func TestProjectPurchase_LinksWhenTheCRMLeadArrives(t *testing.T) // purchase first then registered, and the reverse order: both link
func TestProjectPurchase_ConversionAndRevenueFollowTheLink(t *testing.T)
func TestProjectPurchase_LinkAfterConversionAndInvoiceRecomputes(t *testing.T)
func TestProjectPurchase_AttachedToAnExistingLeadLinks(t *testing.T) // crm.purchase_attached.v1
func TestProjectPurchase_FreePilotKeepsTheListPrice(t *testing.T) // amount 0, list 50000 stored as both
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(analytics): project bought leads, their conversion and revenue`.

---

### Task 10: Scorecards (tree with roll-up, targets, compare)

**Files:**

- Create: `app/query/scorecards.go` + test; `ports/{http.go,dto.go,errcodes.go}` + tests; `cmd/internal/bridges/analytics_people.go` + test; `cmd/api/wire_analytics.go`; `cmd/api/main.go`; `api/openapi.yaml`; `cmd/api/analytics_e2e_test.go`

**Interfaces:**

- Ports the query declares (app/query): `PeopleReader{ Members(ctx, tenantID, ids []string, all bool) ([]Person, error) }` (`Person{ MembershipID, PersonID, Name, ReportsTo string; Active, Left bool }`), `TeamReader{ Subtree(ctx, tenantID, root string) ([]hierarchy.Node, error) }`; the bridge binds them to `identityquery.TargetPeopleHandler` and the reporting tree reader already used by Home (`cmd/internal/bridges/targets.go`, `lead_scope.go`).
- `GET /api/v1/analytics/scorecards?from=YYYY-MM-DD&to=YYYY-MM-DD[&compare=previous_period|previous_year][&root=<membershipId>]` gated `RequireAnyPermission(reports.performance.view, reports.performance.view_team)`; reach = `authn.ResolveLeadScope` → `leadscope.Scope` (Global Constraints); `root` outside the reach → 404 `member_not_found`.
- Answer `ScorecardsDto{ from, to, compare_period?, basis, spark_bucket, nodes: [ScorecardNodeDto{ membership_id, person_id, name, reports_to, depth, active, left, own: MetricsDto, team: MetricsDto, compare_own?, compare_team?, sales_target_paise?, activity_targets: {metric: value}, achieved_bps: {metric: bps}, spark: [int64] }] }`; `MetricsDto` = every metric of `Metrics` in snake case; team = own + every descendant's own; `spark` = the node's own net invoiced per bucket (Task 11's bucket rule, `MemberSparks`, one read for the whole tree; pre-flight A S13). The DTO names `sales_target_paise` and `activity_targets` are the ones Task 11 uses too (pre-flight A N15).
- Range: `tablehttp.ParsePeriod` (366 days; `invalid_period`, `period_too_long`) and `tablehttp.CompareMode` (pre-flight A S12).

- [ ] **Step 1: Write the failing tests**

```go
func TestScorecards_TeamRollsUpTheSubtree(t *testing.T) // unit: A → B → C; team(A) = own A+B+C
func TestScorecards_SalesTargetUsesTheBasis(t *testing.T) // basis booked → orders_paise vs target; billed → net invoiced
func TestScorecards_RangeLimits(t *testing.T) // 367 days → 422 period_too_long; to before from → 400 invalid_period (tablehttp's codes)
func TestScorecards_SparkPerNodeFromOneRead(t *testing.T)
func TestScorecards_OwnerScopeSeesTheCompany(t *testing.T) // tenant.admin: every member, peers and self included
func TestE2E_Scorecard_CallLoggedShowsUp(t *testing.T) // log a call through the API, drain the worker, GET → own.calls 1
func TestE2E_Scorecard_MemberOutsideReachIs404(t *testing.T)
func TestE2E_Scorecard_OwnOnlySeesOneNode(t *testing.T)
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(analytics): scorecards with the reporting tree's roll-up, targets and compare`.

---

### Task 11: Member detail with trend, and leaderboards

**Files:**

- Create: `app/query/{scorecard_member.go,leaderboards.go}` + tests; `ports/http.go` (two routes), `dto.go`; `api/openapi.yaml`

**Interfaces:**

- `GET /api/v1/analytics/scorecards/{membershipId}?from&to[&compare]` → `MemberScorecardDto{ member: {membership_id, name, active, left}, metrics, compare?, sales_target_paise?, activity_targets: {metric: value}, achieved_bps, open_overdue_follow_ups, series: { bucket: "day"|"week"|"month", points: [{ start, calls, connected, net_invoiced_paise, collected_paise, orders, leads_converted }] } }` (the same DTO names as Task 10, pre-flight A N15); bucket by range length (≤ 62 days day, ≤ 26 weeks week, else month). Same reach, 404 outside it. P-4 (people slice) reads this with `from = to = day`.
- Query handlers (exact names; go-5 Home binds them): `ScorecardMemberHandler.Handle(ctx, ScorecardMemberQuery{TenantID; Member string; From, To time.Time; Compare tablehttp.CompareMode; Scope leadscope.Scope})` and `LeaderboardsHandler.Handle(ctx, LeaderboardsQuery{TenantID; Caller string; Metric string; From, To time.Time; Limit int; Names bool /* holds reports.leaderboard.view */; Board []string /* nil = company */}) (Leaderboard, error)`; the port resolves `Scope` (`authn.ResolveLeadScope`, pre-flight A S4), `Names` and `Board`.
- `GET /api/v1/analytics/leaderboards?metric=sales|collections|conversions|calls&from&to[&board=company|team][&limit=5]` gated `RequireAnyPermission(reports.leaderboard.view, reports.performance.view)` (pre-flight A S5): `board=company` (default) for tenant.admin or `reports.leaderboard.view`; `board=team` = the caller's `leadscope.Scope` subtree, only with `reports.performance.view_team` (else 400 `invalid_board`, `errors.board`); `limit` 1..20; answer `{ metric, board, from, to, basis, entries: [{rank, membership_id, name, value}], me: {rank, of, value} }`. Owner decision (2026-12-17): other members' names and numbers only for holders of `reports.leaderboard.view` (managers and the Owner); everyone else gets `entries: []` and `me` only (their own rank on the company board, and their own value). Metrics: `sales` follows `policy.targets.basis` exactly as the scorecard (booked = `orders_paise`, billed = net invoiced), `collections` = `collected_paise`, `conversions` = `leads_converted`, `calls` = `calls`. Ties share a rank, then name order; members with no activity are ranked with 0 only if they are sellers (`Person.Seller bool`, filled by the bridge from the `targetplan.MemberLister.Sellers` rule).

- [ ] **Step 1: Write the failing tests**

```go
func TestMemberScorecard_BucketByRangeLength(t *testing.T)
func TestLeaderboard_TiesShareARank(t *testing.T)
func TestLeaderboard_WithoutLeaderboardPermissionOnlyMe(t *testing.T) // a sales executive: entries empty, me {rank, of, value} on the company board
func TestLeaderboard_TeamTierRanksTheSubtree(t *testing.T)
func TestLeaderboard_TeamBoardWithoutTeamTierIs400(t *testing.T)            // invalid_board
func TestLeaderboard_SalesFollowsTheTargetsBasis(t *testing.T)
func TestLeaderboard_IdleNonSellersAreNotRanked(t *testing.T)
func TestExplain_LeaderboardOneGroupBy(t *testing.T) // integration plan gate
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(analytics): member scorecard with trend; leaderboards`.

---

### Task 12: Activity targets (aggregate, grid save)

**Files:**

- Create: `domain/activitytarget/{activitytarget.go,repository.go}` + tests + `activitytargettest/fake_repository.go` (no `events.go`: analytics emits nothing, pre-flight A N9); `app/command/set_activity_targets.go` + test; `app/query/activity_targets.go` + test; `adapters/activity_target_repository_pg.go` + integration test; `ports/http.go` (GET, PUT); `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Aggregate `ActivityTargetPlan` per (member, period): metrics `calls, connected_calls, new_customers, collections_paise, quotations, orders` (`activitytarget.Metric`), each value ≥ 0 or cleared; `version`; repository `GetByPeriod`, `UpdateByPeriod(ctx, tenantID, period, members, fn)` (the `targetplan` grammar, ADR 0085), `Add`.
- `GET /api/v1/analytics/activity-targets?period=YYYY-MM|YYYY-Qn` (performance read, `leadscope.Scope` reach) → `{ period, months: ["YYYY-MM"…], members: [{membership_id, name, reports_to, depth, can_set, version?, targets: {metric: value}, achieved: {metric: value}}] }`. A month answers that month (achieved from the read model for the month). A quarter (`YYYY-Qn`, Indian FY quarter: Q1 = Apr–Jun, via `reportperiod.QuarterOf`, w1-registers-exports Go Task 2; formerly go-5 Task 1, a go-2 → go-5 → go-2 cycle removed by consolidation item 9) answers the sum of its three months' targets and achieved, `version` absent and `can_set` false (targets are set per month; pre-flight A N7). Bad value → 400 `invalid_period`.
- `PUT /api/v1/analytics/activity-targets/{period}` gated `analytics.activity_targets.manage`, body `{ plans: [{membership_id, version, targets: {metric: value|null}}] }`; reach = `TargetReach`'s rule (team under the caller, never themself; tenant.admin strictly outranked; platform any) via `authn.ResolveReach(ctx, team, authn.ReachPerms{Company: tenant.admin, Team: analytics.activity_targets.manage})`; a stale version → 409 `version_conflict` naming the member; outside reach → 404; answers 200 the GET of the period (ADR 0074).

- [ ] **Step 1: Write the failing tests**

```go
func TestActivityTargetPlan_NegativeRefused(t *testing.T)
func TestSetActivityTargets_StaleVersionIs409(t *testing.T)
func TestSetActivityTargets_NeverOwnTarget(t *testing.T)
func TestActivityTargets_QuarterSumsItsMonthsReadOnly(t *testing.T)
func TestE2E_ActivityTargets_SaveAnswersTheBoard(t *testing.T)
func TestE2E_ActivityTargets_ReplayWritesOnce(t *testing.T) // same X-Command-Id
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(analytics): activity targets per member and month`.

---

### Task 13: Growth dashboard

**Files:**

- Create: `app/query/growth.go` + test; `ports/http.go`, `dto.go`; `api/openapi.yaml`

**Interfaces:**

- `GET /api/v1/analytics/growth?from_month=YYYY-MM&to_month=YYYY-MM[&compare=previous_year]` or `?fy=YYYY-YY[&compare_fy=YYYY-YY]` (`reportperiod.ParseFinancialYear`, w1-registers-exports Go Task 2; `indianfy` no longer exists on main), gated `reports.growth.view`; at most 36 months; refusals in `tablehttp`'s family (`400 invalid_period` with `errors.from_month|to_month|fy`, `422 period_too_long`), `compare` through `tablehttp.CompareMode` (pre-flight A S12).
- Answer `{ months: [{ month, sales_paise, credited_paise, net_paise, collected_paise, refunded_paise, customers_new, customers_active, customers_lapsed, leads_new, leads_converted, conversion_bps, purchased_leads, purchased_converted, team_size }], compare_months?: [...same...], totals, compare_totals?, mom_bps: {metric: bps|null}, yoy_bps: {metric: bps|null} }`; MoM and YoY for the last month of the range; lapsed only up to today; team size at each month end (or today for the current month). `collected_paise` is the one definition (Global Constraints). Top products and territories are not here: they are orders' movers read (go-3 Task 10, `reports.growth.view`), computed in Go.

- [ ] **Step 1: Write the failing tests**

```go
func TestGrowth_FYCompareAlignsMonths(t *testing.T) // Apr..Mar against Apr..Mar
func TestGrowth_MoMAndYoYNullOnZeroBase(t *testing.T)
func TestGrowth_LapsedNeverInTheFuture(t *testing.T)
func TestE2E_Growth_OnlyAdminTier(t *testing.T) // a sales manager → 403
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(analytics): growth dashboard reads`.

---

### Task 14: Analytics reports on the report contract

**Files:**

- Create: `app/query/reports.go` + test; `ports/reports_http.go` + test; `api/openapi.yaml`

**Interfaces:**

- `GET /api/v1/analytics/reports/<key>` and `/export`, registered by go-1 Task 6's `tablehttp.RegisterReports(mux, analyticsReportDefs, gates)` (pre-flight B F-S1: one shared `ReportDef`, the per-module difference is only each def's `Serve` / `ServeExport` and its read model); `ports.ListSpecs()` returns `tablehttp.ReportListSpecs(analyticsReportDefs)` so the four keys are saved-view list keys (pre-flight B F-B3). Summaries through `tablehttp.WriteReportV1` (go-1 Task 1), files through w1's `tablehttp.Run` with `ExportV1` (audited, `reports.performance.export` / `reports.marketplace.export`), PDF through the analytics `ReportPDF` port (go-1 Task 4), for keys `follow-up-compliance`, `lead-source-roi`, `marketplace-roi`, `rep-activity` with the columns, dimensions and filters of design §7 rows 22–25; `follow-up-compliance` and `rep-activity` gated `reports.performance.view` (+ `view_team` widens; rows = the `leadscope.Scope`), `lead-source-roi` `reports.performance.view_team` (rows over leads whose assignee is in the caller's scope, through `lead_assignments`; tenant.admin = the company; the team tier never reads company revenue by source, pre-flight A S17), `marketplace-roi` `reports.marketplace.view`. Rows carry `ids.membership_id` (people rows) or none.

- [ ] **Step 1: Write the failing tests**

```go
func TestReports_FollowUpComplianceOnTimeBps(t *testing.T)
func TestReports_LeadSourceROIRevenuePerLead(t *testing.T)
func TestReports_LeadSourceROITeamTierSeesOnlyItsLeads(t *testing.T)
func TestReports_KeysAreSavedViewListKeys(t *testing.T) // ListSpecs() includes reports.follow-up-compliance … reports.rep-activity
func TestReports_MarketplaceROIByTier(t *testing.T)
func TestReports_Conform(t *testing.T) // tablehttp/reporttest.Conform for each of the four keys over a seeded tenant (integration)
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(analytics): follow-up compliance, lead-source ROI, marketplace ROI and rep activity reports`.

---

### Task 15: End-to-end flow and the heavy run

**Files:**

- Modify: `cmd/api/analytics_e2e_test.go` (complete flow), `docs/BFF_API_CHANGES.md` (one "Analytics" section listing every route)

- [ ] **Step 1: Write the failing test**

```go
func TestE2E_Analytics_FullDay(t *testing.T) // a rep is assigned a lead, calls twice (no_answer, interested), creates a quotation; the order confirms, packs, dispatches; the invoice issues; a receipt and an application land; after the worker drains: scorecard own = calls 2, connected 1, leads_new 1, first_responses 1, quotations 1, orders 1, packs 1 (packer), net invoiced = taxable, collected = receipt, avg days to collect as computed; growth month sales and collections match
func TestE2E_Analytics_EveryEventReplayedTwice(t *testing.T) // re-publish every outbox row of the flow with new message ids: the same scorecard
func TestE2E_Analytics_EveryEventReplayedOutOfOrder(t *testing.T) // pre-flight A B1: the flow above plus a reassign chain, a reschedule, a reopen and reconfirm, a cheque paid and returned, a refund and its reversal, an application and its reversal, a late earlier invoice; feed a fresh tenant the outbox rows in reverse order (each failing handler retried until the queue drains, as the router's retry and dead-letter replay would), then shuffled with a fixed seed: every member_days and company_months row equals the in-order run
```

- [ ] **Step 2: Run** → FAIL until Tasks 3–14 are in; **Step 3: Fix** what the flow finds. **Step 4:** the heavy run once: `task test:arch`, `task test:int` (analytics, orders, crm), `task lint`, `task sqlc:check`.
- [ ] **Step 5: Commit** `test(analytics): one day end to end; replays and out-of-order delivery count once`.

---

## Self-review

- Spec coverage: §6.1 (T1, T3), §6.2 (T2, T4–T7, T9), §6.3 tables (T1, T4–T7, T9, T12), §6.4 events (T2), §6.5 reach (T10, T11), §7 rows 22–25 (T14), §8 (T10–T13).
- Parallel: T1 → T2 → T3 first; then T4, T5, T6, T7, T9 in parallel (separate files and migrations; each its own migration number as listed); T8 after T4–T7; T10 → T11; T12, T13, T14 after T8 and can run in parallel; T15 last.

### Pre-flight amendments (scan A, 2026-12-17)

- B1 applied: Global Constraint "Order independence"; keyed reversal facts (T7), reassign guard and chain retry, reschedule guard, outcome-before-create tombstones (T5), cancel-before-confirm tombstone and reopen keys (T6), first-response recompute (T4), `customers_new` moves with `first_day` (T7), membership status by `occurred_at` (T3), link recompute (T9); T15 `TestE2E_Analytics_EveryEventReplayedOutOfOrder`.
- B2 applied: one "collected" (orders' `HomeCollectedByDay`); `receipt_recorded` + `received_on`, `credited_membership_id`; `order_paid_by_cheque` and `cheque_payment_returned` + `credited_membership_id`, `customer_lead_id` (and `amount_paise` on the return, so a return that lands first can count; Owner of the fields: this plan's orders lane, after plan 2); refunds a separate `refunded_paise`; `TestCollected_EqualsHomeCollectedByDay` (T2, T7).
- B3 applied: w2's `purchase_id` on `crm.leads_registered.v1` items; `crm.purchase_attached.v1` named (T2, T9).
- S1 applied: `order_reopened`, `credit_application_reversed`, `reminder_rescheduled` subscribers; `source_kind = 'receipt'` filter (T5–T7).
- S2 applied: registered items never project an assignment (T4).
- S4 applied: reads on `leadscope.Scope` via `ResolveLeadScope`; `ResolveReach` only for the target write (Global Constraints, T10, T11).
- S5 applied: `board=company|team`, `invalid_board`, `sales` by basis, `Person.Seller` (T11); owner decision on names applied.
- S6: depends on w2-marketplace-go Task 6 adding `tier` (cross-slice, coordinator relays).
- S12 applied: `tablehttp.ParsePeriod` and `CompareMode`; growth in the same refusal family (T10, T13).
- S13 applied: `spark` per node from `MemberSparks` (T8, T10).
- S15 applied: ADR-ANALYTICS (number at merge), CLAUDE.md context list, `pg.ApplicationSchemas()` (T1).
- S17 applied: `lead-source-roi` rows by the scope's leads (T14).
- B-F-S1 / F-B3 applied: T14 registers through `tablehttp.RegisterReports` and lists its keys in `ListSpecs()`.
- N2 applied (deploy republish step, T3); N7 applied (quarter read, T12); N8 applied (credit-note event is w1-documents Task 13; "Task 7" not "Task 8"; opening notes company-only); N9 applied (no `events.go`); N14 noted in T2 (additive with w1-sales-rules); N15 applied (one DTO naming). N3 resolved by the owner decision (leaderboard names for managers only). N12 is people's text ("1..5000" vs empty answers empty): no change here; go-5 binds the names exactly. Note on imported follow-ups (scan A row 25): not counted, stated in T4.
- Stamps `20261223…` are working names; versions and ADR numbers are assigned at merge, monotonic on main.

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Task 9 reads `tier` from `platform.lead_purchased.v1` (w2-marketplace-go Task 6, item 1).
- Task 12 quarter and FY come from `reportperiod.QuarterOf` / `ParseFinancialYear` (w1-registers-exports Go Task 2); `internal/common/indianfy` was deleted on Go main (0e6dac67). This removes the former go-2 → go-5 → go-2 cycle.
- `orders.credit_note_issued.v1` widening (Task 2) stays symmetric with w1-documents Go Task 13: whichever lands second carries `seller_membership_id` and `taxable_paise` (ADR 0082 additive).

# W4 reports and performance, Go 5: Home period, manager widgets and the member's layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home answers a chosen period (today, this month, last month, this quarter, this FY), offers the manager widgets (team follow-ups overdue, the unassigned pool, hot leads not called, lead load per rep, the pipeline, the leaderboard, team activity today, marketplace leads to buy) as cards a member adds through Customize (the default non-owner boards stay as they fit today, owner decision 2026-12-17), each widget's numbers carry what the web needs to drill down, and each member keeps their own card order, added cards and hidden cards per company, answered with the summary so the first screen draws the member's own board.

**Architecture:** `internal/home` stays a composer (design §10 call 1): new facts come from their owners through ports bound in `cmd/internal/bridges` (ADR 0085): CRM (a new `HomeFactsHandler` in `internal/crm/app/query`), analytics (go-2's `LeaderboardsHandler` and `MemberRangeTotalsHandler`, the one people's plan also reads, and a `PurchasedLeadsCountHandler` this plan adds), platform (w2's `BrowseMarketplaceQuery` handler and `GetLeadAccountHandler`). The period replaces the month window of the `clock` (`internal/home/app/query/summary.go:155`) for the period-shaped widgets. The member's layout is Home's one owned record: schema `home`, table `member_layouts`, one aggregate `memberlayout` (Home's first `domain/` and `adapters/`), validated as a bounded shape without knowing card names (design §10 call 16), recorded in go-2's ADR-ANALYTICS (one ADR for both new schemas, pre-flight A S15). The summary reads the caller's layout itself: it decides which opt-in widgets to compute and is answered beside the widgets (pre-flight A S9).

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 + pgx/v5, goose, errgroup, testify + go-cmp, testcontainers, pgtest.

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w4-reports-performance-design.md` §8, §9 (Home row), §10 calls 15, 16, 17, 21.

**Repo:** `leadkart-go`, branch `feat/w4-home` off `main` after go-2 (Tasks 1, 8, 9, 11) is merged; Task 2's "hot not called" needs w3's `crm_leads.last_contacted_at` and the leads filters `owner`, `temperature`, `stage`, `not_contacted_since`, `follow_up` and the reminders filter `due` (w3 plan 3 Tasks 1–4); Task 4 needs w2-marketplace Tasks 1, 3, 6–8 (else it is deferred and the PR says so). People's plan (`2026-12-17-people-go.md` Task 22) adds the `workday` widget to the same files: whichever lands second rebases; the layout (Task 5) is card-agnostic. Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md`.

## Global Constraints

- Every widget is gated by its owner app's permission and left out when the caller may not see it (owner 2026-11-29: never a locked teaser); `Home` keeps no second gate on the web.
- Default boards (owner decision 2026-12-17): every role's default board except the owner's keeps fitting whole at 1920 × 945, so the new widgets are **opt-in**: computed and answered only when the caller's stored layout for that kind lists them in `lanes`. The owner's default board adds `pipeline` and `leaderboard` after its first screen (the owner's board already scrolls at FHD). The summary answers `addable: [key]`: the opt-in widgets the caller's permissions allow, which the Customize sheet offers. A customised layout may scroll (the member's choice).
- Scope (pre-flight A S4): orders facts inside the existing orders `Scope` (`Query.Scope`); CRM facts inside the caller's CRM lead scope, resolved in the port with `leadscope.Perms{ReadAll: crm.leads.read_all, ReadTeam: crm.leads.read_team, ReadUnassigned: crm.leads.read_unassigned}` (the rule of `internal/crm/ports/http.go` `resolveScope`) and passed as `Query.LeadScope`; analytics facts inside the performance scope, `authn.ResolveLeadScope(ctx, leadscope.Perms{ReadAll: tenant.admin, ReadTeam: reports.performance.view_team})` (go-2's read rule; never `ResolveReach`, which is the write rule), passed as `Query.PerformanceScope`.
- Period: `period` query parameter, default `this_month`. The existing widgets' values for `this_month` are unchanged (a golden test compares every existing widget's values; the answer gains the additive members `period`, `drill`, `layout`, `addable`, pre-flight A S16). Values and windows are business days of the orders policy offset (`homefacts.BusinessPolicy.OffsetMinutes`); quarters are Indian FY quarters from one helper, `reportperiod.QuarterOf` (w1-registers-exports Go Task 2 owns it; `internal/common/indianfy` was deleted on main b03919a0, consolidation item 9; pre-flight A S14). Target meters under `today` show month-to-date sales against the month's target (pre-flight A N11).
- Drill (design §10 call 21): every count and amount a widget answers carries the filter that reproduces it (`drill {app, filters, page_state}`: `app` one of `leads, follow_ups, orders, invoices, receipts, payments, quotations, calls, stock, dispatch, marketplace, reports, targets` (web-1's `DrillApp` set); `filters` a flat string map of the **target list's own query names** (w3 plan 3: leads `owner=none`, `temperature`, `stage`, `not_contacted_since=<YYYY-MM-DD>`, `follow_up=overdue`; reminders `due=overdue`; pre-flight A S7), never a person id: member filters ride as `members: ["<id>"]` in `page_state`, rule 10). A count and its drill use the same date granularity, so the list shows the number the card showed.
- Bounded: each new widget reads at most `HomeListRows` (2, `compose.go:35`) rows or one aggregate statement (pre-flight A S16: the cap is not raised); every new statement has a plan gate (`pgtest.ShippedStatement(...).PlanBoth`, exact index names, no Seq Scan, `pgtest.SeedTail`).
- The layout: at most 4 lanes × 12 cards, keys `^[a-z][a-z0-9_]{0,39}$`, no duplicates, `hidden` ≤ 48; anything else 422 `invalid_layout` with `errors[path]`. Writes answer per ADR 0074 (200 the layout as its GET), `X-Command-Id`, edge audit (ADR 0087). Never deleted: "Reset" stores `{reset: true}` (an empty layout means "the role's board"). Not read or written under operator scope or impersonation (as preferences): the summary then answers no `layout` and the role's board.
- Migrations `migrations/20261226xxxxxx_home_*.sql` are working names; versions are assigned at merge, monotonic on main; `go tool sqlc generate`; `task sqlc:check` clean; every route and widget in `api/openapi.yaml`; `docs/BFF_API_CHANGES.md` one section.
- Commits: Conventional Commits, `git add <paths>` only, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; verify-green before every commit; never `--no-verify`, amend or push.

## Review Focus

1. **`this_month` unchanged.** The default answer's existing widgets equal today's for every kind (golden over the existing summary tests' fixtures, values only; additive members ignored). Test: Task 1 `TestSummary_DefaultPeriodKeepsTodaysValues`.
2. **Targets over a quarter.** `this_quarter` sums the quarter's monthly targets; `today` shows month-to-date sales against the month's. Test: Task 1 `TestSummary_TargetsSumTheMonthsOfThePeriod`, `TestSummary_TodayTargetIsMonthToDate`.
3. **Pool widget for a member without `read_unassigned`.** Not addable, not computed, even if their layout lists it. Test: Task 2 `TestSummary_PoolNeedsReadUnassigned`.
4. **Leaderboard names.** Without `reports.leaderboard.view` the widget is absent and not addable (Home shows no rank-only card). Test: Task 3 `TestSummary_LeaderboardNeedsItsPermission`.
5. **A default rep board.** No w4 widget is computed for a member with no stored layout (fit is unchanged); after the member adds `pipeline`, it is computed. Test: Task 2 `TestSummary_OptInWidgetsOnlyWhenInTheLayout`.
6. **No person id in a drill's `filters`.** Test: Task 6 `TestDrill_NoMemberIDOutsidePageState` (walks every widget DTO).
7. **A drill reproduces its count.** "Hot not called" counts `last_contacted_at < DayStart(today − 1)` or never; its drill is `not_contacted_since=<today − 1>`. Test: Task 2 `TestHomeFacts_HotNotCalledMatchesItsDrill` (integration against w3's leads filter).

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                                                                                                                                   | Responsibility                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| none (the FY-quarter helper is w1-registers-exports Go Task 2's `reportperiod.QuarterOf`; `indianfy` no longer exists on main)                                                                                                                                                                                                                                                                                                         | One FY-quarter helper, consumed                  |
| `internal/home/app/query/{period.go,period_test.go}` (create); `summary.go`, `plan.go`, `compose.go`, `widgets.go`, `ports.go` (modify); `internal/home/ports/{http.go,dto.go}` (modify)                                                                                                                                                                                                                                               | Period, opt-in widgets, the layout in the answer |
| `internal/crm/app/query/{home_facts.go,home_facts_test.go}`, `internal/crm/adapters/{home_facts_pg.go,home_facts_explain_integration_test.go}`, `adapters/sql/home_facts.sql` (create); `migrations/20261226000001_crm_home_indexes.sql` (only the indexes the gate shows missing after w3 plan 3 and go-4)                                                                                                                            | CRM manager facts                                |
| `internal/analytics/app/query/{purchased_leads_count.go,purchased_leads_count_test.go}`, its statement and gate (create)                                                                                                                                                                                                                                                                                                               | Leads bought in the window                       |
| `cmd/internal/bridges/{home_crm.go,home_activity.go,home_marketplace.go}` + tests (create); `cmd/api/wire_home.go` (modify)                                                                                                                                                                                                                                                                                                            | Bridges                                          |
| `internal/common/homefacts/homefacts.go` (modify)                                                                                                                                                                                                                                                                                                                                                                                      | The fact types the ports carry                   |
| `migrations/20261226000002_home_member_layouts.sql`; `internal/home/domain/memberlayout/{memberlayout.go,memberlayout_test.go,repository.go}`, `internal/home/app/command/{save_layout.go,save_layout_test.go}`, `internal/home/app/query/layout.go` + test, `internal/home/adapters/{layout_repository_pg.go,layout_repository_integration_test.go,sql/member_layouts.sql,db/}`, `internal/home/ports/layout_http.go` + test (create) | The member's layout                              |
| `internal/architecture/db_schema_arch_test.go`, `internal/common/pg/privileges.go` (`ApplicationSchemas()` + `home`), `CLAUDE.md` (leadkart-go context list: Home owns schema `home`) (modify)                                                                                                                                                                                                                                         | Schema `home` registered, grants pinned          |
| `cmd/api/home_w4_e2e_test.go` (create)                                                                                                                                                                                                                                                                                                                                                                                                 | End to end                                       |

Order: Task 1 first (period touches the clock every widget reads); Task 5 before Tasks 2–4 use the layout (or beside them with the opt-in switch stubbed to the role default); Tasks 2, 3, 4 in parallel after 1 (distinct ports and bridges; `widgets.go` and `dto.go` conflicts are additive); Task 6 last.

---

### Task 1: The Home period

**Files:** create `internal/home/app/query/period.go`, `period_test.go` (the quarter comes from w1's `reportperiod.QuarterOf`, already on main through go-1's dependency on w1 Tasks 1–6; this task creates no kernel package); modify `summary.go` (`Query.Period`, `clock.window(period)`), `plan.go`, `compose.go`, `widgets.go` (`Summary.Period`), `internal/home/ports/http.go`, `dto.go`, `api/openapi.yaml`

**Interfaces:**

```go
// reportperiod (w1-registers-exports Go Task 2, consumed): func QuarterOf(day time.Time) (start, end time.Time, n int)
// home/app/query
type PeriodKey string // PeriodToday "today", PeriodThisMonth "this_month", PeriodLastMonth "last_month", PeriodThisQuarter "this_quarter", PeriodThisFY "this_fy"
var ErrInvalidPeriod = errors.New("home summary: invalid period")
func ParsePeriod(s string) (PeriodKey, error) // "" → PeriodThisMonth
type Window struct{ Key PeriodKey; From, To time.Time /* business days, inclusive */; Months []string /* "YYYY-MM" the window covers: the target months */; TargetFrom time.Time /* the sales window target meters compare: From, except today → the month's first day */ }
func (c clock) window(k PeriodKey) Window // today: [today, today], months [this month], TargetFrom = month start; this_quarter: reportperiod.QuarterOf(today); this_fy: reportperiod.FinancialYearOf(today)
```

- Period-shaped widgets read `Window.From/To` instead of the month: `orders_month` (its DTO gains `period`), `collections`, `top_products`, `team_performance`; target meters (`sales_target`, `target`) read sales over `[TargetFrom, To]` against targets summed over `Window.Months` through the existing `TargetCounter`/goals reads. Not period-shaped (unchanged): `today`, `payments_age`, `cheques`, `approvals`, `on_the_road`, `stock_alerts`, `packing_progress`, `next_visit`, `follow_ups`, `recent_activity`, `campus`.
- `GET /api/v1/home/summary?kind=…&period=…`; unknown → 400 `invalid_period`. Answer `period {key, from, to}`.

- [ ] **Step 1: Write the failing tests**

```go
// (QuarterOf's own boundary test is w1-registers-exports Go Task 2's)
func TestParsePeriod_DefaultAndRefusal(t *testing.T)
func TestClockWindow_EachKey(t *testing.T) // today 2026-12-17 offset 330: this_quarter 2026-10-01..2026-12-31, this_fy 2026-04-01..2027-03-31, last_month 2026-11-01..30
func TestSummary_DefaultPeriodKeepsTodaysValues(t *testing.T) // golden: every existing widget's values; period/drill/layout/addable ignored
func TestSummary_TargetsSumTheMonthsOfThePeriod(t *testing.T)
func TestSummary_TodayTargetIsMonthToDate(t *testing.T)
func TestSummary_NonPeriodWidgetsIgnoreThePeriod(t *testing.T)
func TestHTTP_InvalidPeriodIs400(t *testing.T)
```

- [ ] **Step 2–4:** run → FAIL, implement, run `go test ./internal/home/... ./internal/common/...` and the `cmd/api` home e2e set → PASS.
- [ ] **Step 5: Commit** `feat(home): one period for the Home (today, month, last month, quarter, FY)`.

---

### Task 2: CRM manager widgets

**Files:** create `internal/crm/app/query/home_facts.go` + test, `internal/crm/adapters/home_facts_pg.go`, `adapters/sql/home_facts.sql`, `adapters/home_facts_explain_integration_test.go`, `migrations/20261226000001_crm_home_indexes.sql` (only if needed, below), `cmd/internal/bridges/home_crm.go` + test; modify `internal/crm/app/app.go`, `internal/home/app/query/{ports.go,summary.go,plan.go,compose.go,widgets.go}`, `internal/home/ports/{http.go,dto.go}`, `internal/common/homefacts/homefacts.go`, `cmd/api/wire_home.go`, `api/openapi.yaml`

**Interfaces:**

```go
// home/app/query/ports.go
type CrmFacts interface {
	TeamFollowUps(ctx context.Context, tenantID tenancy.ID, members []string, now time.Time, rows int) (homefacts.TeamFollowUps, error) // overdue open reminders per assignee, worst first
	Pool(ctx context.Context, tenantID tenancy.ID, today time.Time) (homefacts.LeadPool, error)                                       // unassigned open leads: count, oldest created, new today
	HotNotCalled(ctx context.Context, tenantID tenancy.ID, members []string, beforeDay time.Time, rows int) (homefacts.HotLeads, error) // hot, open, last contact before DayStart(beforeDay) or never
	LeadLoad(ctx context.Context, tenantID tenancy.ID, members []string, rows int) ([]homefacts.MemberCount, error)                     // open leads per assignee
	Pipeline(ctx context.Context, tenantID tenancy.ID, members []string, from, to time.Time) (homefacts.Pipeline, error)               // open by stage; converted and lost in the window
}
```

- `members` nil = company (unrestricted scope); otherwise `Query.LeadScope.Members()`.
- Widgets (gates; all opt-in per Global Constraints, `pipeline` on the owner's default board): `team_follow_ups` (`crm.leads.read_team` or `read_all`), `lead_pool` (`crm.leads.read_unassigned`), `hot_not_called` and `lead_load` (team or all tier), `pipeline` (`crm.leads.read`; own scope for a rep). Each list shows `HomeListRows` rows.
- Drills (w3 plan 3's names): pool → `leads {owner: "none"}`; hot not called → `leads {temperature: "hot", not_contacted_since: "<today − 1>"}` (the count uses `last_contacted_at < DayStart(today − 1)` or null, the same day boundary); pipeline stage → `leads {stage: "<stage>"}`; team follow-ups → `follow_ups {due: "overdue"}` + `page_state.members`; lead load → `leads {}` + `page_state.members` (w3's `owner` page key).
- Indexes (gated): read w3 plan 3's and go-4's CRM indexes first (`idx_crm_leads_tenant_temperature_created`, the last-contacted index, the reminders due index, `migrations/20261126100030_crm_leads_pool_index.sql`); the migration adds only what the gate shows missing (pre-flight A N1), named `idx_crm_*` under CRM's naming, and the PR lists which.

- [ ] **Step 1: Write the failing tests**

```go
func TestHomeFacts_TeamFollowUpsWorstFirst(t *testing.T)
func TestHomeFacts_HotNotCalledNeverCalledFirst(t *testing.T)
func TestHomeFacts_HotNotCalledMatchesItsDrill(t *testing.T) // integration: the count = the leads list with the drill's filters
func TestSummary_PoolNeedsReadUnassigned(t *testing.T)
func TestSummary_ManagerWidgetsOnTheTeamTierOnly(t *testing.T) // a rep (own tier) may add pipeline only
func TestSummary_OptInWidgetsOnlyWhenInTheLayout(t *testing.T)
func TestSummary_AddableFollowsPermissions(t *testing.T)
func TestExplain_HomeFactsStatements(t *testing.T) // each statement, custom and generic plans
func TestBridge_HomeCrmConverts(t *testing.T)
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(home,crm): team follow-ups, pool, hot not called, load and pipeline as Home cards`.

---

### Task 3: Leaderboard and team activity today

**Files:** create `cmd/internal/bridges/home_activity.go` + test; create `internal/analytics/app/query/member_range_totals.go` + test **only if absent** (people's plan Task 13 defines it: `MemberRangeTotalsQuery{TenantID string; Members []string; From, To, AsOf time.Time}`, `MemberRangeTotals{Metrics Metrics; OpenOverdueFollowUps int64}`, `MemberRangeTotalsHandler.Handle(ctx, q) (map[string]MemberRangeTotals, error)`; same names exactly, empty `Members` answers empty); modify `internal/home/app/query/{ports.go,summary.go,plan.go,compose.go,widgets.go}`, `internal/home/ports/dto.go`, `cmd/api/wire_home.go`, `api/openapi.yaml`

**Interfaces:**

```go
type ActivityFacts interface {
	Leaderboard(ctx context.Context, tenantID tenancy.ID, caller string, metric string, from, to time.Time, limit int) (homefacts.Leaderboard, error) // go-2 Task 11's handler, board company, Names true: top `limit` and the caller's rank
	TeamToday(ctx context.Context, tenantID tenancy.ID, members []string, day time.Time) ([]homefacts.MemberActivity, error)                         // calls, connected, follow-ups done / missed, orders per member for the day
}
```

- `leaderboard` widget (gate `reports.leaderboard.view`, managers and Owner per the owner decision; on the owner's default board, opt-in elsewhere): metric `sales` (go-2's basis rule) over the Home window, top `HomeListRows` + `me {rank, of}`; drill `reports {report: "leaderboard", metric}`.
- `team_activity` widget (gate `reports.performance.view_team`, opt-in): the day is always today (it is "today"), members = `Query.PerformanceScope.Members()` (`ResolveLeadScope`, go-2's read rule), up to `HomeListRows` rows, worst connected rate first; drill `calls {from: today, to: today}` + `page_state.members`.

- [ ] **Step 1: Write the failing tests**

```go
func TestSummary_LeaderboardNeedsItsPermission(t *testing.T)
func TestSummary_LeaderboardFollowsThePeriod(t *testing.T)
func TestSummary_LeaderboardShowsHomeListRows(t *testing.T)
func TestSummary_TeamActivityIsAlwaysToday(t *testing.T)
func TestSummary_TeamActivityUsesTheLeadScopeNotReach(t *testing.T) // an Owner sees every member, themself included
func TestBridge_HomeActivityConverts(t *testing.T)
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(home): leaderboard and team activity today`.

---

### Task 4: Marketplace leads to buy

**Files:** create `cmd/internal/bridges/home_marketplace.go` + test, `internal/analytics/app/query/purchased_leads_count.go` + test and its statement with a plan gate (`analytics.purchased_leads (tenant_id, purchased_at)` index added to go-2's table by this task's migration if go-2 did not); modify `internal/home/app/query/{ports.go,summary.go,plan.go,compose.go,widgets.go}`, `internal/home/ports/dto.go`, `cmd/api/wire_home.go`, `api/openapi.yaml`

**Interfaces:**

```go
type MarketplaceFacts interface {
	Newest(ctx context.Context, tenantID tenancy.ID, rows int) ([]homefacts.MarketLead, error) // w2's BrowseMarketplaceQuery{Sort: newest, PageSize: rows}: masked name, city, district, tier, quote
	Allowance(ctx context.Context, tenantID tenancy.ID) (homefacts.LeadAllowance, error)      // w2's GetLeadAccountHandler: mode, allowance left, used today, daily cap
	Bought(ctx context.Context, tenantID tenancy.ID, from, to time.Time) (int64, error)        // analytics PurchasedLeadsCountHandler over go-2's purchased_leads (pre-flight A N10)
}
```

- `marketplace` widget (gate `marketplace.leads.browse`, w2 Task 1's name; opt-in on every board): newest `HomeListRows` listed leads, allowance left, bought in the Home window; drill `marketplace {}`. Deferred (the PR says so) when w2 Tasks 6–8 are not on `main`.

- [ ] **Step 1: Write the failing tests**

```go
func TestSummary_MarketplaceNeedsBrowse(t *testing.T)
func TestSummary_MarketplaceShowsAllowanceLeftAndBought(t *testing.T)
func TestPurchasedLeadsCount_Window(t *testing.T) // integration + plan gate
func TestBridge_HomeMarketplaceNoPII(t *testing.T) // only the masked name, city, district, tier reach Home
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(home): marketplace leads to buy as a Home card`.

---

### Task 5: The member's layout

**Files:** create `migrations/20261226000002_home_member_layouts.sql` (schema `home`; `home.member_layouts (tenant_id, membership_id, kind, layout jsonb, version bigint, updated_at, PRIMARY KEY (tenant_id, membership_id, kind))`, FORCE RLS with the four tenant policies, grants SELECT, INSERT, UPDATE), `internal/home/domain/memberlayout/*`, `internal/home/app/command/save_layout.go` + test, `internal/home/app/query/layout.go` + test, `internal/home/adapters/*`, `internal/home/ports/layout_http.go` + test; modify `internal/home/ports/http.go`, `internal/home/app/query/summary.go` (reads the caller's layout once per summary, unless scoped or impersonating), `dto.go` (`layout`, `addable`), `internal/architecture/db_schema_arch_test.go` (schema `home` owned by module `home`), `internal/common/pg/privileges.go` (`ApplicationSchemas()` + `home`), `cmd/api/wire_home.go`, `api/openapi.yaml`, `docs/MODULES.md` (Home now owns one table), `CLAUDE.md` (leadkart-go context list)

**Interfaces:**

```go
// domain/memberlayout
type Layout struct{ Lanes [][]string; Hidden []string; Reset bool }
func New(tenantID tenancy.ID, member string, kind string, l Layout, now time.Time) (*MemberLayout, error) // validates the bounds (Global Constraints)
func (m *MemberLayout) Replace(l Layout, expectedVersion int64, now time.Time) error                    // ErrVersionConflict
type Repository interface {
	Get(ctx context.Context, tenantID tenancy.ID, member, kind string) (*MemberLayout, error) // ErrNotFound
	Add(ctx context.Context, m *MemberLayout) error
	UpdateByKey(ctx context.Context, tenantID tenancy.ID, member, kind string, fn func(*MemberLayout) error) error
}
```

- `GET /api/v1/home/layout?kind=` (signed in, `RejectTenantScope`) → `{kind, lanes, hidden, reset, version}` (absent → `{reset: true, version: 0}`); `PUT /api/v1/home/layout?kind=` body `{lanes, hidden, version}` → 200 the layout; `POST /api/v1/home/layout/reset?kind=` → 200. Only the caller's own layout; impersonation refused (as preferences).
- The summary answers the same shape under `layout` (pre-flight A S9), so the web's first-screen read (`homeFirstScreen`) has the member's board in the one summary read; under operator scope or impersonation `layout` is absent (the role's board).

- [ ] **Step 1: Write the failing tests**

```go
func TestNew_RefusesOverBounds(t *testing.T) // 5 lanes, 13 cards, bad key, duplicate → each its path
func TestReplace_VersionConflict(t *testing.T)
func TestPutLayout_UnknownKeysStored(t *testing.T)
func TestPutLayout_AnswersTheLayout(t *testing.T) // ADR 0074
func TestLayout_OnlyTheCallersOwn(t *testing.T)
func TestSummary_AnswersTheCallersLayout(t *testing.T)
func TestSummary_NoLayoutUnderScopeOrImpersonation(t *testing.T)
func TestLayoutRepository_RLS(t *testing.T) // integration: another tenant's row invisible
```

- [ ] **Step 2–4.** **Step 5: Commit** `feat(home): each member's card order, added and hidden cards`.

---

### Task 6: Drill filters, contract and the heavy run

**Files:** create `cmd/api/home_w4_e2e_test.go`; modify `internal/home/ports/dto.go` (`DrillDto{app, filters, page_state}` on every count of the new widgets and the period-shaped ones), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

- [ ] **Step 1: Write the failing tests**

```go
func TestDrill_NoMemberIDOutsidePageState(t *testing.T) // reflect over every widget DTO: a membership id only under page_state
func TestDrill_FilterNamesAreTheTargetLists(t *testing.T) // every filters key is a query parameter of the target list's OpenAPI operation (leads, reminders, calls, orders, invoices, receipts)
func TestE2E_Home_ManagerBoardWithPeriod(t *testing.T) // a Sales Manager who added the team cards, period this_quarter: team widgets, leaderboard, period echoed
func TestE2E_Home_DefaultRepBoardUnchanged(t *testing.T) // no layout → the same widget keys as before w4
func TestE2E_Home_LayoutRoundTrip(t *testing.T)
```

- [ ] **Step 2–4:** the heavy run once: `task test:arch`, `task test:int` (home, crm, analytics), `task lint`, `task sqlc:check`.
- [ ] **Step 5: Commit** `test(home): drill filters, period and layout end to end`.

---

## Self-review

- Spec coverage: 4.7 period (T1), manager widgets (T2–T4), show / hide / reorder / add (T5), drill from every number (T6); §10 calls 15 (T1), 16 (T5), 17 (web-4), 21 (T6 drill shape).
- Names read in code: `clock`, `wanted`, `needs`, `HomeListRows` (2), `Query.Scope`, `Query.Has`, `homefacts.BusinessPolicy`, `TargetCounter`, the `bank_account.go` bridge pattern, `reportperiod.{QuarterOf,FinancialYearOf}` (w1-registers-exports Go Task 2; `indianfy` deleted on main b03919a0); go-2 `LeaderboardsHandler`; people Task 13 `MemberRangeTotalsHandler` (shared, created once); w2 `BrowseMarketplaceQuery`, `GetLeadAccountHandler`, `marketplace.leads.browse`; w3 plan 3 filter names.
- Parallel: T1 → (T2 ‖ T3 ‖ T4); T5 beside all; T6 last.

### Pre-flight amendments (scan A, 2026-12-17)

- B4 resolved by the owner decision: new widgets are opt-in through the stored layout; default non-owner boards unchanged; the owner's board adds `pipeline` and `leaderboard` after its first screen; `addable` lists what Customize may offer (Global Constraints, T2–T5).
- S4 applied: `ResolveLeadScope` for team activity (T3, Global Constraints).
- S7 applied: drill names are w3's (`owner=none`, `temperature`, `stage`, `not_contacted_since`, `follow_up=overdue`, `due=overdue`); hot-not-called counts on the same day boundary (T2, T6).
- S9 applied: the summary answers the layout (T5).
- S14 applied: one FY-quarter helper, `reportperiod.QuarterOf` (w1-registers-exports Go Task 2, consolidation item 9: `indianfy` was deleted on main), used by the Home clock and by `reportperiod.ReturnPeriod` (T1).
- S15 applied: the `home` schema is recorded in go-2's ADR-ANALYTICS; `ApplicationSchemas()` and CLAUDE.md updated (T5).
- S16 applied: golden compares values only; every list keeps `HomeListRows` (2): leaderboard top 2 + me, marketplace newest 2 (T1, T3, T4). The cap is not raised (no owner-reviewed change needed).
- N1 applied: the CRM index migration only adds what the gate shows missing after w3 and go-4 (T2).
- N10 applied: gate `marketplace.leads.browse`; `Bought` through an analytics count (T4).
- N11 applied: target meters under `today` are month-to-date (T1).
- N4 not applied: `team_activity` drills to calls, not people's Team today. Why: Team today is gated `people.attendance.read_team`, which a holder of `reports.performance.view_team` may lack, so the drill would 403; the card's numbers are calls. Revisit when people lands if the owner wants one surface.
- N12 noted: names identical to people's Task 13; empty members answer empty (people's "1..5000" text is theirs).

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Task 1 no longer creates a quarter / FY kernel package: it consumes `reportperiod.QuarterOf` / `FinancialYearOf` (w1-registers-exports Go Task 2); its quarter tests moved there. File structure and self-review updated.

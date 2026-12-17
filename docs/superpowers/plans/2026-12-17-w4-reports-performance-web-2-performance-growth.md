# W4 reports and performance, web 2: performance, leaderboard, activity targets and growth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Managers and reps see how each person is doing. This plan builds:

- a Performance page: the reporting tree with own and team numbers, target against actual, a sparkline per member, and a member detail with a trend chart that drills to the records;
- a leaderboard, with names for managers only;
- activity targets, with month and quarter views and a set grid;
- the company growth dashboard (MoM and YoY, FY against FY, top movers from Go);
- two shared chart pieces.

**Architecture:**

- **Feature.** New feature `src/lib/features/performance/`: a gateway over go-2's `/api/v1/analytics/*` and go-3's `/api/v1/orders/reports/sales-movers`, Zod from `src/lib/api/generated`, queries, view-models and components.
- **Pages.** All sit under the Reports app:
  - `/reports/performance`
  - `/reports/leaderboard`
  - `/reports/activity-targets` (a redirect, like `/reports/targets`), `/reports/activity-targets/[view=targetview]` and `/reports/activity-targets/set`: the Targets shape (`src/routes/(app)/reports/targets/`, matcher in `src/params.ts`)
  - `/reports/growth`
- **The open member.** It is page state (`createPaneSelection('performance')`, rule 10), as in Targets (`src/lib/features/targets/components/TargetsApp.svelte:56`).
- **Drills.** Every drill goes through web-1's one `drillTo` (pre-flight A S8).
- **Charts.** There is no chart library (one library per concern).
  - The pure geometry of `src/lib/features/home/charts.ts` (`barHeights`) moves to `src/lib/components/data/charts/geometry.ts`, beside `TrendChart.svelte` and `Sparkline.svelte`.
  - Both charts are SVG with token colours, and every value also appears as text.
  - Series colours are `--chart-1…5` (`src/styles/theme/semantic.css:279`, utilities in `tokens.css:399`) plus a new `--chart-muted`.
- **Shared grid.** The members × cells grid of `SetTargetsGrid.svelte` becomes the shared `MemberGrid` on its second use.

**Tech Stack:** SvelteKit 2 + Svelte 5 runes, TypeScript, svelte-query, Zod, Vitest, Playwright, axe.

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w4-reports-performance-design.md` §6.5, §8, §9 (performance, leaderboard, activity targets and growth rows), §10 calls 11, 12, 14, 24.

**Repo:** `leadkart-web`, branch `feat/w4-performance` off `main`. Start after all of these have merged:

- go-2 (generated types regenerated);
- go-3 Task 10 (sales movers);
- web-1 Task 2 (permissions in `P`, the `reportRoute` helper);
- web-1 Task 4 (`drillTo`).

## Global Constraints

- **Rule 10.** The member (`membership_id`), the team root and any person filter are page state, never in the URL. The `/reports/performance` URL holds only `from`, `to` and `compare`.
- **Reach is Go's.** The web shows what Go answers (own, team, company). A 404 on a member reads "Not in your team".
- **Leaderboard names** (owner, 2026-12-17):
  - Other members' names and numbers are shown only when Go answers `entries`, which it does for holders of `reports.leaderboard.view` (managers and the Owner).
  - Everyone else sees only Go's `me` (their own rank and value).
  - The web never infers names or ranks.
- **Rule 11.** Activity-target saves are `createResourceMutation({ fn, writes, invalidate })`. The PUT answers the board (ADR 0074); that answer is the refetch.
- **One drill mapper.** Every number link is `drillTo(app, filters, people, caps)` from `#lib/features/reports` (web-1 Task 4).
  - A target the caller cannot see, or a filter in web-1's `PENDING_FILTERS`, renders plain text.
  - No `goto(` with `pageFilters` state in `features/performance` (web-1's grep test).
- **Charts.**
  - `TrendChart` and `Sparkline` are imported only from `#lib/components/data/charts/index.ts`.
  - Series colours are the chart tokens. `--chart-muted` (the compare series, axes) is a new token in `theme/semantic.css`, with `--color-chart-muted` in `tokens.css` and a 3:1 UI-boundary pair in `scripts/arch/check-token-contrast.mjs` `RAW_PAIRS`. Never a literal.
  - Values also appear as text: a `<title>` per point plus a visually hidden table.
  - No motion under reduced motion.
- **Visual system.** Tokens only, no px. One primary per view (Save on the set grid). Use `StatCard` for KPI tiles, `ui/progress` `variant="meter"` for target meters, `EmptyState` for empty lists and `LoadingState` for loading.
- **First screen.** Each page's `+page.ts` runs `loadFirstScreen(event, plan)` with the same key and read pair as its queries (pre-flight A N6).
- **Fit.** `FIT_SCREENS` with `expectScreenFits`, `SHORT_SCREENS` with `expectScreenReachable`, and phones. `AppFrame` panes follow CLAUDE.md.
- **Coverage.** Each route adds a check to `tests/a11y/routes.spec.ts` (five routes). Shared components join `/styleguide` in their task. English only. Commits follow web-1.

## Review Focus

1. **Member detail is page state.** Open a member, then Back, then forward: the detail returns, and no uuid appears in `page.url()`. Test: Task 3 e2e `performance member opens as page state`.
2. **Team roll-up shown beside own.** A manager's row shows own and team. The team number is Go's, never a client sum, and the sparkline is Go's `spark`. Test: Task 3 `tree row shows Go's team totals and spark`.
3. **Leaderboard names for managers only.**
   - A caller without `reports.leaderboard.view` sees only "You are #n of N" and their own value. There is no podium and no other names.
   - The Company / My team switch appears only with `view_team`.
   - Test: Task 4 `leaderboard without names shows only my rank`.
4. **The set grid saves one month with versions.** A stale cell answers 409, and the grid keeps the edits and shows the conflict (`createDraft`). The quarter view is read-only. Test: Task 5 `activity targets conflict keeps the draft`.
5. **Growth reads Go.** The KPI tiles, the table and the top movers are Go's answers. The client never computes "lapsed" or a delta ranking. Test: Task 6 `growth tiles read Go's FY totals`, `movers are Go's rising and falling`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                               | Responsibility                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Create `src/lib/components/data/charts/{geometry.ts,TrendChart.svelte,Sparkline.svelte,index.ts}`. Delete `src/lib/features/home/charts.ts`. Modify `features/home/components/CollectionsCard.svelte`, `src/styles/theme/semantic.css` and `tokens.css` (`--chart-muted`), and `scripts/arch/check-token-contrast.mjs` (one pair). | Shared charts; Home migrated              |
| Create `src/lib/components/data/MemberGrid.svelte`. Modify `src/lib/features/targets/components/SetTargetsGrid.svelte` to use it.                                                                                                                                                                                                  | Shared members × cells grid               |
| Create `src/lib/features/performance/{api.ts,schemas.ts,queries.ts,view-models.ts,first-screen.ts,index.ts}`                                                                                                                                                                                                                       | Gateway, queries, VMs, first-screen plans |
| Create `src/lib/features/performance/components/{PerformanceApp.svelte,PerformanceTree.svelte,MemberScorecard.svelte,Leaderboard.svelte,ActivityTargetsApp.svelte,SetActivityTargetsGrid.svelte,GrowthDashboard.svelte}`                                                                                                           | Screens                                   |
| Create `src/routes/(app)/reports/{performance,leaderboard,growth}/{+page.ts,+page.svelte}`                                                                                                                                                                                                                                         | Routes                                    |
| Create `src/routes/(app)/reports/activity-targets/{+page.ts,+page.svelte}` (redirect to `month`, as `reports/targets/`), `[view=targetview]/{+page.ts,+page.svelte}` and `set/+page.svelte`                                                                                                                                        | Routes                                    |
| Modify `src/lib/config/nav.ts`: `reportsPerformance`, `reportsLeaderboard`, `reportsActivityTargets`, `reportsActivityTargetsSet`, `reportsGrowth`, and the `reports` app's routes                                                                                                                                                 | Nav and guards                            |
| Modify `src/routes/(dev)/styleguide/Components.svelte`                                                                                                                                                                                                                                                                             | `TrendChart`, `Sparkline`, `MemberGrid`   |
| `tests/unit/components/data/charts/*.test.ts`, `tests/unit/features/performance/*.test.ts`, `tests/e2e/{performance,leaderboard,activity-targets,growth}.spec.ts`, `tests/a11y/routes.spec.ts`, `tests/live/performance.live.spec.ts`                                                                                              | Tests                                     |

Order:

- Task 1 and Task 2 run first, in parallel (shared pieces).
- Task 3 → Task 4.
- Task 5 after Task 2.
- Task 6 after Task 1.
- Task 7 last.

---

### Task 1: Shared charts (TrendChart, Sparkline) and Home migrated

**Files:**

- Create `src/lib/components/data/charts/{geometry.ts,TrendChart.svelte,Sparkline.svelte,index.ts}`.
- Delete `src/lib/features/home/charts.ts`.
- Modify `features/home/components/CollectionsCard.svelte`: it imports `barHeights` from the shared geometry and renders through `TrendChart` `kind="bars"`.
- Modify `src/routes/(dev)/styleguide/Components.svelte`.
- Add the token `--chart-muted` in `src/styles/theme/semantic.css` (beside `--chart-1…5`, every palette and mode), with the utility `--color-chart-muted` in `tokens.css` and a `RAW_PAIRS` entry `...SURFACES.map((s) => ['chart-muted', s, UI])` in `scripts/arch/check-token-contrast.mjs` (UI boundary 3:1).

**Interfaces:**

```ts
// geometry.ts (pure)
export function barHeights(values: readonly number[]): number[]; // moved unchanged from home/charts.ts
export function linePath(values: readonly (number | null)[], width: number, height: number): string; // viewBox units, gaps for null
export function niceTicks(max: number, count: number): number[];
// TrendChart props: vertical bars or a line; no orientation prop (pre-flight B F-N5: web-3's funnel uses vertical bars)
interface TrendChartProps {
	kind: 'line' | 'bars';
	points: { label: string; value: number | null; compare?: number | null }[];
	format: (n: number) => string;
	title: string;
}
// Sparkline props
interface SparklineProps {
	values: readonly (number | null)[];
	label: string;
} // decorative line + an sr-only sentence "Up 12% over the period"
```

- [ ] **Step 1: Write the failing tests:**
  - `barHeights unchanged (the Home cases moved)`
  - `linePath leaves a gap for null`
  - `TrendChart renders a text table of every point`
  - `TrendChart draws the compare series dashed in chart-muted`
  - `Sparkline has an accessible summary`
  - The existing `CollectionsCard` tests stay green.
- [ ] **Step 2–4:** `svelte-autofixer`; `tests/e2e/home*.spec.ts` green; `npm run arch:check` (the contrast pair).
  - Home's collections card may move by sub-pixels through `TrendChart`. Visual baselines are not claimed unchanged: the task's last commit carries `[regen-visuals]` in its subject, so Linux CI re-records them (pre-flight A N5).
- [ ] **Step 5: Commit** `refactor(charts): shared trend chart and sparkline; Home's bars use them [regen-visuals]`.

---

### Task 2: Shared MemberGrid; Targets migrated

**Files:**

- Create `src/lib/components/data/MemberGrid.svelte`, exported in `components/data/index.ts`.
- Modify `src/lib/features/targets/components/SetTargetsGrid.svelte` to render through it.
- Styleguide and tests.

**Interfaces:**

```ts
interface MemberGridProps<C extends string> {
	members: { id: string; name: string; depth: number; left: boolean }[];
	columns: { key: C; label: string; kind: 'money' | 'count' }[];
	value: (member: string, column: C) => number | null;
	onEdit: (member: string, column: C, next: number | null) => void;
	conflict?: (member: string, column: C) => boolean; // a 409 cell
	readonly?: (member: string) => boolean; // the caller's own row, or a whole read-only view
}
```

Cells are `NumberInput` (money in rupees, stored as paise). Keyboard: the arrows move and Enter edits. No raw `<input>`.

- [ ] **Step 1: Write the failing tests:** `MemberGrid moves with arrows`, `MemberGrid marks a conflict cell`, `own row is read-only`; `tests/e2e/targets.spec.ts` stays green.
- [ ] **Step 2–4.** **Step 5: Commit** `refactor(data): one members grid for sales and activity targets`.

---

### Task 3: Performance page (tree and member detail)

**Files:**

- `src/lib/features/performance/{api.ts,schemas.ts,queries.ts,view-models.ts,first-screen.ts}`
- `components/{PerformanceApp.svelte,PerformanceTree.svelte,MemberScorecard.svelte}`
- `src/routes/(app)/reports/performance/{+page.ts,+page.svelte}`
- `nav.ts` (`reportsPerformance`: `anyOf(P.reportsPerformanceView, P.reportsPerformanceViewTeam)`)
- tests

**Interfaces:**

```ts
export function getScorecards(
	p: { from: string; to: string; compare?: CompareMode; root?: string },
	signal?: AbortSignal,
	via?: FirstScreenVia
): Promise<Scorecards>; // GET /analytics/scorecards
export function getMemberScorecard(
	member: string,
	p: { from: string; to: string; compare?: CompareMode },
	signal?: AbortSignal
): Promise<MemberScorecard>; // GET /analytics/scorecards/{id}
export interface TreeRowView {
	id: string;
	name: string;
	depth: number;
	left: boolean;
	own: MetricTiles;
	team?: MetricTiles;
	spark: readonly number[];
	target?: { paise: number; achievedBps: number };
}
export function toTree(s: Scorecards): TreeRowView[]; // Go's order and depth; spark = nodes[].spark (go-2 T10, pre-flight A S13)
export function metricTiles(m: Metrics, compare?: Metrics): StatCardProps[]; // calls, connected %, follow-ups on time %, leads converted, quotations, orders, net invoiced, collected, days to collect, first response
export function memberDrills(
	member: string,
	period: { from: string; to: string },
	caps: Caps
): Record<MemberMetric, ReturnType<typeof drillTo>>;
// calls, leads, follow-ups, orders, invoices, receipts: each is drillTo(app, { from, to }, { <the list's people filter>: [member] }, caps)
```

- **The people filter key per app** is web-1's `peopleKeyOf(app)`: the target list's own name from its `list-config.ts` (w3 Task 5). web-1's test `drill uses the target list's own filter names` checks it. A list with no people filter yet is in web-1's `PENDING_FILTERS`, and its number renders plain.
- **`AppFrame`:**
  - List pane: `PerformanceTree`, with one `ListRow` per member, indented by depth. Each row has a `Sparkline` of Go's `spark` (labelled by `spark_bucket`) and a `ui/progress variant="meter"` against target. Sort menu: name, net, collected, connected %, on-time %.
  - Detail: `DetailPane` `MemberScorecard`. It holds tiles with compare, a `TrendChart` of `series`, and activity and money sections, where each number is a `memberDrills` link.
  - `SectionNav`: Performance, Leaderboard, Activity targets, Growth (each when permitted).
- **Controls:**
  - `DateRangePicker`, with w1's presets (`PeriodPresetKey`, `presetRange`);
  - a compare segmented control;
  - a team root: a member picker in page state, only with `view_team`;
  - a "Show people who left" switch.
- **`+page.ts`:** `loadFirstScreen` with the scorecards read of the URL's period (`first-screen.ts` `performanceFirstScreen`).

- [ ] **Step 1: Write the failing tests:**
  - `toTree keeps Go's order and depth`
  - `tree row shows Go's team totals and spark`
  - `metricTiles shows New when the compare base is 0`
  - `memberDrills goes through drillTo with the member in page state`
  - `memberDrills renders plain for a pending filter`
  - e2e: `performance member opens as page state`, `rep sees only themself`, `team lead sees their subtree`, `member outside reach reads Not in your team`
- [ ] **Step 2–4.** Fit and phone (detail as a sheet). **Step 5: Commit** `feat(performance): team tree with roll-up, targets and the member scorecard`.

---

### Task 4: Leaderboard

**Files:**

- `components/Leaderboard.svelte`
- `src/routes/(app)/reports/leaderboard/{+page.ts,+page.svelte}`
- `api.ts`, `queries.ts`, `view-models.ts`, `first-screen.ts` (modify)
- `nav.ts` (`reportsLeaderboard`: `anyOf(P.reportsLeaderboardView, P.reportsPerformanceView)`)
- tests

**Interfaces:**

```ts
export function getLeaderboard(
	p: {
		metric: LeaderboardMetric;
		from: string;
		to: string;
		board?: 'company' | 'team';
		limit?: number;
	},
	signal?: AbortSignal,
	via?: FirstScreenVia
): Promise<Leaderboard>; // GET /analytics/leaderboards
export interface LeaderboardView {
	podium: StatCardProps[];
	rows: { rank: number; name: string; value: string; me: boolean }[];
	me: { line: string; value: string } | null;
	named: boolean;
}
export function toLeaderboard(l: Leaderboard, format: (n: number) => string): LeaderboardView; // named = entries.length > 0
```

- **Controls:**
  - A metric `segmented` (Sales, Collections, Conversions, Calls). Sales follows Go's `basis`, shown as "Sales (booked)" or "Sales (billed)".
  - Period presets.
  - A board switch (Company / My team), shown only with `P.reportsPerformanceViewTeam`; sent as `board=` (go-2 T11, pre-flight A S5). A 400 `invalid_board` is not reachable from the UI, and a test covers it.
- **With names** (Go answers `entries`, for managers and the Owner): a podium of 3 (`StatCard` ×3, no decorative filler), a ranked `ListRow` list, and the caller's row highlighted.
- **Without names:** only the "You are #n of N" line and the caller's own value, from `me` (owner decision 2026-12-17).
- Export appears when `reports.leaderboard.export` is held.
- **`+page.ts`:** `loadFirstScreen` with the leaderboard read of the URL's metric and period.

- [ ] **Step 1: Write the failing tests:**
  - `ties share a rank in the view`
  - `leaderboard without names shows only my rank`
  - `board switch only with view_team`
  - `sales label follows Go's basis`
  - e2e: `leaderboard switches metric, period and board`, `a sales executive sees only their own rank and value`
- [ ] **Step 2–4.** **Step 5: Commit** `feat(performance): leaderboard`.

---

### Task 5: Activity targets and the set grid

**Files:**

- `components/{ActivityTargetsApp.svelte,SetActivityTargetsGrid.svelte}`
- `src/routes/(app)/reports/activity-targets/{+page.ts,+page.svelte}`: a redirect to `/reports/activity-targets/month`, as `reports/targets/+page.ts`.
- `[view=targetview]/{+page.ts,+page.svelte}` and `set/+page.svelte`
- `api.ts`, `queries.ts`, `first-screen.ts` (modify): `getActivityTargets(period: string /* YYYY-MM | YYYY-Qn */)` and `saveActivityTargets(month, body)` → `ActivityTargetsBoard | null`.
- `nav.ts`: `reportsActivityTargets` is `anyOf(P.reportsPerformanceView, P.reportsPerformanceViewTeam)`; `reportsActivityTargetsSet` is `anyOf(P.analyticsActivityTargetsManage)`, hidden.
- tests

**Views and grid:**

- The month and quarter views follow Targets (the `targetview` matcher is reused).
  - The month view reads `period=YYYY-MM`.
  - The quarter view reads `period=YYYY-Qn` (go-2 T12; Indian FY quarter, labelled with w1's `quarterOf`). It answers the three months' sums and is read-only, since `can_set` is false and there is no version (pre-flight A N7).
- Metrics: calls, connected calls, new customers, collections, quotations, orders (design §10 call 12; no visits).
- The set grid (month only) goes through `MemberGrid` + `createDraft`, with "Copy last month" and one Save (primary). A 409 marks its cells and keeps the draft.
- **`[view]/+page.ts`:** `loadFirstScreen` with the view's period read.

- [ ] **Step 1: Write the failing tests:**
  - `copy last month fills empty cells only`
  - `activity targets conflict keeps the draft`
  - `quarter view reads YYYY-Qn and is read-only`
  - e2e: `set activity targets for my team and see achieved %`, `a rep cannot open the set grid`, `/reports/activity-targets opens the month view`
- [ ] **Step 2–4.** **Step 5: Commit** `feat(performance): activity targets with the set grid`.

---

### Task 6: Growth dashboard

**Files:**

- `components/GrowthDashboard.svelte`
- `src/routes/(app)/reports/growth/{+page.ts,+page.svelte}`
- `api.ts`, `queries.ts`, `view-models.ts`, `first-screen.ts` (modify):
  - `getGrowth({fromMonth, toMonth, compare} | {fy, compareFy})`;
  - `getSalesMovers({ dimension: 'product' | 'territory', from, to })`: `GET /orders/reports/sales-movers` (go-3 Task 10).
- `nav.ts` (`reportsGrowth`: `anyOf(P.reportsGrowthView)`)
- tests

**Layout:**

- **KPI tiles** (`StatCard`): net sales, collections, customers new / active / lapsed, lead conversion %, marketplace bought and converted, and team size, each with MoM and YoY.
- **Monthly `TrendChart`s:** sales with last year dashed in `chart-muted`; customers; leads and conversion.
- **FY vs FY table:** `DataTable` of months × this FY / last FY / change.
- **Top growing and falling products and territories.**
  - Two `getSalesMovers` reads (product, territory) for the page's range. Go answers `rising` (5) and `falling` (5) against the previous year (pre-flight A S11 / B F-S19, as the controller ruled).
  - The web neither sorts nor slices.
  - Each row drills through `drillTo('reports', { report: 'sales-by-product' | 'sales-by-territory', from, to, compare: 'previous_year' }, {}, caps)`.
- **Controls:** a month range or an FY pair (`fyOf` labels "FY 2026-27").
- **`+page.ts`:** `loadFirstScreen` with the growth read and both movers reads.

- [ ] **Step 1: Write the failing tests:**
  - `growth tiles read Go's FY totals`
  - `movers are Go's rising and falling`
  - `a mover with a null delta_bps reads New`
  - e2e: `growth dashboard FY compare`, `only the company admin sees growth`
- [ ] **Step 2–4.** Fit as a report page, not under the Home exception: `expectScreenFits` at `FIT_SCREENS` (the FY table scrolls inside its pane), `expectScreenReachable` at `SHORT_SCREENS`, and phones. **Step 5: Commit** `feat(performance): company growth dashboard`.

---

### Task 7: a11y, live, styleguide check, heavy run

**Files:**

- `tests/a11y/routes.spec.ts`: five routes (`/reports/performance`, `/reports/leaderboard`, `/reports/activity-targets/month`, `/reports/activity-targets/set`, `/reports/growth`).
- `tests/live/performance.live.spec.ts`: scorecards with spark, a member, the leaderboard for a manager and for a sales executive (`entries` empty), an activity targets save and a quarter read, and growth plus movers against Go.
- `src/routes/(dev)/styleguide/*` (already updated by Tasks 1–2).

- [ ] **Step 1–4:** the feature's one heavy run: full e2e, `test:a11y`, `test:live`, `size:critical`, `npm run verify`.
- [ ] **Step 5: Commit** `test(performance): a11y and live checks`.

---

## Self-review

- **Spec coverage:** 4.3 (T3), 4.4 (T4), 4.6 (T5), 4.8 (T6). The shared charts and grid (T1, T2) follow the reuse rule (second occurrence).
- **Names checked against:**
  - go-2: routes and DTOs (`ScorecardsDto.nodes[].spark`, `spark_bucket`, `sales_target_paise`, `activity_targets`; the leaderboard's `board`, `basis`, `entries`, `me`; activity targets `period=YYYY-MM|YYYY-Qn`, `can_set`; the growth rows);
  - go-3 Task 10: `sales-movers`, `rising`, `falling`, `delta_bps`;
  - existing code: `createPaneSelection`, `AppFrame`, `DetailPane`, `StatCard`, `ui/progress variant="meter"`, the `targetview` matcher (`src/params.ts`), `SetTargetsGrid`, `barHeights`, `--chart-1…5` (`theme/semantic.css:279`);
  - web-1: `P.reports*`, `drillTo`, `PENDING_FILTERS`;
  - w1-web: `PeriodPresetKey`, `presetRange`, `quarterOf`, `fyOf`.
- **Parallel:** (T1 ‖ T2) → T3 → T4; T5 after T2; T6 after T1; T7 last.

### Pre-flight amendments (2026-12-17)

**Applied:**

- **A S5 / owner decision:**
  - board switch via `board=` only with `view_team`;
  - names only when Go answers `entries` (managers and the Owner);
  - reps see their own rank and value;
  - the sales label follows `basis`.
- **A S8:** `memberDrills` and growth drills call web-1's `drillTo`. Pending filters render plain.
- **A S11 / B F-S19 (controller):** the movers are go-3 Task 10's `rising` and `falling`. There is no client sort, no `delta` sort and no `limit`.
- **A S13:** the sparkline reads `nodes[].spark`.
- **A N5:** `[regen-visuals]` on Task 1's commit. The "baselines unchanged" claim is dropped.
- **A N6:** a root `activity-targets/+page.svelte` redirect, as Targets has; five a11y routes; `loadFirstScreen` on every page.
- **A N7:** the quarter view reads `period=YYYY-Qn`, read-only.
- **A row 81:** the `--chart-muted` token with its contrast pair.
- **B F-N5:** no `orientation` prop. web-3's funnel uses vertical bars, so no prop that nobody calls twice.
- **A N3:** settled by the owner (names for managers only).

**Countered:** none in this plan.

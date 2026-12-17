# W4 reports and performance, web 4: Home period, manager widgets, drill-down and Customize Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home gains four things:

- **One period switcher:** Today, This month, Last month, This quarter, This FY.
- **The widgets go-5 answers:**
  - team follow-ups overdue;
  - the unassigned pool;
  - hot leads not called;
  - lead load;
  - the pipeline;
  - the leaderboard;
  - team activity today;
  - marketplace leads to buy.

  The owner's default board shows the pipeline and leaderboard after its first screen. Every other widget is opt-in through Customize, so every other default board stays as it is today (owner decision 2026-12-17).

- **Drills:** every number on Home links to the list it counts.
- **Customize:** each person can show, hide, add (from what Go offers) and reorder the cards of their role's board, and reset it.

**Architecture:** This plan extends `src/lib/features/home/`.

- **The period** joins the summary read's key and the URL (`/home?period=last_month`). A period is not a person, so rule 10 allows it. Labels come from w1's period presets (pre-flight A S14).
- **New cards** are entries of the existing configs (`row-widgets.ts`, `meter-widgets.ts`, `widget-registry.ts`, `HOME_BOARDS` in `home-layout.ts`). There are no new card components where a config fits.
- **Drill links** come from Go's `drill {app, filters, page_state}` (go-5 Task 6) through web-1's one `drillTo` (pre-flight A S8).
- **The member's layout** comes in the summary answer (`layout`, go-5 Task 5), so the first-screen read already has it (pre-flight A S9). A pure `applyLayout(board, layout)` runs before `visibleBoard`. Writes use `PUT /api/v1/home/layout`.
- **The Customize sheet** is lazy (`LazyComponent`) and offers the board's cards plus the summary's `addable`.

**Tech Stack:** SvelteKit 2 + Svelte 5 runes, TypeScript, svelte-query, Zod, Vitest, Playwright, axe.

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w4-reports-performance-design.md` §9 (Home row), §10 calls 15, 16, 17, 21; CLAUDE.md "Exception: Home is a dashboard".

**Repo:** `leadkart-web`, branch `feat/w4-home` off `main`. Start after these have merged:

- go-5 (generated types regenerated);
- web-1 Task 4 (`drillTo`);
- web-2 Task 1 (shared charts).

People's web Home card (`workday`) may land first or after; the layout is card-agnostic. Whichever of this plan and people-web lands second re-runs every board's fit in its PR (pre-flight A B4).

## Global Constraints

- **Home fit** (owner rulings 2026-11-28, 2026-12-03, 2026-12-17):
  - At every `FIT_SCREENS` size the first screen shows the world and the role's key cards whole. The rest follows at natural height, and no card clips or scrolls inside.
  - At 1920 × 945 every role's **default** board fits whole, except the owner's.
  - A person's customised layout may scroll. It guarantees only its first screen, `firstScreenOf(board)`: the world plus the top cards of lanes 0 and 1 when the board has a world, else the top of every non-empty lane (pre-flight A B5).
  - The fit tests assert `firstScreenOf`, never a fixed card list.
- **Go gates every widget.**
  - The web draws what Go sent and the web cards it reads itself (`visibleBoard`); never a locked teaser.
  - `applyLayout` drops keys the board does not know and the summary did not send.
  - Customize offers only the board's cards and `addable`.
- **Rule 10.** A drill's `page_state.members` goes to `drillTo`'s `people` (the target list's people page key), and from there into `goto(href, { state })`, never the URL.
- **Rule 11.** Layout writes are `createResourceMutation({ fn, writes, invalidate: [['home', 'summary', kind]] })`, since the layout lives in the summary. The PUT answers the layout.
- **Look settings vs layout.** Look settings stay in `lk_ui` (`features/preferences`). The layout is not a look setting (it is per company and per role board) and is never stored in the cookie.
- **Visual system.**
  - Tokens only, no px.
  - `segmented` for the period.
  - One primary per view (Save in the Customize sheet).
  - A11y: the period switcher is a labelled radio group, and reordering works by keyboard (Move up / Move down / Move to lane buttons; no drag-only control).
- **Visual baselines.** The header gains the switcher and Customize, and numbers become links, so the Home baselines change. Task 1's and Task 3's commits carry `[regen-visuals]` (Linux CI; pre-flight A N5).
- Commits follow web-1.

## Review Focus

1. **Default Home unchanged in content.**
   - Without `period` and without a stored layout, every non-owner board renders exactly today's cards in today's order.
   - The owner's board adds `pipeline` and `leaderboard` at the end of lanes 2 and 3, after its first screen.
   - Test: Task 2 `default boards keep today's cards`; e2e `default home fits whole at 1920 × 945 for every role but the owner`.
2. **A stored layout naming a card the caller no longer gets.** The card is dropped silently, and a card the board gained since is appended to the end of its own lane. Test: Task 4 `applyLayout drops unknown and appends new cards`.
3. **First screen per board shape.** `firstScreenOf(HOME_BOARDS[k])` equals today's `HOME_BOARDS[k].first` for all four kinds, and a customised layout's first screen fits. Test: Task 4 `firstScreenOf matches every default board`; Task 5 `customised home first screen fits`.
4. **Drill keeps people out of the URL.** Team follow-ups opens Follow-ups filtered to that rep in page state. Test: Task 3 e2e `team follow-ups drill keeps the rep in page state`.
5. **Period, layout and first screen.** `/home?period=this_quarter` server-renders the quarter's numbers, and a customised layout server-renders in its own order (no swap on hydrate). Test: Task 1 `period renders in the server HTML`; Task 4 `customised layout renders in the server HTML`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                               | Responsibility                               |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Modify `src/lib/features/home/{api.ts,queries.ts,first-screen.ts,schemas.ts}`                                                                                                                                                                                                                      | Period and layout in the read; layout writes |
| Create `src/lib/features/home/period.ts` and `components/HomePeriodSwitch.svelte`. Modify `components/HomeScreen.svelte`.                                                                                                                                                                          | Period switcher                              |
| Modify `src/lib/features/home/{row-widgets.ts,meter-widgets.ts,widget-registry.ts,home-layout.ts,view-models.ts}`. Create `components/LeaderboardCard.svelte` and `components/MarketplaceCard.svelte` (only these two have no config shape).                                                       | New widgets                                  |
| Create `src/lib/features/home/drill.ts`. Modify `components/{RowList.svelte,MeterList.svelte,OrdersMonthCard.svelte,CollectionsCard.svelte}` so their numbers become links.                                                                                                                        | Drill from every number                      |
| Create `src/lib/features/home/layout.ts` (`applyLayout`, `firstScreenOf`) and `components/CustomizeHomeSheet.svelte`. Modify `components/HomeScreen.svelte`.                                                                                                                                       | Layout and Customize                         |
| Modify `src/routes/(app)/home/+page.ts` (the period from `event.url`)                                                                                                                                                                                                                              | First screen                                 |
| `tests/unit/features/home/{period.test.ts,layout.test.ts,drill.test.ts,widgets-w4.test.ts}`, `tests/e2e/{home-period,home-manager,home-customize}.spec.ts`, `tests/e2e/home.spec.ts` (modify: fit assertions read `firstScreenOf`), `tests/a11y/routes.spec.ts`, `tests/live/home-w4.live.spec.ts` | Tests                                        |

Order: Task 1 → (Task 2 ‖ Task 3) → Task 4 → Task 5.

---

### Task 1: The Home period

**Files:**

- `period.ts`, `components/HomePeriodSwitch.svelte`, `components/HomeScreen.svelte`
- `api.ts`: `getHomeSummary(kind, period, signal?, via?)`
- `queries.ts`: `homeSummaryRead(kind, period, via?)`, key `['home', 'summary', kind, period]`
- `first-screen.ts`, `src/routes/(app)/home/+page.ts`
- tests

**Interfaces:**

```ts
export type HomePeriod = 'today' | 'this_month' | 'last_month' | 'this_quarter' | 'this_fy'; // Go's wire keys (go-5 Task 1)
export const HOME_PERIODS: readonly HomePeriod[];
export const HOME_PERIOD_PRESET: Readonly<Record<HomePeriod, PeriodPresetKey>>; // today → 'today', this_month → 'this-month', … (w1 period-presets.ts)
export function readHomePeriod(url: URL): HomePeriod; // absent or unknown → 'this_month'
export function periodHref(url: URL, p: HomePeriod): string; // drops the param for this_month
export function periodLabel(p: HomePeriod, today: CalendarDate): string; // presetRange(HOME_PERIOD_PRESET[p], today) + w1's quarterOf / fyOf: "This quarter (Oct–Dec)", "FY 2026-27"
```

- No FY or quarter arithmetic lives in Home. A test asserts that `periodLabel` agrees with `presetRange` for every period.
- The switcher sits in the Home header beside `HomeViewSwitch`. A change is a `replaceState` navigation (no history entry per click) and one refetch.
- Cards whose numbers follow the period say so in their header ("This quarter"); the others do not change.

- [ ] **Step 1: Write the failing tests:**
  - `readHomePeriod defaults to this month`
  - `periodHref drops the default`
  - `periodLabel uses w1's presets`
  - `homeSummaryRead keys by period`
  - e2e: `period switch refetches once and relabels the period cards`, `period renders in the server HTML`
- [ ] **Step 2–4.** **Step 5: Commit** `feat(home): one period for the Home [regen-visuals]`.

---

### Task 2: New widgets (owner default, opt-in elsewhere)

**Files:**

- `row-widgets.ts`: entries `team_follow_ups`, `hot_not_called`, `team_activity`
- `meter-widgets.ts`: `lead_load`, `pipeline`, `lead_pool`
- `components/LeaderboardCard.svelte`, `components/MarketplaceCard.svelte`
- `widget-registry.ts`, `home-layout.ts` (`HOME_BOARDS`), `view-models.ts`
- tests

**Boards and cards:**

- **Default boards** (owner decision 2026-12-17; pre-flight A B4):
  - `HOME_BOARDS.owner` lane 2 gains `pipeline` at its end, and lane 3 gains `leaderboard` at its end. Both come after the first screen; `first` is unchanged.
  - `office`, `rep` and `accounts` are unchanged.
  - Every other new widget appears only when the person adds it through Customize (Task 4) from the summary's `addable`. Go computes it only once it is in their stored layout (go-5 Global Constraints).
- **What `addable` offers by role**, as go-5 gates it:
  - a Team Lead or Sales Manager gets the team widgets, `pipeline` and `leaderboard`;
  - a sales executive gets `pipeline`, and `marketplace` when they hold `marketplace.leads.browse` (a buyer; pre-flight A N16);
  - a sales executive never gets `leaderboard`, which needs `reports.leaderboard.view` (the owner's names rule).
- **`LeaderboardCard`:** the top `HomeListRows` (2) with values, the caller's "You are #n of N", and a link to `/reports/leaderboard` (pre-flight A S16).
- **`MarketplaceCard`:** the newest 2 (masked name, city, tier, quote "Free" while complimentary), the allowance left (`ui/progress variant="meter"`), the count bought in the Home window, and a link to the marketplace.
- **Row lists** of the new widgets show at most `HomeListRows` (2) rows, Go's cap.

- [ ] **Step 1: Write the failing tests:**
  - `row configs word each new widget's rows`
  - `meters scale lead load`
  - `LeaderboardCard shows two and my rank`
  - `MarketplaceCard shows Free and the allowance`
  - `default boards keep today's cards` (non-owner boards equal the pre-w4 constant; the owner adds exactly `pipeline` and `leaderboard` after `first`)
  - e2e: `owner home shows pipeline and leaderboard below the first screen`, `default home fits whole at 1920 × 945 for every role but the owner`, `sales manager adds team follow-ups through Customize and sees it`
- [ ] **Step 2–4.** `svelte-autofixer`; styleguide entries for the two new cards (Patterns, Home cards section). **Step 5: Commit** `feat(home): new widgets, owner default and opt-in`.

---

### Task 3: Drill from every number

**Files:** `drill.ts`, `components/{RowList.svelte,MeterList.svelte,OrdersMonthCard.svelte,CollectionsCard.svelte}`; tests

**Interfaces:**

```ts
// the only Home mapper: Go's DrillDto → web-1's drillTo (pre-flight A S8); state is web-1's { pageFilters: PageFilterSnapshot }
export function homeDrill(d: DrillDto | undefined, caps: Caps): ReturnType<typeof drillTo>;
// = d ? drillTo(d.app, d.filters, d.page_state?.members ? { [peopleKeyOf(d.app)]: d.page_state.members } : {}, caps) : null
```

- `peopleKeyOf(app)` is the target list's people page key from its `list-config.ts` (w3; for leads `owner`). It is exported by web-1's `drill.ts`, beside `PENDING_FILTERS`, and is the same lookup `memberDrills` uses, so there is no third table.
- The filter names are Go's, which are w3's (`owner=none`, `temperature`, `stage`, `not_contacted_since`, `follow_up=overdue`, reminders `due=overdue`; pre-flight A S7).
- Every count and amount on every card (old and new) renders through one `DrillNumber` snippet in `Widget.svelte`: a link when `homeDrill` answers, plain text otherwise. The existing per-card "View all" links stay.

- [ ] **Step 1: Write the failing tests:**
  - `homeDrill passes Go's filters to drillTo unchanged`
  - `homeDrill puts members in page state`
  - `homeDrill returns null for a hidden app`
  - `numbers without a drill stay plain`
  - e2e: `team follow-ups drill keeps the rep in page state`, `orders this quarter drills to orders with the quarter's dates`
- [ ] **Step 2–4.** **Step 5: Commit** `feat(home): every number links to the list it counts [regen-visuals]`.

---

### Task 4: Customize (show, hide, add, reorder, reset)

**Files:**

- `api.ts`: `saveHomeLayout(kind, body)`, `resetHomeLayout(kind)`. No separate layout read: the summary carries `layout`.
- `schemas.ts`: the summary's `layout` and `addable`.
- `first-screen.ts`: `homeFirstScreen` is unchanged in reads, since the layout rides the one summary read (pre-flight A S9).
- `layout.ts`, `components/CustomizeHomeSheet.svelte`, `components/HomeScreen.svelte`
- tests

**Interfaces:**

```ts
export interface HomeLayout {
	lanes: string[][];
	hidden: string[];
	reset: boolean;
	version: number;
}
export function applyLayout(
	board: HomeBoard,
	layout: HomeLayout | undefined,
	sent: ReadonlySet<CardKey>
): HomeBoard;
// absent (operator scope, impersonation) or reset → board; else the stored order, keys neither on the board nor sent dropped,
// board cards absent from the layout appended to their own lane's end, hidden removed; `first` = firstScreenOf(result)
export function firstScreenOf(board: HomeBoard): CardKey[];
// board.world ? [world, top of lanes[0], top of lanes[1]] : the top of every non-empty lane (pre-flight A B5)
```

- **`CustomizeHomeSheet`:**
  - It is a `ui/sheet`: side end on desktop, bottom on phones. It opens from a "Customize" button in the Home header, through `LazyComponent` with `preload` on hover. The button is absent while the summary has no `layout` (operator scope, impersonation).
  - It lists one row per card of the board in lane order, then an "Add a card" list of `addable` keys not on the board.
  - Each row has a `Switch` to show / hide, plus Move up / Move down / Move to lane (`Select` of lanes 1–4).
  - "Reset to the role's board" asks through `ConfirmDialog`. Save is the primary.
  - Edits live in a `createDraft`. A 409 answer refetches the summary and keeps the draft with a `ChangedElsewhere` note.
- **After saving,** the summary refetch computes the newly added opt-in cards. A card added but not yet answered is dropped by `applyLayout` until the refetch lands, never drawn empty.

- [ ] **Step 1: Write the failing tests:**
  - `applyLayout drops unknown and appends new cards`
  - `applyLayout hides hidden cards`
  - `applyLayout ignores an absent layout`
  - `firstScreenOf matches every default board` (owner, office, rep, accounts against today's `first`)
  - `firstScreenOf on a world board is the world and lanes 0 and 1`
  - `firstScreenOf without a world is the top of each non-empty lane`
  - `CustomizeHomeSheet moves a card by keyboard`
  - `CustomizeHomeSheet offers only addable cards`
  - e2e: `customize: hide approvals, move payments to lane 1, reload keeps it`, `customised layout renders in the server HTML`, `reset restores the role's board`, `no Customize under operator scope`
- [ ] **Step 2–4.** a11y check on the open sheet. **Step 5: Commit** `feat(home): customize the Home's cards`.

---

### Task 5: Fit, a11y, live, heavy run

**Files:**

- `tests/e2e/home.spec.ts`: the fit assertions read `[data-first-screen]` from `firstScreenOf`. Every default board's whole-fit at 1920 × 945 is kept for every role but the owner.
- `tests/e2e/home-customize.spec.ts`:
  - `customised home first screen fits` at `FIT_SCREENS`, for one world board (owner) and one board without a world (rep): `expectScreenFits` over `firstScreenOf` only, since a customised board may scroll;
  - `SHORT_SCREENS` reachable;
  - phones.
- `tests/a11y/routes.spec.ts`: `/home?period=this_fy` and the Customize sheet.
- `tests/live/home-w4.live.spec.ts`: the period, layout round trip and `addable` against Go.

- [ ] **Step 1–4:** the feature's one heavy run: full e2e, `test:a11y`, `test:live`, `size:critical`, `npm run verify`.
  - Home is a key route: the Customize sheet is lazy, and the new cards add only their config to Home's chunk.
  - If people-web's `workday` card is already on `main`, this run re-checks every board's fit with it; otherwise people-web's PR does.
- [ ] **Step 5: Commit** `test(home): fit with any layout; a11y and live`.

---

## Self-review

- **Spec coverage:**
  - 4.7 period (T1);
  - the new widgets, owner default and opt-in (T2);
  - drill from every number (T3);
  - per-person show / hide / add / reorder within the role set (T4);
  - layout-agnostic fit (T5).
- **Names read in code:** `HOME_BOARDS` (`home-layout.ts:113`), `HomeBoard.{world,lanes,first}`, `visibleBoard`, `WIDGET_COMPONENTS`, `ROW_WIDGET_KEYS`, `METER_WIDGET_KEYS`, `homeSummaryRead`, `getHomeSummary`, `homeFirstScreen`, `loadFirstScreen`, `data-first-screen` (`Widget.svelte:31`), `HomeViewSwitch`.
- **Names from other plans:**
  - go-5: `period`, `drill`, `layout`, `addable`, `HomeListRows` 2, the layout routes, the w3 filter names;
  - web-1: `drillTo`, `peopleKeyOf`, `PENDING_FILTERS`;
  - w1-web: `PeriodPresetKey`, `presetRange`, `quarterOf`, `fyOf`;
  - web-2: charts.
- **Parallel:** T1 → (T2 ‖ T3) → T4 → T5.

### Pre-flight amendments (2026-12-17)

**Applied:**

- **A B4 (owner decision):** default non-owner boards are unchanged; the owner's board adds `pipeline` and `leaderboard` after its first screen; the other widgets are opt-in through `addable`. The second lander of this plan and people-web re-runs every board's fit.
- **A B5:** `firstScreenOf` per board shape, tested against all four default boards and both shapes.
- **A S8:** `homeDrill` is a thin call into `drillTo`; its state type is web-1's snapshot.
- **A S9:** the layout comes from the summary read in `homeFirstScreen`; there is no separate first-screen read and no CLS swap.
- **A S14:** `periodLabel` goes through `HOME_PERIOD_PRESET` → w1's `presetRange` / `quarterOf` / `fyOf`.
- **A S16:** the new cards show `HomeListRows` (2).
- **A N5:** `[regen-visuals]` on Tasks 1 and 3. The "baselines unchanged" claim is dropped.
- **A N16:** a buyer's rep gets `marketplace` as addable.
- **A N4:** not applied in Go, so `team_activity` keeps its calls drill (go-5's note).

**Cross-slice:** `peopleKeyOf` joins web-1 Task 4's `drill.ts` exports. web-1's plan names `drillTo` and `PENDING_FILTERS`; `peopleKeyOf` is the lookup `drillTo` already needs to turn `people` into page state.

**Countered:** none in this plan.

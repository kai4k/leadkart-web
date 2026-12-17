# People (wave P): Web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Team app becomes the employee-management app: My day (start / end the day, today's counts and report), attendance (mine, register by day and month, corrections), leave (apply with a preview, approve, balances), daily work reports (write, submit, review), monthly reviews, team today, holidays and workday settings; the Members directory gains employment fields, documents, sorts, filters and export; Home gains a "Your day" card and four Today kinds; the Tasks app gains review, recurring series and reminders; notices open the new records as page state.

**Architecture:** Six new features under `src/lib/features/` (`workday` (rules, holidays, leave types, the day clock), `attendance`, `leave`, `daily-reports`, `reviews`, `team-today`), each Gateway (`api.ts` over `lib/api/client.ts`, Zod from `src/lib/api/generated`) → Service (`*.svelte.ts`) → ViewModel (`view-models.ts`) → Component; `features/users` gains employment, documents and the directory's sorts and filters. Routes are static directories under `src/routes/(app)/team/` (no path parameter: people records open as page state through `createPaneSelection`), guarded by `nav.ts` through `guardAppRoute`. Every list is a `ListConfig` (`createListState`, w3 plan 2) in a `ListPane` or `DataTable` inside `AppFrame` + `DetailPane` + `ActionFooter`.

**Tech Stack:** SvelteKit (adapter-node BFF, SSR), Svelte 5 runes, svelte-query (one `QueryClient` per request), Zod (generated contract), bits-ui via `ui/`, `@lucide/svelte` via `#lib/icons`, svelte-i18n (`en.json`), Vitest (server + client/jsdom), Playwright (e2e on the mock server, a11y, visual, live).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-people-design.md` (Decisions 1–17, "Screens"). Go plan: `2026-12-17-people-go.md` (its routes, codes and DTOs are the contract; regenerate, never hand-write).

**Repo:** `leadkart-web`, one branch per lane in a `D:/tmp` clone (never `D:/tmp/lkgo-x`, `lkgo-b3`, `lk-b5`): `feat/people-web-core` (Tasks 1–9, 11, 13, 14), `feat/people-web-members` (Task 10), `feat/people-web-tasks` (Task 12). Read `CLAUDE.md`, `docs/svelte-canon-prompt.md` first; run the Svelte MCP `svelte-autofixer` on every component.

**Depends on:**

- Go: the matching Go tasks merged on `leadkart-go` `main` before each web task regenerates the contract (named per task).
- w3-lists-daily plan 2 (web framework) merged: `ListConfig`, `createListState`, `createListSort`, `readListSort`, `SortMenu`, `ListToolbar` props `sort`, `pageFilters`, `export`; `FilterBarFieldType` `'member'`; `createPageFilters`; `createInfiniteList`'s `invalid_cursor` restart.
- w3-lists-daily plan 6 (the Tasks app, roadmap 3.15) merged before Task 12.
- w1-registers-exports web merged before Tasks 10 (download) and 11: `api.getFile(path, type, opts) → DownloadedFile`, `createDownload()` (`start(key, fetch, fallbackName)`), `ExportAction` (props `{ access, caps, inTenantContext, files: ExportFileOption[] }`), `EXPORT_ACCESS` / `ExportKey`, `exportFile(path, format, query, signal)`, `DateRangePicker` period presets; until then no list shows an export button (none is faked).
- Program task X1 (per-path BFF body caps, streaming, typed `413 file_too_large`) on `main` before Task 10's upload: Task 10 registers its one path cap in X1's table and never touches `BODY_SIZE_LIMIT` or `src/lib/server/config.ts` limits (R-B4, controller pin).
- w1-documents Go Task 3 and this plan's Go Task 24 (the dedicated `POST /api/v1/files/employee-documents`) before Task 10's documents panel.
- w4-reports-performance web (scorecard component) only for the slot in Task 8; the slot renders nothing until it exists.

**Order and lanes:** Task 1 first. Lane core: 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 13 → 11 → 14. Lane members (after Task 1): 10. Lane tasks (after Task 1 and w3 plan 6): 12. Task 14 is the feature's one heavy run.

## Global Constraints

- **Rule 10.** No member, person or record-of-a-person id in the URL bar: every route under `src/routes/(app)/team/` is a static directory (no `[`), and `tests/unit/contract/no-person-ids-in-routes.test.ts` gains `'src/routes/(app)/team'` in `PEOPLE_AREAS` and the six new feature folders in `PEOPLE_COMPONENTS` (Task 1). Leave requests, corrections, attendance days, daily reports and reviews open as page state (`createPaneSelection(<PANE key>)`, `paneEntryState`); member filters (`member`, `manager`) are page state (`createPageFilters`, `'member'` field). URL filters only from the allowlist Task 1 extends with non-person keys: `department`, `designation`, `territory_state`, `employment_type`, `added_from`, `added_to`, `joined_on_from`, `joined_on_to`, `date`, `month`, `year`, `state`, `type`, `kind`, `active`, `box`, `date_from`, `date_to`, `from_from`, `from_to`, `sort` (R-S12: `box` for the corrections view). Search text is page state (`createListSearch`). Gateways pass member ids through the client's `RequestOptions.query`, never a `?member=` string literal (the fence's regex, N2).
- **Layers.** Gateway → Service → ViewModel → Component (`.dependency-cruiser.cjs` unchanged). Components never `fetch`; every mutation is `createResourceMutation({ fn, writes, invalidate })` (`src/lib/api/mutations.ts`), the answer is the refetch; `api.postResource` / `putResource` / `patchResource` map `204` → `null` (ADR 0074). `X-Command-Id` is the client's (existing `lib/api/client.ts`).
- **Errors.** Match the typed subclass and `code`, never the message: `self_decision`, `insufficient_balance`, `leave_overlaps`, `crosses_leave_year`, `leave_started`, `day_already_started`, `day_not_started`, `outside_correction_window`, `remind_not_allowed`, `invalid_type`, `sort_not_offered`, `report_exists`, `report_not_editable`, `counts_unavailable`, `review_exists`, `review_acknowledged`, `employee_code_taken`, `employment_not_ready`, `file_too_large`, `file_already_attached`, `too_many_documents`, `too_many_members`, plus the list codes of w3 (`invalid_sort`, `invalid_filter`, `too_many_values`, `invalid_<f>_from|_to|_range`, `invalid_cursor`). Field errors (`ValidationError.fields`) land on their fields.
- **Analytics lag.** Every read that carries activity counts may answer `counts: null` with `counts_unavailable: true` (200): the view shows "—" and one tray "Counts are catching up", never zeros; only Submit report is refused (503 `counts_unavailable`), and the draft stays (R-S8).
- **Dates.** `CalendarDate` in forms, wire `YYYY-MM-DD` via `toDateOnly` / `fromDateOnly` (`#lib/utils/date-only.ts`); times of day shown in the company zone the API answers (the BFF never converts); never `toISOString` for a date.
- **Patterns, never re-implemented.** `AppFrame` (+ `nav` / `list` / `detail` snippets), `DetailPane` for every `*Detail`, `ActionFooter` (one primary), `ListPane` + `StatusListRow` / `ListRow`, `DataTable` (`#lib/components/data/data-table/index.ts`) for the register grids, `ListToolbar` (search, Filters, Sort, export slot), `FilterBar` / `FilterChips`, `EmptyState`, `LoadingState`, `QueryState`, `StatusPill` (statuses through a keyed tone map, not `if` chains), `StatCard`, `DescriptionList`, `FormSheet` / `FormDialog` + `useForm`, `ReasonConfirmDialog` (reject, return, archive, cancel), `DatePicker`, `DateRangePicker`, `TextField` (`type="time"` for times of day), `TextareaField`, `Select`, `RadioGroup`, `Switch`, `CheckboxGroup`, `NumberInput`, `FileDropZone`, `SectionNav` (`#lib/layouts/SectionNav.svelte`), `LazyComponent` for every sheet and dialog (`preload` for the Start-day confirm and the Apply-leave sheet), `LazyPage` for page bodies.
- **Visual.** Tokens only (`bg-background`, `border-border`, `material-*`); no colour literal, no px (`check-no-px`, Stylelint), logical properties, `focus-visible:` only; readable text ≥ 12 px (`--text-meta` for secondary lines); one primary button per view; status colours fixed, counts neutral, red only for late / absent / overdue. No raw `<table> <input> <select> <textarea>`.
- **Screen fit.** No document scroll from 1280 × 768 up; `short` screens follow the shared condition; phones get the one-pane shell with the detail as a sheet; month grids scroll inside their tray horizontally only on phones (`overflow-x` on the grid's own scroller, never the page). Fit tests reuse `FIT_SCREENS` + `expectScreenFits` and `SHORT_SCREENS` + `expectScreenReachable` (`tests/e2e/helpers/screens.ts`).
- **First screen.** Each list page's universal `+page.ts` runs `loadFirstScreen(event, <feature>FirstScreen)` with the same key + read pair its queries use (`seedList`, `seedQuery`, `readUrlFilters`, `readListSort`); never a server-only load.
- **Nav.** `src/lib/config/nav.ts` is the one source: routes, access, the Team app's views, the New menu entries. Never edit `src/routes/(app)/+layout.svelte`, the hash-pinned server files, `.dependency-cruiser.cjs`, arch thresholds or `phase2-rebuild-pending.json`. New server files are `+layout.server.ts` re-exporting `guardAppRoute` (guarded, not UNGUARDED).
- **Every list:** filters, sort (its `ListSpec` options, labels in `en.json`), search where Go searches, export (Task 11), empty / loading / error states, phone layout. Each new route adds a check to `tests/a11y/routes.spec.ts`; each new shared component joins `/styleguide` in its commit (feature components do not).
- **Copy.** English only, `src/lib/i18n/locales/en.json` under `people.*`, `members.*`, `home.*`, `notifications.*`, `tasks.*`; no Hindi keys. Status words: "Present", "Late", "Half day", "Absent", "On leave", "Holiday", "Weekly off", "Not started", "Working", "Ended"; leave states "Pending", "Approved", "Rejected", "Cancelled"; report states "Draft", "Submitted", "Approved", "Returned"; review states "Draft", "Shared", "Acknowledged".
- **Tests.** Test data from the schema-driven faker (`tests/support/fake/`): override only what the test asserts. e2e fixtures through `registerMocks` (`tests/e2e/helpers/mock.ts`, validated by `assertFixtures`), fully parallel, `fixedClock` running from `FAKE_NOW` (frozen for visual). Per task: `npm run check`, targeted `vitest`, targeted Playwright; once in Task 14: `npm run verify`, full e2e, a11y, visual (Linux baselines from CI only), `test:live` on real Go.
- **Commits.** Conventional Commits, `git add <paths>`, message ends `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`, amend or push.

## Review Focus

1. **A person's id reaching the address bar** (a leave request opened from a notice, a member filter, a Back after opening a day). Test: Task 1 fence (`no-person-ids-in-routes.test.ts` over `/team` and the new features), Task 13 e2e `people-notices.spec.ts` (`page.url()` never contains the id; `sessionStorage` neither).
2. **Start day pressed twice, or on two tabs.** One request in flight per click (the mutation is pending-guarded), the second tab's press answers `day_already_started` and shows the day as started without an error toast. Test: Task 3 `DayClock: a second start on another tab shows the started day`.
3. **Approving leave that the balance no longer covers.** The detail shows Go's refusal `insufficient_balance` with the current balance re-read, never a stale number; the approve button never decides from the client's numbers. Test: Task 6 `leave-approve.spec.ts` "an approval refused for balance shows the fresh balance".
4. **A submitted report whose live counts moved.** The detail shows the frozen snapshot as "At submit" and the live counts as "Now" only when they differ; `counts_unavailable` on submit keeps the draft and says "Counts are catching up. Try again in a moment." Test: Task 7 `DailyReportDetail shows the snapshot and the live counts apart`.
5. **Members list sort + filters + page-state manager filter across Back.** The open member stays open, the sort is in the URL, the manager chip comes back, nothing personal in the URL or `sessionStorage`. Test: Task 10 `team-directory.spec.ts`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                      | Responsibility                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `src/lib/api/generated/*` (regenerated)                                                                                                                                                                                                                                                   | Contract                                                                            |
| `src/lib/features/auth/permissions.ts`, `src/lib/features/roles/permissions-catalogue.ts`                                                                                                                                                                                                 | `P.people*`, `P.identityUsersEmployment*`, `P.identityUsersExport`, catalogue words |
| `src/lib/config/nav.ts`, `src/lib/config/nav-icons.ts`                                                                                                                                                                                                                                    | Team app routes and views                                                           |
| `src/routes/(app)/team/**`                                                                                                                                                                                                                                                                | Static route directories (Task 1 lists them)                                        |
| `src/lib/features/workday/{api.ts,schemas.ts,queries.ts,view-models.ts,day-clock.svelte.ts,first-screen.ts,index.ts,lazy.ts,components/*}`                                                                                                                                                | Rules, holidays, leave types, the day clock, My day                                 |
| `src/lib/features/attendance/{api.ts,schemas.ts,queries.ts,view-models.ts,list-configs.ts,first-screen.ts,index.ts,lazy.ts,components/*}`                                                                                                                                                 | Days, corrections, register, month                                                  |
| `src/lib/features/leave/{api.ts,schemas.ts,queries.ts,view-models.ts,list-configs.ts,apply.svelte.ts,first-screen.ts,index.ts,lazy.ts,components/*}`                                                                                                                                      | Requests, balances, adjustments                                                     |
| `src/lib/features/daily-reports/{api.ts,schemas.ts,queries.ts,view-models.ts,list-configs.ts,report-draft.svelte.ts,first-screen.ts,index.ts,lazy.ts,components/*}`                                                                                                                       | Reports                                                                             |
| `src/lib/features/reviews/{api.ts,schemas.ts,queries.ts,view-models.ts,list-configs.ts,first-screen.ts,index.ts,lazy.ts,components/*}`                                                                                                                                                    | Reviews, month summary                                                              |
| `src/lib/features/team-today/{api.ts,schemas.ts,queries.ts,view-models.ts,list-config.ts,first-screen.ts,index.ts,components/*}`                                                                                                                                                          | Team today                                                                          |
| `src/lib/features/users/{api.ts,schemas.ts,queries.ts,filter-fields.ts,view-models-team.ts,view-models-employment.ts,employment.svelte.ts,documents.svelte.ts,components/{EmploymentSection,EditEmploymentSheet,EmployeeDocumentsPanel,AttachDocumentSheet}.svelte}`                      | Members directory, employment, documents                                            |
| `src/lib/features/tasks/*` (from w3 plan 6)                                                                                                                                                                                                                                               | Review, series, reminder                                                            |
| `src/lib/features/home/{row-views.ts,widget-registry.ts,home-layout.ts,components/WorkdayCard.svelte}`                                                                                                                                                                                    | Home card and Today kinds                                                           |
| `src/lib/features/notifications/categories.ts`                                                                                                                                                                                                                                            | Categories and targets                                                              |
| `src/lib/i18n/locales/en.json`                                                                                                                                                                                                                                                            | Copy                                                                                |
| `tests/unit/features/{workday,attendance,leave,daily-reports,reviews,team-today,users}/*.test.ts`, `tests/e2e/people-*.spec.ts`, `tests/e2e/team-directory.spec.ts`, `tests/a11y/routes.spec.ts`, `tests/live/people.live.spec.ts`, `tests/unit/contract/no-person-ids-in-routes.test.ts` | Tests                                                                               |

---

### Task 1: Contract, permissions, nav and the route skeleton

Needs Go Tasks 1–4 on `main` (permissions, employment, directory, people scaffold); later tasks regenerate again as their Go tasks land.

**Files:**

- Regenerate: `LEADKART_GO_DIR=<go checkout> npm run openapi:codegen -- --update`
- Modify: `src/lib/features/auth/permissions.ts`, `src/lib/features/roles/permissions-catalogue.ts`, `src/lib/config/nav.ts`, `src/lib/config/nav-icons.ts`, `src/lib/i18n/locales/en.json`, `tests/unit/contract/no-person-ids-in-routes.test.ts`, `tests/unit/config/nav.test.ts` (or the file that tests `nav.ts`: read it)
- Create: `src/routes/(app)/team/+layout.server.ts` (`export const load = guardAppRoute;`), `src/routes/(app)/team/+page.ts` (redirects 307 to the first of the caller's Team views: `teamLanding(caps)`), and `team/me/{+page.ts,+page.svelte}` with an empty body so the guard, nav and fence tests have a route. Every other static directory (`team/today`, `team/attendance/{mine,register,month,corrections}`, `team/leave/{mine,to-approve,all,balances}`, `team/daily-reports/{mine,to-review,all}`, `team/reviews/{mine,team}`, `team/holidays`, `team/settings`; each a `+page.ts` and a `+page.svelte` rendering its feature's `LazyPage` body with a `view` prop) is created by the task that builds it, on the same branch (`feat/people-web-core` merges only after Task 14, so no intermediate state ships; a link whose page is not built yet is never on `main`). Lane members branches from core after this task's commit.

**Interfaces:**

- `P` gains (exact Go names): `peopleAttendanceRecord: 'people.attendance.record'`, `peopleAttendanceReadTeam`, `peopleAttendanceReadAll`, `peopleAttendanceManage`, `peopleAttendanceManageAll: 'people.attendance.manage_all'`, `peopleAttendanceExport`, `peopleLeaveApply`, `peopleLeaveReadTeam`, `peopleLeaveReadAll`, `peopleLeaveApprove`, `peopleLeaveApproveAll: 'people.leave.approve_all'`, `peopleLeaveExport`, `peopleReportsSubmit`, `peopleReportsReadTeam`, `peopleReportsReadAll`, `peopleReportsReview`, `peopleReportsExport`, `peopleReviewsReadTeam`, `peopleReviewsReadAll`, `peopleReviewsWrite`, `peopleConfigure`, `identityUsersEmploymentView`, `identityUsersEmploymentManage`, `identityUsersExport`; the catalogue gives each a plain description (the permissions-catalogue test checks every `P` value is catalogued).
- `NAV_ROUTES` gains (section `'administration'`, context `'own'`): `teamMe` `/team/me` anyOf(`PEOPLE_ANY`), `teamToday` `/team/today` anyOf(attendance read_team, read_all), `teamAttendance` `/team/attendance` anyOf(record, read_team, read_all), hidden `teamAttendanceRegister` `/team/attendance/register` and `teamAttendanceMonth` `/team/attendance/month` anyOf(read_team, read_all), `teamLeave` `/team/leave` anyOf(apply, read_team, read_all, approve, approve_all), hidden `teamLeaveToApprove` anyOf(approve, approve_all), `teamLeaveAll` and `teamLeaveBalances` anyOf(read_team, read_all), `teamReports` `/team/daily-reports` anyOf(submit, read_team, read_all, review), hidden `teamReportsToReview` anyOf(review), `teamReportsAll` anyOf(read_team, read_all), `teamReviews` `/team/reviews` anyOf(`PEOPLE_ANY`), hidden `teamReviewsTeam` anyOf(reviews read_team, read_all, write), `teamHolidays` `/team/holidays` anyOf(`PEOPLE_ANY`), `teamSettings` `/team/settings` anyOf(configure). `PEOPLE_ANY` = every `P.people*` value. `routeForPath` picks the longest href prefix, so a hidden view entry guards its view and the area entry guards the rest.
- The Team app (`APPS` entry `team`): `routes: ['teamMe', 'teamToday', 'teamAttendance', 'teamLeave', 'teamReports', 'teamReviews', 'team', 'roles', 'teamHolidays', 'teamSettings', 'teamImport', 'roleNew', <the hidden view keys>]`; label of `team` (the Members route) becomes "Members" (the app stays "Team"); `phonePriority` 50 unchanged; `create` gains "Apply for leave" (`/team/leave/mine?apply=1`, anyOf(apply)). The app is now visible to every member who holds a people permission (every role holds record / apply / submit), so the dock shows Team for everyone in a company.
- Area views (one helper, `src/lib/config/nav.ts`): `export const TEAM_AREA_VIEWS: Record<'attendance' | 'leave' | 'reports' | 'reviews', readonly NavRouteKey[]>` and `export function teamAreaViews(area, caps, inTenantContext = false)` = `visibleViews(TEAM_AREA_VIEWS[area], caps, inTenantContext)` including hidden view keys (a variant `visibleViews` call that admits `hidden` entries: add `{ includeHidden: true }` as an option, used only here; hidden means "not in the app nav", which these are). Each area's routes for the views that have no hidden entry (`mine`, `corrections`) are plain `href`s under the area entry: add them as hidden keys too (`teamAttendanceMine`, `teamAttendanceCorrections`, `teamLeaveMine`, `teamReportsMine`, `teamReviewsMine`) with the area's access, so every view has one entry and one label.
- `teamLanding(caps)`: the first of `teamMe`, `teamToday`, `team`, `roles` the caller may open.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/unit/config/nav.test.ts (or the existing nav test file)
it('the Team app lists its areas in order for a sales executive', ...) // appViews('team', caps(record, apply, submit)) → My day, Attendance, Leave, Daily reports, Reviews, Holidays (no Team today, Members, Roles, Settings)
it('the Team app lists every area for an HR manager', ...)
it('a hidden view entry guards its view', ...) // routeForPath('/team/attendance/register') → teamAttendanceRegister; '/team/attendance/mine' → teamAttendanceMine
it('teamAreaViews names the views a caller may open', ...) // attendance for a team lead → Mine, Register, Month, Corrections
it('teamLanding sends a rep to My day and an operator-only member to Members', ...)
it('an HR manager reaches To approve through the company tier alone', ...) // caps(approve_all) without approve → teamLeaveToApprove allowed
// tests/unit/contract/no-person-ids-in-routes.test.ts: PEOPLE_AREAS and PEOPLE_COMPONENTS extended; its existing cases cover them
// permissions catalogue test (existing) covers the new P values
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/config tests/unit/contract/no-person-ids-in-routes.test.ts` → FAIL.
- [ ] **Step 3: Implement.** Icons for the new routes in `nav-icons.ts` from `#lib/icons` (add re-exports there: `CalendarCheck`, `CalendarDays`, `ClipboardCheck`, `NotebookPen`, `Star`, `Sun`, `Settings2` if missing).
- [ ] **Step 4: Run** the tests, `npm run check`, `npx playwright test tests/e2e/dock*.spec.ts tests/e2e/route-guard*.spec.ts` (whatever exists for the dock and guards: read `tests/e2e`) → PASS; a11y check `team/me` added in Task 3.
- [ ] **Step 5: Commit** `feat(team): people permissions, the Team app's areas and the /team routes`.

---

### Task 2: Workday rules, holidays and leave types (Settings and Holidays pages)

Go Tasks 4, 5, 9.

**Files:**

- Create: `src/lib/features/workday/{api.ts,schemas.ts,queries.ts,view-models.ts,list-configs.ts,first-screen.ts,index.ts,lazy.ts}`, `components/{WorkdaySettingsPage.svelte,WorkdayRulesForm.svelte,LeaveTypesPanel.svelte,LeaveTypeSheet.svelte,HolidaysPage.svelte,HolidayDetail.svelte,HolidaySheet.svelte}`; `src/routes/(app)/team/settings/{+page.ts,+page.svelte}`, `src/routes/(app)/team/holidays/{+page.ts,+page.svelte}`; tests `tests/unit/features/workday/{api,view-models,list-configs}.test.ts`, `tests/e2e/people-settings.spec.ts`, `tests/e2e/people-holidays.spec.ts`
- Modify: `tests/a11y/routes.spec.ts`, `en.json`

**Interfaces:**

- Gateway: `getPolicy()`, `patchPolicy(changes)`; `listHolidays(params)`, `createHoliday(body)`, `patchHoliday(id, body)`, `deactivateHoliday(id, reason)`, `reactivateHoliday(id)`; `listLeaveTypes(params)`, `createLeaveType(body)`, `patchLeaveType(id, body)`, `deactivateLeaveType(id, reason)`, `reactivateLeaveType(id)` (paths exactly as the regenerated contract names them; parse with the generated Zod).
- View models: `policyForm(dto)` → minutes shown as `HH:MM` times, weekdays as a `CheckboxGroup`, Saturday weeks as "1st … 5th Saturday" checkboxes, report mode `RadioGroup` (Off, Optional, Required) and due time, leave-year start month `Select`; `holidayRow(dto)` (`StatusListRow`: date, name, kind pill "Public" / "Optional", inactive dimmed); `leaveTypeRow(dto)` (code, name, paid, yearly quota in days with halves "12½", carry cap, half day allowed).
- Holidays list config: URL `year` (the calendar year: a holiday is a date, not a leave-year fact; default the current calendar year, R-S6), `kind`, `active`; sort `date:asc` (default), `date:desc` (Go T5's `ListSpec`); no search (Go has none); `ListPane` with the year as a `Select` in the toolbar; detail pane with edit (configure) and Deactivate (`ReasonConfirmDialog`) / Reactivate. Phone: one pane, detail as sheet.
- Settings page: `AppFrame` two panes: "Workday rules" form (one primary "Save rules", `version` conflict → `ChangedElsewhere`) and "Leave types" (`ListPane` + `LeaveTypeSheet`); both `people.configure`.

- [ ] **Step 1: Write the failing tests**

```ts
it('policyForm shows minutes as times and back', ...) // 570 → "09:30"; "20:00" → 1200
it('policyForm refuses a week without working days before sending', ...)
it('holidayRow marks an optional holiday and an inactive one', ...)
it('leaveTypeRow shows half days as days', ...) // 25 → "12½"
// e2e people-settings.spec.ts: save rules → PATCH body has the changed keys only; 409 version → ChangedElsewhere; a leave type created appears in the panel
// e2e people-holidays.spec.ts: year filter in the URL; add holiday (configure) → list re-read; a rep sees no Add and no Deactivate; phone opens detail as a sheet
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS); a11y checks `team/settings`, `team/holidays`.
- [ ] **Step 5: Commit** `feat(team): workday rules, leave types and the holiday calendar`.

---

### Task 3: My day and the day clock

Go Tasks 6, 8 (attendance today, start, end, sign-ins), 11 (own balances), 15 (`daily-reports/today`) when merged; the report card appears in Task 7.

**Files:**

- Create: `src/lib/features/workday/day-clock.svelte.ts`, `components/{DayClock.svelte,MyDayPage.svelte,TodayCountsCard.svelte,SignInsCard.svelte,UpcomingHolidaysCard.svelte,EndDayDialog.svelte}`; `src/lib/features/daily-reports/{api.ts,schemas.ts,queries.ts,index.ts}` with `getToday()` only (Task 7 adds the rest); `src/routes/(app)/team/me/{+page.ts,+page.svelte}` (replacing Task 1's empty body); tests `tests/unit/features/workday/day-clock.test.ts`, `tests/e2e/people-my-day.spec.ts`
- Modify: `src/lib/features/workday/{api.ts,schemas.ts,queries.ts,view-models.ts,first-screen.ts,index.ts}`, `tests/a11y/routes.spec.ts`, `en.json`

**Interfaces:**

- Gateway: `getAttendanceToday()`, `startDay({ note? })`, `endDay({ note? })` (both answer 200 with the today read, N12: the mutation's answer is the refetch), `listSignIns({ cursor })`. The day's counts come from one gateway, `getToday()` in `src/lib/features/daily-reports/api.ts`, created in this task (schema + query key `dailyReports.today` there) and exported through `daily-reports/index.ts`; My day imports it, Task 7 extends the same file (R-S30, never a second `getDailyReportToday`). Go answers counts in every report mode (report `null` when the mode is `off`).
- `createDayClock(): DayClock` (`day-clock.svelte.ts`; getters over local `$state`, no class): `state: 'not_started' | 'working' | 'ended' | 'off'` (`off` = holiday or weekly off: "Today is a holiday: Diwali" / "Weekly off", the start button still offered as "Start anyway"), `startedAt`, `endedAt`, `workedLabel` (from `worked_minutes`, or live from `startedAt` while working: a `$derived` over a one-minute tick, ticking only while visible), `late` / `lateLabel` ("Late by 12 min"), `start(note?)`, `end(note?)` (each a `createResourceMutation` writing `attendance.today`, invalidating `attendance.days` and `home.summary`), `pending`. `day_already_started` / `day_not_started` answers refetch and settle silently (Review Focus 2).
- `DayClock.svelte` (props `{ clock: DayClock; size: 'card' | 'page' }`): the time, the state line, one primary button ("Start day" / "End day"), End opens `EndDayDialog` (an optional note, "End day" primary). Used by My day (Task 3) and the Home card (Task 4): two uses in one feature, exported from `workday/index.ts`.
- My day page: `PageHeader` "My day" + the Team app `SectionNav`; a `WidgetGrid` of cards: Day clock, Today's counts (calls, connected, follow-ups due / done, quotations, orders, collected, tasks done; each count links to its owner's list filtered to me and today where that list has the filter (w3 plan 4 links; a count without a list is plain)), Daily report (Task 7 fills it), Leave balance (Task 6 fills it), Upcoming holidays (next three), Recent sign-ins (last five, "Signed in at 09:12 from a new session"). Empty widget = token card with a `display-2` em-dash; `counts: null` + `counts_unavailable: true` shows "—" per count and the tray "Counts are catching up" (R-S8), never zeros and never a failed card. Follow-up counts carry Go's labels: "Due", "On time", "Late", "Missed (closed)", "Open overdue now" (N3).

- [ ] **Step 1: Write the failing tests**

```ts
it('createDayClock reads the state and the worked time', ...)
it('createDayClock ticks the worked time only while working', ...) // fake timers; ended → no tick
it('DayClock: a second start on another tab shows the started day', ...) // start answers 409 day_already_started → refetch, state working, no error toast
it('DayClock names a late start', ...)
it('the holiday day offers Start anyway', ...)
it('today counts unavailable show dashes and the tray, not zeros', ...) // getToday → { counts: null, counts_unavailable: true }
it('report mode off still shows the counts and hides the report card', ...)
// e2e people-my-day.spec.ts: start → PATCH-free POST with X-Command-Id, the card shows Working; end with a note; FIT_SCREENS fit; phone layout; counts link to the calls list filtered to today (when w3 plan 4 is on main, else no link)
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS); a11y check `team/me`.
- [ ] **Step 5: Commit** `feat(team): my day with the day clock, today's counts and sign-ins`.

---

### Task 4: Home: "Your day" card and the people Today kinds

Go Task 22.

**Files:**

- Create: `src/lib/features/home/components/WorkdayCard.svelte`, `tests/unit/features/home/workday-card.test.ts`
- Modify: `src/lib/features/home/{widget-registry.ts,home-layout.ts,row-views.ts,schemas.ts}`, `en.json`, `tests/e2e/home*.spec.ts` (the role boards that gain the card: read them), `tests/a11y/routes.spec.ts` (the existing Home checks cover it)

**Interfaces:**

- `WIDGET_COMPONENTS.workday = WorkdayCard` (Go's widget key `workday`); the card renders `DayClock` (`size="card"`) fed by `createDayClock()` seeded from the summary's `workday` data (no second read on first paint; the clock's own query takes over), the report state line ("Report: Draft" / "Submitted" / "Not started"; "Due at 20:00" when required) and a link "Open my day".
- Placement (owner, 2026-12-17): on every role's default board the card is in the first screen's first lane after the world (`home-layout.ts`). Each default board except the owner's still fits whole at 1920 × 945, and every board's first screen (world + key cards) still fits at every `FIT_SCREENS` size (CLAUDE.md Home exception): where a default board no longer fits, the card replaces that board's lowest-priority first-screen card (moved after the first screen, named in the test), never squeezes, never scrolls inside. The owner's board places it in the first screen too; its Top products and Recent activity stay after the first screen. A person's own customised Home may scroll (no fit test). Whichever of this plan's Home task and w4-reports-performance web-4 (Home widgets, Task 5) lands second re-runs every Home board's fit (`FIT_SCREENS` first screens, 1920 × 945 whole-fit for every default board but the owner's) in its PR with both cards present (consolidation item 7; web-4 states the same). The card shows only the caller's own day and counts; it never shows a leaderboard or another member's numbers (leaderboard names and sales stay manager-only, owner 2026-12-17).
- Shared files with w4 web (`widget-registry.ts`, `home-layout.ts`, `row-views.ts`, `schemas.ts`): append-only edits; whichever lane lands second re-runs the Home fit specs (N7).
- Today kinds: `TODAY_APP` gains `leave_requests_to_decide: 'team'`, `attendance_corrections_to_decide: 'team'`, `daily_reports_to_review: 'team'`, `tasks_to_review: 'tasks'`; `TODAY_TO` gains the matching `HomeLinkKey`s (`leaveToApprove` → `/team/leave/to-approve`, `correctionsToDecide` → `/team/attendance/corrections`, `reportsToReview` → `/team/daily-reports/to-review`, `tasksToReview` → the Tasks app's `to-review` view from w3 plan 6 + Task 12; Go counts it with `tasksquery.CountToReviewQuery`, R-S19); copy in `home.today.line.*` per kind. The card's counts follow the analytics-lag rule (Global Constraints).

- [ ] **Step 1: Write the failing tests**

```ts
it('the workday card starts the day from Home', ...)
it('a Today line for leave to decide opens the to-approve view', ...)
it('a Today kind this build has no words for is still dropped', ...) // existing rule kept
// e2e: every role's default board (rep, team lead, sales manager, HR manager) passes expectScreenFits at FIT_SCREENS and fits whole at 1920 × 945 with the card; the owner's first screen fits with the card and the rest scrolls at FHD; a customised board is not fit-tested; the card shows no other member's numbers
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS) including the Home fit specs.
- [ ] **Step 5: Commit** `feat(home): your day card and the people decisions on Today`.

---

### Task 5: Attendance: mine, corrections, register and month

Go Tasks 6, 7, 12.

**Files:**

- Create: `src/lib/features/attendance/{api.ts,schemas.ts,queries.ts,view-models.ts,list-configs.ts,first-screen.ts,index.ts,lazy.ts}`, `components/{AttendanceApp.svelte,AttendanceDayDetail.svelte,CorrectionDetail.svelte,RequestCorrectionSheet.svelte,MarkAttendanceSheet.svelte,RegisterTable.svelte,MonthGrid.svelte,MonthLegend.svelte}`; routes `src/routes/(app)/team/attendance/{+page.ts,mine,register,month,corrections}/{+page.ts,+page.svelte}` (`attendance/+page.ts` redirects to the caller's first area view); tests `tests/unit/features/attendance/*.test.ts`, `tests/e2e/people-attendance.spec.ts`, `tests/e2e/people-corrections.spec.ts`
- Modify: `tests/a11y/routes.spec.ts`, `en.json`

**Interfaces:**

- Gateway: `listDays(params)`, `getDay(id)`, `listCorrections(params)`, `getCorrection(id)`, `requestCorrection(body)` (own: `{date, start_at?, end_at?, reason}`), `markAttendance(body)` (another member: `{member, date, start_at?, end_at?, reason}`), `approveCorrection(id)`, `rejectCorrection(id, reason)`, `cancelCorrection(id)`, `getRegister(params)`, `getRegisterMonth(params)` (also the own scope + `summary`, R-B6). `listDays` takes `date_from` / `date_to` (R-S4); member ids go through `RequestOptions.query` (N2).
- `ATTENDANCE_STATUS` keyed config (status → `StatusPill` tone, label, month-grid letter): present P (positive), late L (warning), half_day H (warning), absent A (danger), on_leave OL (info), holiday HO (neutral), weekly_off WO (neutral), not_started — (neutral), future · (muted).
- `AttendanceApp.svelte` (prop `view: 'mine' | 'register' | 'month' | 'corrections'`): `AppFrame` with the Team app `SectionNav` in `nav`, the area views (`teamAreaViews('attendance', caps)`) as a `SectionNav` in the list pane head, and per view:
  - **mine** (R-B6): one read, `getRegisterMonth({ month, box: 'mine' })` (Go answers the caller's own row only, ≤ 31 `days`, no paging, for a rep and a team reader alike; no member id is sent). The list is that row's `days` (every date of the month to today: present, late, half day, absent, on leave, holiday, weekly off, all from Go's `StatusOf`; absent and leave days have no `attendance_days` row, so `listDays` cannot answer this view). URL `month` (default this month), `status` (multi) filtered client-side over the one month (no second read), sort `date:desc` (default), `date:asc` client-side over the same ≤ 31 entries (a closed set: no cursor, no `ListSpec`); row = date, status pill, start–end, worked. The `StatCard` strip (present, late, half days, absent, leave days, holidays) reads the answer's `summary`. Detail = `AttendanceDayDetail`: the day row through `listDays({ date_from: date, date_to: date })` / `getDay(id)` when one exists (`GET /attendance/days` stays for the day detail), its corrections, and "Request a correction" (`RequestCorrectionSheet`) when the day is inside Go's correction window; a day without a row (absent) offers the correction too.
  - **register** (day): `DataTable` (`RegisterTable`): member (name, designation), status pill, start, end, late, worked, report state; URL `date` (default today), `status` (multi), `department`, `designation`; page-state `manager` (`'member'` field) and search; sort `name:asc` (default), `started:asc`, `worked:desc`, `status:asc`; summary `StatCard`s (working, not started, on leave, late, absent). Row opens the member's day as page state (`ATTENDANCE_DAY_PANE`); "Mark attendance" (`people.attendance.manage` or `manage_all`; Go decides reach per member) opens `MarkAttendanceSheet` prefilled with the member and date.
  - **month**: `MonthGrid` (`DataTable` with a sticky first column and one narrow column per day; a cell is the status letter with an `aria-label` "18 Dec: Late by 12 min"; `MonthLegend` below; totals columns present, late, half days, absent, leave days); URL `month`, `department`, `designation`; page-state `manager`, search; sort `name:asc`, `present:desc`, `late:desc`, `absent:desc`, `leave:desc`. On phones the grid scrolls inside its tray (Global Constraints).
  - **corrections**: `ListPane` with boxes as a filter chip set "To decide" / "Mine" / "All" (URL `box`, allowlisted in Task 1, R-S12), `state` (multi), `date_from` / `date_to` (R-S4); page-state `member`; sort `requested:desc` (default), `date:desc` (Go T7's `ListSpec`; each walks an index, R-S5); detail `CorrectionDetail` with Approve (primary) / Reject (`ReasonConfirmDialog`) for a decider (`people.attendance.manage` over their line, or `manage_all` company-wide: an HR Manager decides for every member they outrank, owner ruling 2026-12-17; the "To decide" chip shows for either, and Go's 404 for a member out of reach closes the pane), Cancel for the requester; `self_decision` never offered (Go's answer also mapped).
- Pane keys: `ATTENDANCE_DAY_PANE = 'attendance-day'`, `CORRECTION_PANE = 'attendance-correction'`.

- [ ] **Step 1: Write the failing tests**

```ts
it('ATTENDANCE_STATUS has a tone, a label and a letter for every Go status', ...) // Record<KnownStatus, …> from the generated enum
it('register list config offers the ListSpec sorts in order', ...)
it('MonthGrid labels each cell for a screen reader', ...)
it('RequestCorrectionSheet refuses an end before the start', ...)
it('a correction outside the window shows Go\'s outside_correction_window on the date field', ...)
it('mine shows absent, holiday and leave days from the month read and filters status without a second read', ...) // getRegisterMonth own row; status=absent in the URL → one request
it('mine fills the StatCard strip from the month summary', ...)
// e2e people-attendance.spec.ts: rep sees Mine and Corrections only; Mine lists an absent day and a holiday (no attendance_days row); team lead's register filters by status (URL) and manager (page state, not in URL); month grid fits at 1280 × 768 and scrolls inside its tray on a phone; Back restores the open day
// e2e people-corrections.spec.ts: request → manager approves → the day shows source "Correction"; reject needs a reason; self approve is never offered; an HR manager sees a rep of another department in To decide and approves; the HR manager's own correction offers no decision
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS); a11y checks for the four views.
- [ ] **Step 5: Commit** `feat(team): attendance views, corrections and the register by day and month`.

---

### Task 6: Leave: apply, decide, mine, all and balances

Go Tasks 9, 10, 11.

**Files:**

- Create: `src/lib/features/leave/{api.ts,schemas.ts,queries.ts,view-models.ts,list-configs.ts,apply.svelte.ts,first-screen.ts,index.ts,lazy.ts}`, `components/{LeaveApp.svelte,LeaveRequestDetail.svelte,ApplyLeaveSheet.svelte,LeavePreview.svelte,BalancesStrip.svelte,BalancesTable.svelte,AdjustBalanceSheet.svelte,TeamOverlap.svelte}`; routes `src/routes/(app)/team/leave/{+page.ts,mine,to-approve,all,balances}/{+page.ts,+page.svelte}`; tests `tests/unit/features/leave/*.test.ts`, `tests/e2e/people-leave.spec.ts`, `tests/e2e/leave-approve.spec.ts`
- Modify: `src/lib/features/workday/components/MyDayPage.svelte` (Leave balance card → `BalancesStrip`), `tests/a11y/routes.spec.ts`, `en.json`

**Interfaces:**

- Gateway: `listRequests(params)`, `getRequest(id)` (with `overlapping` team leave), `applyLeave(body)`, `approveLeave(id)`, `rejectLeave(id, reason)`, `cancelLeave(id, reason?)`, `previewLeave(params)` (`GET /people/leave/previews`), `getBalances({ member?, year })`, `getBalancesRegister(params)`, `adjustBalance(body)`.
- `createLeaveApply(): LeaveApply` (`apply.svelte.ts`): form state over `useForm` (type, from, to as `CalendarDate`, from half "Full day" / "Second half", to half "Full day" / "First half", reason), a debounced preview query (`previewLeave`, 300 ms, keyed by the inputs) answering counted days, the days that do not count (holidays, weekly offs, named), the balance after, and Go's refusals shown before submit (`insufficient_balance`, `leave_overlaps`, `crosses_leave_year`, `half_day_not_allowed`) as field errors; submit = `createResourceMutation` writing `leave.requests`, invalidating `leave.balances`, `attendance.*`.
- `ApplyLeaveSheet` (`FormSheet`, `LazyComponent` with `preload` from the "Apply for leave" button and the New menu entry `?apply=1`, which the page reads once and drops from the URL with a replace navigation): fields, `LeavePreview` under them, one primary "Apply".
- `LeaveApp.svelte` (prop `view`): area `SectionNav`; **mine**: `BalancesStrip` (`StatCard` per type: available / granted) + `ListPane` (URL `state`, `type`, `from_from` / `from_to`; sort `from:desc` (default), `applied:desc`); **to-approve**: `ListPane` (URL `type`, `from_from` / `from_to`; page-state `member`; sort `applied:asc` (oldest first), `from:asc`; the view always sends `sort` (`applied:asc` when the URL has none), since the route's one default is `from:desc`); **all**: same plus `state`, `department`; sort `from:desc`, `applied:desc`. Go has one `ListSpec` for `GET /people/leave/requests` (R-S3): `from:desc` (default), `from:asc`, `applied:desc`, `applied:asc`; each view's list config offers a subset in that order (`ListConfig.sorts` narrows; never a key Go does not declare); **balances**: `BalancesTable` (`DataTable`: member, department, one column group per type with available and taken; URL `year`, `type`, `department`; page-state search; sort `name:asc`, `available:desc`); "Adjust" (configure) opens `AdjustBalanceSheet` (type, ± days in halves, reason).
- `LeaveRequestDetail` (`DetailPane`): member, type, dates with halves, counted days, reason, state history; for a decider (`people.leave.approve` over their line, or `approve_all` company-wide: an HR Manager decides for every member they outrank, owner ruling 2026-12-17; the detail never decides reach itself, Go's 404 / 403 do) `TeamOverlap` ("Also away: Ravi (18–19 Dec)") and Approve (primary) / Reject (`ReasonConfirmDialog`); for the requester Cancel (pending, or approved and not started); a refused approval re-reads the balance and shows it (Review Focus 3).
- Pane key `LEAVE_REQUEST_PANE = 'leave-request'`.

- [ ] **Step 1: Write the failing tests**

```ts
it('createLeaveApply previews after the inputs settle and shows the days that do not count', ...)
it('createLeaveApply maps insufficient_balance to the type field', ...)
it('a second-half start and a first-half end count as halves', ...) // preview answer drives the label "1½ days"
it('the New menu apply link opens the sheet once and leaves a clean URL', ...)
it('LeaveRequestDetail offers no decision to its own requester', ...)
it('createLeaveApply maps leave_overlaps to the from field', ...)
it('the to-approve view sends sort=applied:asc when the URL has no sort', ...)
it('each leave view offers only sorts from the one Go ListSpec', ...)
// e2e people-leave.spec.ts: apply across a holiday → preview names it; pending request in Mine; cancel needs no reason when pending; balances strip updates after approval (refetch)
// e2e leave-approve.spec.ts: "an approval refused for balance shows the fresh balance"; reject needs a reason; an HR manager approves leave for a rep outside their line (company tier); the HR manager's own request offers no Approve; overlap list shows team members away; phone detail as sheet
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS); a11y checks for the four views and the open apply sheet.
- [ ] **Step 5: Commit** `feat(team): leave: apply with a preview, decide, balances and adjustments`.

---

### Task 7: Daily work reports

Go Tasks 13–15.

**Files:**

- Create: `src/lib/features/daily-reports/{view-models.ts,list-configs.ts,report-draft.svelte.ts,first-screen.ts,lazy.ts}`, `components/{DailyReportsApp.svelte,DailyReportDetail.svelte,TodayReportCard.svelte,ReportEditor.svelte,CountsTable.svelte}`; routes `src/routes/(app)/team/daily-reports/{+page.ts,mine,to-review,all}/{+page.ts,+page.svelte}`; tests `tests/unit/features/daily-reports/*.test.ts`, `tests/e2e/people-daily-reports.spec.ts`
- Modify: `src/lib/features/daily-reports/{api.ts,schemas.ts,queries.ts,index.ts}` (Task 3 created them with `getToday()`), `src/lib/features/workday/components/MyDayPage.svelte` (Daily report card → `TodayReportCard`), `tests/a11y/routes.spec.ts`, `en.json`

**Interfaces:**

- Gateway (extends Task 3's file; `getToday()` stays the one today read, R-S30): `createReport({date, notes, plan})`, `patchReport(id, body)`, `submitReport(id)`, `approveReport(id, comment?)`, `returnReport(id, comment)`, `listReports(params)`, `getReport(id)`.
- `createReportDraft(report)` (`report-draft.svelte.ts`, over `createDraft`: edits survive a refetch): notes (≤ 4000) and plan (≤ 2000) with counters; "Save draft" and "Submit" (primary); a returned report shows the reviewer's comment in a `ui/alert` `variant="tray"` above the editor.
- `CountsTable` (props `{ snapshot?: Counts; live?: Counts | null }`): the counts with labels; `live: null` (Go's `counts_unavailable`, R-S8) shows the snapshot alone with the tray "Counts are catching up"; follow-up rows labelled "Due", "On time", "Late", "Missed (closed)", "Open overdue now" (N3); with both, two columns "At submit" and "Now", the second only when any value differs (Review Focus 4); each count links like My day's.
- `TodayReportCard` on My day: mode `off` → hidden; no report yet → "Write today's report" (creates the draft on first save); draft → editor; submitted → state and "View"; `required` → "Due at 20:00".
- `DailyReportsApp.svelte` (prop `view`): **mine**: `ListPane` (URL `state`, `date_from` / `date_to`; sort `date:desc` (default), `date:asc`); **to-review**: `ListPane` (URL `date_from` / `date_to`, `department`; page-state `member`; sort `submitted:desc`, `date:desc`); **all**: plus `state`; detail `DailyReportDetail`: notes, plan, `CountsTable`, review history (`ui/timeline`), Approve (primary, optional comment) / Return (`ReasonConfirmDialog` with the comment required, 1–1000).
- Pane key `DAILY_REPORT_PANE = 'daily-report'`.

- [ ] **Step 1: Write the failing tests**

```ts
it('DailyReportDetail shows the snapshot and the live counts apart', ...)
it('createReportDraft keeps typed notes across a refetch', ...)
it('submit answered counts_unavailable keeps the draft and says why', ...)
it('a report read with counts_unavailable shows the snapshot alone and the tray', ...) // GET /{id} → counts: null
it('a returned report shows the comment and reopens the editor', ...)
// e2e people-daily-reports.spec.ts: write → save → submit from My day; manager returns with a comment; rep resubmits; manager approves; to-review list sorts by submitted; phone editor fits
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS); a11y checks for the three views.
- [ ] **Step 5: Commit** `feat(team): daily work reports from the day's counts`.

---

### Task 8: Monthly reviews

Go Task 16.

**Files:**

- Create: `src/lib/features/reviews/{api.ts,schemas.ts,queries.ts,view-models.ts,list-configs.ts,first-screen.ts,index.ts,lazy.ts}`, `components/{ReviewsApp.svelte,ReviewDetail.svelte,ReviewSheet.svelte,MonthSummary.svelte,ScorecardSlot.svelte}`; routes `src/routes/(app)/team/reviews/{+page.ts,mine,team}/{+page.ts,+page.svelte}`; tests `tests/unit/features/reviews/*.test.ts`, `tests/e2e/people-reviews.spec.ts`
- Modify: `tests/a11y/routes.spec.ts`, `en.json`

**Interfaces:**

- Gateway: `listReviews(params)`, `getReview(id)`, `createReview(body)`, `patchReview(id, body)`, `shareReview(id)`, `acknowledgeReview(id, comment?)`, `getBoard(params)`, `getMonthSummary({ member, month })` (the member id goes in the BFF call, never the URL bar, through `RequestOptions.query`, N2; Go answers the member themself or a reviews reader in scope, else 404 `member_not_found`, R-S9).
- **team** view: the board (`ListPane`: one row per member in reach with the month's review state or "Not written"; URL `month` (default last month), `state`, `department`; page-state search; sort `name:asc`, `state:asc`); detail = `MonthSummary` (`StatCard`s: present, late, absent, leave days; calls, orders, collected; reports submitted / returned / missing) (`activity: null` with `counts_unavailable: true` → the activity cards show "—" and the tray "Counts are catching up", R-S8; a 404 `member_not_found` closes the pane and toasts "This member is no longer in your team", never a broken pane) + `ScorecardSlot` (renders w4's member scorecard component for the month when it exists on `main`, else nothing) + the review (`ReviewDetail`) or "Write review" (primary) opening `ReviewSheet` (rating 1–5 `RadioGroup` with words "Needs support" … "Outstanding", strengths, improvements, goals, manager note marked "Only managers see this"); Share (primary once saved) / Edit.
- **mine** view: `ListPane` of shared and acknowledged reviews (sort `period:desc`); detail without the manager note; "Acknowledge" (primary, optional comment) until acknowledged.
- Pane key `REVIEW_PANE = 'performance-review'`; the board opens a member as `REVIEW_MEMBER_PANE = 'review-member'`.

- [ ] **Step 1: Write the failing tests**

```ts
it('the manager note never renders in the mine view', ...)
it('a shared review edited later shows Amended', ...)
it('ScorecardSlot renders nothing until the scorecard exists', ...)
it('MonthSummary shows dashes when activity is unavailable', ...)
it('a month summary answered 404 member_not_found closes the member pane', ...)
// e2e people-reviews.spec.ts: team lead writes, shares; rep acknowledges with a comment; review_acknowledged blocks edit; no export button on reviews
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS); a11y checks for both views.
- [ ] **Step 5: Commit** `feat(team): monthly reviews beside the month summary`.

---

### Task 9: Team today

Go Task 20.

**Files:**

- Create: `src/lib/features/team-today/{api.ts,schemas.ts,queries.ts,view-models.ts,list-config.ts,first-screen.ts,index.ts}`, `components/{TeamTodayApp.svelte,TeamTodayTable.svelte,MemberTodayDetail.svelte}`; route `src/routes/(app)/team/today/{+page.ts,+page.svelte}`; tests `tests/unit/features/team-today/*.test.ts`, `tests/e2e/people-team-today.spec.ts`
- Modify: `tests/a11y/routes.spec.ts`, `en.json`

**Interfaces:**

- Gateway: `getTeamToday(params)` (Go gates it `RequireAnyPermission(people.attendance.read_team, read_all)`: a rep gets 403, matching the nav guard, R-S7; the people analytics totals come from one Go read, `MemberRangeTotalsHandler`, R-S14).
- Page: summary `StatCard`s (working, not started, on leave, late, absent; to decide: leave, corrections, reports, tasks to review, each linking to its view) over `TeamTodayTable` (`DataTable`: member, status pill, start, worked, report state, calls, overdue follow-ups (red when > 0), tasks open / overdue / in review); URL `date` (default today, a `DatePicker`), `status` (multi), `department`; page-state search; sort `name:asc` (default), `started:asc`, `calls:desc`, `overdue:desc`. A row opens `MemberTodayDetail` as page state (`TEAM_TODAY_PANE = 'team-today-member'`): the member's day (`AttendanceDayDetail` content reused from `features/attendance` through its index), today's `CountsTable` (from `features/daily-reports`), open tasks count as plain text, no link (R-S15: no shared way yet to open another app with page-state filters, and rule 10 forbids `?assignee=`; the link comes with a w3 plan 2 `gotoWithPageFilters(listKey, values)` piece, not here), "Open report" when submitted. `counts_unavailable: true` → the count columns show "—" with a tray "Counts are catching up".

- [ ] **Step 1: Write the failing tests**

```ts
it('team today sorts by overdue and keeps the open member across a re-sort', ...)
it('a rep without the team tier never reaches the page', ...) // guard; a 403 surfaces as `AuthError` (status 403, `src/lib/api/errors.ts`; no own-row fallback)
it('the member detail shows the open-task count without a link', ...)
it('counts unavailable shows dashes, not zeros', ...)
// e2e people-team-today.spec.ts: fits at FIT_SCREENS; phone shows rows as cards with the detail as a sheet; status filter in the URL, search not
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS); a11y check `team/today`.
- [ ] **Step 5: Commit** `feat(team): team today`.

---

### Task 10: Members: directory sorts and filters, employment and documents

Go Tasks 2, 3, 24.

**Files:**

- Modify: `src/lib/features/users/{api.ts,schemas.ts,queries.ts,filter-fields.ts,view-models-team.ts,first-screen.ts,index.ts,lazy.ts}`, `components/{TeamApp.svelte,MemberDetail.svelte}`, `tests/unit/contract/no-person-ids-in-routes.test.ts` (allowlist: Task 1 already added the keys), `en.json`
- Create: `src/lib/features/users/{view-models-employment.ts,employment.svelte.ts,documents.svelte.ts}`, `components/{EmploymentSection.svelte,EditEmploymentSheet.svelte,EmployeeDocumentsPanel.svelte,AttachDocumentSheet.svelte}`; tests `tests/unit/features/users/{employment,documents,directory}.test.ts`, `tests/e2e/team-directory.spec.ts`, `tests/e2e/team-employment.spec.ts`

**Interfaces:**

- Directory: `TEAM_URL_FILTERS` gains `department`, `designation`, `territory_state`, `employment_type` (multi, values from `GET /users/facets`, labels with counts), `added_from` / `added_to`, `joined_on_from` / `joined_on_to` (`DateRangePicker`); the team list becomes a `ListConfig` (`key: 'identity.users'`, sort options in the Go `ListSpec` order: "Name A–Z" `name:asc` (default), "Name Z–A", "Recently added" `added:desc`, "Added first", "Joined latest" `joined_on:desc`, "Joined earliest"); existing filters keep their wire names (R-S11): the URL filter `line` (`none` | `left`) maps to Go's `manager` param as today, `status`, `role`, `import` (→ `import_id`) unchanged, and `reports_to` (a member id) stays page state. This task is the one owner of `GET /users` sorts and filters (R-B1; w3 struck its L23), so w3's "Recently joined first" label is this list's `joined_on:desc`. A new member's `joined_on` and employment facets appear seconds after creation (Go's opener drains, N8): no client retry. w3 plan 2 Task 4 migrates the Team toolbar first (N14). `facetsQuery()` read once per list key; rows show employee code and designation in the secondary line.
- Employment (`MemberDetail` gains a section, `identity.users.view`): `EmploymentSection` (`DescriptionList`: employee code, joining date, employment type, territory and states, emergency contact (only when Go answers it)); "Edit employment" (`identity.users.employment.manage`) opens `EditEmploymentSheet` (`FormSheet` + `useForm`: code, `DatePicker` joining date, type `Select`, territory name, states `Combobox` multiple over `gststate` names, emergency contact name / relation / phone (`TextField` phone format)); `employee_code_taken` → the code field; `employment_not_ready` → "Employment details are being set up. Try again in a moment." (retry once after `Retry-After`).
- Documents (`EmployeeDocumentsPanel`, in `MemberDetail` for self or employment readers): list (kind, title, size, uploaded by / at; archived ones behind "Show archived"); "Add document" (`identity.users.employment.manage`) opens `AttachDocumentSheet`: `FileDropZone` (PDF, PNG, JPEG ≤ 5 MiB, checked client-side for a friendly message; Go decides), kind `Select`, title; on submit: `uploadEmployeeDocument(file, signal)` (`POST /v1/files/employee-documents` multipart through the BFF proxy, Go Task 24's dedicated route; `/v1/files` refuses this purpose) then `attachDocument(userId, { file_id, kind, title })`; a `413 file_too_large` (X1's typed answer, or Go's) lands on the file field. Body cap (R-B4, controller pin): this task adds one row to program task X1's per-path BFF body-cap table, the path `/api/v1/files/employee-documents` at 5,242,880 + 65,536 bytes, streamed; it never touches `BODY_SIZE_LIMIT`, `.env*` or the limits in `src/lib/server/config.ts` (X1 owns them). Archive with `ReasonConfirmDialog`. "Download" (R-B3, controller pin) is a button, never an `<a href>` through the proxy: `createDownload().start(\`employee-document:${documentId}\`, (signal) => downloadEmployeeDocument(userId, documentId, signal), title)`, where the gateway `downloadEmployeeDocument(userId, documentId, signal): Promise<DownloadedFile>`calls`api.getFile('/v1/users/{userId}/documents/{documentId}/export', contentType, { signal })`(w1-registers-exports web; the client sends the scope header, so an operator in scope downloads too). The member id lives only in the API path the client calls, never in the address bar or any`href`.
- Pane keys unchanged (`MEMBER_PANE`).

- [ ] **Step 1: Write the failing tests**

```ts
it('the team list config offers the six sorts in Go order', ...)
it('facet filters send repeated params', ...) // department=Sales&department=Accounts
it('EditEmploymentSheet maps employee_code_taken to the code field', ...)
it('the emergency contact is hidden when Go does not send it', ...)
it('AttachDocumentSheet refuses a 6 MiB file before upload and uploads then attaches', ...)
// e2e team-directory.spec.ts: sort in URL; department filter chips; manager filter page state survives Back; open member stays open; nothing personal in URL or sessionStorage
it('the directory maps the line filter to Go\'s manager param and keeps reports_to in page state', ...)
it('Download goes through createDownload over api.getFile, never an href', ...)
// e2e team-employment.spec.ts: edit employment; add a 5 MiB PDF through the BFF (upload to /v1/files/employee-documents + attach, in order, X-Command-Id on both; the BFF passes it, needs X1); a 5 MiB + 1 file answers file_too_large on the field; archive needs a reason; download keeps page.url() unchanged and no person id appears in any href
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS) plus the existing `team*.spec.ts`.
- [ ] **Step 5: Commit** `feat(team): members directory sorts, employment filters, employment record and documents`.

---

### Task 11: Exports on every people list

After w1-registers-exports web (`ExportAction`) and Go Task 23. Read `ExportAction`'s props from its file before starting.

**Files:**

- Modify: `src/lib/features/{attendance,leave,daily-reports,users}/api.ts` (the `export<List>` gateways), the `ExportKey` / `EXPORT_ACCESS` file w1-registers-exports web creates (read its path there), `src/lib/features/attendance/components/AttendanceApp.svelte`, `src/lib/features/leave/components/LeaveApp.svelte`, `src/lib/features/daily-reports/components/DailyReportsApp.svelte`, `src/lib/features/users/components/TeamApp.svelte`; tests `tests/unit/features/{attendance,leave,daily-reports,users}/export.test.ts`, `tests/e2e/people-exports.spec.ts`

**Interfaces:**

- `ExportAction` takes fetch functions and an access rule, not a path (R-S10; props `{ access, caps, inTenantContext, files: ExportFileOption[] }`, `ExportFileOption = { key, label, format, fallbackName, fetch(signal) }`). Per list, each feature's gateway adds `export<List>(query, format, signal): Promise<DownloadedFile>` over the shared `exportFile(path, format, query, signal)`: `exportAttendanceRegister`, `exportAttendanceMonth`, `exportCorrections` (`attendance/api.ts`), `exportLeaveRequests`, `exportLeaveBalances` (`leave/api.ts`), `exportDailyReports` (`daily-reports/api.ts`), `exportMembers` (`users/api.ts`), each on its Go `/export` path (Go Task 23). `query` = the same params the list read sends (URL filters, page-state filters such as `manager` and `member` through `RequestOptions.query`, search, sort), minus `cursor` and `page_size`.
- `ExportKey` / `EXPORT_ACCESS` (w1-registers-exports web's file) gain `attendance` (anyOf `P.peopleAttendanceExport`: register day, month, corrections), `leave` (`P.peopleLeaveExport`: requests (to-approve, all) and balances), `dailyReports` (`P.peopleReportsExport`: to-review and all), `members` (`P.identityUsersExport`). Each list passes `files` (CSV and Excel, `fallbackName` like `attendance-register-2026-12-17.csv`) and `access: EXPORT_ACCESS.<key>` to the `ExportAction` in `ListToolbar`'s `export` slot. Mine views and reviews have no export.

- [ ] **Step 1: Write the failing tests**

```ts
it('exportAttendanceRegister sends the list query without cursor and page_size', ...)
it('EXPORT_ACCESS names the people export permissions', ...)
// e2e people-exports.spec.ts: HR manager exports the register: the request carries the URL filters, the page-state manager filter and the search as the list sends them; a team lead without the export permission sees no button; reviews never show one
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS).
- [ ] **Step 5: Commit** `feat(team): export the people lists and the members directory`.

---

### Task 12: Tasks: review, recurring series and reminders

After w3 plan 6 (the Tasks app, `/tasks/[view=taskview]/[[id=uuid]]`) and Go Tasks 17–19. Work items are business records: their ids may be in the path (the Tasks app's rule); people in them are not.

**Files:**

- Modify: the Tasks app files w3 plan 6 creates (read its File Structure: `src/lib/features/tasks/{api.ts,schemas.ts,queries.ts,view-models.ts,list-configs.ts}`, its create sheet, its detail, `src/params.ts` `taskview`), `en.json`
- Create: `src/lib/features/tasks/components/{ReviewActions.svelte,ReviewHistory.svelte,SeriesList.svelte,SeriesDetail.svelte,SeriesSheet.svelte}`; tests `tests/unit/features/tasks/{review,series}.test.ts`, `tests/e2e/tasks-review.spec.ts`, `tests/e2e/tasks-series.spec.ts`

**Interfaces:**

- Create sheet gains "Needs review" (`Switch`), reviewer (`'member'` picker, default shown as "Assigner" / "Manager" per Go's rule), "Remind me" (`Select`: None, 15 minutes before, 1 hour before, 1 day before), shown only for non-lead work types (`manual`, `custom`): a lead-linked task keeps its CRM reminder, and Go refuses `remind_not_allowed` (R-S18, D3).
- Detail: state `in_review` pill "In review"; for the assignee "Submit for review" (primary, optional note) replaces Complete when review is required; for the reviewer Approve (primary) / Return (`ReasonConfirmDialog`, comment required); `ReviewHistory` (`ui/timeline`).
- Views: `taskview` gains `to-review` (the reviewer's box: access `tasks.work_items.read`, since Go names no review permission and any member may be named reviewer, R-S16; sort `due:asc` only, the view's list config offers no other key and always sends it, R-S17) and `series` (append to the matcher's list in `src/params.ts`); `series` view: `SeriesList` (`ListPane`, URL `active`; page-state `assignee`; sort `next:asc` (default), `title:asc`), `SeriesDetail` (rule in words: "Every Monday and Thursday, due 18:00"; next on; Pause / Resume), `SeriesSheet` (title, description, type `Select` over the non-lead types only, `manual` and `custom`, no lead picker (R-S18; Go refuses `invalid_type`), priority, assignee, review, recurrence `RadioGroup` Daily / Weekly / Monthly, weekdays `CheckboxGroup`, day of month `NumberInput` 1–31 with "29–31 mean the last day in shorter months", due time, starts on, ends on).
- nav: the Tasks app's views from w3 plan 6 gain "To review" (anyOf `tasks.work_items.read`, R-S16) and "Recurring".

- [ ] **Step 1: Write the failing tests**

```ts
it('a task that needs review offers Submit, not Complete', ...)
it('Return needs a comment', ...)
it('Remind me is hidden on a lead follow-up and offered on manual work', ...)
it('the series type offers manual and custom only', ...)
it('the to-review view sends sort=due:asc and offers no other sort', ...)
it('series rule in words for weekly and monthly', ...) // monthly 31 → "On the last day of each month"
// e2e tasks-review.spec.ts: assign with review → assignee submits → reviewer returns → resubmit → approve; in_review never shows Overdue
// e2e tasks-series.spec.ts: create weekly series; pause; resume; list sorted by next due
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS); a11y checks for the two new views.
- [ ] **Step 5: Commit** `feat(tasks): review, recurring series and reminders`.

---

### Task 13: Notices open people records as page state

Go Task 21.

**Files:**

- Modify: `src/lib/features/notifications/categories.ts`, `en.json`; tests `tests/unit/features/notifications/categories.test.ts`, `tests/e2e/people-notices.spec.ts`

**Interfaces:**

- `CATEGORIES` gains the ten categories (icons from `#lib/icons`: leave `CalendarDays`, attendance `Clock`, reports `NotebookPen`, review `Star`, work item `ListTodo`) with label keys; `TARGET_LINKS` gains `leave_request` → `href` the leave view that holds it for the reader (decider: `/team/leave/to-approve`; requester: `/team/leave/mine`, chosen by category: `leave_request` → to-approve, `leave_decided` → mine) and `pane` `{ key: LEAVE_REQUEST_PANE, id }`; `attendance_correction` → `/team/attendance/corrections` + `CORRECTION_PANE`; `daily_report` → to-review or mine by category + `DAILY_REPORT_PANE` (`daily_report_returned` → `/team/daily-reports/mine` with the report pane); `daily_report_due` → My day (`/team/me`, no pane: the due notice carries no report id, R-S21); `performance_review` → `/team/reviews/mine` + `REVIEW_PANE`; `work_item` unchanged (path id, a business record). The pane keys are imported from each feature's index (one source).

- [ ] **Step 1: Write the failing tests**

```ts
it('every new category has an icon, a label and a target', ...) // Record<KnownCategory, …> compile + runtime check
it('a leave notice opens the to-approve view with the request as page state', ...)
it('a report-due notice opens My day with no pane', ...)
it('a returned-report notice opens the report in Mine', ...)
// e2e people-notices.spec.ts: click a leave_request notice → to-approve view, detail open, page.url() without the id, sessionStorage without it; Back closes the detail
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS).
- [ ] **Step 5: Commit** `feat(notifications): people and task-review notices open their records`.

---

### Task 14: Styleguide, live spec and the heavy run

**Files:**

- Create: `tests/live/people.live.spec.ts`
- Modify: `src/routes/(dev)/styleguide/` only if a shared component was added (`teamAreaViews` is config, `DayClock` is a feature component: none expected; if review moved one into `components/`, it joins the catalogue here), `tests/a11y/routes.spec.ts` (verify every new route has its check)

**Interfaces:**

- Live spec on real Go (seeded company, a rep and their team lead): rep starts the day → team lead sees Working in Team today; rep applies one day of casual leave → team lead approves → rep's balance drops by 1; a second rep in another department applies → the HR manager (not their line) approves it; rep writes and submits a report → team lead returns it → rep resubmits → approved; HR manager exports the register (CSV header row checked) and edits a member's employment; HR manager attaches a PDF employee document through the BFF (`/v1/files/employee-documents`, X1's path cap) and downloads it back (same bytes); rep's My attendance (`register/month?box=mine`) lists a seeded absent day and a holiday with their summary; rep cannot open `/team/today` (guard) and `GET /v1/people/team-today` answers 403 (R-S7).

- [ ] **Step 1:** Write the live spec. **Step 2:** `npm run verify`; full e2e (`npx playwright test`); `npm run test:a11y`; `npm run test:visual` in CI only (`[regen-visuals]` if baselines change); `npm run test:live` against a Go build with the people tasks merged; `npm run build && npm run size:critical`.
- [ ] **Step 3:** One review (requesting-code-review), one fix wave.
- [ ] **Step 4: Commit** `test(team): the people flow on real Go`.

---

## Self-review notes

- Spec coverage: P-1 Tasks 1, 10, 11; P-2 Tasks 3, 4, 5, 9; P-3 Tasks 2, 6; P-4 Tasks 3, 7; P-5 Task 12; P-6 Tasks 4, 9; P-7 Task 8; notices Task 13; exports Task 11.
- Every list names its URL filters, page-state filters, sorts (the Go `ListSpec` order), search, empty, loading, error and phone behaviour; every view adds an a11y check.
- No path parameter under `/team` (the fence is extended, not loosened: the allowlist gains only non-person keys).
- Names consumed from other plans, read before use: w3 plan 2 (`ListConfig`, `createListState`, `createListSort`, `readListSort`, `ListToolbar` `sort` / `pageFilters` / `export`, `'member'` field, `createPageFilters`), w3 plan 6 (Tasks app files and `taskview`), w1-registers-exports web (`ExportAction`, `ExportFileOption`, `EXPORT_ACCESS` / `ExportKey`, `exportFile`, `api.getFile`, `DownloadedFile`, `createDownload`), program task X1 (the per-path body-cap table), w4 web (scorecard component, optional).

### Pre-flight amendments (2026-12-17, `D:/tmp/product-audit/preflight-people.md`)

- Applied, web side: R-B1 (Task 10 is the one owner of the Members sorts and filters; w3's "Recently joined first" = `joined_on:desc`), R-B3 (document download through `createDownload` over `api.getFile`, no `<a href>`), R-B4 (Task 10 registers one path cap in X1's table for `/api/v1/files/employee-documents`, 5,242,880 + 65,536 bytes; `BODY_SIZE_LIMIT` and `config.ts` untouched; controller pin replaces the scan's `6M` proposal), R-B6 (Mine reads `register/month?box=mine` and filters status client-side over the one month; `box=mine` added to Go Task 12 so a team reader's Mine also gets only their own row), R-S2 (`leave_overlaps`, `outside_correction_window`), R-S3 (one leave `ListSpec`; to-approve always sends `applied:asc`), R-S4 (`<field>_from/_to`), R-S6 (holidays by calendar year, date ↑↓), R-S7 (team today 403 for a rep, no own-row fallback), R-S8 (analytics lag: `null` counts render "—" + tray, only submit refuses), R-S9 (month summary 404 closes the pane), R-S10 (per-list `export<List>` gateways, `files`, `EXPORT_ACCESS` keys `attendance`, `leave`, `dailyReports`, `members`), R-S11 (`line` → Go `manager`, `reports_to` page state), R-S12 (`box` allowlisted), R-S15 (open-task count without a link), R-S16 (To review gated `tasks.work_items.read`), R-S17 (to-review sorts `due:asc` only), R-S18 (remind and series on non-lead work only), R-S19 (Home's tasks-to-review count from `CountToReviewQuery`), R-S21 (`daily_report_due` → My day, `daily_report_returned` → report pane), R-S30 (one `getToday()` in `daily-reports/api.ts`, created in Task 3). Go-only rulings (R-B2, R-B5, R-S1, R-S5, R-S13, R-S14, R-S20, R-S22–R-S29) are in the Go plan; the web is unaffected beyond the codes and shapes above.
- Owner decisions bound (2026-12-17): every role's default Home board except the owner's fits whole at 1920 × 945 with the workday card (it replaces the lowest-priority first-screen card where needed); a customised Home may scroll; the card shows only the caller's own numbers (leaderboard names and sales stay manager-only).
- Notes: N2 (ids through `RequestOptions.query`) in Global Constraints; N3 (follow-up labels) in Tasks 3 and 7; N7 (append-only Home edits, the second lane re-runs the fit specs) in Task 4; N8 (new-member lag) in Task 10; N12 (day start / end answer the today read) in Task 3; N14 (w3 plan 2 Task 4 first) in Task 10. N11 (saved views for people lists) not done: E3's `page` payload must widen first, out of this slice. N13 ruled 2026-12-17: HR Manager decides leave and corrections company-wide (`P.peopleLeaveApproveAll`, `P.peopleAttendanceManageAll`; Tasks 1, 5, 6, 14).
- Countered: none.

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Home task (item 7): whichever of this task and w4 web-4 Task 5 lands second re-runs every Home board's fit.

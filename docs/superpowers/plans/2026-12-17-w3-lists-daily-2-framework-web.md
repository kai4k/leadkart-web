# W3 lists 2: sort and filter framework, web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every list on the web gets the same toolbar with a sort menu, every filter kind (multi-select to Go arrays, amount and number ranges, owner/team as page state), bulk selection, saved views, a register view for the accounts lists, keyboard-first work and a complete New menu, as shared pieces the module rollouts (plans 4 and 6) adopt by configuration.

**Architecture:** Shared pieces in `src/lib/components/data/` (`ListToolbar`, `FilterBar`, `SortMenu`, `ListRegister`, `SavedViewsMenu`), hooks in `src/lib/hooks/` (`createListSort`, `createPageFilters`), a gateway feature `src/lib/features/saved-views/`, the shortcut registry `src/lib/config/shortcuts.ts`, and `nav.ts` create entries. A list is configured by its feature's `list-config.ts` (filter fields, URL schema, page-filter schema, `ListSortSpec`, register columns); its view-model maps those to the gateway's params (pure, also read by the first screen).

**Tech Stack:** SvelteKit (adapter-node BFF), Svelte 5 runes, svelte-query, zod (generated contract), bits-ui via `ui/`, Vitest (server + client/jsdom), Playwright (e2e on the mock, a11y, visual, live).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w3-lists-daily-design.md` §5, §6 (the per-list table), §10 calls 3, 4, 9, 17, 18.

**Repo:** `leadkart-web`, branch `feat/w3-lists-2-framework` in a `D:/tmp` clone. Read `CLAUDE.md` and `docs/svelte-canon-prompt.md` first; run the Svelte MCP `svelte-autofixer` on every component.

**Depends on:** plan 1 merged on `leadkart-go` `main` (contract regenerated from it). Task 6 needs plan 5 lane E Task E3 (saved views Go) merged; the other tasks do not.

**The one sort and selection contract (controller, pre-flight A X1):** this plan's `sort=key:dir` with repeated params, `ListSortSpec` / `createListSort` / `SortMenu` / `ListToolbar.sort`, and `ListPane.selection` + `bulkActions` with the `ListRow` checkbox are the only contract. The marketplace slice (w2) adopts it; if w2's web Task 3 lands first it builds exactly Task 2's and Task 4's interfaces below, and this plan then skips those steps and keeps their tests.

## Global Constraints

- Rule 10: member ids, names and typed phones are never in the URL. Owner, team, requester, name and phone filters are page state (`createPageFilters`, `createListSearch`); sort, statuses, dates, amounts, places and business-record ids may be in the URL.
- Gateway → Service → ViewModel → Component; components never `fetch`; `src/lib/features/saved-views/api.ts` over `lib/api/client.ts`; every write `createResourceMutation({ fn, writes, invalidate })`.
- Errors: match the subclass and `code` (`invalid_sort`, `sort_not_offered`, `too_many_values`, `invalid_filter`, `invalid_<f>_from|_to|_range|_min|_max`, `phone_query_too_short`, `invalid_cursor`), never the message. `invalid_cursor` on a next page restarts the list from its first page, silently.
- Money: rupees typed, paise sent (`rupeesToPaise` / `paiseToRupees`); dates `CalendarDate`, wire `YYYY-MM-DD` via `toDateOnly` / `fromDateOnly`.
- Reuse rule: a new shared piece migrates every occurrence in the stable features (users, roles, operator, audit, search, tenant) in the same commit; leads, orders, inventory get only mechanical edits here (their rollouts are plans 4 and 6).
- Visual: tokens only, no px, semantic utilities, `material-*` per the Pebble World reference; one primary button per view; readable text ≥ 12 px (`--text-meta` for secondary lines); `focus-visible:` only; logical CSS properties.
- No raw `<table> <input> <select> <textarea>` in features or routes. Every new shared component joins `/styleguide` in its commit. Every new route adds an a11y check to `tests/a11y/routes.spec.ts` (this plan adds none).
- Copy (exact, `en.json` under `list.*`): "Sort", "Sort: {label}", "Filters", "Clear all", "Views", "Save view", "Save as new view", "Update view", "Make default", "Share with my team", "Archive view", "List", "Register", "Columns", "Shown rows: {count}", "Total of shown rows", "Selected: {count}", "Clear selection".
- Protected files untouched (`(app)/+layout.svelte`, hash-pinned server files, `.dependency-cruiser.cjs`, arch thresholds, `phase2-rebuild-pending.json`, tokens fixture, visual baselines from Windows).
- Test data from the schema-driven faker (`tests/support/fake/`): override only what a test asserts.
- Commits: Conventional Commits, `git add <paths>`, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`, amend or push. Per task: `npm run check`, targeted `vitest`, targeted Playwright; once per plan `npm run verify` and the full e2e.

## Review Focus

1. **A list paged deep, then the sort changes.** The list restarts from its first page under the new key (new query key), the selection stays (sort is left out of the bulk scope key), the open record stays open. Test: Task 2 `createListSort: a new sort is a new list key and keeps the selection`.
2. **A cursor refused after a deploy.** The list re-reads its first page once and shows rows, no error state. Test: Task 1 `createInfiniteList restarts once on invalid_cursor`.
3. **An owner filter survives Back but never reaches `sessionStorage` or the URL.** Test: Task 3 `createPageFilters: snapshot holds only an opaque key`, e2e `page-filters.spec.ts`.
4. **A saved view applied by default while the URL already has filters.** The URL wins; the default applies only to a bare URL. Test: Task 6 `default view applies only to a bare list URL`.
5. **Register totals over a partly loaded list.** The footer says "Shown rows: N" and sums only those; never presents itself as the list total. Test: Task 7 `ListRegister: totals are labelled as the shown rows`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                      | Responsibility                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `src/lib/api/generated/*` (regenerated)                                                                                                                                                                                                                                   | Contract from plan 1                              |
| `src/lib/hooks/use-infinite-list.svelte.ts` (modify)                                                                                                                                                                                                                      | Restart on `invalid_cursor`                       |
| `src/lib/hooks/use-list-sort.svelte.ts`, `src/lib/hooks/use-page-filters.svelte.ts` (create), `src/lib/hooks/index.ts` (modify)                                                                                                                                           | Sort in the URL; page-state filters with snapshot |
| `src/lib/components/data/{SortMenu,ListToolbar,FilterBar,FilterChips,ListPane}.svelte` (create/modify), `src/lib/components/data/list-config.ts` (create: `ListSortSpec`, `ListConfig` types), `index.ts`                                                                 | Toolbar, sort menu, filter kinds, selection       |
| `src/lib/components/data/{ListRegister.svelte,register.ts}` (create)                                                                                                                                                                                                      | Register view                                     |
| `src/lib/features/saved-views/{index.ts,api.ts,schemas.ts,queries.ts,view-models.ts,service.svelte.ts}`, `components/SavedViewsMenu.svelte`, `components/SaveViewDialog.svelte` (create)                                                                                  | Saved views                                       |
| `src/lib/config/shortcuts.ts` (create), `src/lib/layouts/ShortcutSheet.svelte`, `src/lib/layouts/dock-keys.ts`, `src/lib/components/layout/DetailPane.svelte`, `src/lib/components/form/{FormSheet,FormDialog,LineItemsEditor}.svelte` (modify)                           | Keyboard                                          |
| `src/lib/config/nav.ts`, `src/lib/layouts/{NewMenu,TabBar}.svelte` (modify), apps' `?new=1` readers (modify)                                                                                                                                                              | New menu                                          |
| `src/lib/features/{users,roles,operator,audit}/components/*App.svelte` / list components (modify)                                                                                                                                                                         | Stable features migrate to `ListToolbar`          |
| `src/lib/i18n/locales/en.json`, `src/routes/(dev)/styleguide/{Components,Patterns}.svelte` (modify)                                                                                                                                                                       | Copy, catalogue                                   |
| `tests/unit/hooks/*`, `tests/unit/components/data/*`, `tests/unit/features/saved-views/*`, `tests/e2e/{list-toolbar,page-filters,saved-views,register-view,keyboard-lists,new-menu}.spec.ts`, `tests/e2e/mock-server/*` (fixtures), `tests/live/saved-views.live.spec.ts` | Tests                                             |

---

### Task 1: Contract and the cursor restart

**Files:** run `LEADKART_GO_DIR=<go checkout> npm run openapi:codegen -- --update`; modify `src/lib/hooks/use-infinite-list.svelte.ts`. Test `tests/unit/hooks/use-infinite-list.test.ts`.

**Interface:** `createInfiniteList` options unchanged; on a next-page read that rejects with an `ApiError` whose `code === 'invalid_cursor'`, the list resets its query (first page) once per key; a second refusal on the same key shows the error state.

- [ ] **Step 1:** Tests `createInfiniteList restarts once on invalid_cursor`, `createInfiniteList shows the error on a second invalid_cursor`. **Step 2:** fail. **Step 3:** implement. **Step 4:** pass, `npm run check`. **Step 5:** Commit `feat(lists): a refused cursor restarts the list once`.

### Task 2: `ListSortSpec`, `createListSort`, `SortMenu`, `ListToolbar` sort

**Files:** create `src/lib/components/data/list-config.ts`, `src/lib/hooks/use-list-sort.svelte.ts`, `src/lib/components/data/SortMenu.svelte`; modify `ListToolbar.svelte`, `hooks/index.ts`, `components/data/index.ts`, styleguide `Components.svelte`.

**Interfaces:**

```ts
export interface ListSortOption {
	value: `${string}:${'asc' | 'desc'}`;
	label: string;
}
export interface ListSortSpec {
	options: readonly ListSortOption[];
	/** the first option unless set */ default?: string;
}
export interface ListSort {
	readonly value: string;
	readonly label: string;
	readonly spec: ListSortSpec;
	set(value: string): void;
}
export function createListSort(spec: ListSortSpec | (() => ListSortSpec)): ListSort; // URL `sort`; a value not offered reads as the default; the default is never written to the URL
export function readListSort(spec: ListSortSpec, params: Pick<URLSearchParams, 'get'>): string; // pure, for first-screen loads
// ListSort also has `applied(serverSort: string | undefined): void`: a page's echoed `sort` (Go answers the sort it used, spec §4.8); when it differs from the URL's, the menu shows the applied one and the URL drops its value (one replace)
```

`ListToolbar` gains `sort?: ListSort` (renders `SortMenu` beside Filters; a `DropdownMenu` radio group, trigger "Sort: {label}", `aria-label` "Sort"). A spec that is a function lets a view or a filter narrow its options (a statement that offers fewer sorts; Go's `x-view-sorts`).

- [ ] **Step 1:** Tests: `createListSort reads the URL and refuses an unoffered value`, `createListSort writes the URL in one replace navigation and drops the default`, `createListSort: a new sort is a new list key and keeps the selection` (with `filtersScopeKey`), `createListSort shows the sort Go applied`, `SortMenu marks the current option and is named Sort`. **Step 2:** fail. **Step 3:** implement; styleguide entry under Patterns › Lists. **Step 4:** pass; `npx playwright test tests/e2e/list-toolbar.spec.ts` (new: the menu opens with keyboard, Escape closes, the URL holds `sort=`). **Step 5:** Commit `feat(lists): a sort menu in the list toolbar`.

### Task 3: Filter kinds and page-state filters

**Files:** modify `FilterBar.svelte` (kinds), `FilterChips.svelte`; create `src/lib/hooks/use-page-filters.svelte.ts`; modify `hooks/index.ts`, styleguide `Fields.svelte`.

**Interfaces:**

- `FilterBarFieldType` adds `'amount-range' | 'number' | 'date' | 'member'`, and `multi-select` gains `freeEntry?: boolean` (typed values become chips; for places such as city, district, pincode). `amount-range`: URL keys `{key}_min`, `{key}_max` as paise integers (the field types rupees); `number`: one positive integer (`min`, `max` on the field); `date`: URL key `{key}`, `YYYY-MM-DD` through `toDateOnly`; `member`: never in the URL, rendered from a `PageFilters` instance (`pageFilters` prop) by an **injected** field component (`member: { component: Component<MemberFieldProps>; multiple: boolean }`): `src/lib/components/` never imports `src/lib/features/` (`.dependency-cruiser.cjs` ui-primitives-pure, never relaxed). The injected component is `MemberFilterField` in `features/users/components/` (a `Combobox` over `createMemberPicker(purpose)`, chips named through `memberNamesQuery`), which apps pass in their `ListConfig`.
- `filterAccept` accepts `{key}_min` / `{key}_max` integers ≥ 0, `number` integers in range and `date` valid civil dates.
- `createPageFilters<T extends Record<string, string | string[] | undefined>>(schema: PageFiltersSchema<T>, listKey: string): PageFilters<T>` with `values`, `set(key, value)`, `clear(key)`, `clearAll()`, `chips: PageFilterChip[]` (the `FilterChips` extra shape), `snapshot` (an opaque key, the text and ids held in module memory per person and list, as `createListSearch`).

- [ ] **Step 1:** Tests: `FilterBar amount-range sends paise and shows rupees`, `FilterBar number refuses below min`, `FilterBar date writes YYYY-MM-DD`, `FilterBar free-entry multi-select keeps typed values as chips`, `FilterBar member renders the injected field and its chips are removable`, `createPageFilters: snapshot holds only an opaque key`, `createPageFilters: another person restoring the key gets nothing`. **Step 2:** fail. **Step 3:** implement. **Step 4:** pass; e2e `tests/e2e/page-filters.spec.ts` (pick an owner, open a record, Back: the owner chip is back; `sessionStorage` holds no membership id; the URL never does). **Step 5:** Commit `feat(lists): amount, number and member filters; page-state filters survive Back`.

### Task 4: One toolbar everywhere (stable features) and bulk selection in `ListPane`

**Files:** modify `ListToolbar.svelte` (props `pageFilters?`, `views?: Snippet` (the saved-views slot), `layout?: { value: 'list' | 'register'; set(v): void }`, `export?: Snippet`: the slot that hosts w1-registers-exports' `ExportAction`, whose params come from the same list-config params function plus `sort`), `ListPane.svelte` (`selection?: BulkSelection<{ id: string }>`, `bulkActions?: BulkAction[]`: renders `BulkActionBar` in the pane head on desktop and through `shellBottomSlot` on phones, a row checkbox in `ListRow` when `selection` is set), `ListRow.svelte`; migrate the stable features' list toolbars: `features/roles` (Roles list), `features/operator` (People, Companies, Platform access, Email changes), `features/users` (Team: already `ListToolbar`, gains nothing but the new props' defaults), `features/audit` (Activity).

- [ ] **Step 1:** Tests: `ListPane shows the bulk bar while rows are selected and hides it when cleared`, `ListRow toggles selection with Space without opening the record`, unit snapshots of each migrated app's toolbar (search + Filters present, chips row). **Step 2:** fail. **Step 3:** implement and migrate. **Step 4:** pass; e2e `operator-*.spec.ts`, `roles*.spec.ts`, `audit-filters.spec.ts` green; a11y suite for those routes. **Step 5:** Commit `refactor(lists): one list toolbar in every stable app; bulk selection in the list pane`.

### Task 5: The list config contract

**Files:** extend `list-config.ts` with

```ts
export interface ListConfig<U extends UrlFiltersBase, P extends PageFiltersBase> {
	key: string; // the list key of Go's registry (plan 1 `ListSpec.Key`, e.g. 'crm.leads'); web-only lists are registered key-only there
	fields: FilterBarField[]; // the bar
	url: UrlFiltersSchema<U>;
	accept: UrlFilterAccept;
	page?: PageFiltersSchema<P>; // member keys (saved with a view) and typed text/phone (never saved)
	sort: ListSortSpec | ((view: string, url: URLSearchParams) => ListSortSpec); // a view or a URL filter served by a dedicated statement narrows it
	register?: RegisterColumn[]; // Task 7
}
export function createListState<U, P>(
	config: ListConfig<U, P>,
	view?: () => string
): ListState<U, P>;
// bundles createUrlFilters + createPageFilters + createListSort + createListSearch, and exposes `scopeKey` for bulk selection
```

and document in `src/lib/components/data/README.md`'s list section (if the folder has none, in the file's header comment) how a rollout adopts it (plans 4 and 6 follow it).

- [ ] **Step 1:** Tests `createListState: one scope key over filters, page filters and search, not sort`, `createListState: the view narrows the sort options`, `createListState: a URL filter narrows the sort options`, `every ListConfig key is a key of the generated list registry` (a unit test over every `list-config.ts`, against the operations' `x-list-key` values and the document's `x-web-only-lists`, plan 1 Task 6). **Step 2–4:** fail, implement, pass. **Step 5:** Commit `feat(lists): one list state per list config`.

### Task 6: Saved views (needs plan 5 Task E3)

**Files:** create `src/lib/features/saved-views/*`, `components/SavedViewsMenu.svelte`, `components/SaveViewDialog.svelte`; `ListToolbar.svelte` is not changed (it keeps the `views?: Snippet` slot of Task 4; each app renders `SavedViewsMenu` into it, so components never import a feature); modify `src/lib/hooks/use-saved-views.svelte.ts` (presets and user views in one menu: presets first, then "My views", then "Team views"); `ResourceListPage.svelte` (its only user, operator Platform access) migrates to it.

**Interfaces:**

- Gateway (`/v1/saved-views`, plan 5 E3): `listSavedViews(listKey, signal?)`, `createSavedView(body)`, `updateSavedView(id, body)`, `archiveSavedView(id)`, `chooseDefaultSavedView(listKey, viewId | null)` (`PUT /v1/saved-views/defaults/{listKey}`); `SavedViewPayload = { v: 1; url: Record<string, string | string[]>; page: Partial<Record<'owner' | 'team' | 'requester' | 'assignee', string | string[]>>; sort?: string; layout?: 'list' | 'register'; columns?: string[] }`: `page` holds only the member keys the list's Go spec declares (`PageKeys`, membership UUIDs); a typed name or phone is never saved (rule 10), so `toSavedPayload(state)` drops every other page key.
- `savedViewsQuery(() => listKey)`; mutations each `createResourceMutation` invalidating `['saved-views', listKey]`.
- `applySavedView(state: ListState, payload)` (one `replace` navigation for URL + sort, then page filters); `useDefaultSavedView(state)`: when the list's URL has no filters and no sort, applies the person's default once per mount.

- [ ] **Step 1:** Tests `SavedViewsMenu lists presets, mine and team`, `save view stores url, member page filters, sort and layout`, `save view never stores a typed phone or name`, `default view applies only to a bare list URL`, `archive removes it from the menu (never deleted)`, `a team view is read-only to a reader who is not its creator`. **Step 2–4.** e2e `tests/e2e/saved-views.spec.ts` (mock); live `tests/live/saved-views.live.spec.ts` (create, default, archive against Go). **Step 5:** Commit `feat(lists): saved views, private or for the team, with a default`.

### Task 7: Register view

**Files:** create `src/lib/components/data/ListRegister.svelte`, `register.ts`; styleguide.

**Interfaces:** `RegisterColumn<T> = { id; header; cell: (row: T) => string | number; align?: 'start' | 'end'; money?: boolean; sortValue?: string /* a ListSortOption value */; total?: boolean; defaultHidden?: boolean }`. `ListRegister` props `{ list: InfiniteList<T>; columns; sort: ListSort; visibleColumns: string[]; onColumnsChange; onOpen(row) }`: a `DataTable` (server sorting: clicking a sortable header sets `sort` to that column's option, toggling to its pair when offered), Columns menu, windowed rows, footer "Shown rows: {count}" and per `total` column "Total of shown rows" (money through `formatPaise`); the layout choice and columns are saved with the view (Task 6), else kept in page state.

- [ ] **Step 1:** Tests `ListRegister: totals are labelled as the shown rows`, `ListRegister: a header click sets the list sort`, `ListRegister: a column with no offered sort is not sortable`. **Step 2–4.** visual baseline for the styleguide entry regenerates in CI only. **Step 5:** Commit `feat(lists): the register view of a list`.

### Task 8: Keyboard-first

**Files:** create `src/lib/config/shortcuts.ts`; modify `ShortcutSheet.svelte` (reads the registry), `dock-keys.ts` (unchanged chords, now registered), `ListPane.svelte` (`createKeyboardListNav` over its rows: `j`/`k`/arrows, Enter opens, `x` toggles selection when `selection` is set, `/` focuses the toolbar search, `n` opens the current app's first visible create entry), `DetailPane.svelte` (`keys?: Record<string, () => void>` registered while the pane has focus: `c`, `w`, `l`, `e`), `FormSheet.svelte` / `FormDialog.svelte` (Ctrl/Cmd+Enter submits), `LineItemsEditor.svelte` (Enter moves to the next cell, Tab likewise, Enter on the last cell of the last line adds a line).

**Interface:** `export const SHORTCUTS: readonly { keys: string; label: string; where: 'everywhere' | 'lists' | 'record' | 'forms' }[]`. Keys never fire inside a text field (except Ctrl/Cmd+Enter and Escape).

- [ ] **Step 1:** Tests `ListPane: j/k move focus, Enter opens, x toggles`, `slash focuses search`, `n opens the app's first create`, `DetailPane record keys do not fire while typing`, `FormSheet submits on Ctrl+Enter`, `LineItemsEditor Enter walks cells and adds a line`, `ShortcutSheet lists every registry entry`. **Step 2–4.** e2e `tests/e2e/keyboard-lists.spec.ts`. **Step 5:** Commit `feat(keyboard): list, record and form keys from one registry`.

### Task 9: New menu

**Files:** modify `src/lib/config/nav.ts` (`create` entries: "New lead" `/leads/all?new=1` (`crm.leads.manage`), "New quotation" `/orders/quotations?new=1` (the quotation create permission the Orders app checks), "Record cheque" `/payments/post-dated?new=1` (the cheque record permission), "Add medicine" `/inventory/medicines?new=1`, "New supplier" `/purchase/suppliers?new=1`, "Enter bill" `/purchase/bills?new=1`, "Book goods in" `/purchase/receipts?new=1`; each `access` from the permission its app's create button already checks), each app's list page reads `?new=1` once (opens its create sheet, then drops the param with `replace`: the Purchase pattern), `TabBar.svelte` (New stays while `visibleCreates` is non-empty), `NewMenu.svelte` (groups by app). "Record receipt" joins when apply credit 0.3 ships its sheet; "New task" joins in plan 6 (Tasks app).

- [ ] **Step 1:** Tests `visibleCreates: a sales rep sees New lead`, `each create entry's access equals its app button's check` (a table over `nav.ts`), `?new=1 opens the create sheet once and leaves the URL`. **Step 2–4.** e2e `tests/e2e/new-menu.spec.ts` (desktop menu and phone tab bar). **Step 5:** Commit `feat(nav): the New menu offers every create a person may use`.

---

## Self-review

- Spec coverage: §5 bullets: sort (Task 2), filter kinds and page state (Task 3), one toolbar (Task 4, plus plan 6 for Dispatch, Approvals, Targets), bulk (Task 4), saved views (Task 6), register (Task 7), keyboard (Task 8), New menu (Task 9); §4.3 cursor restart (Task 1).
- Order: Task 1 first; Tasks 2 and 3 in parallel; Task 4 after both; Task 5 after 4; Tasks 6, 7, 8, 9 in parallel after 5 (6 also waits for plan 5 E3).
- Every new shared component (`SortMenu`, `ListRegister`, `SavedViewsMenu`, member filter) joins `/styleguide` in its task.

### Pre-flight amendments (2026-12-17)

Applied: A-X1 (pinned: this contract is the one; w2 adopts), A-X2 / B-S18 (pinned: `ListPane.bulkActions` is the one bulk path), A-S3 (sort narrows by view and URL), A-S10 (member field injected; `ListToolbar` never renders `SavedViewsMenu`), A-S11 (`date` kind, free-entry multi-select), A-S12 / B-B3 (pinned: `ListConfig.key` is Go's registry key; page payload limited to declared member keys; typed text never saved), A-N9 (`applied` shows Go's sort).

Countered: none.

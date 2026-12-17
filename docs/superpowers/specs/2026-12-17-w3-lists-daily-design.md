# Wave 3: lists and the daily loop (design)

2026-12-17. Slice `w3-lists-daily` of the approved roadmap (`2026-12-17-product-roadmap.md` §3 wave 3, features 3.1–3.17).
Sources: the roadmap §2/§6 (decisions D3, D12, D13 apply), gap audits `05-cross-cutting-ux.md` §3 (the per-list table,
rows L1–L29), `03-crm.md` (CRM-2…CRM-22, CQ2/3/9/11/14/15/16), `04-platform-admin.md` (PA-S1, PA-N1, PA-R7). Owner ask
(2026-12-17): "all kinds of filters and sorting", "proper screens, filters and sorting for every bit of all the modules".

Plans (one per lane; numbers give the order, lanes after the framework run in parallel):

| Plan                                               | Repo | Features                                                                        | Lane                                                     |
| -------------------------------------------------- | ---- | ------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `2026-12-17-w3-lists-daily-1-framework-go.md`      | Go   | 3.1 (Go), the ADR                                                               | first                                                    |
| `2026-12-17-w3-lists-daily-2-framework-web.md`     | web  | 3.1 (web), 3.13 shared pieces, 3.17, 3.11                                       | after plan 1 contract                                    |
| `2026-12-17-w3-lists-daily-3-crm-go.md`            | Go   | 3.2 (Leads), 3.3, 3.4, 3.6, 3.7, 3.8 (Go), 3.14 (CRM)                           | after 1                                                  |
| `2026-12-17-w3-lists-daily-4-crm-web.md`           | web  | 3.2 (Leads), 3.3–3.6, 3.8 (web), 3.14 (Leads)                                   | after 2, 3                                               |
| `2026-12-17-w3-lists-daily-5-lists-go.md`          | Go   | 3.2 + 3.12 every other list, 3.13 (saved views), 3.14 (non-CRM)                 | after 1; 5 module lanes                                  |
| `2026-12-17-w3-lists-daily-6-lists-web.md`         | web  | 3.2 + 3.12 web rollout, 3.13, 3.14, 3.15 Tasks app, 3.10 (web), 3.9 (web entry) | after 2, 5; Task 14 after program task X1                |
| `2026-12-17-w3-lists-daily-7-record-search-go.md`  | Go   | 3.10                                                                            | after 3, 5 and w1-documents 1.12                         |
| `2026-12-17-w3-lists-daily-8-marg-converter-go.md` | Go   | 3.9                                                                             | Task 2 after apply-credit-orders; the web entry after X1 |
| `2026-12-17-w3-lists-daily-9-crm-depth-go.md`      | Go   | 3.16                                                                            | after 3                                                  |
| `2026-12-17-w3-lists-daily-10-crm-depth-web.md`    | web  | 3.16                                                                            | after 4, 9                                               |

---

## 1. Intent

A rep's day runs from one list (Follow-ups), one tap (call or WhatsApp), one note (log the call, next step) and one
reminder that reaches them. A manager's day runs from lists they can cut any way: by person, team, place, date, amount,
state, and sort by what matters (oldest due, biggest outstanding, nearest expiry). Every list in every app gets the same
toolbar, the same filter kinds, a sort menu, search, export (1.15), saved views, and a register (table) view for the
accounts lists. Finding any record is one Ctrl+K away. A MARG company lands its data in Go without a Python spike, and a
company's lead sheet lands as leads with their follow-ups.

## 2. Scope and non-goals

In scope: features 3.1–3.17 as the roadmap words them, on every list of §6.

Not in scope (reasons):

- **Result counts** ("1,000+", X-22): P2 in the roadmap; the framework leaves room (§4.9).
- **Event-carried customer place on orders, receivables and dispatch** (filter orders or Due by the customer's city or
  state): needs a new CRM profile event and replicas in three modules; backlog with X-22 (controller's call 7). Rep and
  team filters on those lists are in scope (they resolve through the lead scope, §4.6).
- **Order "contains product"**: needs a line index per product; backlog.
- **Export** itself (D12, feature 1.15, another slice): every list here reuses the list's own query parser so the
  export endpoint 1.15 adds reads the same filters and sort (§4.10).
- **Marketplace browse sort (2.3), My purchases (2.7), Invoices list (1.12), Receipts view (0.3)**: owned by their
  slices; they adopt this framework (their plans name their sorts).
- **Field location**: owner ruled out.

## 3. Decisions that apply

- **D3** (approved): CRM reminders own every lead and customer follow-up; the Tasks `call_logged` subscriber goes now.
- **D12**: export is a Go endpoint per list over the same filters; this framework's parser is what it reads.
- **D13**: reports v0 (1.13) owns date presets in `DateRangePicker` (Indian FY); filter bars here use them.
- **Rule 10 (web)**: member ids, names and phones typed into a search stay out of the URL: owner, team, requester,
  name and phone filters are page state (the Leads owner pattern, `LeadsApp.svelte:80`). Sort keys, statuses, dates,
  amounts, places and record ids (business records) may be in the URL.
- **Never delete**: saved views are archived, never deleted; merged leads are marked merged-into (3.16).
- **Plan-gate canon** (`1214e847`): every new or changed list statement is planned beside `pgtest.SeedTail`, through
  `pgtest.ShippedStatement`, under the plan mode its reader ships, with an exact index set.

## 4. ADR draft: list sort and filter (ADR 0038 phase 2)

Written into `leadkart-go/docs/adr/00NN-list-sort-and-filter.md` by plan 1 Task 1 (NN assigned at merge time, monotonic
on `main`, never reserved; the same rule numbers every migration of this slice). Amends ADR 0038 ("`?sort=` is a Phase 2+ ask") and ADR 0040 (search).

### 4.1 Sort on the wire

- `sort=<key>:<dir>` (`dir` `asc` or `desc`); `sort=<key>` alone means the key's declared direction. One sort per
  request; the tiebreak is always `id` in the sort's direction.
- Each list declares a **closed set of offered sorts** (key + direction) and a default. Anything else is
  `400 invalid_sort`, `detail` listing the offered values. A view or filter served by a dedicated statement offers only
  that statement's sorts (`ListSpec.ViewSorts`); another offered sort there is `400 sort_not_offered`, naming the view
  or filter that excludes it.
- The OpenAPI spec lists each list's sort values as an enum on its own `sort` parameter, the per-view sets as
  `x-view-sorts`, and the list's registry key as `x-list-key` (web-only list keys in the document's `x-web-only-lists`);
  a test checks the specs and the document agree.

### 4.2 Keyset per sort

- **One sqlc statement per offered sort** (both directions of one key are two statements; one index serves both by a
  backward walk where the gate shows it). Never a dynamic `ORDER BY` or a `CASE` in it (sqlc is the single data access,
  ADR 0004 amendment 1).
- **Nulls are a first-class cursor state** (no placeholder values). A nullable key walks two segments, each its own
  statement and index: the non-null rows in the sort's order (index `(tenant_id, col, id) WHERE col IS NOT NULL`), then
  the null rows by `id` (index `(tenant_id, id) WHERE col IS NULL`). Each list states where its nulls sit for each
  direction (never contacted: first ascending, last descending, as the oldest; no follow-up, no expiry: last), the null
  segment walked first when that end is the start,
  and a test pages across the null boundary. Text keys are stored lower-cased `COLLATE "C"` generated columns
  (`contact_name_key` canon, migration `20261126100033`). Money and quantities are `bigint`. A derived value (days
  overdue, achievement %) is never a key: sort by the stored value it derives from (`due_on`).
- **A key holds at most two typed values plus `id`** (temperature rank, then newest: `(rank, created_at, id)`).
- **Index per sort**: `(tenant_id, <sort expr>[, <second>], id)` named `idx_<schema>_<table>_tenant_<key>`; a list with
  an owner scope also gets `(tenant_id, <owner col>, <sort expr>, id)` for its scoped statement (§4.6).
- **Values a sort needs that a module does not store** are stored first: CRM keeps `last_contacted_at` and
  `next_follow_up_at` on the lead (projection columns written by in-module subscribers, never by the aggregate's
  update); Inventory keeps `inventory.product_stock_facts` (on hand, earliest expiry of sellable stock, stock value at purchase price) fed by its own
  stock events. Eventually consistent (ADR 0041), seconds behind.

### 4.3 Cursor v2

`pagination.Cursor` gains a version and the sort it was issued for:

```go
type Cursor struct {
	V         uint8     `json:"v"`           // CursorVersion (2), written by Encode
	Key       string    `json:"k,omitempty"` // "<key>:<dir>", "" for a list's single fixed order
	SortValue time.Time `json:"s,omitzero"`  // a time or date value (unchanged name)
	Num       *int64    `json:"n,omitempty"` // a money, quantity or rank value
	Text      *string   `json:"t,omitempty"` // a text key value
	Null      bool      `json:"z,omitempty"` // the last row had no sort value: the walk is in the null segment
	ID        string    `json:"i"`
}
```

`Encode` always writes `v: 2`. `DecodeFor(raw, key, kind)` refuses (`ErrInvalidCursor`, `400 invalid_cursor`) a cursor
of another version, another sort, or one missing the value its kind needs (a null-segment cursor needs only `ID`, and
only a `Nullable` kind accepts one); an empty `raw` is the first page; `Decode(raw)` is
`DecodeFor(raw, "", ValueTime.Nullable())`.
Pre-launch:
a cursor issued before the deploy is refused once and the web restarts the list from its first page (plan 2 Task 1
makes every infinite list do so on `invalid_cursor`). Existing callers keep `SortValue`; nothing else changes for them.

### 4.4 Filters on the wire

| Kind           | Wire                                                                                                                                       | SQL                                                                                                     | Notes                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| choice (multi) | repeated `k=a&k=b` (≤ 25 values)                                                                                                           | `col = ANY($n::text[])`, NULL = off                                                                     | every enum filter becomes multi in place; one value still works                                                    |
| date range     | `<f>_from`, `<f>_to` `YYYY-MM-DD`, inclusive                                                                                               | half-open instants `[from 00:00, to+1 00:00)` on the company's business-day offset (orders RW2-3 canon) | codes `invalid_<f>_from`, `invalid_<f>_to`, `invalid_<f>_range`                                                    |
| amount range   | `<f>_min`, `<f>_max` paise integers                                                                                                        | `col >= $min AND col <= $max`                                                                           | codes `invalid_<f>_min/_max/_range`                                                                                |
| flag           | `k=true`                                                                                                                                   | literal arm                                                                                             | `false` and blank mean off                                                                                         |
| owner / team   | `owner=<membership>` (repeated), `team=<membership>`, `owner=none` (unassigned, where the list has a pool; alone, never with other owners) | `owner_col = ANY($members)`, plus the pool arm                                                          | resolved in Go: §4.6; replaces CRM's `assignee` and `unassigned` (a request carrying them is `400 invalid_filter`) |
| text search    | `q`                                                                                                                                        | prefix range on a stored key                                                                            | §4.5                                                                                                               |
| record id      | `<record>_id=<uuid>`                                                                                                                       | equality                                                                                                | business records only                                                                                              |

Shared parser `internal/common/listquery` (kernel leaf): `ParseSort`, `ParseSortFor`, `Multi`, `DateRange`,
`AmountRange`, `Flag`, `Owners`, `PrefixQuery`; a list's ports file declares its `ListSpec` (`Key`, offered sorts,
`ViewSorts`, filters, `PageKeys`: the member page-filter keys a saved view may store) once and both the list handler and
the export handler (1.15) parse through it. Every module's `ListSpecs()` and the web-only keys (`targets.targets`,
`notifications.inbox`) form one registry (`cmd/internal/listregistry`): one list-key namespace for Go, the web's
`ListConfig.key` and saved views. Codes: `invalid_sort`, `sort_not_offered`, `too_many_values`, `invalid_filter`,
`invalid_<f>_from/_to/_range/_min/_max`, `phone_query_too_short`, `search_query_too_short`, `search_query_too_long`,
`invalid_cursor`, and the existing `customer_query_too_broad` for a customer name search that matches too many.

### 4.5 Search

New searches are **prefix ranges over a stored `COLLATE "C"` key** (`key >= lower(q) AND key < lower(q) || chr(1114111)`),
the only form an index serves behind row-level security (measured in `crm/adapters/lead_directory_integration_test.go`:
trigram and `ILIKE` fell back to a bitmap scan of the company). Kinds: name (lower-cased trimmed name), number
(document number as printed, upper-cased), phone (the 10 national digits, `right(phone_e164, 10)`: ≥ 10 typed digits
is an exact match, 4–9 a prefix), GSTIN (exact, upper-cased). A list whose party lives in another module (orders by
customer) resolves the text through the owner module's directory port into at most 500 ids, then `= ANY` (the existing
`customer` filter canon).

### 4.6 Owner, team and scope

`leadscope.Scope` gains `Narrow(requested []string, unassigned bool) (members []string, pool bool, restricted bool)`: the
requested owners (a `team=` member expanded to its subtree through the module's existing `TeamReader`, leavers
included, H4), intersected with what the caller may see; `pool` only for a caller who sees unassigned leads. An intersection that is empty answers an empty page (member ids are not records: no 403,
no 404). A restricted read runs the **scoped statement**: a `LATERAL` per member over `(tenant_id, owner, sort expr, id)`,
each limited to the page, merged and limited (the `ListConsignmentNotesPageOfLeads` lane ST canon), so a rep's page
never walks the company. Lists whose records are linked to leads and not owned (receivables, orders by customer) take
owners as lead ids from CRM through the existing lead scope bridge (`cmd/internal/bridges/lead_scope.go`).

### 4.7 Plan gates

Per offered sort (and per null segment), one gate row: the statement, the reader's plan mode (custom when the reader uses
`pg.Transactor.JoinTxPgxTenantCustomPlans`, else custom AND generic), the data shapes (an empty filter set, each
filter the list marks selective), the exact index set, no `Seq Scan`, and no `Sort` node over more than a page in the
custom plan (a scoped `LATERAL` statement states its bound instead: `WantSorts` with a `SortBound`). Seeded big
companies (≥ 10,000 rows) beside a 5,000-company `pgtest.Tail`. A table-driven helper `pgtest.SortGate` runs the rows so
a module's gate file is one table.

### 4.8 What a list answers

Unchanged page shape (`items`, `has_more`, `next_cursor`). Every list answers `sort` (the applied value) at the top
level so the web can show the sort the server used.

### 4.9 Later

Counts (X-22) add `count` capped at 1,001 through the same index (one statement per list). Bidirectional paging stays
out (ADR 0038).

### 4.10 Export and reports

The export route of a list (1.15) and the reports framework (4.1) parse through the list's `ListSpec` and run the same
sort statements with the page size of the exporter. Nothing here depends on 1.15 landing first; whichever lands second
moves the other's parse into the shared `ListSpec`. Once 1.15 has merged, a list change here updates its export
operation, the export's audit allow-list (a search text recorded as set, never its value) and the export e2e in the
same commit.

## 5. Web framework

- **`ListSortSpec`** per list (`{ options: [{ value: 'created:desc', label: 'Newest first' }], default }`, labels in
  `en.json`), **`createListSort(spec)`** mirrors `sort` in the URL (refuses a value not offered), **sort menu** in
  `ListToolbar` (`sort` prop; a `DropdownMenu` radio group "Sort: Newest first"; on phones the same menu).
- **The one sort and selection contract** (pre-flight A X1): `sort=key:dir`, repeated filter params,
  `ListSortSpec` / `createListSort` / `SortMenu` / `ListToolbar.sort`, `ListPane.selection` + `bulkActions` with the
  `ListRow` checkbox. The marketplace slice adopts it.
- **`FilterBar` kinds**: `multi-select` now maps to Go arrays (with `freeEntry` for typed values such as pincodes); new
  `amount-range` (rupees typed, paise sent), `number` (days, e.g. "expiring within N days"), `date` (one day, e.g. "not
  contacted since"), `member` (owner/team/requester: a typeahead over `createMemberPicker`, **page state**, chip named
  from `memberNamesQuery`; the field is injected by the feature, since components never import features). Date ranges
  use `DateRangePicker` with the presets of 1.13.
- **`ListConfig`** per list: `key` (Go's registry key), fields, URL and page schemas, `sort` as a spec or
  `(view, url) => spec` (a view or URL filter served by a dedicated statement narrows it, from `x-view-sorts`), register
  columns.
- **`createPageFilters(schema)`**: page-state filters (member ids, phone) with a `snapshot` like `createListSearch`
  (text never in `sessionStorage`), chips through `ListToolbar`'s `chips`.
- **`ListToolbar` is the one toolbar** of every list (Dispatch, Approvals, Targets, Roles, People and Companies join it:
  Q-7). It holds search, Filters, sort, a saved-views slot (the app renders `SavedViewsMenu` into it), the layout switch
  (list/register, accounts lists), an `export` slot (w1-registers-exports' `ExportAction`, params from the list config's
  params function plus `sort`) and bulk selection.
- **Bulk**: `createBulkSelection` + `BulkActionBar` adopted by `ListPane` (`selection`, `bulkActions: BulkAction[]`);
  phone `TabBar` bulk slot. Every bulk action is an entry in a feature's `bulk-actions.ts` array; no bespoke bulk bar.
  Selection is capped at the Go route's cap.
- **Saved views (3.13)**: `SavedViewsMenu` over Go `/v1/saved-views` (private or team, one default per list per
  person, chosen by `PUT /v1/saved-views/defaults/{listKey}`); a view stores URL filters, the member page filters the
  list's Go spec declares (`PageKeys`, membership ids only: typed names and phones are never saved), sort, layout and
  columns. Opening an app with no filters in the URL applies the person's default view (one `replace` navigation).
- **Register view (3.13)**: `ListRegister` = `DataTable` (server sorting wired to the list's `ListSortSpec`, Columns
  menu, a footer "Shown rows: N, total ₹X" over the loaded rows, plus Go's own totals where a list has them: the Due and
  payables ageing). Offered on Due, Customers, Bills, Payables, Payments (purchase), Stock, Orders, Quotations, Cheques.
- **Keyboard (3.17)**: one registry `src/lib/config/shortcuts.ts` read by `ShortcutSheet`: `j`/`k`/Enter in every
  `ListPane` (`createKeyboardListNav`), `/` focuses the search, `n` opens the app's first New entry, `x` toggles the row
  in a bulk list, record keys in `DetailPane` (`c` call, `w` WhatsApp, `l` log call, `e` edit), Ctrl+Enter submits
  `FormSheet`/`FormDialog`, Enter/Tab in `LineItemsEditor` moves cell to cell and adds a line at the end.
- **New menu (3.11)**: `nav.ts` `create` entries (New lead, New quotation, Record receipt, Record cheque, Add medicine,
  New supplier, Enter bill, Book goods in, New task), each `?new=1` on its app (the Purchase pattern); the phone
  `TabBar` keeps New whenever the person has any entry.

## 6. Every list: filters and sorts

**F** = filters (★ new in Go, page = page state), **S** = sorts (first is the default), **Q** = search. Wave: **P0** = 3.2,
**P1** = 3.12. "W" = web only. Plan: 3 = CRM Go, 5 = lists Go (lane letter).

| #    | List · endpoint                                                           | F                                                                                                                                                                                                                                                                                                                                                                           | S                                                                                                                                                                                                                                                                                                    | Q                                   | Wave · plan  |
| ---- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------ |
| L1   | Leads · `GET /crm/leads`                                                  | stage[], temperature[], source[], ★channel[], owner/team/`owner=none` (page), city[], ★district[], ★state[], pincode[], business type[], medicine system[], product range[], dosage form[], ★created range, ★converted range, ★last contacted range, ★not contacted since (date), ★follow-up (`overdue`, `today`, `week`, `none`), ★has phone / GST / DL, missing, handover | created ↓, created ↑, ★last contacted ↓, ★last contacted ↑, ★next follow-up ↑, ★name ↑, ★name ↓, ★temperature (hot first); never contacted come first on last contacted ↑ and last on ↓ (the oldest), no follow-up last; the Unassigned, handover, manual-source and missing views offer newest only | name, ★phone (page), ★GSTIN         | P0 · 3       |
| L2   | Follow-ups · `GET /crm/reminders`                                         | ★due (`overdue`, `today`, `upcoming`), ★due range, type[], responsible=me, owner/team (page; owner = the reminder's `assigned_to`), lead                                                                                                                                                                                                                                    | due ↑, ★due ↓                                                                                                                                                                                                                                                                                        | ★lead name, ★phone (page)           | P0 · 3       |
| L3   | Quotations · `GET /orders/quotations`                                     | status[], customer, ★owner/team (page), placed range, ★amount range, ★needs approval (an open approval request)                                                                                                                                                                                                                                                             | placed ↓, ★placed ↑, ★amount ↓, ★amount ↑                                                                                                                                                                                                                                                            | customer, ★number                   | P1 · 5A      |
| L4   | Orders · `GET /orders/orders`                                             | status[] (wire `status`, now repeated), customer, ★owner/team (page), placed range, ★amount range, ★invoiced, ★dispatched                                                                                                                                                                                                                                                   | placed ↓, ★placed ↑, ★amount ↓, ★amount ↑                                                                                                                                                                                                                                                            | customer, ★number                   | P0 · 5A      |
| L5   | Due · `GET /orders/receivables`                                           | status, bucket, customer, ★owner/team (page), ★issued range, due range, ★outstanding range, ★cheque in hand, missing                                                                                                                                                                                                                                                        | due ↑, ★outstanding ↓, ★outstanding ↑, ★issued ↓                                                                                                                                                                                                                                                     | customer, ★invoice number           | P0 · 5A      |
| L6   | Customers · `GET /orders/customer-accounts`                               | ★hold, ★over limit, ★has overdue, ★owner/team (page)                                                                                                                                                                                                                                                                                                                        | oldest due ↑ only (outstanding and overdue are computed per page, not stored; money sorts live on Due)                                                                                                                                                                                               | ★name, ★phone, ★GSTIN (CRM ids)     | P0 · 5A      |
| L7   | Cheques · `GET /orders/cheques`                                           | view, customer, ★cheque date range, ★amount range, ★bank name                                                                                                                                                                                                                                                                                                               | ★cheque date ↑, ★cheque date ↓, ★amount ↓                                                                                                                                                                                                                                                            | customer, ★cheque number            | P1 · 5A      |
| L8   | Deposit slips · `GET /orders/deposit-slips`                               | ★bank account[], ★date range, ★state[]                                                                                                                                                                                                                                                                                                                                      | date ↓                                                                                                                                                                                                                                                                                               | ★slip number                        | P1 · 5A      |
| L22  | Approvals · `GET /orders/approvals`, `GET /permission-requests`           | box, kind, ★requester (page), ★date range                                                                                                                                                                                                                                                                                                                                   | ★oldest ↑ (default), newest ↓                                                                                                                                                                                                                                                                        | —                                   | P1 · 5A + 5E |
| L25  | Targets · `GET /sales-targets`                                            | period, ★team (page), ★achievement band (W)                                                                                                                                                                                                                                                                                                                                 | achievement ↓ (W), name ↑ (W)                                                                                                                                                                                                                                                                        | —                                   | P1 · W       |
| L9   | Stock › Medicines · `GET /inventory/products`                             | status, category[], dosage form[], manufacturer[] (W today), ★drug schedule[], ★GST rate[], ★HSN prefix, low stock, ★out of stock, quarantined (W today), expiring within N days (W today), ★own brand, missing                                                                                                                                                             | created ↓, ★name ↑, ★on hand ↓, ★on hand ↑, ★nearest expiry ↑, ★stock value ↓                                                                                                                                                                                                                        | SKU or name                         | P0 · 5B      |
| L10a | ★Batch register · ★`GET /inventory/batches` (`inventory.stock.read`)      | `product_id`, ★`status` (sellable, quarantined, expired, all), ★`expiring_within_days`, ★`has_stock`, ★`expiry_from/_to`, ★`maker`                                                                                                                                                                                                                                          | ★expiry ↑ (undated last), ★quantity ↓, ★received ↓                                                                                                                                                                                                                                                   | ★`q` (batch number)                 | P1 · 5B      |
| L10b | ★Movement register · ★`GET /inventory/movements` (`inventory.stock.read`) | ★`occurred_from/_to`, ★`type`[], `product_id`, `batch_id`                                                                                                                                                                                                                                                                                                                   | ★`occurred:desc`, ★`occurred:asc`                                                                                                                                                                                                                                                                    | —                                   | P1 · 5B      |
| L11  | Dispatch · `GET /dispatch/consignment-notes`                              | status[] (view), ★carrier[], ★created range, ★dispatched range, ★failure reason[], ★owner/team (page, via leads)                                                                                                                                                                                                                                                            | created ↓, ★dispatched ↓ (not dispatched last), ★expected delivery ↑ (none last)                                                                                                                                                                                                                     | ★docket number, ★customer (CRM ids) | P1 · 5C      |
| L12  | Purchase orders · `GET /purchase/orders`                                  | view, supplier[], ★order date range, ★expected overdue, ★amount range                                                                                                                                                                                                                                                                                                       | date ↓, ★date ↑, ★expected ↑, ★amount ↓                                                                                                                                                                                                                                                              | number, supplier                    | P1 · 5D      |
| L13  | Goods in · `GET /purchase/goods-receipts`                                 | to bill, supplier[], ★date range                                                                                                                                                                                                                                                                                                                                            | date ↓, ★date ↑                                                                                                                                                                                                                                                                                      | number, supplier                    | P1 · 5D      |
| L14  | Bills · `GET /purchase/bills`                                             | supplier[], ★bill date range, ★due range, ★paid state[], ★review[], ★amount range                                                                                                                                                                                                                                                                                           | ★bill date ↓, ★bill date ↑, ★due ↑, ★amount ↓                                                                                                                                                                                                                                                        | number, ★supplier invoice number    | P1 · 5D      |
| L15  | Payables · `GET /purchase/payables`                                       | bucket, supplier[], missing, as of, ★due range, ★amount range                                                                                                                                                                                                                                                                                                               | due ↑, ★outstanding ↓                                                                                                                                                                                                                                                                                | —                                   | P1 · 5D      |
| L16  | Supplier payments · `GET /purchase/payments`                              | supplier[], ★date range, ★mode[], ★bank account[], ★amount range, ★unapplied                                                                                                                                                                                                                                                                                                | ★date ↓, ★date ↑, ★amount ↓                                                                                                                                                                                                                                                                          | ★reference                          | P1 · 5D      |
| L17  | Debit notes · `GET /purchase/debit-notes`                                 | ★supplier[], ★date range, ★status[], ★unapplied                                                                                                                                                                                                                                                                                                                             | date ↓                                                                                                                                                                                                                                                                                               | number                              | P1 · 5D      |
| L18  | Suppliers · `GET /purchase/suppliers`                                     | active, kind[], missing, ★state[], ★has payable                                                                                                                                                                                                                                                                                                                             | ★name ↑ (default), created ↓, ★payable ↓                                                                                                                                                                                                                                                             | name, ★GSTIN                        | P1 · 5D      |
| L19  | Packing material · `GET /purchase/materials`                              | active, ★below reorder                                                                                                                                                                                                                                                                                                                                                      | ★name ↑, ★stock ↑                                                                                                                                                                                                                                                                                    | ★name                               | P1 · 5D      |
| L20  | Reorder · `GET /purchase/reorder-suggestions`                             | ★supplier, ★category                                                                                                                                                                                                                                                                                                                                                        | ★shortfall ↓                                                                                                                                                                                                                                                                                         | —                                   | P1 · 5D      |
| L21  | Job work · `GET /purchase/job-work-challans`                              | open, worker[], ★date range, ★return overdue                                                                                                                                                                                                                                                                                                                                | date ↓, ★return due ↑                                                                                                                                                                                                                                                                                | number                              | P1 · 5D      |
| L23  | Team · `GET /users`                                                       | owned by the people slice (people-go Task 3); not in this slice's plans                                                                                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                                      |                                     | people       |
| L24  | Roles · `GET /roles`                                                      | status                                                                                                                                                                                                                                                                                                                                                                      | name (as today)                                                                                                                                                                                                                                                                                      | name (W)                            | —            |
| L26  | Import inbox · `GET /imports/inbox`                                       | kind, status, import                                                                                                                                                                                                                                                                                                                                                        | as today                                                                                                                                                                                                                                                                                             | —                                   | —            |
| L27  | Notifications · `GET /notifications`                                      | state, category (W)                                                                                                                                                                                                                                                                                                                                                         | newest                                                                                                                                                                                                                                                                                               | —                                   | P1 · W       |
| L28  | Activity · `GET /tenants/{id}/audit/events`                               | actor, date range, ★module[], ★`record_id` (repeated, ≤ 20; from a record link)                                                                                                                                                                                                                                                                                             | newest                                                                                                                                                                                                                                                                                               | —                                   | P1 · 5E      |
| L29  | Operator tenants, people, platform access                                 | as today                                                                                                                                                                                                                                                                                                                                                                    | as today                                                                                                                                                                                                                                                                                             | as today                            | —            |
| T1   | ★Tasks · `GET /tasks/work-items`                                          | state[], type[] (without the removed lead types), priority[], ★assignee/team (page), lead (the customer a cheque follow-up is about), due range                                                                                                                                                                                                                             | ★due ↑, ★created ↓, ★priority ↓                                                                                                                                                                                                                                                                      | —                                   | P1 · 5E      |

Every row also gets: empty, loading and error states (`EmptyState`, `LoadingState`, `QueryState`), the phone layout
(toolbar wraps, sort and filters in their menus, bulk in the tab bar), and export when 1.15 lands.

## 7. The daily loop

### 7.1 Lead phone search (3.3)

`GET /crm/leads?phone=<digits>` and `GET /crm/reminders?phone=`: digits only after stripping `+91`, a leading `0`,
spaces and dashes; 10 digits = exact, 4–9 = prefix of the national number, fewer = `400 phone_query_too_short`.
Stored key `phone_key text COLLATE "C" GENERATED ALWAYS AS (right(phone_e164, 10)) STORED` with
`idx_crm_leads_tenant_phone_key (tenant_id, phone_key, id)` and the scoped `LATERAL` form. Web: one search box; digits
search phone, anything else the name.

### 7.2 Follow-ups list (3.4)

Leads › **Follow-ups** (`/leads/followups`, a new `leadview` value; the open row opens its lead in the pane):
Overdue / Today / Upcoming as a URL filter (`due=`), mine (`responsible=me`) by default for a rep, owner/team (page)
for a manager, type, lead name or phone. Rows: lead name, city, phone (tap to call / WhatsApp), due time, type, notes,
owner. Actions: **Done** (`POST /crm/reminders/{id}/sent`), **Reschedule** (new `POST /crm/reminders/{id}/reschedule`
`{due_at, notes?}` on the same aggregate, event `crm.reminder_rescheduled.v1`; it clears `due_notified_at` so the new
time reminds again), **Open lead**. Home's follow-ups "View
all" lands here (CQ2). Go answers each reminder row with `lead_name`, `lead_phone_e164`, `lead_city` (one batched read,
`ListLeadContactsByIDs`).

### 7.3 Tap to call and WhatsApp (3.5)

`ContactActions` (shared component): Call (`tel:+91…`) and WhatsApp (`https://wa.me/91…?text=…`, template per context:
lead greeting, follow-up, payment reminder) on lead, customer and supplier rows and details. `whatsappLink(phone, text)`
in `src/lib/utils/contact-links.ts` replaces `payments/view-models.ts whatsappReminderLink`'s link building (reuse rule:
second use). After a Call tap, when the tab is visible again, the lead's pane offers "Log this call" (opens
`LogCallDialog`). Q-3's dead copy goes.

### 7.4 Reminders that remind (3.6)

- CRM job `reminder_due_scan` (River, every minute): pending reminders with `due_at <= now + 10 min` and
  `due_notified_at IS NULL`, `FOR UPDATE SKIP LOCKED`, at most 500 a run, one reminder per transaction:
  `Reminder.MarkDueNotified(now)` + event `crm.reminder_due.v1` (one event per fact, ADR 0083).
- Notifications subscribes: category `reminder`, source `reminder` (target: the lead), to the reminder's responsible
  member (custody) else its assignee.
- `crm.lead_converted.v1` → category `lead_converted` to the lead's owner when someone else converted it, and to the
  owner's direct manager.
- Web: the unread count polls every 60 s while the tab is visible (`refetchInterval`, not in background).

### 7.5 One to-do surface (3.7)

Remove the Tasks `call_logged` subscriber and, by the same decision (CRM's mature-lead reminder owns the reorder
follow-up), the Tasks `lead_converted` subscriber; their commands and work-item types `callback_reminder` and
`reorder_reminder` go (CHECK constraint updated, pre-launch, no backfill; the migration never deletes rows). Cheque
follow-ups stay in Tasks (accounts work, not a lead follow-up).

`LogCallRequest` gains the callback window (`callback_window_start_at`, `callback_window_end_at`, both or neither,
`422 invalid_callback_window`); CRM's own `call_logged` subscriber creates the one callback reminder from it.

**One to-do per intent:** marketplace routing's `first_call` reminder is created only when the lead has no pending
reminder (an imported lead's follow-up, a callback); a later routing moves pending reminders as assignment does.

### 7.6 Leads importer (3.8)

The company's lead workbook: sheets **Read me**, **Team** `[Name, Mobile, Email]`, **Leads** `[Source key, Name,
Contact name, Mobile, Email, Address 1, Address 2, City, District, PIN, State, GSTIN, PAN, Drug licence numbers, Has drug
licence, Has GST, Business type, Medicine system, Order value, Buying within, Product ranges, Dosage forms, Stage,
Temperature, Lost reason, Next follow-up, Owner name, Owner mobile, Owner email, Lead notes, Filled from]`,
**Follow-ups** `[Lead key, Date, Outcome, Notes, By, Filled from]`, **Lists** (ignored: the sheet's dropdown values).

- Two new bulk-import kinds (ADR 0080/0081 contract): `leads` → `POST /api/v1/crm/leads/bulk` (+ `/retry`) and
  `lead_follow_ups` → `POST /api/v1/crm/follow-ups/bulk` (+ `/retry`); permission `crm.leads.import` (admin tier).
- **Team is a lookup, not an import**: the web resolves `Owner name` to the Team row's mobile/email when the Leads row
  has neither, and `By` likewise; Go matches owners exactly as customers do (`owner_mobile`, `owner_email`, the pending
  owner claim of workbook v1 "The customer's owner").
- Leads rows: a phone another lead of the company holds is `to_fix` `clashes_with` naming that lead (a prospect is its
  phone; unlike a customer, who is its MARG code); `Stage` any of the six (converted lands converted; lost lands with
  lost-reason code `other` and the row's text, or "Not given (imported)" and note `lost_reason` `defaulted` when blank);
  `Next follow-up` (date or date-time; a date means 10:00 in the company's day) → one pending `manual` reminder for the
  owner (or the importer when unowned); `Lead notes` → one append-only lead note (the one notes concept, §7.11; 1.7's
  editable profile notes are dropped); `Product ranges` and `Dosage forms` split on `,` or `;`. The note and the reminder
  are their own aggregates: the chunk stores them on the lead row as pending values and an in-module subscriber of
  `crm.leads_imported.v1` writes them, idempotently.
- Follow-ups rows: a call log on the lead (`Outcome` mapped to the call outcomes, unknown → `other` with note);
  `logged_at` = `Date`; logged by the matched member, else the importer with `by_name` kept; no reminder is created from
  a past follow-up. Source key per row = `<Lead key>|<Date ISO>|<n>` (n = its order among that lead's rows of that
  date), made by the web reader, stable for one file.
- Web: a "Leads workbook" book in `features/imports` (the `book` machinery), `ImportAction` in Leads, template
  `static/import-templates/leads.xlsx`.

### 7.7 MARG converter (3.9)

`POST /api/v1/imports/marg-conversions` (multipart: the MARG export files) answers `200` with the workbook v1 file
(base64) and a conversion report (per sheet: rows read, rows written, rows dropped with reasons). A pure transform in
`internal/imports/domain/marg` (no database), audited at the edge as every write route. The web hands the workbook to
the existing in-app whole-workbook import (preview, row errors, approve). The MARG export layouts are written down
first (`docs/import/marg-exports.md`, plan 8 Task 1) from the controller-supplied spike reader; synthetic fixtures only.
The upload passes the BFF through the program's shared task X1 (per-path body caps with streaming for import uploads);
Go's limits equal X1's cap for the route; this slice never changes `BODY_SIZE_LIMIT`. A credit balance lands as the
opening kinds apply-credit's opening import accepts.

### 7.8 Global record search (3.10)

New composing module `internal/search` (no schema; the Home module pattern): `GET /api/v1/search/records?q=&limit=`
answers groups `leads`, `customers`, `orders`, `quotations`, `invoices`, `products`, `batches`, `suppliers`, `cheques`,
each from its module's own query handler within the caller's scope and permission, 200 ms per group, `has_partial`.
Kinds by input: digits → phone (leads, customers, suppliers) and numbers; `[0-9A-Z]{15}` → GSTIN; else name and number
prefixes. Each group sends its own list's wire filter (invoices: w1-documents' `number`); no module statement changes
for search. Codes `search_query_too_short`, `invalid_page_size` (limit 1–10). Web: `CommandPalette` adds a "Records" group per kind for company users; each kind opens through
`RECORD_OPENERS` (path-id apps open by path; a customer opens its lead).

### 7.9 Bulk actions (3.14)

Leads: reassign (existing `bulk-assign`, ≤ 500), stage, temperature, add a reminder (new `bulk-stage`,
`bulk-temperature`, `bulk-reminders`, one transaction of at most 200 leads, the bulk-assign shape: per-lead skips with
a `code`, never a partial failure; bulk stage to lost sends the text and lands code `other`), export selected (1.15 with
`id=` repeated). The Unassigned view's bulk assign is plan 4's; the marketplace adds Distribute as one more action on
the same array. Dispatch: mark dispatched (≤ 100); print challans waits for 1.10. Approvals: approve selected discounts
and write-offs (≤ 50). Stock: deactivate / reactivate selected products (≤ 200). Every bulk action on the web is an
entry in `ListPane.bulkActions`.

### 7.10 Tasks app (3.15)

New dock app **Tasks** (`/tasks/[view=taskview]/[[id=uuid]]`, views My tasks, Team, Done): create, start, complete,
cancel, reassign, dashboard tiles (open, overdue, due today); filters and sorts row T1. Only non-lead work (D3). A
path-id app (its `[[id]]` is a work item). Its `phonePriority` among the four TabBar slots is the owner's call.

### 7.11 CRM depth (3.16)

Each its own task group (plans 3 Task 13, 9, 10): record history (`RecordHistory` on audit rows by repeated
`record_id`, ≤ 20: a lead and its merged losers; `GET /crm/leads/{id}/history`), append-only lead notes (plan 3: the one
notes concept), lost-reason catalogue (code required on every new stage change; import and bulk stage map to `other`
with the text) + reopen (lost → contacted), undo of convert, Log call with callback window (plan 3) and outcome-driven
next step, multiple contacts and phones, duplicate detection and merge, channel taxonomy and campaign tag, customer
drug-licence register.

- **Undo convert is a saga** on Orders' customer-account aggregate: CRM marks the lead's undo pending
  (`crm.lead_conversion_undo_requested.v1`; `crm.leads.manage`, within 7 days); Orders locks the account and refuses
  (`orders.customer_account_close_refused.v1`, `has_commerce` or `account_not_ready`) if it has any quotation, order or
  receivable, else moves the account to `closed` (`orders.customer_account_closed.v1`), a state that refuses new
  quotations and order confirmations (`409 customer_not_active`); CRM then reverts the stage
  (`crm.lead_conversion_undone.v1`) or records the failure. A failure leaves both untouched. A later conversion reopens
  the account. The web polls the lead until the saga settles.
- **Merge:** the loser is marked `merged` with `merged_into`, never deleted; only an unconverted lead may be merged away
  (`409 merge_loser_converted`; a prospect has no customer account, so nothing commercial hangs on it); its pending
  reminders move to the winner one per transaction (`crm.reminder_reassigned.v1` with `from_lead_id`, `lead_id`).
- **Licences** use the shared `internal/common/druglicence` vocabulary (w1-documents: forms list, `valid_from`,
  `valid_to`, active / inactive). Quotation warns on an expired, unknown-expiry or missing licence; an order with a
  Schedule H/H1 line is blocked on a known-expired licence (`licence_expired`) and when the customer has no licence on
  file (`licence_missing`: a sale without the buyer's licence is not allowed; controller ruling 2026-12-17), through an
  Orders replica (event-carried `crm.lead_licences_changed.v1`, newer `occurred_at_utc` wins); a licence with no expiry
  date only warns.
- **Channel** ("how the customer came to the company") is separate from `source` ("how the lead entered LeadKart");
  marketplace and import are sources, not channels.

## 8. Data model (new)

| Module          | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| common          | `pagination.Cursor` v2 (with the null segment); `listquery` (kernel leaf); `leadscope.Scope.Narrow`; `pgtest.SortGate`; `cmd/internal/listregistry`                                                                                                                                                                                                                                                                                                                                                                                        |
| crm             | `crm_leads`: `last_contacted_at`, `next_follow_up_at`, `phone_key`, `gstin_key`, `temperature_rank`, `city_key` (generated), `pending_note`, `pending_follow_up_at` (import), sort and null-segment indexes; `reminders.due_notified_at`; `call_logs.import_id`, `source_key`, `by_name`; `lead_notes` (plan 3); 3.16: `lead_contacts`, `lost_reason_code`, `converted_from_stage`, `conversion_undo_requested_at`, `conversion_undo_failed_reason`, `merged_into_id`, `merged_at`, stage `merged`, `channel`, `campaign`, `lead_licences` |
| identity        | `saved_views` (with `name_key`), `saved_view_defaults`; audit log `module` and `record_ids` (generated)                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| inventory       | `product_stock_facts`; batch `batch_number_key`, products `name_key`                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| orders          | sort indexes, generated keys; 3.16: customer account state `closed`, `customer_licence_replica`                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| purchase        | `supplier_balances`; sort indexes, generated keys                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| dispatch, tasks | sort indexes, generated keys; tasks `priority_rank`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| tasks           | work-item types `callback_reminder`, `reorder_reminder` removed                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

Every migration's version and every ADR number is assigned at merge time, monotonic on `main`; plans name migrations
`<next>_<name>.sql`.

## 9. Events

New: `crm.reminder_due.v1`, `crm.reminder_rescheduled.v1`, `crm.leads_imported.v1` (one per landed chunk, the shape
of `crm.customers_imported.v1`: chunk facts, `tenant_id`, `lead_ids`), `crm.follow_ups_imported.v1`,
`crm.lead_note_added.v1` (plan 3); 3.16: `crm.lead_reopened.v1`, `crm.lead_conversion_undo_requested.v1`,
`orders.customer_account_closed.v1`, `orders.customer_account_close_refused.v1`, `crm.lead_conversion_undone.v1`,
`crm.leads_merged.v1`, `crm.lead_licences_changed.v1`; optional new fields `lost_reason_code` on `crm.lead_lost.v1`
and `from_lead_id`, `lead_id` on `crm.reminder_reassigned.v1`. All carry `tenant_id` and `occurred_at_utc`. Each joins
`internal/architecture/testdata/released_events.txt` (ADR 0082) with its golden line.

## 10. Calls made in writing this (controller's calls)

1. The ADR number and every migration version are assigned at merge time, monotonic on `main`, never reserved; the
   draft is §4.
2. One statement per sort, never dynamic `ORDER BY` (sqlc only); both directions are separate statements.
3. Cursors carry `v: 2` and the sort; pre-launch, in-flight cursors are refused once and lists restart. Nulls are a
   cursor state (two segments), never a placeholder value.
4. Owner/team filters are page state on the web and narrowed by `leadscope.Scope.Narrow` in Go; an empty
   intersection is an empty page.
5. New text search is prefix-only over stored `COLLATE "C"` keys (no trigram behind RLS).
6. Sort values a module lacks are stored by in-module projections (CRM lead columns, Inventory `product_stock_facts`).
7. Customer city/state filters on orders, Due and dispatch wait for an event-carried copy (backlog), because CRM emits
   no profile event today.
8. Due sorts by stored `outstanding_paise` (stored as shown since apply credit). Customers keeps its one order
   (oldest due); its outstanding and overdue are per-page values, never sort keys.
9. Saved views live in Identity (`saved_views`), private or team (the creator's reporting subtree), archived not
   deleted, at most 50 per person per list; one default per person per list in its own row
   (`saved_view_defaults`, `PUT /v1/saved-views/defaults/{listKey}`); list keys come from the one registry; the page
   payload holds only the list's declared member keys; the register layout and columns are part of the view.
10. The Tasks `lead_converted` subscriber goes with `call_logged` (D3: the CRM mature-lead reminder owns reorder
    follow-ups).
11. The leads workbook's Team sheet is a lookup for names, never a member import.
12. A Leads row whose phone a company lead holds is to fix (clashes_with), unlike a customer row (blanked).
13. Follow-ups rows become call logs; their source key is made by the web reader.
14. The MARG converter answers the workbook to the browser and the existing workbook import lands it; no new landing
    path.
15. Record search is a new composing module `internal/search` at `GET /api/v1/search/records`; the operator
    `GET /api/v1/search` stays.
16. Undo convert is a saga on Orders' customer-account aggregate (closed state, refusal on any quotation, order or
    receivable), within 7 days; merge only an unconverted loser.
17. Register totals are the loaded rows' (labelled "Shown rows"), plus Go's aggregate where a list already has one.
18. A default saved view applies by one `replace` navigation when the URL has no filters; the first screen reads the URL.
19. One notes concept: append-only lead notes (plan 3); 1.7's editable profile notes are dropped.
20. One to-do per intent: a call's callback window makes the one callback reminder (CRM); routing's `first_call`
    reminder only when the lead has no pending reminder.
21. One bulk path: `ListPane.bulkActions`; the Unassigned bulk assign is this slice's, Distribute joins it.
22. This slice owns `GET /inventory/batches`; w1-registers' Batches export attaches to it. People owns L23 Team.
23. MARG uploads pass the BFF through program task X1 (per-path caps, streaming); no `BODY_SIZE_LIMIT` change here.

## 11. Dependencies on other slices

- 1.7 customer master fields (Go `Extra` write path: email, PAN) before 3.8 lands email; notes are lead notes (plan 3),
  not a profile field.
- 1.13 `DateRangePicker` presets (filter bars use them when present).
- 1.15 shared exporter; w1-registers-exports' `ExportAction` and filter builders (moved into each list's toolbar
  `export` slot); its Batches export attaches to this slice's batch register.
- 1.12 (w1-documents) invoice list's `number` search (record search) and `internal/common/druglicence` (licences).
- 1.10 document engine (dispatch bulk print).
- 2.8 Distribute: an action added to the Unassigned view's `bulkActions` array (this slice owns bulk assign there); the
  marketplace adopts this slice's sort and selection contract.
- 0.3 apply credit (Go: receivables columns for Due sorts, opening credit kinds; web: Receipts view, Record receipt
  sheet).
- Program shared web task X1 (per-path BFF body caps with streaming) before the MARG web entry.
- People: owns L23 Team (people-go Task 3); wave P-5 builds on the Tasks app (3.15) and adds a review view.

## 12. Pre-flight amendments (2026-12-17)

Amended per `preflight-w3-lists-a.md` and `preflight-w3-lists-b.md` and the controller's pins: nulls as a cursor state
(§4.2, §4.3), view sorts and the list registry (§4.1, §4.4), `Narrow` with the pool (§4.6), the one sort, selection,
bulk and export contract (§5), list rows L1, L2, L3, L4, L6, L10a, L10b, L11, L23, L28, T1 (§6), the callback window
and one to-do per intent (§7.5), one notes concept and lost codes on import (§7.6), MARG through X1 (§7.7), search
wire names and codes (§7.8), bulk caps and ownership (§7.9), the undo-convert saga, merge, licences and channels
(§7.11), data model, events, calls 1, 3, 8, 9, 16, 19–23 and dependencies. Countered: none.

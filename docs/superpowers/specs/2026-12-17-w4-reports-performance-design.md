# Wave 4: reports, rep performance, Home widgets and company growth

Status: draft for the controller (2026-12-17), amended the same day per the pre-flight scans
(`preflight-w4-a.md`, `preflight-w4-b.md`) and the owner's decisions on Home fit and leaderboard names. Covers roadmap wave 4 features **4.1–4.8**
(`2026-12-17-product-roadmap.md` §3 wave 4 and §8). Gap ids: PA-R1–R5, PA-E1–E4, PA-W1/W3/W4, RPT-1–10, X-28, S25,
IN-03/04/13/20, PI-17 (audits `docs/product/2026-12-17-gap-audit/03-crm.md` §5–6, `04-platform-admin.md` §3.1–3.3,
`01-sales.md` S25, `02-purchase-inventory.md` IN-03/04/20, PI-17). Covers leadkart-go and leadkart-web.

Plans (one per lane, see §11): Go `…-go-1-report-framework`, `…-go-2-activity-model`, `…-go-3-sales-money-reports`,
`…-go-4-stock-crm-dispatch-reports`, `…-go-5-home-widgets`; web `…-web-1-report-framework`,
`…-web-2-performance-growth`, `…-web-3-standard-reports`, `…-web-4-home-widgets` (all
`docs/superpowers/plans/2026-12-17-w4-reports-performance-*.md`).

## 1. Intent

The owner runs the company from numbers: "all kinds of filters and sorting, reports, widgets, employee performance
tracking … company growth profile". Today Reports holds only Targets; Home has fixed "this month" cards that open app
roots; no query anywhere aggregates calls, follow-ups, conversions or collections per member (`04` §3.3). Wave 1
(w1-registers-exports) ships the minimal report contract v0, one `ReportPage`, the `reports.*` permission family and
audited exports for the GST registers. This wave turns that into the full product:

1. **One report framework** (4.1): a catalogue, period presets incl. Indian FY, filters, one group-by, compare with the
   previous period or year, every column sortable, totals over the whole filtered set, drill-down from every number to
   the filtered list, saved views, Excel/CSV/PDF export (PDF through the document engine), a permission per report
   group and an audit row per export.
2. **A rep activity read model** (4.2): an event-fed projection per member per business day in a new `analytics`
   module, never reading another module's schema.
3. **Scorecards, leaderboards and activity targets** (4.3, 4.4, 4.6) on that model, with the reporting tree's roll-up.
4. **The standard reports of every module** (4.5), each owned by the module whose data it reads.
5. **Home widgets** (4.7): manager widgets, one Home period, drill-down from every number, per-person show / hide /
   reorder within the role's set.
6. **Company growth dashboard** (4.8): month on month, year on year and FY compare.

## 2. Scope

| Feature | Delivers                                                                                                                                                                                                                                                                                                                                                      | Plans                                       |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| 4.1     | Report contract v1 (= w1's v0 + `group`, `compare`, `sort`, `dimensions`, `ids` per row, compare values and totals, PDF); catalogue page; `ReportPage` v1 (group, compare, sortable columns, drill-down, saved views, print)                                                                                                                                  | go-1, web-1                                 |
| 4.2     | `analytics` module: policy and sales-target replicas, the fact tables and `member_days`, subscribers for CRM, Orders, Dispatch, Tasks, Platform and Identity events; new or widened events in Orders and CRM                                                                                                                                                  | go-2                                        |
| 4.3     | `GET /analytics/scorecards` (tree with own and team roll-up, targets, compare), `GET /analytics/scorecards/{membershipId}` (metrics, trend, compare); Performance page with team tree and member detail                                                                                                                                                       | go-2, web-2                                 |
| 4.4     | `GET /analytics/leaderboards`; Leaderboard page; Home leaderboard widget                                                                                                                                                                                                                                                                                      | go-2, go-5, web-2, web-4                    |
| 4.5     | 25 standard reports across Orders, CRM, Inventory, Purchase, Dispatch and Analytics (§7)                                                                                                                                                                                                                                                                      | go-3, go-4, go-2 (analytics reports), web-3 |
| 4.6     | Activity targets (calls, connected calls, new customers, collections, quotations, orders) per member per month; grid like sales targets; target vs actual on the scorecard                                                                                                                                                                                    | go-2, web-2                                 |
| 4.7     | Home `period`, new widgets (team follow-ups overdue, pool size and age, hot leads not called, load per rep, pipeline by stage, marketplace new leads, leaderboard, team activity today: the owner's default board adds pipeline and leaderboard after its first screen, every other one is opt-in through Customize, §9), per-member layout, drill-down links | go-5, web-4                                 |
| 4.8     | `GET /analytics/growth` (monthly series, YoY, FY compare); Growth page with top rising and falling products and territories from `GET /orders/reports/sales-movers` (go-3 Task 10, call 24)                                                                                                                                                                   | go-2, go-3, web-2                           |

## 3. Non-goals

- Scheduled or emailed reports (RPT-12, PA-R6: P2, no email or WhatsApp channel; ADR 0078's no-email rule).
- Incentive / commission slabs (RPT-11, P2).
- Field visits, check-ins or location in any metric (owner 2026-12-17: field-rep tracking out). "Visits" in RPT-9 is
  dropped from activity targets.
- A pivot builder or free-form query tool; company-default Home layouts by role (PA-W2, P2).
- The GST registers, the sales register / day book and the purchase register (1.14, 1.19: w1-registers-exports and
  w1-purchase-stock); this wave consumes their contract and adds analysis reports beside them.
- Stock valuation by weighted average (one method: batch cost, see §10 call 9).
- Backfilling the projection from history (pre-launch: no backfills; dev data is re-imported).

## 4. Decisions that bind this slice

- Roadmap D12 (Go export endpoint per list on one shared exporter, `*.export` permission, audit row per export),
  D13 (v0 first, framework in wave 4), D11 (one document engine: Go HTML templates → headless Chromium → PDF).
- Owner 2026-12-13/15: each module's schema is a separate database; modules cooperate by events; read bridges only
  through the owner's query handlers bound in `cmd/internal/bridges` (ADR 0085). The activity model never reads
  another module's tables; names and the reporting tree come through the existing identity bridges, as Targets and
  Home do (`internal/home/app/query/ports.go` `TeamReader`, `IdentityReader`).
- ADR 0082 (released event schemas: new fields optional only), ADR 0083 (one event per fact), ADR 0074 (writes
  answer the resource), ADR 0075/0076 (own / team / all from permissions, never role names; out of scope = 404),
  ADR 0087 (every write audited at the edge; an export is a GET and leaves its own audit row, D12).
- Owner: people and tenants never in a URL (web rule 10). A member's scorecard opens as page state; a report filter
  on a person lives in page state, never in the query string.
- Owner 2026-11-29: Home is per role from permission-gated widgets; never a locked teaser.
- 3.1 (w3-lists-daily): `sort=field:dir`, a keyset per sort, a composite index and a plan test per sort, the cursor
  version byte, multi-value filters, the owner/staff `FilterBar` kind in page state. Register reports use it.

## 5. Report framework (4.1)

### 5.1 Contract v1

w1-registers-exports defines v0 (plan `2026-12-17-w1-registers-exports-go.md` Tasks 2–3): `GET /api/v1/{module}/reports/{key}`
with the period (`from`, `to`), the report's filters, the envelope `key, title, period {from,to}, generated_at,
columns [{key,label,kind,total,priority}], rows (+ ref), totals, row_count, has_more`, kinds `text | date | money |
quantity | rate | flag`, its export (`…/export?format=csv|xlsx`, `authn.NoteExport` audit), the
`reports.<group>.view|export` permissions, refusals `invalid_period`, `period_too_long`, `report_too_large`,
`invalid_format`, limits `MaxPeriodDays = 366`, `MaxReportRows = 5_000`, in the ports-only kernel
`internal/common/tablehttp`. v1 extends that package (go-1), every addition optional, a report asking for nothing new
answers v0's bytes. go-1 binds to w1's exact names (pre-flight A S10, S12, S14): periods only through
`tablehttp.ParsePeriod` → `reportperiod.Period` (`reportperiod.ReturnPeriod` for FY quarters, which uses
`reportperiod.QuarterOf`, w1-registers-exports Go Task 2; `indianfy` was deleted on main b03919a0); columns through `ColumnMeta` + `CheckColumns` (a `rate` column may carry a total only
with its `ratio`); files through w1's `tablehttp.Run` / `Export[T]` (+ `PDF ReportPDF`, `FormatPDF`; `authn`'s export
audit accepts `pdf`); every report declared once as a `tablehttp.ReportDef` and mounted by `RegisterReports` (go-1
Task 6), which also answers `ReportKeys` and `ReportListSpecs` (§5.4); w1's orders and purchase report routes move into
defs in the same change:

| Query                                    | Meaning                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `group=<dimension>`                      | one dimension from the report's `dimensions`; rows become one per dimension value                                                                                                                                                                                                                                                          |
| `compare=previous_period\|previous_year` | the same report over the comparison window; adds per-row `compare` values, `compare_totals`, and `delta` / `delta_bps`                                                                                                                                                                                                                     |
| `sort=<key>:asc\|desc`                   | w3's `listquery` grammar (`listquery.Sort`, `invalid_sort` / `sort_not_offered`); any column with `sortable`, never `delta` (call 6); summaries sort in Go over their complete rows (the web sorts the same rows client side by the same comparator, web-1 `compareReportRows`), registers use w3's `listquery` sort options and cursor v2 |
| `limit`, `cursor`                        | registers only (one row per document); summaries answer every row up to `MaxReportRows`                                                                                                                                                                                                                                                    |
| `format=pdf` on `/export`                | the report rendered by the documents module (A4 landscape, letterhead header, parameters, table, totals, page x of y), at most `MaxPDFRows` = 2,000 rows (else 422 `export_too_large` with `max_rows: 2000`, the export refusal family; larger goes to Excel; controller ruling 2026-12-17, consolidation item 10)                         |

Response additions: `dimensions [{key,label}]`, `group`, `sort {column,dir}`, `compare_period {from,to}`,
`columns[].sortable`, `columns[].ratio {num,den}`, `columns[].compare` (bool), `rows[].key`, `rows[].ids` (the record
ids a drill-down needs: `customer_lead_id`, `product_id`, `batch_id`, `membership_id`, `invoice_id`, `order_id`,
`consignment_note_id`, `supplier_id`, `lead_id`, `cheque_id`, `cheque_return_id`, `approval_request_id`, `call_id`, as
the row has them), `rows[].compare`, `compare_totals`, `next_cursor` and `subtotals` (registers: labelled totals per
value of one column, e.g. collections by method; `RegisterPage.Subtotals`). A grouped summary's first column is the
dimension; exports keep the screen's column order and sort.

Rules:

- Totals are over the whole filtered set, never the page; a ratio column's total is recomputed from its parts.
- A summary report computes every group in SQL (one statement per window, `GROUP BY`, hash aggregate over the window's
  index range) and sorts in Go (`tablehttp.WriteReportV1`; the exporter uses `SortedRows` so a file keeps the screen's
  order). More than `MaxReportRows` rows in either window answers w1's **422 `report_too_large`** (`max_rows`), so
  the web says "More than 5,000 rows: narrow the filters". A register (`tablehttp.WriteRegister`) pages by w3's keyset
  with a fixed sort set per report, each with its composite index and `pgtest.SortGate` plan test.
- Compare windows (`tablehttp.ComparePeriod`): `previous_period` = the same length ending the day before `from`;
  `previous_year` = the same calendar dates one year earlier (29 Feb maps to 28 Feb). Rows join by key; a key only in
  one window shows the other as 0. `delta` and `delta_bps` (null when the base is 0) are computed in Go.
- Row scope is the module's own scope, unchanged: Orders reports read inside the orders lead restriction
  (own / team / all through `orders.orders.read_team|read_all`), CRM reports inside the lead scope, Analytics inside
  the member reach (§6.5). The report permission opens the report; it never widens rows (§10 call 3).
- PDF: `format=pdf` calls the reporting module's `tablehttp.ReportPDF` port, bound in `cmd/internal/bridges` to the
  documents module's `RenderReportHandler` (w1-documents, 1.10; ADR 0085); report PDFs are rendered on demand and not
  archived (they are not documents of record); the export audit row is written as for csv and xlsx; the renderer
  down answers documents' `503 renderer_unavailable`.
- Every report test runs `tablehttp/reporttest.Conform` (plain, per dimension, compared, every sort, register walk).

### 5.2 Catalogue and permissions

The catalogue is web config: w1's one `REPORTS: Record<ReportKey, ReportEntry>` in
`src/lib/features/reports/catalogue.ts`, grown in place by web-1 (pre-flight B F-B1; w1's `group` renamed `family`):
families (Sales, Money, Stock, Purchase, Dispatch, CRM, Marketplace, People and performance, Growth, Compliance, and
w1's GST and team families), each report with its key, module, title, description (how it differs from the nearest
list), `view` and `exportAccess` permissions and drill-down map; one dynamic route whose matcher is derived from
`REPORTS`, one gateway, one `ReportPage`, w1's print stylesheet. Go owns each report's columns, dimensions and filters
(returned on every answer, so the web never hard-codes a column). Report permission groups follow w1's shape
(`reports.<group>.view` opens, `reports.<group>.export` adds the files; `reports.sales`, `reports.gst`,
`reports.purchase` are w1's and reused here); go-1 Task 3 adds the rest:

| Permission                                            | Opens                                                                              | Seeded to (tenant.admin implies all)                                                                                                                 |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reports.sales.view\|export` (w1)                     | sales analysis (§7 rows 1–7) beside w1's sales register                            | w1's grants (Sales roles view, rows scoped to their own customers)                                                                                   |
| `reports.purchase.view\|export` (w1)                  | MSME outstanding beside w1's purchase registers                                    | w1's grants                                                                                                                                          |
| `reports.receivables.view\|export`                    | outstanding ageing, collections register, discounts and write-offs, cheque bounces | Accounts Manager (both) and Executive (view), Team Lead (view), Sales and Senior Manager (both)                                                      |
| `reports.stock.view\|export`                          | stock summary, stock as of a date / valuation, near expiry                         | Purchase Manager (both), Dispatch Manager, Accounts Manager, Office Administrator (view)                                                             |
| `reports.dispatch.view\|export`                       | dispatch register                                                                  | Dispatch Manager (both), Dispatch Executive, Office Administrator (view)                                                                             |
| `reports.crm.view\|export`                            | funnel, lost reasons, lead ageing, calls by hour                                   | Team Lead (view), Sales and Senior Manager (both)                                                                                                    |
| `reports.compliance.view\|export`                     | Schedule H / H1 / X sale register (Rule 65)                                        | Accounts Manager (both), Accounts Executive, Office Administrator (view)                                                                             |
| `reports.performance.view` / `.view_team` / `.export` | scorecards, rep activity, follow-up compliance, lead-source ROI; own / subtree     | every sales role view; Team Lead, Sales and Senior Manager view_team; managers export                                                                |
| `reports.leaderboard.view\|export`                    | leaderboards (names and numbers of others)                                         | Team Lead, Sales and Senior Manager, Owner view; managers export; never Sales Executive (owner 2026-12-17: reps see only their own rank and numbers) |
| `reports.marketplace.view\|export`                    | marketplace ROI                                                                    | Sales and Senior Manager                                                                                                                             |
| `reports.growth.view\|export`                         | growth dashboard                                                                   | tenant.admin only (implied)                                                                                                                          |
| `analytics.activity_targets.manage`                   | set activity targets of the members the caller reaches                             | exactly the roles holding `orders.targets.manage`                                                                                                    |

Exports are w1's: `/export` gated by view + export, one `authn.NoteExport` audit row (who, report key, filters, row
count, format).

### 5.3 Drill-down

Every number links to the list it summarises, filtered the same way (PA-W3): the web catalogue maps a report column to
a target, either a list app (`DrillApp`: `orders`, `invoices`, `leads`, `follow_ups`, `calls`, `receipts`,
`payments`, `quotations`, `stock`, `dispatch`, `bills`, `marketplace`, `targets`, `reports`) or a record route (a
receipt, quotation, order, invoice, consignment note, batch ledger), and builds the target's filters from the row's
`ids`, the report's filters and the period. One mapper, web-1's `drillTo(app, filters, people, caps)`, serves reports,
the Performance page and Home (pre-flight A S8); filters on a person go into page state (`goto(href, { state })`,
rule 10; the list's people key from `peopleKeyOf`); the rest into the URL, under the target list's own filter names.
The lists that do not exist yet come from their slices (invoices 1.12, follow-ups 3.4, receipts and payments 0.3);
go-4 adds the one no slice has: a CRM calls list (`GET /crm/calls?logged_by&from&to&outcome&lead_id&sort=logged:desc`,
keyset `logged_at desc, id desc`).

**Exceptions** (pre-flight B F-S17; owner to confirm): a number renders plain text, never a link to a list showing a
different number, when its target list lacks the filter (`PENDING_FILTERS` in web-1's `drill.ts`, each entry naming
the list and the plan that adds it; a test fails when the filter lands and the entry is stale), when it is a
calls-by-hour cell or a weekday / hour total (only the grand total drills), and the funnel's `reached` (until a leads
`reached_stage` filter exists). Unplanned filters today: invoices `kind`, `hsn`, `scheme`, lead source on invoices;
payments `overdue_bucket`; leads `reached_stage`, never-contacted.

### 5.4 Saved views

A report view (period preset, group, compare and filters in `url`; person filters in `page`; `sort`; hidden
`columns`) is a 3.13 saved view (w3-lists-daily: Go `/v1/saved-views` in identity, web `features/saved-views`,
`SavedViewsMenu`, payload `{v:1,url,page,sort,layout,columns}`) whose list key is `reports.<report key>` (e.g.
`reports.sales-by-party`); private or team, one default. Each report key is a `listquery.ListSpec` (`Key
"reports.<kebab-key>"`, its sorts and filters) answered by its module's `ports.ListSpecs()` through go-1's
`tablehttp.ReportListSpecs(defs)`, so w3's list registry and Identity's saved views accept it with no extra wiring
(pre-flight B F-B3). Until 3.13 lands the report page offers no saved views (the menu is absent, not disabled).

## 6. Activity read model (4.2)

### 6.1 Module

New module `internal/analytics` (schema `analytics`, FORCE RLS on every table, `domain / app / ports / adapters`).
It owns no business records except activity targets; every other table is an event-fed projection, listed in
`internal/architecture/db_schema_arch_test.go`'s projection map with its reason. Subscribers live in
`internal/analytics/ports/subscribers`, one per source event, each calling one `app/command` projection handler that
writes in one tenant transaction (`pg.TenantUnitOfWork`). Idempotency: the router's `IdempotencyMiddleware` plus a
natural key on every fact row (`ON CONFLICT DO NOTHING`); a counter moves only when its fact row was inserted or changed
state, so a replay with a new message id still counts once.

**Order independence** (pre-flight A B1). Topics are per module and the router retries, then dead-letters, so a
replayed event can arrive after later ones. Every projection gives the same numbers whatever the arrival order and
however often an event is redelivered: every fact, reversals included, is keyed by its source id and upserted by key
(refunds, refund reversals, cheque payments and returns, applications and their reversals, order bookings and
reopens); a fact whose predecessor is absent is stored as a tombstone the predecessor honours (a cancel before the
confirm, a reminder's outcome before its create); a move between members or days is guarded by the value it moves
from or by a sequence (`assignment_version`, `occurred_at`); derived "first" values (first response, a customer's first
day) are recomputed from the stored facts whichever lands first. Nothing relies on dead-letter ordering; go-2 Task 15
replays the whole flow out of order and twice. One ADR (ADR-ANALYTICS, number at merge) records the `analytics` and
`home` schemas; `pg.ApplicationSchemas` and leadkart-go's context map gain them (pre-flight A S15).

### 6.2 Attribution (who gets the credit)

The credited member travels on the source event; analytics never derives it from another stream (cross-topic order is
not guaranteed and a replay must give the same numbers):

| Metric                                   | Credited to                                                                                     | Source                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| calls, connected, leads touched          | the caller                                                                                      | `crm.call_logged.v1.logged_by_membership_id`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| leads new                                | the assignee (not a handover)                                                                   | `crm.lead_assigned.v1` (`handover` false), `crm.leads_registered.v1` items with an assignee                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| first response                           | the assignee; time from assignment to their first call on the lead                              | `lead_assigned` + `call_logged` (same topic, `assignment_version` guards order)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| converted, lost (by reason)              | the member who recorded it                                                                      | `crm.lead_converted.v1`, `crm.lead_lost.v1`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| follow-ups due / on time / late / missed | the reminder's assignee at its due time                                                         | `crm.reminder_created.v1`, `reminder_reassigned`, `reminder_marked_sent`, `reminder_cancelled`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| tasks completed                          | the actor                                                                                       | `tasks.work_item_completed.v1`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| quotations (count, value)                | the creator                                                                                     | **new** `orders.quotation_created.v1`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| orders (count, value)                    | the order's seller                                                                              | `orders.order_confirmed.v1` **+ `seller_membership_id`** (optional, ADR 0082)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| invoiced (pre-tax, net of credit notes)  | the order's seller                                                                              | `orders.invoice_issued.v1` **+ `seller_membership_id`, `taxable_paise`, `due_on`**; `orders.credit_note_issued.v1` (1.9) **+ `seller_membership_id`, `taxable_paise`**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| collected                                | the customer's owner when the money came in                                                     | one meaning, orders' Home rule (`HomeCollectedByDay`, apply credit plan 2; pre-flight A B2): receipts not cancelled and not transfers, by `received_on`, plus cheque payments by their paid day, minus cheque returns by their returned day; `orders.receipt_recorded.v1` **+ `received_on`, `credited_membership_id`**, `order_paid_by_cheque.v1` / `cheque_payment_returned.v1` **+ `credited_membership_id`, `customer_lead_id`** (orders resolves the customer lead's assignee through its existing `AssigneeOf` port); advance refunds and their reversals are not collections (a separate `refunded_paise`); go-2 pins analytics' month equal to Home's |
| days to collect                          | the invoice's seller; amount-weighted days from the invoice's business day to the application's | `orders.credit_applied.v1` items on invoices (apply credit plan 2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| packs, pack lead time                    | the packer; confirm → packed                                                                    | `order_confirmed` + `orders.order_packed.v1`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| dispatches, dispatch lead time           | the dispatcher; packed → dispatched                                                             | `orders.order_dispatched.v1`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

Connected outcomes: `connected, interested, not_interested, callback_requested, converted`; the rest are not connected
(`calllog.Outcome`, `internal/crm/domain/calllog/calllog.go`). Follow-up verdict on the due business day: marked done
on or before it → on time; after → late; cancelled after it, or still open after it → missed while open, then late
if done later (the due-day row moves). A reminder cancelled before its due day is not counted. All days are the
company's business day (`expiry.BusinessDay`, offset from the analytics policy replica of `companysettings` events;
a fact whose tenant has no replica yet is retried, never bucketed in UTC).

### 6.3 Tables (schema `analytics`)

- `policy_replica (tenant_id PK, version, offset_minutes, targets_basis)`, `sales_targets (tenant_id, membership_id,
period, value_paise, PK(tenant_id, membership_id, period))` from `orders.target_plan_set.v1`.
- `members (tenant_id, membership_id PK, joined_at, left_at)` from `identity.members_registered`, `membership_left`,
  `membership_reactivated` (team size, and leavers kept in history).
- Facts with natural keys: `calls (call_id)`, `lead_touches (membership_id, day, lead_id)`, `lead_assignments (lead_id,
assignee, assigned_at, assignment_version, first_call_at)`, `leads (lead_id, source, purchase_id,
registered_at, converted_at, lost_at)`, `reminders (reminder_id, assignee, due_day, state, closed_day, verdict)`,
  `quotations (quotation_id)`, `orders (order_id, seller, confirmed_at, packed_at, packed_by, dispatched_at,
dispatched_by)`, `invoices (invoice_id, seller, customer_lead_id, issued_day, taxable_paise)`, `credit_notes
(credit_note_id)`, `receipts (receipt_id, credited_membership_id, customer_lead_id, day, amount_paise, state)`,
  `applications (application_id, invoice_id, day, amount_paise)` and the keyed facts of §6.1's order-independence rule
  (`refunds`, `refund_reversals`, `cheque_payments`, `cheque_returns`, `application_reversals`, `order_bookings`,
  `order_reopens`, `purchase_links`), `customers (customer_lead_id, first_day, last_day)`,
  `customer_months (customer_lead_id, month)`, `purchased_leads (purchase_id, crm_lead_id, state, district, tier,
amount_paisa, list_price_paisa, purchased_at, converted_at, revenue_paise)`.
- Roll-ups: `member_days (tenant_id, membership_id, day, …counters…, PK(tenant_id, membership_id, day))` with
  columns `calls, calls_connected, calls_<outcome>` (9), `leads_touched, leads_new, leads_converted, leads_lost,
first_responses, first_response_seconds, followups_due, followups_on_time, followups_late, followups_missed,
tasks_completed, quotations, quotations_paise, orders, orders_paise, invoiced_paise, credited_paise,
collected_paise, collect_weighted_paise_days, collect_applied_paise, packs, pack_seconds, dispatches,
dispatch_seconds`; `company_months (tenant_id, month, sales_paise, credited_paise, collected_paise, customers_new,
customers_active, leads_new, leads_converted, purchased_leads, purchased_converted, PK(tenant_id, month))`.
- Activity targets (the module's one aggregate): `activity_targets (tenant_id, membership_id, period, metric,
value, version, updated_by, updated_at, PK(tenant_id, membership_id, period, metric))`; metrics `calls,
connected_calls, new_customers, collections_paise, quotations, orders`.

### 6.4 Events this slice adds or widens (go-2 Task 2)

| Event                                                                          | Change                                                                                                                         | Why                                                                                                           |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `orders.quotation_created.v1`                                                  | new: `tenant_id, quotation_id, customer_lead_id, created_by_membership_id, total_paise, line_items, created_at_utc`            | quotations per rep (no quotation event crosses the module today, `orders/integrationevents/mapping.go:63-68`) |
| `orders.order_confirmed.v1`                                                    | + `seller_membership_id`                                                                                                       | orders per seller                                                                                             |
| `orders.invoice_issued.v1` (apply credit plan 2)                               | + `seller_membership_id`, `taxable_paise`, `due_on`                                                                            | invoiced per seller, days to collect                                                                          |
| `orders.credit_note_issued.v1` (1.9)                                           | + `seller_membership_id`, `taxable_paise` (if 1.9 lacks them)                                                                  | net invoiced                                                                                                  |
| `orders.receipt_recorded.v1` (plan 2)                                          | + `received_on`, `credited_membership_id`                                                                                      | collections per owner, bucketed as Home buckets                                                               |
| `orders.order_paid_by_cheque.v1`, `orders.cheque_payment_returned.v1` (plan 2) | + `credited_membership_id`, `customer_lead_id` (the return also `amount_paise`)                                                | cheques count in "collected" (§6.2)                                                                           |
| `crm.leads_registered.v1`                                                      | items `purchase_id`: w2-marketplace Task 12's field, consumed (go-2 adds it only if w2 has not; pre-flight A B3)               | marketplace ROI links a purchase to its CRM lead                                                              |
| `crm.purchase_attached.v1`                                                     | consumed (w2-marketplace Task 13)                                                                                              | a purchase attached to an existing lead                                                                       |
| `platform.lead_purchased.v1`                                                   | reads `tier`, `list_price_paisa`, `pricing_mode`, `assign_to_membership_id` (w2-marketplace Task 6 adds them; pre-flight A S6) | marketplace ROI by tier, free pilot at list price                                                             |

Also consumed unchanged: plan 2's `advance_refunded`, `advance_refund_reversed`, `credit_applied` (+ its reversal),
`order_reopened`, `receipt_cancelled`; w3's `crm.reminder_rescheduled.v1`.

No event is emitted by analytics (nothing consumes its facts; activity-target writes are audited at the edge).

### 6.5 Reach (who sees whom)

`reports.performance.view` = own; `.view_team` = the caller and their reporting subtree (any depth, leavers included,
ADR 0076 H4); `tenant.admin` (implied) = the company. Every read resolves `authn.ResolveLeadScope` with
`leadscope.Perms{ReadAll: tenant.admin, ReadTeam: reports.performance.view_team}`, giving `Scope.Members()` (pre-flight
A S4; `authn.ResolveReach` only for the activity-target write). A member outside the reach answers 404. Leaderboards
rank `board=company` (default) or `board=team` (the caller's subtree, only with `view_team`, else 400
`invalid_board`); other members' names and numbers only for `reports.leaderboard.view` holders (managers and the
Owner, owner 2026-12-17); everyone else gets only `me` ("You are #n of N" and their own value).

## 7. Standard reports (4.5)

Each is a report-contract endpoint in its owning module; "Reg" = register (keyset, 3.1), else summary.

| #   | Key (module)                                                                                                                        | Rows / group dims                                                                                                                              | Columns (all sortable)                                                                                                                                | Filters                                                 | Data                                                                                                                                                                                                                                            |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `sales-by-party` (orders)                                                                                                           | customer; group state, city, rep                                                                                                               | invoices, qty, taxable, tax, total, credit notes, net, share %                                                                                        | customer, rep (page state), state, product, HSN         | `orders.sales_ledger` + dimension columns (go-3 Task 1)                                                                                                                                                                                         |
| 2   | `sales-by-product`                                                                                                                  | product; group HSN, GST rate                                                                                                                   | qty, free qty, taxable, net, customers, avg rate                                                                                                      | product, customer, rep, state                           | ledger                                                                                                                                                                                                                                          |
| 3   | `sales-by-rep`                                                                                                                      | seller; group team (manager)                                                                                                                   | invoices, customers, net, target, achieved %                                                                                                          | rep, state                                              | ledger + target plans (own table)                                                                                                                                                                                                               |
| 4   | `sales-by-territory`                                                                                                                | state; group city, district                                                                                                                    | customers, invoices, net, share %                                                                                                                     | state, rep, product                                     | ledger (buyer state / city / district from the 1.8 snapshot)                                                                                                                                                                                    |
| 5   | `sales-by-hsn`                                                                                                                      | HSN × rate                                                                                                                                     | qty, taxable, CGST, SGST, IGST, total                                                                                                                 | HSN, rate                                               | ledger tax columns                                                                                                                                                                                                                              |
| 6   | `sales-by-batch`                                                                                                                    | product × batch; group product                                                                                                                 | qty, customers, first and last sale                                                                                                                   | product, batch, expiry range                            | ledger batch (1.8 allocations)                                                                                                                                                                                                                  |
| 7   | `sales-by-scheme` (only when `pricing.scheme_enabled`, 1.23; per company 404 `report_not_available` when off, the web's EmptyState) | scheme                                                                                                                                         | free qty, paid qty, value given (under `discount_equivalent` the lines' `scheme_discount_paise`)                                                      | scheme, product, customer                               | ledger free-qty + scheme id                                                                                                                                                                                                                     |
| 8   | `outstanding-ageing`                                                                                                                | customer; group rep (current owner), state                                                                                                     | not due, 1–30, 31–60, 61–90, 90+, total, oldest due, credit to apply                                                                                  | rep, state, min amount, overdue only                    | `orders.receivables` + opening receivables, as of today                                                                                                                                                                                         |
| 9   | `collections-register` Reg                                                                                                          | receipt                                                                                                                                        | number, date, customer, method, amount, applied, on account, refunded, recorded by, state                                                             | date, customer, method, rep, state (active / cancelled) | receipts (plan 2), transfers excluded; `subtotals` by method                                                                                                                                                                                    |
| 10  | `discounts-write-offs` Reg                                                                                                          | approval request / write-off                                                                                                                   | date, kind, customer, document, value, requested by, decided by, state                                                                                | kind, state, requester                                  | `orders.approval_requests`, write-offs                                                                                                                                                                                                          |
| 11  | `cheque-bounces` Reg                                                                                                                | bounced presentation                                                                                                                           | cheque no., customer, amount, bounced on, reason, s138 eligible, notice due, notice sent, state                                                       | date, customer, state, s138                             | `orders.cheque_returns` (one row per bounced presentation; cheque number and amount by PK from `orders.cheques`)                                                                                                                                |
| 12  | `scheduled-drug-sales` Reg (Rule 65 sale half; H, H1, X)                                                                            | invoice line × batch (pre-flight B F-B2)                                                                                                       | date, invoice, buyer, address, DL no., product, manufacturer, batch, expiry, qty, schedule                                                            | schedule class, date, product                           | `orders.sales_ledger_batches` (go-3 Task 1: one child row per line and batch with expiry month, manufacturer and `drug_schedule` taken at invoice time, F-S6); the Rule 65(5)(1)(b) field list is verified against the rule text in go-3 Task 7 |
| 13  | `funnel` (crm)                                                                                                                      | stage; group source, rep, state, district, business type                                                                                       | reached (monotone: a lead reached a stage when it has that stage's timestamp or any later one), converted to next %, median days                      | created range, source, rep                              | `crm.crm_leads` + stage-reached timestamps (go-4 Task 5); merged leads and leads imported already converted are left out                                                                                                                        |
| 14  | `lost-reasons` (crm)                                                                                                                | reason; group rep, source                                                                                                                      | leads, share %, median days to lose                                                                                                                   | lost range, rep, source                                 | `crm_leads.lost_reason` (normalised text until 3.16's catalogue); merged leads left out                                                                                                                                                         |
| 15  | `lead-ageing` (crm)                                                                                                                 | age bucket (0–7, 8–30, 31–90, 90+ since created / since last contact); group rep, stage                                                        | open leads, hot, never called                                                                                                                         | rep, stage, temperature, source                         | `crm_leads` (+ `last_contacted_at`, 3.2); merged leads left out                                                                                                                                                                                 |
| 16  | `calls-by-hour` (crm)                                                                                                               | hour × weekday                                                                                                                                 | calls, connected, connected %                                                                                                                         | logged range, rep, outcome                              | `crm.call_logs`                                                                                                                                                                                                                                 |
| 17  | `stock-summary` (inventory)                                                                                                         | product (batch rows under a product or manufacturer filter; pre-flight B F-S10); group manufacturer                                            | opening, in, out, adjusted, closing (qty and value at current batch cost), `value_known`                                                              | period, product, manufacturer, schedule                 | the `inventory.stock_movements` ledger (signed quantities, `quantity_on_hand_after`), read directly (§10 call 19); every movement type bucketed, w1-purchase-stock's included (`purchase_reversal` out, customer returns in, rebatch adjusted)  |
| 18  | `stock-as-of` (inventory; "Stock valuation" is its catalogue preset grouped by manufacturer)                                        | product (batch rows under a product or manufacturer filter); group manufacturer (`coalesce(batches.manufacturer_name, products.manufacturer)`) | qty, value at cost, value at MRP, expiry (batch rows), `value_known`                                                                                  | as-of date, product, manufacturer, expiry range         | the ledger: each batch's last movement ≤ the day; a batch with no cost shows an empty value and is left out of the totals                                                                                                                       |
| 19  | `near-expiry` (inventory)                                                                                                           | batch; group expiry month, manufacturer                                                                                                        | qty, value at cost, days left                                                                                                                         | within N days, expired, manufacturer                    | `inventory.batches` over the existing partial indexes `idx_batches_tenant_expiry_stocked` and `idx_batches_tenant_held` (pre-flight B F-S11, countered: see go-4)                                                                               |
| 20  | `msme-outstanding` (purchase)                                                                                                       | bill; group supplier, MSME category                                                                                                            | bill date, agreed due, 45-day due, days past, outstanding, 43B(h) at FY end                                                                           | half-year (Apr–Sep, Oct–Mar), supplier                  | `purchase.bills` + opening payables, suppliers' `msme_category` **micro and small only** (MSMED Act s.15–16, IT Act s.43B(h); pre-flight B F-S12), `msme_udyam`                                                                                 |
| 21  | `dispatch-register` Reg (dispatch)                                                                                                  | consignment note (registers take no group)                                                                                                     | order, customer, city, carrier, docket, boxes, weight, packed (`packed_at`: a re-pack moves it), dispatched, delivered, days in transit, late, status | date, carrier, status (all eight), late only            | `dispatch.consignment_notes` (plan 2's `packed_at`, `withdrawn_at`); withdrawn notes listed, left out of totals and of late                                                                                                                     |
| 22  | `follow-up-compliance` (analytics)                                                                                                  | member; group team                                                                                                                             | due, on time, late, missed, on-time %                                                                                                                 | period, team root                                       | `member_days`                                                                                                                                                                                                                                   |
| 23  | `lead-source-roi` (analytics)                                                                                                       | source (manual, import, purchased); group channel when 3.16 lands                                                                              | leads, converted, conversion %, revenue, spend, revenue per lead                                                                                      | period, rep                                             | `leads`, `invoices` by customer, `purchased_leads`                                                                                                                                                                                              |
| 24  | `marketplace-roi` (analytics)                                                                                                       | purchase month; group tier, state, district                                                                                                    | bought, list value, paid, converted, conversion %, revenue                                                                                            | period, tier, state                                     | `purchased_leads`                                                                                                                                                                                                                               |
| 25  | `rep-activity` (analytics)                                                                                                          | member                                                                                                                                         | every scorecard metric (§6.3)                                                                                                                         | period, team root                                       | `member_days` (the scorecard as an exportable table)                                                                                                                                                                                            |

Also in scope from the audits: collections and outstanding per rep (RPT-3) are rows 8 (group rep) and 25; the product
and batch ledger date ranges (IN-13) are 3.12's.

## 8. Scorecards, leaderboards, activity targets, growth (4.3, 4.4, 4.6, 4.8)

- `GET /analytics/scorecards?from&to&compare&root` — the tree under `root` (default: the caller; `root` is a
  membership id in the API query, never in the browser URL): each node's own metrics and its team roll-up, the sales
  target (`sales_targets` replica, basis from the policy replica) and activity targets with achieved %, and `spark`
  (the node's own net invoiced per bucket, one read for the tree; pre-flight A S13). Same tree shape as
  `GET /sales-targets` (`SalesTargetNodeDto`: `membership_id, name, reports_to, depth, active`). Every `from` / `to`
  parses through `tablehttp.ParsePeriod` (pre-flight A S12).
- `GET /analytics/scorecards/{membershipId}?from&to&compare` — one member: metrics, compare, and a trend series
  (by day up to 62 days, by week up to 26 weeks, else by month).
- `GET /analytics/leaderboards?metric=sales|collections|conversions|calls&from&to&board=company|team&limit` — top
  `limit` (≤ 20) as `entries` and the caller's `me {rank, of, value}`; ties share a rank, then by name; `sales` follows
  the targets basis (booked = orders, billed = net invoiced) and answers `basis`; `entries` empty without
  `reports.leaderboard.view` (§6.5).
- `GET /analytics/activity-targets?period=YYYY-MM|YYYY-Qn` / `PUT /analytics/activity-targets/{period}` — a month, or
  an Indian FY quarter read-only (the three months' sums, `can_set` false; pre-flight A N7); the grid save of one
  month, optimistic `version` per cell, reach as `orders.targets.manage` (`TargetReach`,
  `internal/orders/ports/targets_http.go:63`): the team under the caller, never themself.
- `GET /analytics/growth?from_month&to_month&compare=previous_year` and `?fy=2026-27&compare_fy=2025-26` — monthly
  rows: sales, credit notes, net, collections, customers new / active / lapsed (no invoice for 90 days, counted in the
  month the 90 days end), leads new, converted, conversion %, marketplace bought and converted, team size at month
  end; FY totals.
- `GET /orders/reports/sales-movers?dimension=product|territory&from&to` (go-3 Task 10, `reports.growth.view`) — the
  5 most rising and 5 most falling keys by net against the previous year, computed in Go from reports 2 and 4's
  statements (call 24); no `delta` sort and no `limit` on any report.

## 9. Screens (web)

All under the Reports app (`nav.ts` app `reports`), every list with filters, sort, search where Go searches,
export, empty / loading / error states and the phone layout; tokens only, no px; first-screen loads; a11y check per
route; new shared pieces join `/styleguide`.

| Route                                                                                                                                                                                           | Screen                                                                                                                                                                                                                                                                                                                                                                  | Filters                                                                                            | Sort                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------ |
| `/reports`                                                                                                                                                                                      | w1's catalogue grows: report cards by family the caller may open; search by title                                                                                                                                                                                                                                                                                       | family chips, text                                                                                 | family order, then title |
| `/reports/<report key>` (flat, like w1's `/reports/sales-register`; one `[report=reportkey]` route for this slice's 25, each a hidden `nav.ts` entry guarding it by its `reports.<group>.view`) | `ReportPage` v1: period bar (presets: today, yesterday, this week, this month, last month, this quarter, last quarter, this FY, last FY, custom; Indian FY), filters from Go's metadata, group-by select, compare toggle, sortable `DataTable` with totals footer and compare / delta columns, drill-down on every number, saved views, Export (CSV, Excel, PDF), Print | per report (§7); person filters in page state                                                      | every column             |
| `/reports/performance`                                                                                                                                                                          | Team tree (own and team roll-up, target vs actual, Go's `spark` sparkline) beside the member detail (`AppFrame`, member in page state): metric tiles with compare, trend chart, activity and money sections, drill to leads / calls / follow-ups / orders / invoices / receipts                                                                                         | period, compare, team root (page state), active / left                                             | every metric column      |
| `/reports/leaderboard`                                                                                                                                                                          | Podium and ranked list for managers and the Owner; for everyone else only "You are #n of N" and their own value                                                                                                                                                                                                                                                         | metric (sales, collections, conversions, calls), period, company / my team (only with `view_team`) | rank                     |
| `/reports/activity-targets` (`/month`, `/quarter`) and `/set`                                                                                                                                   | Activity targets by month (editable through the set grid) and quarter (read-only) like Targets; the set grid (members × metrics, copy last month)                                                                                                                                                                                                                       | month or quarter, team                                                                             | name, any metric         |
| `/reports/growth`                                                                                                                                                                               | Growth dashboard: KPI tiles (MoM and YoY), monthly trend charts, FY compare table, top rising / falling products and territories (Go's movers)                                                                                                                                                                                                                          | from / to month, FY vs FY                                                                          | table columns            |
| `/home` (`?period=`)                                                                                                                                                                            | Period switcher; the owner's default board adds pipeline and leaderboard after its first screen, every other board's default is unchanged and the new widgets are added through "Customize" (show / hide, add from Go's `addable`, move up / down / to another lane, reset); the layout rides the summary read (first screen, no swap on hydrate); every number a link  | Home period                                                                                        | —                        |

Charts: no chart library (one library per concern; none today). A pure geometry module (`charts.ts` grows into
`components/data/charts/`) with `TrendChart` (line or vertical bars, two series for compare; no orientation prop) and
`Sparkline`, SVG with token colours (`--chart-1…5` and a new `--chart-muted` for the compare series, contrast
checked), values always also in text (the existing Home rule, `src/lib/features/home/charts.ts`).

## 10. Controller's calls (owner may overrule)

1. **New `analytics` module** owns the projection, activity targets, growth and the cross-module reports (rows 22–25),
   not Home (Home has no schema and composes) and not CRM (the facts span five modules). Reason: one owner for numbers
   that mix modules; PA-E1 asks for "a reporting/home module that subscribes".
2. **Attribution travels on the event** (§6.2), never derived from another stream. Reason: cross-topic order is not
   guaranteed; replays must give the same numbers.
3. **Report permission opens, module scope limits.** No parallel `read_team` per report group except performance,
   whose rows are members (the reporting tree), not leads. Reason: one scope rule per record (ADR 0075/0076).
4. **Sales by rep follows the order's seller; outstanding and collections follow the customer's current owner.**
   Reason: these are the two rules already in code (`orders.seller_membership_id` for targets; "everything on a lead
   follows its current assignee" for scope). Labels say which.
5. **Conversions and losses are credited to whoever recorded them**, first response to the assignee. Reason: the
   events name the actor; a manager closing a rep's lead is rare and visible.
6. **Summary reports answer complete rows** (≤ `MaxReportRows` = 5,000 per window, else w1's 422 `report_too_large`),
   sorted in Go for the export and client side on screen by the same comparator (value, then row key; empties last;
   web-1 `compareReportRows`); registers use w3's keysets. Sort keys are columns only (w3's `key:dir`), never `delta`;
   summaries take no `limit` (pre-flight A S11 / B F-S19, controller). Reason: grouped answers are small; a keyset per
   sortable aggregate column is not buildable; a "top N by change" is its own read (call 24).
7. **One group-by dimension per view**, no pivot builder; the ageing matrix is its own report. Reason: covers every
   asked report; a pivot UI is a later product.
8. **Report PDFs are not archived** (rendered on demand, export audited). Reason: not documents of record; the
   archive is for invoices, receipts and notes (D11).
9. **Stock valuation at batch cost** (FIFO by batch is what batch-tracked stock already is); weighted average later
   if a company asks. Reason: `inventory.batches.purchase_price_paise` is the cost; one method per company (IN-04).
10. **Catalogue and drill-down maps are web config**; Go owns columns, dimensions and filters per answer. Reason: titles
    and routes are UI; columns are data.
11. **Leaderboards show names and numbers only to `reports.leaderboard.view`**, seeded to managers (Team Lead, Sales
    and Senior Manager) and the Owner; everyone else sees only their own rank and their own numbers. Owner decision
    2026-12-17 (resolves pre-flight A N3). Home's leaderboard card needs the same permission.
12. **Activity targets drop "visits"** (owner: no field work); metrics are calls, connected calls, new customers,
    collections, quotations, orders. Separate permission `analytics.activity_targets.manage`, seeded beside
    `orders.targets.manage`. Reason: module boundary; same people set both.
13. **Scheduled-drug sale register reads what was true at invoice time**: go-3 Task 1 copies the product's
    `drug_schedule` and manufacturer onto the ledger's line × batch rows when the invoice is issued (pre-flight B
    F-S6, F-B2). Reason: the inspector's record must show what was sold under which schedule at the time; a later
    product edit must not rewrite it.
14. **"Lapsed customer" = no invoice for 90 days**, counted in the month the 90 days end; a constant in
    `analytics/domain/growth`. Reason: the mature-lead rule is 3 months (`tasks` `FollowUpWindow`, BRD §6.8).
15. **One Home period**, not a range per widget; values `today, this_month, last_month, this_quarter, this_fy`.
    Reason: the Salesforce dashboard pattern; one control is learnable and fits the fit rules.
16. **Home layout per member in Home's own schema** (`home.member_layouts`), stored as a bounded shape Go validates
    without knowing card names; the web drops unknown or unpermitted keys. Reason: person preferences are cross-company
    (`identity.person_preferences`); the layout is per company; Go gates each widget anyway.
17. **Customised Home's first screen = `firstScreenOf(board)`**: the world plus the top cards of lanes 0 and 1 (the
    lanes beside it) when the board has a world, else the top of every non-empty lane (pre-flight A B5); it equals
    every default board's `first` today, and fit tests assert it layout-agnostically. A customised layout may scroll;
    every default board but the owner's still fits whole at 1920 × 945 (owner 2026-12-17). Reason: PA-W1 notes the fit
    rule needs a layout-agnostic assertion.
18. **Days without activity are absent rows**; reads sum ranges. **The business-day offset at the time of the fact
    is kept**; a later offset change does not re-bucket. Reason: no backfills; offsets do not change in practice.
19. **Stock reports read the movement ledger directly** (opening per batch by one index probe, the period by one
    range scan); no stock projection. CRM and Dispatch, which keep no policy replica, read the company's business-day
    offset through one bridge to `companysettings` (`GetSettingsHandler`). Reason: the ledger already holds
    `quantity_on_hand_after`; a second copy would need its own write path and drift tests for no measured need.
20. **The company calls list shows calls logged by the members in the caller's CRM scope** (own, team, company), not
    calls on the leads in scope. Reason: a call is the member's activity (attribution §6.2); reps keep their own
    calls after a lead is reassigned.
21. **Home drill links are Go's** (`drill {app, filters, page_state}` on every count, filters under the target list's
    own names: w3's `owner=none`, `temperature`, `stage`, `not_contacted_since`, `follow_up`, `due`; pre-flight A S7);
    the web passes them through web-1's one `drillTo` and never builds Home filters itself. Reason: Go knows the exact filter that produced a number (scope,
    window, cut-offs); a web copy would drift. Person ids travel only in `page_state` (rule 10).
22. **The Home period lives in the URL** (`/home?period=`), not in a preference. Reason: not a person (rule 10
    allows it), shareable, and SSR's first screen reads it; the default `this_month` keeps today's Home.
23. **Analytics' per-member range read is one handler** (`MemberRangeTotalsHandler`), whoever lands first creates
    it (people Task 13 or go-5 Task 3), with the same names. Reason: one query, two readers.
24. **Growth movers are computed in Go** (`GET /orders/reports/sales-movers`, go-3 Task 10): the 5 most rising and 5
    most falling products or territories by net against the previous year. Reason: a `delta` sort and a `limit` would
    widen the report grammar for one page (controller, pre-flight A S11 / B F-S19); the web neither sorts nor slices.
25. **New Home widgets are opt-in** (owner 2026-12-17): Go computes one only when the caller's stored layout lists it,
    and answers `addable` (what the caller's permissions allow) for Customize; the owner's default board adds
    `pipeline` and `leaderboard` after its first screen. Reason: every non-owner default board must keep fitting whole
    at 1920 × 945 (pre-flight A B4).
26. **Drill exceptions** (§5.3; owner to confirm): plain text where the target list lacks the filter, for calls-by-hour
    cells and their weekday / hour totals, and for the funnel's `reached`. Reason: a link that opens a list showing a
    different number is worse than no link.

## 11. Plans, order and parallel lanes

| Plan                                        | Tasks | Depends on                                                                                                                                                                                                                                                                                                                | Runs beside              |
| ------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| go-1 report framework                       | 6     | w1-registers-exports Go Tasks 2–5 and 12 (`reportperiod`, `tablehttp`, exporter, `reports.*`, the orders report routes Task 6 moves into defs), w3 framework Go Tasks 2–3 and 6 (`listquery`, cursor v2, `SortGate`, `ListSpecs`), w1-documents 1.10 (Task 4 only)                                                        | go-2                     |
| go-2 activity model                         | 15    | apply credit plan 2 merged (invoice / receipt / cheque / refund / application events), w1-documents Go Task 13 (credit note event), go-1 Task 3 (permissions) before Task 10, go-1 Tasks 1, 2, 4, 5, 6 for Task 14, w3 plan 3 Task 5 (`reminder_rescheduled`), w2-marketplace Go Tasks 6, 12, 13 for marketplace ROI only | go-1                     |
| go-3 sales and money reports                | 10    | go-1 (incl. Task 6), w1-registers-exports Go Task 12 (orders report plumbing), 1.8 invoice snapshot (w1-documents), plan 2 (receipts, cheque returns), 1.23 (row 7 only)                                                                                                                                                  | go-4 (different modules) |
| go-4 stock, CRM, dispatch, purchase reports | 8     | go-1 (incl. Task 6), plan 2 (dispatch note `packed_at`, statuses), w3 (`listquery`, CRM Task 1 `last_contacted_at`; plan 9 `merged` if on main), w1-purchase-stock movement types if on main                                                                                                                              | go-3                     |
| go-5 Home widgets                           | 6     | go-2 (Tasks 1, 8, 9, 11), w3 CRM Tasks 1–4 (filter names), w2-marketplace Go Tasks 1, 3, 6–8 (Task 4 only)                                                                                                                                                                                                                | go-3, go-4               |
| web-1 report framework                      | 7     | go-1 merged, w1-registers-exports web Tasks 5, 8, 9 (catalogue, gateway, `ReportPage`, presets, print), w3 web Tasks 2, 3, 5, 6                                                                                                                                                                                           | —                        |
| web-2 performance and growth                | 7     | go-2, go-3 Task 10, web-1 Tasks 2 and 4                                                                                                                                                                                                                                                                                   | web-3                    |
| web-3 standard reports                      | 5     | go-2 Task 14, go-3, go-4, web-1, web-2 Task 1; drill targets 1.12, 3.4, 0.3 when they land                                                                                                                                                                                                                                | web-2 (after its Task 1) |
| web-4 Home widgets                          | 5     | go-5, web-1 Task 4, web-2 Task 1; people-web either side (the second re-runs every board's fit)                                                                                                                                                                                                                           | web-3                    |

Migration stamps: go-2 `20261223…`, go-3 `20261224…`, go-4 `20261225…`, go-5 `20261226…` (after w1 `20261218130…`,
w3 `20261218…`, people `20261220…`); working names only: migration versions and ADR numbers (ADR-ANALYTICS) are
assigned at merge time, monotonic on main.

The near-expiry report needs no new batch index (pre-flight B F-S11 countered in go-4: the existing partial indexes
`idx_batches_tenant_expiry_stocked` and `idx_batches_tenant_held` serve it; w3 plan 5 B4's index is optional and w1
Go Task 9 is no longer a dependency).

Other slices that consume this one: **people** (Task 13 reads `ActivityReadModel.MemberTotals` through
`MemberRangeTotalsHandler`; P-4 daily work report and P-6 team view read the analytics day counts and the scorecard
tree; P-7 review notes sit beside the member detail).

## 12. Pre-flight amendments (2026-12-17)

Both scans (`D:/tmp/product-audit/preflight-w4-a.md`, `preflight-w4-b.md`) were applied to this spec and the nine
plans; each plan's Self-review lists its own. Counter-rulings (what — why — cost if wrong):

- **Movers in Go, not a delta sort or a client sort** (A S11 vs B F-S19; the controller ruled). What: go-3 Task 10's
  `sales-movers` read; no `delta:<col>` grammar, no `limit`, no client top-5. Why: one read for one page keeps the
  report grammar a column sort (call 24). Cost if wrong: a later "sort by change" on every report needs the grammar
  anyway.
- **Near expiry on the existing partial indexes** (B F-S11). What: the gate names `idx_batches_tenant_expiry_stocked`
  and `idx_batches_tenant_held`, not w3 plan 5 B4's index. Why: they are on main, already partial on stock (the
  finding's own suggestion), and serve the report by a Merge Append. Cost if wrong: a plan gate that needs B4's
  index once `include_expired` walks empty batches.
- **Calls-by-hour totals stay plain** (B F-S17, partly). What: only the grand total drills; weekday and hour totals do
  not. Why: calls `{from, to}` from a weekday's total shows the whole period, a different number. Cost if wrong: two
  rows of totals without links until the calls list gains `weekday` / `hour`.
- **Team activity keeps its calls drill** (A N4, a note). Why: people's Team today may not be on main; a drill to a
  page that is not there is plain text. Cost if wrong: two views of the same counts until people lands.

Needs the owner: the drill exceptions (call 26, including the unplanned filters of §5.3); the owner board's default
pipeline and leaderboard after its first screen (call 25); `MaxPDFRows` = 2,000 (§5.1); the Rule 65(5)(1)(b) field
list check (go-3 Task 7).

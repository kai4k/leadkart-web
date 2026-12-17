# Wave 1: registers, reports v0 and list export (design)

2026-12-17. Slice `w1-registers-exports`: roadmap features **1.13** (report contract v0 + `reports.*` permissions + date
presets), **1.14** (sales register / day book, GSTR-1, GSTR-3B outward), **1.15** (list export everywhere) and **1.19**
(purchase register / ITC). Roadmap: `2026-12-17-product-roadmap.md` (D12, D13 approved 2026-12-17). Plans:
`../plans/2026-12-17-w1-registers-exports-go.md`, `../plans/2026-12-17-w1-registers-exports-web.md`.

## Intent

An accountant files GSTR-1 and GSTR-3B from LeadKart within weeks of go-live, books the month from a sales and a
purchase register, and an owner or manager takes any list out to Excel, every export permissioned and audited. One
report contract and one exporter in Go, one `ReportPage` and one `ExportAction` on the web, so wave 4's full reports
framework (4.1) and every later list extend them instead of copying.

## Scope

- **Report contract v0** (D13): `GET /api/v1/{module}/reports/{key}` (screen, JSON) and
  `GET /api/v1/{module}/reports/{key}/export?format=csv|xlsx` (file), period `from`/`to` (IST business days), the
  report's own filters, answer = column meta + all rows of the period (≤ 5,000) + totals. No group-by, drill-down,
  compare, saved or scheduled views (4.1).
- **Reports:** Sales register (and its Day book preset), GSTR-1 (summary, B2B, B2CL, B2CS, CDNR, CDNUR, nil-rated,
  HSN B2B, HSN B2C, documents issued; portal JSON, offline-tool CSV per section, one readable XLSX), GSTR-3B outward
  (3.1, 3.2), Purchase register (per bill and rate, debit notes netted), Purchase lines register (Rule 65: batch,
  expiry, supplier DL), ITC summary (by month).
- **Permissions:** `reports.{sales,gst,purchase}.{view,export}`; one `<module>.<group>.export` per list group that is
  exported. Sales register follows the caller's orders scope (own / team / all, ADR 0075); GST and purchase reports
  are company-wide by nature and granted only where company-wide sight already is (accounts roles, tenant.admin).
- **List export** (D12): `GET /api/v1/{module}/{list}/export?format=csv|xlsx&<the list's own filters>` on one shared Go
  exporter; first wave Due, Customers, Medicines, Batches (over w3's batch register, plan 5 Task B4), Payables, Leads,
  Orders, Invoices; then every business list with a Go list endpoint (below). Every export (success, refusal or
  aborted stream) leaves one audit row; formula-injection guard (`common/csvsafe`) on every text cell.
- **Web:** `DateRangePicker` period presets incl. Indian FY and quarters (Q-11); `ExportAction` on every list; Reports
  app catalogue; one `ReportPage` with filters, client sort over the complete rows, totals, export, print, phone cards;
  GSTR-1 / GSTR-3B pages with a return-period picker.

## Non-goals

- Wave 4 framework (group-by, compare, drill-down, saved / scheduled reports); report PDFs via the document engine
  (4.1 over 1.10). v0 prints through the browser's print of the shared `print.css` document.
- E-invoice / IRN columns (1.22, only if D6), exports and SEZ (no such customers modelled), cess (no cess anywhere),
  e-commerce operators, amendments (B2BA, CDNRA), GSTR-2B reconciliation (PI-11), GSTR-9.
- Filing: LeadKart produces the files; the accountant uploads them. No GSP / portal API.
- Exports of identity and platform lists (Team, roles, audit feeds, operator lists: PA-D1, PA-AU2), Tasks (no UI until
  3.15), Dispatch (no list endpoint until 3.12). A full company data export is PA-D1.
- Sorting of Go lists (3.1). An export follows the list's order; once 3.1 adds `sort=` to a list, its export accepts the
  same `sort=` (the export reuses the list's request parser, so it comes for free).

## Decisions applied

- **D12 (b):** Go exporter per list on one shared package; `*.export` permission; audit row per export.
- **D13 (b):** minimal contract now; the GST registers use it.
- **D9 trimmed, D2:** not relevant here. **ADR 0071:** nothing here writes a business record; exports and reports are
  reads. **ADR 0087:** writes audited at the edge; this slice extends the same edge record to export routes (below).
- **ADR 0085:** a module reads another only through the owner's query handler bound by a bridge (member names, the
  company GSTIN). **ADR 0075:** the sales register and every scoped list export apply the list's own scope.

## Calls made in writing this (controller's calls, with reasons)

1. **An export is a route whose pattern ends in `/export`, and only that.** The edge audit (`authn.AuditWrites`, which
   already wraps the whole mux) records every request routed to such a pattern as `api.export`, success or refusal, the
   way it records writes; the handler adds format, row count and the allow-listed filters. Report screens (JSON) are
   reads and stay unaudited. Reason: one rule the gate can enumerate from the spec; refused export attempts are the leak
   signal PA-R5 asks for. A refusal before the handler (a missing permission, an impersonation token) is still
   `api.export`: the edge decides the action from the routed pattern, not from the handler's note. So are exports
   refused before routing (a verified caller's 429), which the pre-routing recorder treats as writes. ITC-04's CSV
   moves from `job-work-returns?format=csv` to `job-work-returns/export` (pre-launch, no shim) so no file leaves
   outside the rule. An arch gate (case-insensitive) lets exactly two packages set `Content-Disposition`: the exporter
   (`internal/common/tablehttp`) and the documents routes (`internal/documents/ports`, 1.10/1.11: an archived business
   document under its own read permission, not a data export).
2. **Exports are own-company only.** `authn.RejectTenantScope` refuses an operator inside a company's scope
   (`403 tenant_scope_not_supported`), and an impersonation session is refused every export route
   (`403 impersonation_not_allowed`, through the one impersonation route rule `authn.ImpersonationRefused`). No export
   permission has a platform equivalent, and the web hides Export in both cases. Report screens (JSON) refuse operator
   scope too (the Reports app is `context: 'own'`); an impersonation session may read them (support sees what the
   company sees) but never export. Reason: support staff have no business taking a company's data out.
3. **Probe, then stream.** An export first runs a bounded count over the same filter (`LIMIT 100,001`): over 100,000
   rows it answers `422 export_too_large` (`max_rows`) before any byte. Then the headers go out at once and the rows
   stream page by page with a flush after each, the handler extending its own write deadline
   (`http.ResponseController`, `ExportDeadline` 5 minutes) past the server's 30 s. At most 4 exports stream at once per
   process (`429 export_busy`, `Retry-After: 5`); the limiter is built once in the composition root and injected.
   A failure after the headers aborts the connection (`http.ErrAbortHandler`: the chunked body never ends), so the
   browser gets a network error and saves nothing, never a truncated file that looks complete; the audit row records
   `export_aborted` with the rows sent. An XLSX is built in excelize's stream writer (spilling to a temp file) and its
   bytes follow the walk; its headers still leave at once. Reason: the BFF proxy aborts an upstream that sends no
   headers within 10 s, and a 100,000-row walk takes longer; once headers are in, the proxy streams the body (only the
   time to first byte is bounded), so the hash-pinned proxy stays unchanged unless the web's streaming proof fails.
   Async export jobs (a file prepared in the background and fetched later) are a follow-up, not v0. Roadmap D12 said
   "streaming"; this is it.
4. **An export walks the list's own keyset statement** (page 200, the list's `MaxPageSize`) through the list's query
   handler, with the list's scope and filters parsed by the same function, and declares the list's
   `listquery.ListSpec` (w3 plan 1): its route and filter keys decide what the export accepts and records. The only
   new statement per list is its capped count (the probe), gated like any statement. Pages are read one after another,
   not in one snapshot; a row created during the walk may be missed. Accepted for v0 (a file is "as of when it was
   taken", stamped in its name). Report exports walk the report's own period statements in keyset pages (two sources
   merged in order).
5. **v0 reports answer every row of the period, capped at 5,000** (`422 report_too_large`, `max_rows`), so the web sorts
   them client-side (the set is complete) and the totals are exact. Larger periods export (cap 100,000). The envelope
   already carries `has_more: false` so 4.1 can page without breaking it.
6. **One column spec drives the JSON rows, the CSV and the XLSX** (`tablehttp.Column[T]`): the screen and the file
   never drift. JSON money is integer paise, dates `YYYY-MM-DD`, rates basis points; CSV money rupees `1234.50`, dates
   ISO, a UTF-8 BOM (Excel); XLSX typed cells (money `#,##0.00`, dates `dd-mm-yyyy`), frozen header, a bold totals row
   on reports. GST offline files keep the offline tool's own formats (no BOM, `dd-Mon-yyyy`, `27-Maharashtra`).
7. **Report period = IST business days** (`from`, `to` inclusive, `YYYY-MM-DD`, ≤ 366 days), turned into instants with
   the company's offset (`expiry.DayStart`, the policy replica's `business_day_utc_offset_minutes`). GST returns take a
   month or a quarter only (`from` the 1st, `to` the month's last day or the quarter's: `422 invalid_return_period`).
   The period values live in a kernel leaf (`internal/common/reportperiod`, FY and FY-quarter arithmetic of its own over business-day dates, pinned equal to `invoicenumber.FromDate` by a parity test; `internal/common/indianfy` was deleted on main b03919a0) so app
   queries may take them; the HTTP writers stay in the ports-only `tablehttp`.
8. **Nil-rated lines (0%) go to GSTR-1 table 8 (`nil`), not B2B/B2CL/B2CS,** and to GSTR-3B 3.1(c). HSN covers every
   line. An invoice with taxable and nil lines appears in both, its invoice value the whole invoice. Reason: 3.1(c)
   auto-population and the statute; GST 2.0 has a 0% slab (`commercepolicy.GSTSlabsBps`).
9. **B2CL threshold one constant**, invoice value strictly above ₹1,00,000 (Rule 59(4) as amended from 1 Aug 2024; no
   LeadKart document predates it). Pinned as listed in "Facts to verify" below.
10. **Credit notes follow their invoice's class:** registered buyer → CDNR; unregistered and the invoice was B2CL →
    CDNUR (`ur_type` B2CL); else every credit note issued in the period against a B2CS invoice nets into B2CS of the
    note's month by place of supply and rate, whatever the invoice's month (a net may go negative and is kept). A note
    on a nil-rated line nets in table 8. A cancellation note is a credit note for GSTR-1. A credit-note line's UQC is
    the invoice's (`invoice.UQCPacks`, `PAC`: every sales line is sold in packs, GOR-M7), so it nets the
    `(HSN, PAC, rate)` bucket. Invoices are never cancelled in LeadKart (1.12's "Cancelled" means reversed by a
    cancellation note), so the documents-issued table reports `cancelled = 0`; credit and cancellation notes are their
    own series rows.
11. **Purchase register period is the bill date** (the supplier's invoice date, what GSTR-2B keys on); debit notes by
    their business day of creation, `status = 'issued'` only (the issue saga completes at once, so creation is the
    issue day; if it ever lags, the read moves to the issue time). A bill held for review (`needs_review`) is still a
    supplier invoice and is listed with a Held flag. Cancelled bills (1.17) are excluded once 1.17's state exists; once
    1.17's header charges land, a taxable charge is a row at its slab (ITC per the bill's eligibility), an exempt one
    taxable 0 / no ITC, and TCS counts in the total only. The supplier state comes from the bill (`supplier_state`);
    its name and GSTIN from the current supplier master (bills snapshot no GSTIN; a live GSTIN is unique per company;
    a bill-level snapshot is a follow-up for the purchase slice).
12. **Permissions are per group, not per module**, and exporting needs the list's read plus its export permission.
    Grants exactly: list exports to managers (Senior Manager, Sales Manager, Accounts Manager, Purchase Manager,
    Dispatch Manager) and never to an executive (`HierarchyLevelDefault`), the Accounts Executive included (PA-R5);
    `reports.gst.*` (GSTR-1, GSTR-3B and the ITC summary) to the Accounts Manager and the Accounts Executive only; `reports.purchase.*` (purchase register, purchase lines) to both accounts roles and the Purchase Manager (controller ruling 2026-12-17: the Purchase Manager reads and exports the purchase register, not the ITC summary; tenant.admin
    implies all); `reports.sales.view` to the sales chain and both accounts roles, `reports.sales.export` to the
    managers among them. A seed test pins every grant; the "no executive exports" test excludes the `reports.` family,
    which the spec grants the Accounts Executive by name.
13. **The batch register list** (`GET /api/v1/inventory/batches`) and its index are w3's (plan 5 Task B4, L10a). The
    Batches export (`GET /api/v1/inventory/batches/export`) attaches to that list once it lands, with its parser and
    `ListSpec`.
14. **Day book = the sales register over one day** (a catalogue entry with the Today preset), not a second report.
15. **Print v0** = the browser's print of a `[data-print-document]` report (company, title, period, filters, table,
    totals) through the existing `print.css`; the PDF engine (1.10) takes over in 4.1.
16. **Phone:** a report renders as cards (the columns with `priority: 1`) under totals `StatCard`s; no sideways scroll.
17. **One GSTR-1 section token set** (`summary`, `b2b`, `b2cl`, `b2cs`, `cdnr`, `cdnur`, `nil`, `hsn-b2b`, `hsn-b2c`,
    `docs`) for the screen and the offline-tool CSV: one Go constant each, one OpenAPI enum (`Gstr1Section`), generated
    into the web's types (the web never writes the list). Go maps `nil` to the offline tool's `exemp` file internally.
18. **The return's GSTIN is the period's invoices' seller GSTIN** (1.8's snapshot): all the period's invoices must agree
    (else `409 gstin_mismatch` naming them); a period with no invoices uses the company's current GSTIN; none at all →
    `409 company_not_gst_registered`.
19. **Sales register `kind=credit_note` includes cancellation notes** (the row's document says which).
20. **A `seller_id` outside the caller's reach** answers `404 member_not_found` (ADR 0075 opacity), as w4's reports do.
21. **Lists and their parsers are shared with w3** (lists framework, plans 1, 3, 5). Merge order: w3 plan 1 (the
    `listquery` grammar and `ListSpec`) before this slice's exporter; then, per list, whichever of this slice's export
    task or w3's list task lands second replaces the other's parse with the `ListSpec` parse, and the export keeps
    calling the same function. On the web, `ExportAction` goes in `ListToolbar`'s `export` slot (w3 plan 2 Task 4).
22. **Migration versions are assigned at merge time**, monotonic on `main`; a lane that rebases renumbers its unmerged
    migrations.

## Data model

No new business tables. Indexes and columns (migration versions assigned at merge):

- `orders.credit_notes (tenant_id, issued_at, id)` (registers by period; the existing index is by invoice).
- `purchase.bills (tenant_id, bill_date, id)` (registers by bill date).
- `orders.invoices`: generated stored `buyer_name` and `seller_gstin` over 1.8's `buyer` / `seller` jsonb, unless 1.8
  ships them as columns (1.8 ships `buyer_gstin` and `customer_lead_id` as columns already).
- Invoices by period use the existing `idx_orders_invoices_tenant_issued`; debit notes `idx_purchase_dn_tenant_created`.
- Each exported list gains one capped count statement over its existing index (no new index).

**Needs from 1.8 (w1-documents):** `orders.invoices.buyer_gstin`, `customer_lead_id` (columns) and the `buyer` /
`seller` snapshot jsonb (the generated columns above read them). **Needs from 1.12:** `GET /api/v1/orders/invoices`
with its filter parser, for the Invoices export. **Needs from 1.17:** the bill's cancelled state and its header
charges / TCS. **Needs from w3:** plan 1 (`listquery`, `ListSpec`) before the exporter; plan 5 Task B4 (batch
register) before the Batches export; plan 2 Task 4 (`ListToolbar` `export` slot) before the web list buttons.

## API contract sketch

Report envelope (`components/schemas/Report`, every report answers it):

```json
{
	"key": "sales-register",
	"title": "Sales register",
	"period": { "from": "2026-11-01", "to": "2026-11-30" },
	"generated_at": "2026-12-01T05:30:00Z",
	"columns": [
		{ "key": "date", "label": "Date", "kind": "date", "total": false, "priority": 1 },
		{
			"key": "taxable_paise",
			"label": "Taxable value",
			"kind": "money",
			"total": true,
			"priority": 1
		}
	],
	"rows": [
		{ "date": "2026-11-03", "taxable_paise": 1180000, "ref": { "kind": "order", "id": "…" } }
	],
	"totals": { "taxable_paise": 98000000 },
	"row_count": 812,
	"has_more": false
}
```

Kinds: `text | date | money | quantity | rate | flag`. `priority` 1 (always), 2 (tablet up), 3 (desktop). `ref` is
optional: `{kind: order | bill | debit_note, id}` (records that may carry ids in a URL). Refusals: `400 invalid_period`
(`errors.from` / `errors.to`), `422 period_too_long`, `422 invalid_return_period`, `422 report_too_large`
(`max_rows`), `400 invalid_filter`, `400 invalid_format`, `403 forbidden`, `403 tenant_scope_not_supported`,
`403 impersonation_not_allowed` (exports), `404 member_not_found` (`seller_id`), `409 company_not_gst_registered`,
`409 gstin_mismatch` (GST), `422 export_too_large` (`max_rows`), `429 export_busy`. `Report`, `ReportColumn`,
`Gstr1Section` and the shared refusal responses are OpenAPI components from the foundation onward.

| Route                                                         | Permission                                                                           | Filters                                                                                    |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `GET /orders/reports/sales-register[/export]`                 | `reports.sales.view` [+ `.export`]; orders scope                                     | `customer_id`, `seller_id`, `kind` (invoice, credit_note), `place_of_supply`, `registered` |
| `GET /orders/reports/gstr-1?section=`                         | `reports.gst.view`                                                                   | `section` = summary, b2b, b2cl, b2cs, cdnr, cdnur, nil, hsn-b2b, hsn-b2c, docs             |
| `GET /orders/reports/gstr-1/export?format=json\|csv\|xlsx`    | `reports.gst.export`                                                                 | `json` the portal file, `csv` one section (offline tool; `section` required), `xlsx` all   |
| `GET /orders/reports/gstr-3b[/export]?section=3.1\|3.2`       | `reports.gst.view` [+ `.export`]                                                     | `section`                                                                                  |
| `GET /purchase/reports/purchase-register[/export]`            | `reports.purchase.view` [+ `.export`]                                                | `supplier_id`, `kind` (bill, debit_note), `itc` (eligible, ineligible), `rate_bps`         |
| `GET /purchase/reports/purchase-lines[/export]`               | `reports.purchase.view` [+ `.export`]                                                | `supplier_id`, `item_kind`                                                                 |
| `GET /purchase/reports/itc-summary[/export]`                  | `reports.gst.view` [+ `.export`] (ITC is a tax figure; accounts roles only, call 12) | none                                                                                       |
| `GET /{module}/{list}/export?format=csv\|xlsx&<list filters>` | the list's read + `<module>.<group>.export`; list scope                              | exactly the list's own                                                                     |

All under `/api/v1`. GST reports answer the whole company; the sales register the caller's orders scope.

### Report columns

- **Sales register:** date, document (Invoice / Credit note / Cancellation note), number, customer, GSTIN, place of
  supply, seller (member name), taxable, CGST, SGST, IGST, round-off, total (notes negative). Totals on every money
  column.
- **GSTR-1 sections:** the offline tool's columns per section (B2B: recipient GSTIN, receiver name, invoice number,
  date, invoice value, place of supply, reverse charge N, applicable % blank, invoice type Regular B2B, e-commerce
  GSTIN blank, rate, taxable value, cess 0; one row per invoice per rate). B2CL per invoice per rate (inter-state,
  unregistered, value > threshold). B2CS by type OE, place of supply, rate (net of its credit notes). CDNR / CDNUR per
  note per rate (note type C). Nil: inter/intra × registered/unregistered, nil-rated value (exempt and non-GST 0).
  HSN B2B / B2C: HSN, UQC, total quantity, total value, rate, taxable, IGST, CGST, SGST, cess (net of notes). Docs:
  nature, series from, to, total, cancelled, net issued. Summary: per section, documents and taxable / heads.
- **GSTR-3B:** 3.1 rows (a) taxable outward, (b) zero-rated 0, (c) nil and exempt, (d) inward reverse charge 0 (sales
  side has none; purchases with RCM are PI-09), (e) non-GST 0 with taxable value and heads; 3.2 inter-state supplies to
  unregistered persons by place of supply: taxable value, IGST.
- **Purchase register:** bill date, kind (Bill / Debit note), our number, supplier, GSTIN, supplier state, supplier
  invoice number, rate, taxable, CGST, SGST, IGST, tax, ITC eligible (flag), ITC (tax when eligible), Held (flag).
  Debit notes negative. Totals on money.
- **Purchase lines (Rule 65):** bill date, supplier, supplier DL, invoice number, item, HSN, batch, mfg, expiry, qty,
  free qty, rate, taxable, tax.
- **ITC summary:** month, bills taxable, ITC eligible tax by head, reversed by debit notes by head, net ITC.

### List exports

| List (web)                     | Go list                                                       | Export permission           | Wave |
| ------------------------------ | ------------------------------------------------------------- | --------------------------- | ---- |
| Payments › Due                 | `GET /orders/receivables`                                     | `orders.payments.export`    | A    |
| Payments › Customers           | `GET /orders/customer-accounts`                               | `orders.payments.export`    | A    |
| Stock › Medicines (all views)  | `GET /inventory/products`                                     | `inventory.catalog.export`  | A    |
| Stock › Batches                | `GET /inventory/batches` (w3 B4)                              | `inventory.stock.export`    | A    |
| Purchase › Payables            | `GET /purchase/payables`                                      | `purchase.payments.export`  | A    |
| Leads (every view)             | `GET /crm/leads`                                              | `crm.leads.export`          | A    |
| Orders                         | `GET /orders/orders`                                          | `orders.orders.export`      | A    |
| Invoices (1.12)                | `GET /orders/invoices`                                        | `orders.invoices.export`    | A    |
| Quotations                     | `GET /orders/quotations`                                      | `orders.quotations.export`  | B    |
| Payments › cheque views        | `GET /orders/cheques`                                         | `orders.payments.export`    | B    |
| Payments › Deposit slips       | `GET /orders/deposit-slips`                                   | `orders.payments.export`    | B    |
| Payments › Receipts (0.1)      | `GET /orders/receipts`                                        | `orders.payments.export`    | B    |
| Leads › Follow-ups (3.4)       | `GET /crm/reminders`                                          | `crm.leads.export`          | B    |
| Purchase › Suppliers           | `GET /purchase/suppliers`                                     | `purchase.suppliers.export` | B    |
| Purchase › Orders, Receipts    | `GET /purchase/orders`, `/goods-receipts`                     | `purchase.orders.export`    | B    |
| Purchase › Bills, Returns      | `GET /purchase/bills`, `/debit-notes`                         | `purchase.bills.export`     | B    |
| Purchase › Payments            | `GET /purchase/payments`                                      | `purchase.payments.export`  | B    |
| Purchase › Materials           | `GET /purchase/materials`                                     | `purchase.materials.export` | B    |
| Purchase › Job work (+ ITC-04) | `GET /purchase/job-work-challans`, `/job-work-returns/export` | `purchase.jobwork.export`   | B    |

Columns are the list DTO's fields as the web shows them, with names resolved where the DTO carries only an id (the
owner, the seller: the module's `MemberNameReader`, bound to Identity's `ResolveMemberNamesHandler`).

## Events

None. Reports and exports read; the audit row is the edge's (`common.audit_log_entry`, action `api.export`).

## Audit row of an export

Action `api.export` (new `audit.ActionAPIExport`), chosen by the routed pattern (every request routed to an export
route, refused or not, before or after routing); same columns as `api.write`; payload: `method`, `route`, `status`,
`code` (refusal, or `export_aborted` for a stream cut after its headers), `membership_id`, `is_super_user`,
`is_platform`, `format`, `rows`, `params` (the list's `ListSpec` filter keys and `sort` present on the request: a
canonical UUID, an ISO date or an enum token `[a-z0-9_.-]{1,32}` kept as is, anything else recorded as `"set"`; a key
the export declares as text (search, phone, names) is always `"set"`). Never a row of data. The company feed and
`GET /auth/me/activity` list it ("Exported the leads list: 1,234 rows, Excel").

## Screens

| Screen                                         | Filters                                                                                                                         | Sort                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Reports (catalogue) `/reports`                 | none (cards grouped Sales, GST, Purchase, Team; each shown only with its permission)                                            | fixed                                     |
| Sales register `/reports/sales-register`       | period (presets), customer (typeahead), seller (page state, rule 10), document kind, place of supply, registered / unregistered | every column, client side (complete rows) |
| GSTR-1 `/reports/gstr-1/[[section]]`           | return period (month or quarter); sections as `SectionNav`                                                                      | every column, client side                 |
| GSTR-3B `/reports/gstr-3b`                     | return period                                                                                                                   | fixed (statutory order)                   |
| Purchase register `/reports/purchase-register` | period, supplier, kind, ITC eligible, rate                                                                                      | every column, client side                 |
| Purchase lines `/reports/purchase-lines`       | period, supplier, item kind                                                                                                     | every column, client side                 |
| ITC summary `/reports/itc-summary`             | period (FY presets)                                                                                                             | month order                               |
| Every list with export                         | unchanged; `ExportAction` (CSV / Excel) sends the list's current filters                                                        | the list's                                |

Every report: loading (`LoadingState`), error with Try again, `EmptyState` ("Nothing in this period"), `report_too_large`
tray ("More than 5,000 rows: narrow the period or export"), totals footer, Export (CSV / Excel; GSTR-1 adds "Portal
JSON" and "Offline tool CSV" per section), Print, phone cards. Period presets: Today, Yesterday, This month, Last
month, This quarter, Last quarter (Indian FY quarters), This FY, Last FY, Custom.

## Facts to verify

Checked outside the repo by the implementing task before its golden or constant is pinned; the value below is what is
pinned until then (no web search was done in writing this).

| Fact                                | Pinned value                                                                                                                                                                                                                                    | Where pinned                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| B2CL threshold                      | invoice value strictly above ₹1,00,000 (Rule 59(4) as amended by Notification 12/2024-CT, from 1 Aug 2024)                                                                                                                                      | Go `B2CLThresholdPaise`       |
| GSTR-1 JSON schema version and keys | `gstin`, `fp`, `version`, `hash`; `b2b`/`b2cl`/`b2cs` (`sply_ty` INTER/INTRA, `typ` OE), `nil.inv[].sply_ty` INTRB2B/INTRAB2B/INTRB2C/INTRAB2C, `cdnr` `nt[]` with `ntty` C, `cdnur` `typ` B2CL, `hsn.hsn_b2b`/`hsn_b2c`, `doc_issue.doc_det[]` | Go portal JSON golden         |
| `doc_issue` document type codes     | numeric `doc_num`: 1 invoices for outward supply, 5 credit note                                                                                                                                                                                 | Go portal JSON golden         |
| Offline tool CSV formats            | per-section template headers; no BOM; dates `dd-Mon-yyyy`; place of supply `27-Maharashtra`                                                                                                                                                     | Go offline CSV goldens        |
| HSN table split                     | HSN B2B and HSN B2C as separate tables (GSTN phase III)                                                                                                                                                                                         | Go builder + goldens          |
| 0% medicines in table 8             | nil-rated (`nil_amt`), not exempt (`expt_amt`)                                                                                                                                                                                                  | Go builder                    |
| GSTR-3B 3.1 / 3.2 row labels        | as listed in the Go plan's GSTR-3B task                                                                                                                                                                                                         | Go 3B labels                  |
| GSTR-1 periods                      | a calendar month, or an Indian FY quarter (QRMP)                                                                                                                                                                                                | `reportperiod.ReturnPeriod`   |
| UQC of a pack                       | `PAC`                                                                                                                                                                                                                                           | `invoice.UQCPacks` (existing) |

## Open questions

None for the owner. For the controller at merge: the ADR number (next free; the Go plan calls it ADR-EXPORT; no slice holds a number in
advance) and migration versions (assigned at merge).

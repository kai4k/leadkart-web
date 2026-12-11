# Bulk import: design

Status: for owner approval (2026-12-07; builder check done, its questions answered here). Spans leadkart-web and leadkart-go (Go is the API source of truth).

## Why

Pharma PCD companies come to LeadKart with years of data in MARG, Excel, Google Sheets, IndiaMART / TradeIndia exports, other CRMs or notebooks. If they must type 10,000 products or 2,000 leads one by one, they don't switch. Every company, MARG users above all, must be able to bring its data in and have a working LeadKart "in no time": upload, see exactly what LeadKart will create, fix mistakes in place, approve or cancel.

## Goals

1. Import, per company, in this order (each kind may only point at records that exist or are in the same file):
   1. **Suppliers / manufacturers** (with drug and manufacturing licences).
   2. **Products, batches and opening stock** (MARG item and batch exports; GST and HSN included).
   3. **Team members** (role, reporting manager).
   4. **Leads** (stage, temperature, owner, location, business type, medicine system).
   5. **Customers with outstanding balances** (converted leads, their credit account, the opening amount owed).
2. Every import follows one flow: **Upload → Match columns → Match values → Review (edit in place) → Approve or Cancel → Result**.
3. No gaps the company must fill by hand, row by row. Anything the source lacks is derived, matched once per distinct value or group, or optional. One owner-accepted exception: a lead's pincode stays required, filled per city group or per row.
4. Go creates records in bulk (chunks in one transaction each), not one API call per row.
5. A downloadable Excel template per kind, shaped like the most common sources. Known files are recognised automatically: MARG item list (Ease of GST export), MARG batch / opening stock export, IndiaMART lead export, TradeIndia lead export. Any other file: column matching.

## Non-goals

- Importing transactions history (old invoices, orders, call logs, ledgers line by line). Only the opening position: stock on hand, balances owed.
- Continuous sync with MARG or a CRM. One-time (repeatable) imports only.
- Updating existing records through import (an import creates; a row that matches an existing record is flagged, never merged). Possible later.
- Hard delete (owner wants it for LeadKart staff only; separate design, see "Related decisions").
- Hindi or any other language.

## Anti-goals (a failure even if it works)

- A preview that differs from what is created. The review shows Go's own verdict per row, not a browser guess.
- An import that sends 10,000 "lead assigned to you" notifications or writes 10,000 × N inbox rows. Imports notify once per person, as a summary.
- A retired GST rate (12%, 28%) or a guessed one landing in the product master silently.
- Half an import committed with no way to see what landed.
- Temporary passwords stored readable anywhere, or shown twice.

## Owner decisions (2026-12-07)

- **Approach B:** the browser reads the file and drives the preview; Go validates (dry run) and creates in bulk. No server-side staging of drafts.
- **Manufacture date is optional on every batch** (MARG stores none). No invented dates.
- **Team import:** LeadKart staff create the company and its owner/admin, as today. Only the owner or an admin imports the team. The row's role decides access. Imported accounts start **Inactive**; the Team page offers multi-select **Activate selected** and **Activate all**. Activation issues temporary passwords; everyone changes theirs at first sign-in.
- **Account states:** **Active**, **Inactive** (switched off, still with the company, no hand-over), **Left** (ex-employee; the hand-over of leads, tasks and reports runs). Global suspension by LeadKart staff stays as it is.
- **Duplicates are per company** (company + email). Another company using the same email never blocks a row.
- **One person, one login, active in several companies at once.** After sign-in a person active in more than one company picks the company and can switch.
- **Lead stages** are matched once per import, from the company's own names to LeadKart's.
- **Inactive members are still with the company:** an Inactive member may be a reporting manager and may own leads (they only cannot sign in). Only **Left** members are excluded. So team, leads and activation can happen in any order.
- **Pincode stays required on every lead**, imported ones included. Rows without one cannot be approved until it is filled (see Leads).
- **Templates** shaped like the most common sources.

## How it works

### The flow (web)

```
Import leads · Upload → Columns → Values → Review → Done
1,240 rows · 1,198 ready · 42 need a fix          [Cancel import] [Approve 1,198]
 ⚠ row 17  phone "98765 4321"   needs 10 digits        [edit]
 ⚠ row 88  owner "Rakesh"       no such member         [pick ▾]
 ✓ row 1   Sharma Pharma · Jaipur · Interested · Neha S.
```

1. **Upload.** `.xlsx`, `.xls` (MARG may export the older format) or `.csv`. The file is read in a Web Worker so a 10,000-row file never freezes the page. A known layout is recognised from its header row and skips step 2.
2. **Match columns.** Each LeadKart field picks a column (auto-suggested from header names). Required fields must be matched before going on.
3. **Match values.** One screen per value set that needs it, each distinct source value matched once:
   - lead stage and temperature → LeadKart's (`new, contacted, interested, negotiation, converted, lost`; `hot, warm, cold, dead`);
   - GST % → the company's GST 2.0 list (0 / 5 / 18 / 40%). A retired rate (12%) is shown with its item count and must be matched explicitly ("840 items at 12% → 5%"). A slab missing from the company list links to Company settings to add it (it needs a confirmer and a reason, as today);
   - dosage form → derived from the item name / unit (TAB, CAP, SYP, INJ, OINT, …) and confirmed per group ("312 items → Tablet"); unrecognised names form their own group to match;
   - role names → the company's roles; owner / manager names or emails → members;
   - manufacturer names → existing suppliers of kind `manufacturer` (suppliers are imported first, in their own import). A maker not yet in Purchase can be added from this screen (the normal single create, which asks its licences once). The browser then fills each batch's `manufacturer_name` and `manufacturing_licence_number` from the matched supplier (my call: batches keep these as text, as today; no supplier link and no cross-module write);
   - drug schedule (when the company's schedule mode is `required` or a schedule column exists) → the company's schedule classes, matched once per source value, or chosen once per product group when the source has none (my call).
4. **Review.** A virtualised `DataTable` of every row as LeadKart will create it, with Go's dry-run verdict per row. Filters: all / ready / needs a fix. Each cell edits in place; an edited row is re-checked by Go. Rows can be excluded. **Cancel** drops everything (nothing was written). **Approve N** creates the ready rows.
5. **Done.** Progress per chunk, then the result: created, skipped, failed (with reasons). **Download rows not imported** gives the source rows plus an error column to fix and import again.

Leaving the page mid-import asks for confirmation (the draft lives only in this tab; owner accepted this with approach B).

### Where imports live

Each app owns its import, opened from that app (Team, Leads, Stock, Purchase for suppliers, Payments for customer accounts), through one shared import wizard: one feature folder for the wizard, file reading, column and value matching, and review; each kind supplies only its field list, value sets, row shape and gateway. Routes and guards go through `nav.ts` like every other view. The parsing library loads only on import views and is budgeted as its own lazy chunk; no other app's budget grows.

### The importer pages (as built)

- **Per kind.** Each app's `ImportAction` (a secondary link beside its primary action) opens its kind's page: Purchase `/purchase/import/suppliers`, Stock `/inventory/import/medicines` and `/inventory/import/batches`, Payments `/payments/import/customers` and `/payments/import/open-bills`, Team `/settings/users/import`. Each runs the shared wizard (Upload → Columns → Values → Review → Done) over its kind of the v1 workbook, and lists **Past imports** (Go's import log, `PastImports`). Guards come from `nav.ts` (`IMPORT`: one import permission per app, as Go gates its bulk endpoint).
- **The whole workbook.** Settings → **Import a workbook** (`/settings/import`, `BookImport`): one v1 upload, every sheet in link order, each through its kind's bulk endpoint. Any one import permission opens it; a sheet of a kind the person may not import is read, not imported. A failed row stops only the rows that depend on it (leadkart-go `docs/import/workbook-v1.md`).
- **Import inboxes.** Purchase, Stock and Payments each have an **Import inbox** (`/<app>/import-inbox/[[id]]`, `ImportInbox`): the rows a workbook import held to fix, of that app's kinds, beside the app's own views. A row opens beside the list (its id is in the URL: an inbox row is a business record) and is edited, retried or dismissed; Resolved and Dismissed keep what became of the rest. Never deleted.
- **Complete your data.** The owner's Home card and `/home/complete-your-data` (`features/completeness`): what the company's records miss after an import and what each gap blocks, each line linking to where it is filled. A record's own gaps show in its detail as `MissingFieldsTray`; a write Go refuses for a gap (422 `missing_field`) shows `MissingFieldNote`.
- **Operators.** LeadKart staff import a company's data while **impersonating** the company's admin: under `X-Tenant-Id` Go refuses every write but the identity routes', so there is no scope page for the workbook, the per-kind pages or the inboxes. Team import alone has a scope page (`/operator/scope/members/import`, `POST /users/bulk` with the platform permissions). This replaces "staff may run an import inside a company's operator scope" below.
- **Loading.** Every importer page is a lazy chunk (`features/imports/lazy.ts`, `users/lazy.ts`) mounted with `LazyPage`: never on an app's first load (the `imports` area of `scripts/size/areas.mjs`), and a failed load offers Try again in place.

### Go: bulk endpoints

One bulk endpoint per importable kind, in the module that owns the record, so every rule stays in that module's domain:

- `POST /api/v1/purchase/suppliers/bulk`
- `POST /api/v1/inventory/products/bulk` (products with their batches and opening stock)
- `POST /api/v1/users/bulk`
- `POST /api/v1/crm/leads/bulk`
- `POST /api/v1/orders/customer-accounts/bulk` (customer + credit account + opening balance)

Contract shared by all:

- Body: `{ dry_run: boolean, import_id: uuid, rows: [...] }`. The browser sends chunks of at most 500 rows and under the 1 MiB body limit (`internal/common/httpmw/bodylimit.go`); a kind whose rows are large (products with batches) sends smaller chunks rather than raising the limit. `import_id` is minted by the browser once per import and stamped on every created record and audit entry ("imported by X, import Y, file name Z").
- `dry_run: true`: runs every rule (the same domain factories and policies as single create, including references that resolve inside the payload and against existing records) and writes nothing. Answer: one result per row `{ index, ok, errors: { field: [code] }, warnings: [code] }`.
- `dry_run: false`: the chunk is one transaction, all or nothing. If any row fails (data changed since the dry run), nothing in the chunk is written and the answer carries the per-row errors, so the browser re-shows those rows. Success: `{ index, id }` per row. Writes use multi-row insert / `COPY`, not a loop of single inserts.
- `X-Command-Id` per chunk (the existing idempotency middleware, `internal/common/idempotency/middleware.go`; it replays 2xx answers), so a retried chunk never creates twice.
- **A failed chunk stops the import** (my call). The result screen shows what landed and what did not; **Re-check and continue** dry-runs the remaining rows again and carries on.
- **Import log** (my call; not draft staging, which approach B rules out): Go keeps one row per import (id, kind, file name, who, when, rows created / failed), updated per chunk, readable from each app's import view as "Past imports", and every list can filter by `import_id`. So after the tab closes, anyone can see what an import created.
- **LeadKart staff may run an import inside a company's operator scope** (my call; MARG onboarding help), through the existing scope door like any other write; no new platform permission.
- Errors stay RFC 9457 with per-field codes, as everywhere else.
- Side effects: one integration event per chunk (e.g. `crm.leads-imported.v1` with the ids), not one per record; subscribers that react per record (assignment notifications, reminders, search projection) handle the bulk event; notifications are one summary per recipient ("120 leads were imported to you").
- Permissions: one new permission per kind (`…import`), granted by default to the Company Owner and Admin roles. Team import is owner/admin only (owner decision).
- Rate limits: a per-company limit on bulk calls, sized for a 10,000-row import.

### Kind-specific rules

**Suppliers.** As single create: a `manufacturer` needs both licences. Duplicate check: same GSTIN, else same name, in this company.

**Products / batches / opening stock (MARG).**

- One product per item code (SKU = MARG item code); the batch export adds batches under it.
- GST: the matched slab's company rate entry (`gst_rate_id`). HSN must be 4, 6 or 8 digits.
- Batch: batch number, expiry month (MARG's expiry date → `YYYY-MM`), MRP, purchase rate, quantity → `initial_quantity` (one opening `inbound` movement), manufacturer name and licence from the matched supplier. **Manufacture date optional** (Go change, below).
- A batch past its printed expiry cannot carry stock (existing rule, 409 `batch_expired`): such rows are flagged in review ("expired: import without stock or leave out").
- Duplicate: same SKU, or same batch number under the same product.

**Team members.**

- Row: first name, last name, email, role(s), reporting manager (email of a member or of another row; Active or Inactive, never Left).
- Created **Inactive**, no password usable until activation. Managers inside the file are created before their reports (the server orders the chunk; a cycle is a row error).
- Duplicate: the email already belongs to a member of **this** company. An email known in another company is not a clash: the existing person gets a membership here (`person_existed`).
- **Activate selected / Activate all** on the Team page (works for any Inactive member, not only imported ones): one bulk call returns a temporary password per activated person, shown once and offered as a one-time download; forced change at first sign-in (existing flow); never stored readable. A person who already had a LeadKart login (`person_existed`) gets **no** new password (my call): resetting it would lock them out of their other companies; the download lists them as "signs in with their existing password", and the company appears in their company picker.

**Leads.**

- Row: contact name, phone (+91 and 10 digits; spaces, dashes and a leading 0 or 91 are normalised before the check), pincode, city, district, state, business type, medicine system, stage, temperature, owner.
- `source` gains `imported`. Owner defaults to the importer when the column is empty; an owner may be Active or Inactive, never Left.
- **Missing pincode** (common in IndiaMART / TradeIndia exports): such rows are grouped by city in the review ("86 rows in Jaipur have no pincode"); the company enters a pincode per group or per row (my call). Until filled, those rows are "needs a fix" and are not approved.
- Duplicate: same phone in this company, or twice in the file (my call: flagged and skipped, the review names the existing lead; the one-phone-per-company index stays).
- A stage set by import is recorded as the lead's starting stage, not as a run of transitions. `lost` takes the reason "Imported as lost" unless a reason column is matched. Imported `converted` leads do not create the 90-day follow-up task (my call: they are history, not new conversions).

**Customers with balances.** A customer is a converted lead with a credit account. Row: the lead fields, credit limit / terms, opening amount owed, as of a cut-over date. The opening amount becomes one opening receivable entry dated the cut-over day. Go has no opening-balance entry today; adding it is part of this kind. The lead (CRM) and the account (Orders) are written in **one transaction through a composition-root bridge**, the precedent ADR 0072 set for goods receipts (my call), so a customer never lands half-made; the endpoint stays `POST /api/v1/orders/customer-accounts/bulk`.

### Go changes outside the bulk endpoints

1. **Batch manufacture date optional** everywhere: nullable column, domain, DTOs, web forms; the "expiry after manufacture" check applies only when present.
2. **Membership states Active / Inactive / Left.** Today `Inactive` means left (with hand-over); it becomes `Left`, and a new `Inactive` means switched off without hand-over. Actions: Activate, Switch off (Inactive), Mark as left (hand-over). Bulk activation endpoint with temporary passwords. The rules that today require an active member (reporting manager: `internal/identity/domain/authority/policy.go`; lead owner: `internal/crm/app/command/assign_lead.go`, `manual_lead.go`) accept Active or Inactive and refuse only Left.
3. **Active in several companies at once.** Drop the one-active-membership rule; a person active in more than one company chooses a company after sign-in and can switch (the session carries the chosen company; the BFF keeps owning cookies). The one-device rule stays per person.
4. Lead `source` value `imported`; bulk integration events and their subscribers; summary notifications.
5. Opening receivable entry for customer accounts.

## As built (web, 2026-12)

What shipped differs from the flow above in where things live; the rules below are the web's.

- **Per-kind pages.** Each app imports its own kinds through the one wizard (`features/imports/`): Team
  `/settings/users/import`, Stock `/inventory/import/medicines` and `/inventory/import/batches`, Purchase
  `/purchase/import/suppliers`, Payments `/payments/import/customers` and `/payments/import/open-bills`. Each app
  offers its page through `ImportAction` (`components/data/`), which takes the page's `nav.ts` entry and shows only
  to a caller who may open it. The kinds' columns, required cells and choices are the v1 workbook's
  (`imports/workbook/sheets.ts` `WORKBOOK_SHEETS`, one table for every importer).
- **The whole workbook.** `/settings/import` (Settings, "Import a workbook") lands a v1 workbook as the CLI does
  (`cmd/import-workbook`): every sheet's dry run in link order, then every commit. A sheet that fails stops only the
  sheets that name its keys. The result workbook is the CLI's, except that its Reasons column reads as the web's
  sentences; like the CLI's, it still names the record a reason points at and a code the web has no words for.
- **Dry runs and commits.** A dry run writes nothing, so both importers call the kind's gateway directly; every commit
  is a resource mutation (`createResourceMutation`). A dry run's failure goes to the page's session guard first
  (`useSessionGuard`), as a mutation's does: a session that ended leaves for sign-in.
- **Reasons.** One table, `imports/reasons.ts`, words Go's row reasons (`required`, `waiting_for`, …) for the
  per-kind Review, the whole-workbook result and the Import inboxes; a code it does not know reads "This row cannot be
  imported."
- **GST.** The Review of a kind with a GST % column warns, in one tray, of the percentages the company has no active
  rate for (for example 12 or 28, which GST 2.0 removed): those rows land incomplete. The web has no page to set rates
  yet, so the tray links nowhere.
- **Import inboxes.** The rows an import held to fix wait in an inbox in their app: Stock
  `/inventory/import-inbox`, Purchase `/purchase/import-inbox`, Payments `/payments/import-inbox`. A row is edited and
  retried, or dismissed (it stays recorded).
- **Complete your data.** `/home/complete-your-data` (the owner Home card, `home.data_completeness.view`) counts
  what the company's records miss after an import ("30 products have no HSN"), says what each gap blocks, blocking
  first, and opens the list each count names (or the Import inbox for the rows held to fix).
- **Operators.** LeadKart staff import a company's data while impersonating its admin. Under `X-Tenant-Id` (company
  scope) Go refuses every import write but the team's, so the only scope import page is
  `/operator/scope/members/import`; the workbook page and the inboxes have none.

## Order of delivery (my proposal)

Each step ships on its own, with tests and the per-feature heavy run, review and fix wave.

1. **Account states and multi-company** (Go identity + Team UI: Active / Inactive / Left, Activate selected / all, company picker). Needed before team import.
2. **Import wizard + team import** (the shared wizard is built here, on a kind that is fully known).
3. **Lead import** (stage / temperature matching, IndiaMART and TradeIndia recognition).
4. **Suppliers + products / batches / opening stock** (MARG recognition, GST and dosage matching, manufacture date optional). The MARG layouts are fixed from the owner's real export files; until they arrive, column matching covers any layout.
5. **Customers with balances.**

## Left to the builder

- Parsing library: must read `.xlsx`, `.xls` and `.csv`, pass `npm audit` (high+ blocks; the npm `xlsx` package does not), run in a Web Worker, and fit its own lazy chunk.
- Template file format and where templates are served from.
- Exact field lists per kind beyond those named, wording of every screen (English, plain), and the review table's edit controls (existing form and data primitives only).
- How the server orders team rows by reporting line inside a chunk.

## Related decisions (recorded, separate work)

- Companies see "Delete" where the backend sets Inactive / Left; a separate **Hard delete** is visible only to LeadKart staff. Its design must respect GST record retention (about six years) and the tamper-evident audit chain: refuse or anonymise records with legal history.

## Open

- The owner's real MARG exports (item GST/HSN list and batch stock) to fix the MARG layouts.

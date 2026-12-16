# Product gap audit — shared brief

## The product

LeadKart: a multi-tenant SaaS for Indian pharma PCD (propaganda-cum-distribution) franchise companies. A company buys
or enters leads (chemists, doctors, distributors who want a franchise), works them in a CRM (calls, follow-ups,
reminders, assignment to staff), quotes, takes orders, invoices under GST, dispatches, collects money (receipts,
cheques, credit, apply-credit against bills), buys from manufacturers and suppliers (purchase orders, challans/GRN,
third-party manufacturing and job work, debit notes, payables, payments), and keeps batch-and-expiry stock. LeadKart
staff (operators) can enter a company's scope with a reason, and impersonate. First real customer: a pharma company
moving from MARG ERP. Pre-launch: no legacy, no backfills.

- Go API (source of truth): `D:/Development/leadkart-go` — modules under `internal/<module>/{domain,app,adapters,ports}`,
  migrations in `migrations/`, OpenAPI in `api/` (find it), docs in `docs/` (ADRs in `docs/adr`, `docs/MODULES.md`,
  `docs/BFF_API_CHANGES.md`, `docs/import/workbook-v1.md`). Each module's schema is treated as a separate database;
  modules talk by events.
- Web (SvelteKit BFF): `D:/Development/leadkart-web` — `src/lib/features/<x>`, routes in `src/routes/(app|auth|dev)`,
  nav in `src/lib/config/nav.ts`, specs/plans in `docs/superpowers/{specs,plans}`. Read `CLAUDE.md` for the rules.
  Leads, orders and inventory pages are marked "rebuild pending" (phase 2 plan
  `docs/superpowers/plans/2026-11-20-phase-2-ui-foundation.md` §9).
- In-flight (do not report as gaps, note as "in flight"): "apply credit" (bill-wise settlement; spec
  `leadkart-web/docs/superpowers/specs/2026-12-14-apply-credit-design.md`, plans `...plans/2026-12-14-apply-credit-*`).
  Plan 2 is on a branch in `D:/tmp/lkgo-x` — do not touch that clone.

## Known gaps already found (confirm and fold in, don't rediscover at length)

- No invoice (or any sales document) print template / PDF; only the purchase order prints (browser print).
- No Excel/CSV export on any list; exports exist only for import results and the purchase ITC-04 CSV.
- No web screen for sales invoices at all.
- Invoice data lacks batch/expiry/free qty per line, seller and buyer blocks, amount in words, bank details, terms.
- The MARG → LeadKart workbook converter is a Python spike outside any repo; a leads importer does not exist.

## Your job

For YOUR area (named in your prompt):

1. Inventory what exists: Go routes (grep `mux.Handle`/route specs), domain aggregates, events, migrations/tables;
   web routes, pages, features, components; tests at a glance. Note Go endpoints with no UI and UI with no endpoint.
2. Benchmark: list the features and components a FAANG-grade product in this space would have — think as a product
   team (PM + design + eng + compliance). Benchmarks: MARG ERP, Tally Prime, Vyapar, Busy, Zoho Books / Inventory /
   CRM, Salesforce, HubSpot, Shopify admin, Amazon Seller Central; Indian rules (GST, e-invoice IRN/QR, e-way bill,
   GSTR-1/3B data, TDS/TCS where relevant, drug licence, Schedule H/H1, batch/expiry, DPCO/MRP).
3. Gap table: each gap → what it is, why it matters (user/business/compliance), priority (P0 = needed before the
   first company runs its daily business in LeadKart; P1 = within the first months; P2 = later), size (S/M/L/XL),
   dependencies, Go and/or web, and any existing partial piece to build on.
4. Flag quality problems you see in what exists (broken flows, dead ends, missing states, missing permissions or
   audit) separately from missing features.

Be concrete and evidence-based: cite files/routes for what exists. Don't pad: no generic SaaS filler that doesn't
fit this product. Mark guesses as guesses.

## Rules (binding)

- Read-only. Do not edit, create or delete anything in either repo, do not commit, do not run builds or tests that
  write. `git grep`, `ls`, reading files are fine. Keep each command under 180 s.
- Never open `D:/Development/Nemo Data`, `D:/tmp/marg-spike`, any real `.xlsx`, or `docker/.env`.
- No Python, npm/npx, Docker, `task ci:*`, background shells, Monitor or sleep. Ports 5180/5181/8080/9090 off limits.
- Do not dispatch subagents. Don't web-search with any company, person or project name.
- Write your report to the path in your prompt (Markdown). Return only: the report path, gap counts by priority,
  and the 5 most important P0 gaps (one line each).

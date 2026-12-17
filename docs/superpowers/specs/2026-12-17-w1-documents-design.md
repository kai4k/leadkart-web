# Wave 1 documents: letterhead, licences, customer master, invoice snapshot, document engine, invoices app, statement

Status: design for review (planner, 2026-12-17). Roadmap features 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 1.12, 1.16 and
production-lane P.9 (`docs/superpowers/specs/2026-12-17-product-roadmap.md`). Decisions D11 (Go HTML templates →
headless Chromium sidecar → PDF, archived) and D16 (`wa.me` share of a signed expiring link) are owner-approved (§6).
Plans: `docs/superpowers/plans/2026-12-17-w1-documents-go.md`, `docs/superpowers/plans/2026-12-17-w1-documents-web.md`.
Amended 2026-12-17 after the pre-flight scan (`D:/tmp/product-audit/preflight-w1-documents.md`, rulings R-B1…R-S16,
N1…N16), the controller's pins and the w3-lists-daily cross-slice rulings X3 (licence vocabulary) and X6 (one notes concept); calls 3, 5, 6, 7, 10, 11, 14 changed and calls 18–24 added.

## Intent

A company cannot run its day in LeadKart without paper: goods leave with a tax invoice and a packing slip, money is
acknowledged with a receipt, returns travel with a debit note, material goes to the job worker on a Rule 55 challan,
and accounts reconcile with customers by statement. Today nothing prints except a purchase order made by browser
print that omits the buyer (Q-4), the invoice reads the customer and company live (a reprint after an edit changes a
past tax invoice, SQ6), the invoice carries no batch, expiry or MRP (D&C r.65), and the company's drug licence is one
free-text string (PAQ5). This piece builds:

1. the data every document prints: the company letterhead and document settings (1.5), the company's drug licences as
   a list with validity (1.6), the customer master fields (1.7), and an invoice that snapshots buyer, seller, payment
   details, terms and the batches it ships (1.8);
2. one document engine (1.10, D11): Go renders each document from Go's data with `html/template`, a Gotenberg
   (headless Chromium) sidecar turns it into an A4 PDF, the PDF is archived write-once in S3-compatible storage in an
   Indian region (P.9), and Print, Download and Share all open an archived PDF;
3. the P0 documents (1.11): tax invoice, payment receipt, packing slip, credit note and cancellation note, purchase
   debit note (return note), job-work challan (Rule 55), purchase order on the letterhead, bank deposit slip;
4. the sales document events (1.9), an invoices app with filters, sort and reprint (1.12), and the customer
   statement (1.16).

## Scope

- Go: a new bounded context `documents` (files, renditions, share links, templates, the PDF pipeline); Identity
  (licences); Company settings (document settings); CRM (customer master write path); Orders (snapshot, credit-note
  event and read, invoices list, customer ledger and statement); Purchase and Dispatch (read models the documents
  read, unchanged writes). Inventory: nothing here; the reservation answer event that carries the batches is
  w1-sales-rules' (call 6).
- Web: a shared `documents` feature (`DocumentActions`, `ShareDocumentSheet`), Settings › Documents and Settings ›
  Drug licences, the lead form's customer fields, the invoices app, the customer statement, and Print/Share on every
  document's detail pane; one session-guarded BFF route that streams a document PDF or a stored image (call 18); one
  public BFF route `/d/[token]` for shared links.
- Infra: MinIO and Gotenberg in the dev compose, Gotenberg in `compose.prod.yml`, the production bucket requirements
  (Object Lock, India region) in `docs/deploy/production-checklist.md`.

## Non-goals

- Email of documents, WhatsApp Business API, SMS (D16 (c), P1). Refund voucher (Rule 51) and GST receipt voucher on
  taxable advances (goods: no tax on advances, Notification 66/2017-CT): backlog S22.
- E-invoice IRN/QR (1.22), e-way bill block (1.21), scheme free quantity column (1.23): those features add their block
  to the templates this piece ships; the template kit leaves a slot for each.
- Quotation/proforma and order confirmation PDFs (S27, P1); supplier statement print, GRN print, payment advice (PI-13).
- A credit-notes list (the GST registers of 1.14 carry CDNR/CDNUR); a document gallery of every rendition.
- PDF/A conversion; non-image uploads (PDF attachments arrive with People P-1, whose slice decides virus scanning).
- List sort beyond what is named below (3.1 framework) and list export (1.15 builds the exporter over these lists).

## Owner decisions that bind this piece

- D11 (c): one HTML template per document, rendered from Go's data, PDF archived immutably in object storage; Print and
  Share open an archived PDF; the browser never prints a page of the app as a document.
- D16 (b): share is a signed, expiring link to the PDF, opened by `wa.me`; no provider. ADR 0078's no-email rule stays.
- D6 default (e-invoice off), D7 default (single site): one invoice series, one dispatch-from address (the company's).
- D10: `doc.invoice_prefix` / `doc.credit_note_prefix` are 1.1's (Go quick-fix lane); this piece prints whatever
  number 1.1 allocates and searches by it.
- Standing rules: never delete business records (renditions, files and share links are append-only; a share link is
  revoked, never removed); every write audited at the edge (ADR 0087); reads not audited; Go is the API source of
  truth; event-driven between modules (ADR 0085 query bridges for reads, ADR 0086 sagas for work another module can
  refuse); pre-launch, no backfill or shim.

## Calls made in writing this (controller's calls, with reasons)

1. **A new bounded context `documents`** owns files, renditions, share links, the templates and the PDF pipeline. It
   reads each document's data through the owning module's query handler, bound in `cmd/internal/bridges` (ADR 0085).
   Why: one archive, one share-link mechanism, one A4 layout and one copy-label rule instead of one per module; the
   owners keep their data and their read rules (scope, permissions), and the documents module never writes another
   schema.
2. **The company's printed address is Identity's existing company address** (the admin-contact address, which already
   sets the company's GST state). No second "registered address". Why: two addresses invite a document whose printed
   state differs from its GST state; the web relabels the section "Business address and phone". Printed phone, email
   and website are document settings (they may differ from the admin's).
3. **Drug licences live in Identity** beside GSTIN and PAN, as a list (`identity.company_drug_licences`): forms (one to
   four of `20B 21B 20C 21C 20D 21D 20G 21G 25 28`), number (`common/druglicence` rules), issuing state, valid from,
   valid to (optional: licences granted under the 2017 amendment stay valid while the retention fee is paid), active.
   The licence vocabulary (forms `druglicence.Form` / `Forms`, `druglicence.Validity` with `Covers(day)`) lives in
   the shared kernel leaf `internal/common/druglicence` beside the number rules, and w3-lists-daily plan 9's customer
   licences adopt it (X3). `identity.tenants.drug_licence_number` is dropped. **Invoicing refuses** (`missing_field`, company, `drug_licence`)
   when no active licence is valid on the invoice's business day; `common/completeness`' gap table gains
   `KindCompany: drug_licence → ActionInvoicing`, so Home's gap and the refusal are one rule. Why: selling without a
   valid licence is an offence and the company gap rule already lives in Identity.
4. **Document settings live in Company settings** (`companysettings.document_settings`, one row per company,
   `expected_version`), beside the bank accounts they point at: logo and signature file ids, printed phone, email,
   website, signatory name and title, the print bank account, UPI ID and whether a UPI QR prints, invoice terms,
   declaration, jurisdiction, and copy labels per document kind.
5. **The invoice snapshots** `customer_lead_id`, `buyer_name`, `buyer_gstin`, `seller_gstin` (plain columns: the
   registers of 1.14 and the lists read and filter on them) and `buyer`, `seller`, `payment_details`, `terms` (jsonb,
   keys named in the Go plan), and each line's batches inside `line_items`. The amount in words is computed from the
   grand total (`common/amountwords`), never stored. Credit and cancellation notes against an invoice print the parties
   as on that invoice (a credit note amends it between the same parties); a credit note against a MARG opening bill
   (purchase-stock, `opening_receivable_id`) has no invoice snapshot and prints the seller from the live letterhead and
   the buyer from the customer master at its first render, which is then archived (call 23).
6. **Batches reach Orders on the reservation answer, owned by w1-sales-rules** (controller's pin, R-B1/R-B2):
   sales-rules Go Task 8 owns `inventory.order_stock_reserved.v1` (request-id keyed, re-answered on redelivery) and its
   `ReservedAllocation` carries the printed batch facts from its first commit (`batch_number`, `expiry_month`,
   `manufactured_on` omitempty, `mrp_paise`). Sales-rules Go Task 9's one orders handler
   (`StockAnswersHandler.HandleReserved`) records `stock_state = held` and the order's
   `orders.order_batch_allocations` rows in one transaction, for the order's current reservation request only. Sales-rules
   Go Task 9 creates and writes the table (controller's ruling); this piece only reads it and owns the invoice's batch
   snapshot; it adds no migration for it, no subscriber and no event. The invoice gate is
   sales-rules' `409 order_stock_not_held` (first in `check`); a held order with no allocation rows is an invariant
   fault (500, logged), never a 409. Why: "held" and "these batches" are one fact from one event; two subscribers
   committing in either order could leave an order un-invoiced for good. The existing `HeldBatchMissingForInvoice`
   bridge stays (F24 follow-up of apply credit 2).
7. **Two archived files per document from one render pass**: each copy label is converted on its own (the label sits
   in the repeated page header, page numbers count per copy), the copies are merged into the **print** file, and the
   first copy alone is the **share** file (Download and WhatsApp). A kind with at most one label has one file used for
   both. Why: the customer gets the recipient's copy, the office prints the set; both are the same archived render, so
   D11's "Print and Share open the same PDF" holds in substance. This reading of D11 (N14) is accepted as the
   controller's call (2026-12-17).
8. **First rendition wins forever.** The rendition key is `(kind, source id, source version, variant, params)`; the
   template version is recorded, not keyed. A reprint returns the archived bytes even after a template change. A
   source whose printed content changes (a purchase order edited, a deposit slip's cheques changed, a receipt
   cancelled) reports a new version and gets a new rendition; the old one stays.
9. **Pre-render on issue** for the invoice, credit/cancellation note and receipt (`orders.invoice_issued.v1`,
   `orders.credit_note_issued.v1`, `orders.receipt_recorded.v1`); every other kind renders on first request and is
   archived then.
10. **Render is a GET** (`GET /api/v1/documents/{kind}/{sourceId}`, answers the PDF; not audited, like every read).
    Creating a share link is a POST (audited), made only on the person's explicit "Create link" press, never on
    opening the share sheet (each link is a never-deleted, audited row; N16). Links default to 7 days (1 to 30), the
    token (32 random bytes) is shown once and stored as its SHA-256, a link can be revoked with a reason; unknown,
    expired and revoked tokens answer the same 404; the public read is rate-limited per client address.
11. **Storage**: S3 API through `minio-go/v7`; production bucket in an Indian region with Object Lock in compliance
    mode, default retention 8 years (CGST s.36: 72 months from the annual return's due date), versioning on; the API
    refuses to start in production without it. The IAM policy grants exactly `s3:PutObject`, `s3:GetObject` (covers
    HEAD), `s3:GetObjectLockConfiguration` and `s3:GetBucketObjectLockConfiguration` (the startup retention check); no
    delete. Object keys never reuse: each rendition and file has its own UUID key.
12. **Uploads are images only**: PNG or JPEG, at most 1 MiB and 4096 × 4096 px, decoded and re-encoded to PNG
    (metadata and polyglots stripped) before storage. Purposes: `letterhead_logo`, `signature`.
13. **Customer statement** is a party ledger kept by Orders: `orders.customer_ledger_entries` (append-only) and
    `orders.customer_ledger_months` (net per customer per month), written in the same transaction as each money fact
    (under apply credit 2's customer lock P) through one projector on the orders outbox drain. Applications of credit
    move no money between the company and the customer, so they are not ledger rows; the statement ends with the open
    bills as they stand today. A range is at most 366 days and 5,000 rows (`422 statement_too_long`).
14. **Invoices app** is a section of Orders at `/orders/invoices/[[id=uuid]]` (SectionNav: Orders, Quotations,
    Invoices), not a dock app. A static `invoices` route beside `[kind=orderkind]`, not a widened `orderkind` matcher
    (N13): the invoice is another resource with its own feature (`lib/features/invoices`), list shape and detail;
    widening the matcher would route it through `OrdersApp`'s quotation/order switch. The SectionNav and the dock
    highlight come from `nav.ts` as for the other two. Sorts now: `issued_at:desc` (default) and `issued_at:asc`; any
    other `sort` is `400 invalid_sort` until 3.1 adds `number`, `grand_total`, `outstanding`, `due_on`,
    `customer_name`. Each row also carries `buyer_gstin`, place of supply, taxable value, CGST, SGST, IGST and round-off
    (plain invoice columns) so 1.15's invoice export reuses this one read (R-S1).
15. **UPI QR on the invoice** (`upi://pay?pa=…&pn=…&am=…&cu=INR&tn=<invoice number>`, amount = grand total) when the
    company turns it on; QR encoder `rsc.io/qr` (also what 1.22 prints the IRN QR with).
16. **"Delivery challan" for sales is the packing slip** of the consignment note (the tax invoice accompanies taxable
    goods); the Rule 55 challan is the job-work challan.
17. **Gotenberg runs locked down**: no published port, JavaScript off, only local files allowed, every image passed in
    the multipart request; a render times out at 20 s and answers `503 renderer_unavailable` with `Retry-After: 5`
    when nothing is archived yet.
18. **Links and images go through one session-guarded BFF route, never the proxy** (controller's pin, R-B7). The proxy
    (`src/routes/api/[...path]/+server.ts`, hash-pinned) refuses any call without the `x-lk-scope-context` header, and
    an `<a href>`, a new tab or an `<img src>` cannot send one. One new BFF GET route
    `src/routes/open/[...path]/+server.ts` accepts exactly two shapes, `documents/<kind>/<id>` and
    `files/<id>/content`, and streams Go's `application/pdf` or `image/png` with Go's `content-disposition`. Its own
    ordered checks: the session (no access cookie → signed out page), `Sec-Fetch-Site` `same-origin` or `none`, the
    page's scope fingerprint passed as the `ctx` query parameter and compared with `pageShowsContext` (the comparison
    the proxy uses), then `goFetch` (Bearer, operator scope and impersonation as every BFF read). Go's `503
renderer_unavailable` becomes a small HTML page "The document service is busy. Try again in a moment.", a 404 "This
    document is not available." As a new unguarded server file with its own checks it joins the four tables of
    `tests/unit/server/app-server-files.test.ts` in a reviewed commit. The proxy stays byte-identical.
19. **One `wa.me` helper**: `#lib/utils/whatsapp.ts` `waMeLink(text, phoneE164?)` (no number → `https://wa.me/?text=…`,
    the person picks a chat), owned here; payments' `whatsappReminderLink` migrates onto it once, and w3-lists-daily and
    production-lane import it (controller's pin, S5).
20. **Migration versions and ADR numbers are assigned at merge**, monotonic on `main`; a lane that rebases renumbers
    its unmerged ones. Text says "ADR-DOCUMENTS" until then (controller's pin, B5).
21. **`Content-Disposition` is written by two Go packages only**: the exporter (`internal/common/tablehttp`, owned by
    w1-registers-exports, which owns the arch gate) and the document routes (`internal/documents/ports`). A render is
    a read of an archived document, not a table export (controller's pin, B4).
22. **This piece owns `GET /api/v1/orders/credit-notes/{creditNoteId}`** and `internal/orders/app/query/credit_note.go`;
    its `CreditNoteDto` has an optional `goods` member that w1-purchase-stock fills with the sales-return outcome
    (purchase-stock adds its read to this handler; it registers no route) and leaves room for w1-sales-rules Go Task
    23's optional `einvoice` member (sales-rules adds it) (controller's pin, B6).
23. **Credit notes against opening bills** (purchase-stock: `credit_notes.invoice_id` nullable, `opening_receivable_id`,
    exactly one): the event carries `invoice_id` and `opening_receivable_id`, both `omitzero`; the read answers
    `against {kind: invoice | opening_bill, id, number, date}`; the document prints "Against invoice <n> dated <d>" or
    "Against opening bill <n> dated <d>"; the ledger posts it as a `credit_note` credit like any other (S6).
24. **Uploads fit the BFF's body cap** (controller's correction to S14): the program-owned shared web task X1 adds
    per-path request body caps to the BFF proxy (Content-Length checked before buffering, typed `413 file_too_large`,
    the global limit raised to the largest cap). This piece registers `POST /api/v1/files` in X1's table at
    1,048,576 bytes + 64 KiB multipart room (Go's own cap) and keeps the browser's check (over 1,000,000 bytes refused
    with Go's words). `BODY_SIZE_LIMIT` is not touched here. Uploads wait for X1.

## Data model

### documents (new schema; ADR-DOCUMENTS, numbered at merge)

- `documents.files (tenant_id, id, purpose IN ('letterhead_logo','signature'), content_type = 'image/png', size_bytes
1..1048576, width, height 1..4096, sha256 bytea(32), object_key, original_name ≤ 200, uploaded_by_membership_id,
uploaded_by_operator_person_id (num_nonnulls = 1), created_at)`; PK `(tenant_id, id)`. SELECT + INSERT only.
- `documents.renditions (tenant_id, id, kind, source_id, source_version ≥ 0, variant IN ('print','share'), params_key
≤ 64 DEFAULT '', number ≤ 60, template_version > 0, object_key, sha256, size_bytes, page_count, trigger IN
('issued','requested'), rendered_at, rendered_by_membership_id NULL, rendered_by_operator_person_id NULL
(num_nonnulls ≤ 1))`; unique `(tenant_id, kind, source_id, source_version, variant, params_key)`. SELECT + INSERT.
- `documents.share_links (tenant_id, id, rendition_id → renditions, kind, source_id, token_sha256 UNIQUE (global),
expires_at, created_at, created_by_membership_id, created_by_operator_person_id (num_nonnulls = 1), revoked_at NULL,
revoke_reason ≤ 500 DEFAULT '', revoked_by_membership_id NULL, revoked_by_operator_person_id NULL)`; index
  `(tenant_id, kind, source_id, created_at DESC, id DESC)`. SELECT, INSERT, UPDATE (revocation only); no DELETE.

### identity

- `identity.company_drug_licences (tenant_id → tenants, id, forms text[] (1..4, each in the closed list), number,
issuing_state_code, valid_from, valid_to NULL (≥ valid_from), active, version, created_at, updated_at,
created_by_membership_id NULL, created_by_operator_person_id NULL)`; unique `(tenant_id, number)`; at most 20 per
  company. `identity.tenants.drug_licence_number` dropped; `identity.tenant_statutory_updated.v1` → `.v2` without the licence
  fields (ADR 0082 line).

### companysettings

- `companysettings.document_settings (tenant_id PK, logo_file_id NULL, phone ≤ 20, email ≤ 254, website ≤ 200,
signatory_name ≤ 100, signatory_title ≤ 60 DEFAULT 'Authorised signatory', signature_file_id NULL,
print_bank_account_id NULL → bank_accounts, upi_id ≤ 255 DEFAULT '', show_upi_qr DEFAULT false, invoice_terms ≤
2000, declaration ≤ 1000, jurisdiction ≤ 100, copy_labels jsonb, version, updated_at, updated_by_membership_id NULL,
updated_by_operator_person_id NULL)`. No row = the defaults at version 0.
- Default copy labels: invoice `Original for recipient | Duplicate for transporter | Triplicate for supplier`;
  credit-note `Original for recipient | Duplicate for supplier`; debit-note `Original for recipient | Duplicate for
supplier`; job-work-challan `Original for consignee | Duplicate for transporter | Triplicate for consigner`;
  packing-slip `Original | Duplicate`. Default declaration: "We declare that this invoice shows the actual price of
  the goods described and that all particulars are true and correct."

### crm

- No migration: `extra_profile` jsonb already holds `pan_number` and `email`; the write path gains them (customer notes are w3-lists-daily plan 9's append-only lead notes, X6: no editable profile `notes`). GSTIN
  fixes the state and the PAN (the supplier rule, `purchase/domain/supplier/supplier.go:268`).

### orders (after apply credit 2 merges)

- `orders.invoices` + `customer_lead_id uuid NOT NULL`, `buyer_name text NOT NULL`, `buyer_gstin text NOT NULL
DEFAULT ''`, `seller_gstin text NOT NULL`, `buyer jsonb`, `seller jsonb`, `payment_details jsonb`, `terms jsonb`;
  line items gain `batches`. Indexes `(tenant_id, customer_lead_id, issued_at DESC, id DESC)`,
  `(tenant_id, number_seq)`.
- `orders.order_batch_allocations (tenant_id, order_id, reservation_request_id, product_id, batch_id, batch_number,
expiry_month, manufactured_on NULL, mrp_paise, quantity, recorded_at, superseded_at NULL)`; PK `(tenant_id,
order_id, reservation_request_id, batch_id)`; SELECT, INSERT, UPDATE (the `superseded_at` marker only), no DELETE.
  "Current" = the rows of the order's current `reservation_request_id` (`orders.orders`) with `superseded_at IS NULL`;
  earlier rows stay as history. Created and written only by sales-rules Go Task 9 (`StockAnswersHandler.HandleReserved`,
  in its held transaction); this piece reads it (call 6).
- `orders.credit_notes`: no change here (purchase-stock makes `invoice_id` nullable beside `opening_receivable_id`).
- `orders.customer_ledger_entries (tenant_id, id, customer_lead_id, entry_date, kind, document_kind, document_id,
number, narration, debit_paise ≥ 0, credit_paise ≥ 0, created_at)`; unique `(tenant_id, document_kind, document_id,
kind)`; index `(tenant_id, customer_lead_id, entry_date, created_at, id)`. SELECT + INSERT.
- `orders.customer_ledger_months (tenant_id, customer_lead_id, month, net_paise)`; PK on the first three. SELECT,
  INSERT, UPDATE.

## API contract sketch (all `/api/v1`)

| Route                                                                                                                                                                          | Permission                                          | Answer                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /files` (multipart `purpose`, `file`)                                                                                                                                    | per purpose: `company_settings.manage`              | `201 {id}`; `413 file_too_large`; `422 validation_failed` (`file`: `unsupported_type`, `too_many_pixels`)                                                                     |
| `GET /files/{fileId}`, `GET /files/{fileId}/content`                                                                                                                           | per purpose: `company_settings.read`                | `FileDto`; the PNG                                                                                                                                                            |
| `GET /documents/{kind}/{sourceId}?variant=print\|share&disposition=inline\|attachment&from=&to=`                                                                               | the kind's read permission + its lead scope         | `200 application/pdf` (`content-disposition` with `<number>.pdf`); `404 document_not_found`; `409 document_not_ready`; `503 renderer_unavailable`                             |
| `POST /documents/{kind}/{sourceId}/share-links` `{variant?, expires_in_days?, from?, to?}`                                                                                     | same as the read                                    | `201 {id, token, path, expires_at}`                                                                                                                                           |
| `GET /documents/{kind}/{sourceId}/share-links`                                                                                                                                 | same as the read                                    | `{items: [ShareLinkDto]}` (who, when, expires, revoked)                                                                                                                       |
| `POST /documents/{kind}/{sourceId}/share-links/{linkId}/revocations` `{reason}`                                                                                                | same as the read                                    | `200 ShareLinkDto`                                                                                                                                                            |
| `GET /shared-documents/{token}`                                                                                                                                                | none (rate-limited)                                 | `200 application/pdf`; `404 shared_document_not_found` for unknown, expired and revoked alike                                                                                 |
| `GET/POST /tenants/{tenantId}/drug-licences`, `PUT …/{licenceId}`, `POST …/{licenceId}/deactivations\|activations`                                                             | `identity.tenants.view` / `identity.tenants.update` | list; `201 {id}`; `200 DrugLicenceDto`                                                                                                                                        |
| `GET/PUT /company/document-settings`                                                                                                                                           | `company_settings.read` / `company_settings.manage` | `DocumentSettingsDto`; `409 document_settings_version_conflict`; `422` per field                                                                                              |
| `PATCH /crm/leads/{leadId}`, `POST /crm/leads`                                                                                                                                 | unchanged                                           | gain `email`, `pan_number` (and create gains the customer columns); `422` `state_code: gstin_state_mismatch`, `pan_number: gstin_pan_mismatch`                                |
| `GET /orders/invoices?number=&customer=&customer_lead_id=&issued_from=&issued_to=&status=open\|overdue\|paid\|cancelled&sort=issued_at:desc\|issued_at:asc&cursor=&page_size=` | `orders.invoices.read` + orders scope               | `{items: [InvoiceRowDto], next_cursor}`                                                                                                                                       |
| `GET /orders/invoices/{invoiceId}`                                                                                                                                             | `orders.invoices.read` + orders scope               | `InvoiceDto` (snapshot)                                                                                                                                                       |
| `GET /orders/credit-notes/{creditNoteId}`                                                                                                                                      | `orders.invoices.read` + orders scope               | `CreditNoteDto` + `against {kind: invoice\|opening_bill, id, number, date}`, `goods?` (purchase-stock fills), `einvoice?` (sales-rules T23 adds); `404 credit_note_not_found` |
| `GET /orders/customers/{customerLeadId}/statement?from=&to=`                                                                                                                   | `orders.payments.read` + orders scope               | `CustomerStatementDto`; `404 customer_not_found` (out of scope); `422 statement_too_long`, `validation_failed` (`from`/`to`)                                                  |

BFF routes (web): `GET /open/documents/<kind>/<id>?variant=&disposition=&from=&to=&ctx=` and
`GET /open/files/<id>/content?ctx=` (session-guarded, call 18); `GET /d/<token>` (public, call 10).

Document kinds (`{kind}`): `invoice`, `credit-note`, `receipt`, `deposit-slip`, `packing-slip`, `customer-statement`,
`purchase-order`, `debit-note`, `job-work-challan`. Read permissions: `orders.invoices.read` (invoice, credit-note),
`orders.payments.read` (receipt, customer-statement), `orders.cheques.reconcile` (deposit-slip),
`dispatch.consignment_notes.read` (packing-slip), `purchase.orders.read`, `purchase.bills.read`,
`purchase.jobwork.read`. The orders lead scope (`orders.orders.read_team|read_all`) narrows invoice, credit-note,
receipt, packing-slip and customer-statement; out of scope is `404 document_not_found` before any render.

## Events

- `inventory.order_stock_reserved.v1{tenant_id, order_id, reservation_request_id, allocations[{product_id, batch_id,
batch_number, expiry_month, manufactured_on omitempty, mrp_paise, quantity}], reserved_at_utc}`: w1-sales-rules Go
  Task 8's (call 6); orders consumes it in sales-rules Go Task 9's handler; not published or consumed by this piece.
- `orders.invoice_issued.v1`: apply credit 2's (Task 3), unchanged; documents consume it.
- `orders.credit_note_issued.v1{tenant_id, credit_note_id, invoice_id omitzero, opening_receivable_id omitzero,
order_id omitzero, customer_lead_id, kind, number,
amount_paise, taxable_value_paise, cgst_paise, sgst_paise, igst_paise, round_off_paise, lines[{line, product_id,
hsn_code, gst_rate_bps, taxable_value_paise}], issued_at_utc, issued_by_membership_id omitzero,
issued_by_operator_person_id omitzero}` (new, 1.9; consumed by documents now and by 1.20 returns later).
- `orders.receipt_recorded.v1`: apply credit 2's; documents consume it.
- `identity.tenant_statutory_updated.v2` replaces v1 (licence fields gone).

## Screens

| Screen                                                 | Content                                                                                                                                                                                                                                                                | Filters                                                              | Sort                                             | Search                     | States                                           |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------ | -------------------------- | ------------------------------------------------ |
| Orders › Invoices (`/orders/invoices/[[id]]`)          | List rows: number, customer, issued date, grand total, outstanding, status pill (Open, Overdue, Paid, Cancelled). Detail: parties, lines with batch/expiry/MRP, HSN summary, totals and words, due date, receivable, credit notes, Print/Download/Share, share history | status chips, issued range (DateRangePicker), customer (lead picker) | newest / oldest (menu; more with 3.1)            | invoice number or customer | `LoadingState`, `EmptyState`, error, phone sheet |
| Settings › Documents (`/settings/tenant/documents`)    | Logo and signature upload with preview, printed contact, signatory, print bank account, UPI ID + QR switch, terms, declaration, jurisdiction, copy labels per kind, an HTML letterhead preview (a sample PDF is out of scope)                                          | —                                                                    | —                                                | —                          | save conflict, field errors                      |
| Settings › Drug licences (`/settings/tenant/licences`) | List: forms, number, state, valid from/to, status (Active, Expired, Inactive); add/edit sheet; deactivate/activate                                                                                                                                                     | status chips (Active, Expired, Inactive)                             | valid to (soonest first, client-side: ≤ 20 rows) | number                     | empty, loading, error                            |
| Lead form and detail                                   | + GSTIN (fills state), address 1/2, DL numbers, contact person, email, PAN                                                                                                                                                                                             | —                                                                    | —                                                | —                          | field errors                                     |
| Payments › Customers › Statement (sheet)               | Period (FY / this month / last month / custom), opening, entries with running balance, closing, open bills; Print/Share                                                                                                                                                | period                                                               | by date (fixed)                                  | —                          | too long → pick a shorter period                 |
| Every document's detail pane                           | `DocumentActions`: Print (print set), Download, Share on WhatsApp, Copy link; "Shared n times" with revoke                                                                                                                                                             | —                                                                    | —                                                | —                          | renderer down: "Try again in a moment"           |

## Risks

- The PDF in a new tab and the stored logo come through the session-guarded `/open/...` route (call 18), never the
  proxy; the web plan verifies the browser's PDF viewer under the app's CSP in Chromium, Firefox and WebKit.
- A link whose page context went stale (the operator left the company in another tab) answers the route's plain
  "This page is out of date. Reload it and try again." (409), not a PDF of the wrong company.
- Apply credit 2 rewrites every orders money writer; Track B starts only after it merges, and its money-lock rules
  (R1–R5) bind the ledger writes.

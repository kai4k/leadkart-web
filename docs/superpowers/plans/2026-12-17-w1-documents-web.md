# Wave 1 documents: Web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every printable record gets one Print, Download and Share (with a WhatsApp send) that open Go's archived PDF; the company sets its letterhead and document settings and keeps its drug licences as a list; the lead form captures the customer master; an Invoices view lists and reprints invoices; a customer's statement opens for any range; the browser-print purchase order goes away.

**Architecture:** One new feature `lib/features/documents` (gateway, queries, `DocumentActions`, `ShareDocumentSheet`) used by every app that shows a printable record. Print, Download and stored images are plain links / `src` to one new session-guarded BFF route `/open/[...path]` that calls Go with `goFetch` and streams the bytes; the proxy (`api/[...path]`) is untouched, because it refuses any request without the context header a link cannot send (spec call 18). A public BFF route `/d/[token]` streams a shared PDF with no session. Settings gain two company sections (Documents, Drug licences). Orders gains an Invoices section; payments gains the statement. Gateway → Service → ViewModel → Component throughout.

**Tech Stack:** SvelteKit (adapter-node, SSR) + Svelte 5 runes, svelte-query, Zod (generated `openapi-zod.ts`), bits-ui via `components/ui`, `@lucide/svelte` via `#lib/icons`, Vitest (`server`, `client`), Playwright (mock server per worker), axe.

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w1-documents-design.md` ("Screens", "API contract", "Calls made in writing this", amended after the pre-flight). Go plan: `2026-12-17-w1-documents-go.md`. Pre-flight: `D:/tmp/product-audit/preflight-w1-documents.md`.

**Repo:** `leadkart-web`; one branch per lane in a `D:/tmp` clone (never `D:/tmp/lk-b5`): `feat/w1-documents-web`. Read `CLAUDE.md` and `docs/svelte-canon-prompt.md` first; run the Svelte MCP `svelte-autofixer` on every new or changed component.

**Depends on / Order:**

- Each task starts when the Go tasks it consumes are merged on leadkart-go `main` and the contract is regenerated (`package.json`'s contract script, once per Go merge).
- W1 (Go 3, 5, 6) → W2 (Go 6) → W4 (Go 8; **and program task X1**, the shared per-path body caps in the BFF proxy, for the logo and signature upload) and W6 (Go 11; and w1-registers-exports web Task 8 on `main` or in the same merge train, see W6) and W7 (Go 11; receipts also need apply credit plan 4 web's receipt detail) → W8 (Go 12, 14, 15) → W9 (Go 15) → W10 (Go 16) → W11.
- W3 (Go 7) and W5 (Go 9) are independent of W1 and can run first, in parallel.
- 1.15 (w1-registers-exports) adds `ExportAction` to the Invoices list through `src/lib/features/invoices/{api.ts,filters.ts}` (R-S2); 1.13 adds date presets; 3.1 (w3-lists-daily) adds sorts; w1-sales-rules web adds `EinvoiceBlock` to `InvoiceDetail` after W8 (N3). None blocks this plan.
- w3-lists-daily and production-lane import `waMeLink` from `#lib/utils/whatsapp.ts` (W1); they do not create their own.

## Global Constraints

- Go is the contract: types come from `src/lib/api/generated`; the e2e mock proves nothing; `tests/live` does (W11).
- Components never fetch; gateways in `lib/features/<x>/api.ts` over `lib/api/client.ts` (`api.getResource`, `api.postResource`, `api.putResource`, `api.postForm` for the multipart upload); every write is `createResourceMutation({ fn, writes, invalidate })`; a refusal is matched by its `ApiError` subclass and `code`, never a message.
- Print, Download and stored images never go through the proxy: their `href` / `src` is the BFF route `/open/documents/<kind>/<id>?…&ctx=<page.data.scopeContext>` or `/open/files/<id>/content?ctx=…` (W1). Print opens in a new tab from the click itself (`<a target="_blank" rel="noopener">`), never `window.open` after an `await`, never a blob URL. `src/routes/api/[...path]/+server.ts` stays byte-identical.
- People and tenants never in a URL bar; invoices may carry their id (`/orders/invoices/[[id=uuid]]`); the statement opens as a sheet from the customer (page state).
- `src/lib/config/nav.ts` is the one source: two new hidden company sections and the orders app's Invoices section; route guards come from it.
- Protected files change only as a deliberate, reviewed change: W1 (`/open/[...path]`) and W2 (`/d/[token]`) are new unguarded server files, each joining all four tables of `tests/unit/server/app-server-files.test.ts` (`UNGUARDED`, `UNGUARDED_CALLEES`, `UNGUARDED_LOCAL_IMPORTS`, `UNGUARDED_REVIEWED`) with the hash computed by the test's own helper, the whole file read, the review in the commit message. `src/routes/(app)/+layout.svelte` byte-for-byte.
- `src/styles/print.css` (`[data-print-document]`) and `src/lib/utils/portal.ts` belong to w1-registers-exports (report print v0); this plan deletes only `OrderPrint.svelte`.
- Tokens only, no px, no raw `<table> <input> <select> <textarea>`. Use existing primitives only: `DataTable`, `AppFrame`, `DetailPane`, `ActionFooter`, `SectionNav`, `ListToolbar`, `FilterBar`, `StatusChips`, `SearchInput`, `DateRangePicker`, `CheckboxGroup`, `Select`, `Switch`, `TextField`, `TextareaField`, `FileDropZone`, `FormSheet`, `FormDialog`, `CopyButton`, `StatusPill`, `EmptyState`, `LoadingState`, `LazyComponent`, `ui/segmented`. The new shared components (`DocumentActions`, `ShareDocumentSheet`, `ImageField`) join `/styleguide` in their commit.
- Test data from the seeded faker over `src/lib/api/generated` (`tests/support/fake/`): override only what a test cares about.
- Every new route adds an axe check to `tests/a11y/routes.spec.ts`; screen fit with `FIT_SCREENS` / `SHORT_SCREENS` (`tests/e2e/helpers/screens.ts`) for the new pages.
- English only. Commits: Conventional Commits, `git add <paths>`, message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`, amend or push. Per task: targeted `vitest` and `playwright` runs plus `npm run check`; `npm run verify` before each commit that touches config, arch or styles.

## Review Focus

1. **Print on a phone, a tablet and a desktop with a popup blocker, and after the operator left the company in another tab.** Print opens the PDF in a new tab from the click (no await before navigation) on Chromium, Firefox and WebKit, under the BFF's CSP; a stale page context answers the route's plain "This page is out of date" page, never another company's PDF. Test: W1 `open-route.test.ts › stale context`, `documents-actions.spec.ts › print opens the pdf from the click`; W11 `documents-live.spec.ts` on the three engines.
2. **Share to a customer with no mobile number.** The person presses Create link; WhatsApp opens `wa.me` without a number (the person picks a chat) and Copy link works; with a number it opens that chat; opening and closing the sheet creates nothing. Test: W1 `ShareDocumentSheet.test.ts › no mobile`, `› opening creates nothing`; `whatsapp.test.ts`.
3. **A shared link that is expired, revoked or wrong.** `/d/<token>` answers one plain page "This link has expired or was withdrawn." with status 404, no company name, `referrer-policy: no-referrer` as sent, and never reads, refreshes or writes a cookie. Test: W2 `shared-document.test.ts`, `shared-document.spec.ts`.
4. **Two admins edit Settings › Documents at once, and one uploads a 3 MB logo.** The second save shows the conflict and keeps the typed values; the oversized or wrong-type file is refused before upload with Go's words, and a file that slips through meets X1's typed `413 file_too_large` on the field. Test: W4 `DocumentSettingsForm.test.ts`, `ImageField.test.ts`, `document-settings.spec.ts`.
5. **Invoices on a phone.** The list fits at 360 px with no sideways scroll; filters open in a sheet; the open invoice is a sheet with Print / Download / Share in its `ActionFooter`. Test: W8 `invoices.spec.ts › phone`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                      | Responsibility                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `src/lib/features/documents/{api.ts,queries.ts,mutations.ts,view-models.ts,types.ts}` (+ `*.test.ts`)                                                                                                                                                                                                                     | Document and image hrefs, share links (create, list, revoke) |
| `src/lib/features/documents/components/{DocumentActions.svelte,ShareDocumentSheet.svelte,ShareLinksList.svelte}` (+ tests)                                                                                                                                                                                                | The one Print / Download / Share control and its sheet       |
| `src/routes/open/[...path]/+server.ts` (+ `tests/unit/server/open-route.test.ts`)                                                                                                                                                                                                                                         | Session-guarded PDF / image stream                           |
| `src/lib/utils/whatsapp.ts` (+ test)                                                                                                                                                                                                                                                                                      | `waMeLink`, shared (migrates `whatsappReminderLink`)         |
| `src/routes/d/[token]/+server.ts` (+ `tests/unit/server/shared-document.test.ts`); `src/hooks.server.ts`, `src/lib/server/security-headers.ts` (modify)                                                                                                                                                                   | Public shared-document stream                                |
| `src/lib/components/form/ImageField.svelte` (+ test); `src/lib/features/company-settings/components/{DocumentSettingsPanel.svelte,DocumentSettingsForm.svelte,LetterheadPreview.svelte}`; `src/lib/features/company-settings/mutations.ts` (create); `src/routes/(app)/settings/tenant/documents/{+page.svelte,+page.ts}` | Settings › Documents                                         |
| `src/lib/features/tenant/{api.ts,queries.ts,mutations.ts}` (create), `src/lib/features/tenant/components/{DrugLicencesPanel.svelte,DrugLicenceSheet.svelte}`; `src/routes/(app)/settings/tenant/licences/{+page.svelte,+page.ts}`                                                                                         | Settings › Drug licences                                     |
| `src/lib/features/leads/components/{LeadFormSheet.svelte,LeadDetail*.svelte}`, `src/lib/features/leads/{schemas.ts,view-models.ts}` (modify)                                                                                                                                                                              | Customer master fields                                       |
| `src/lib/features/invoices/{api.ts,queries.ts,view-models.ts,filters.ts}`, `components/{InvoicesApp.svelte,InvoiceDetail.svelte,InvoiceFilters.svelte}`; `src/routes/(app)/orders/invoices/[[id=uuid]]/{+page.svelte,+page.ts}`                                                                                           | Invoices view                                                |
| `src/lib/features/payments/components/StatementSheet.svelte`, `src/lib/features/payments/view-models-statement.ts` (create); `src/lib/features/payments/{api.ts,queries.ts}` (modify)                                                                                                                                     | Customer statement                                           |
| `src/lib/config/nav.ts`, `src/lib/config/nav-icons.ts`, `src/routes/(app)/settings/tenant/+layout.svelte` (modify)                                                                                                                                                                                                        | Sections                                                     |
| `tests/e2e/mock-server/server.mjs` (modify: binary fixture body `bodyBase64`, kept beside registers' `text`)                                                                                                                                                                                                              | PDF and PNG fixtures                                         |
| `tests/e2e/{documents-actions,shared-document,document-settings,drug-licences,invoices,customer-statement}.spec.ts`, `tests/live/documents-live.spec.ts`, `tests/a11y/routes.spec.ts` (modify)                                                                                                                            | Browser and live proof                                       |
| `src/routes/(dev)/styleguide/...` (modify)                                                                                                                                                                                                                                                                                | `DocumentActions`, `ShareDocumentSheet`, `ImageField`        |

---

### Task W1: The documents feature, the `/open` route, `DocumentActions` and the share sheet

**Files:**

- Create: `src/lib/features/documents/{api.ts,queries.ts,mutations.ts,view-models.ts,types.ts}` + tests; `src/lib/features/documents/components/{DocumentActions.svelte,ShareDocumentSheet.svelte,ShareLinksList.svelte}` + `*.test.ts`; `src/routes/open/[...path]/+server.ts`; `tests/unit/server/open-route.test.ts`; `src/lib/utils/whatsapp.ts` + `whatsapp.test.ts`; `tests/e2e/documents-actions.spec.ts`
- Modify (protected, reviewed): `tests/unit/server/app-server-files.test.ts` (the four tables for `open/[...path]/+server.ts`: reason "Streams a document PDF or a stored image for a link or an <img>: its own ordered checks (session, Sec-Fetch-Site, scope fingerprint from the ctx parameter) before goFetch; proven by open-route.test.ts"; callees exactly the functions it uses from `src/lib/server/go.ts` (`goFetch`, `readGoError` if used), `scope-context.ts` (`pageShowsContext`), and whatever reads the scope state `pageShowsContext` needs (read `proxy` usage in `api/[...path]/+server.ts` for the `ScopeReading` source and pin that exact name); local imports exactly what it imports)
- Modify: `src/lib/api/generated/*` (regenerated), `src/lib/features/payments/view-models.ts` (`whatsappReminderLink` builds on `waMeLink`), `tests/e2e/mock-server/server.mjs` (a fixture may carry `bodyBase64` and its own `content-type`, written raw), the query-key roots file the features use (`queryRoots.documents`), styleguide

**Interfaces:**

- Consumes: Go Tasks 3, 5, 6 (`GET /api/v1/documents/{kind}/{sourceId}`, `GET /api/v1/files/{id}/content`, share links create/list/revoke).
- Produces:
  - `/open/[...path]/+server.ts` `GET` only. Accepted paths, exactly: `documents/<kind>/<uuid>` (kind in the nine slugs) with query `variant`, `disposition`, `from`, `to` passed through (each validated: `print|share`, `inline|attachment`, `YYYY-MM-DD`), and `files/<uuid>/content`; anything else 404 without calling Go. Ordered checks: no access cookie and no refresh pending → 303 to `/signin` (a document link opened signed out); `Sec-Fetch-Site` present and not `same-origin` / `none` → 403; `ctx` missing or `pageShowsContext(ctx, …)` false → 409 small HTML "This page is out of date. Reload it and try again."; then `goFetch(cookies, '/v1/…', { method: 'GET' })`. 200 → stream Go's body with Go's `content-type` and `content-disposition`, `cache-control: private, no-store`, `x-content-type-options: nosniff`. Go 404 → HTML "This document is not available."; 409 `document_not_ready` → "This document is not ready to print yet."; 503 `renderer_unavailable` → "The document service is busy. Try again in a moment." with `retry-after`; other failures → 502 HTML. No `<script>` or `<style>` in any page it writes (strict CSP): plain text in a `<p>` with the app's served CSS link only if the existing error pages do so, else plain text.
  - `types.ts`: `type DocumentKind = 'invoice' | 'credit-note' | 'receipt' | 'deposit-slip' | 'packing-slip' | 'customer-statement' | 'purchase-order' | 'debit-note' | 'job-work-challan'`; `type DocumentRef = { kind: DocumentKind; id: string; params?: { from: string; to: string } }`.
  - `view-models.ts`: `documentHref(ref: DocumentRef, opts: { variant: 'print' | 'share'; disposition?: 'inline' | 'attachment' }, scopeContext: string): string` (`/open/documents/<kind>/<id>?variant=…[&disposition=attachment][&from=…&to=…]&ctx=…`); `fileContentHref(fileId: string, scopeContext: string): string`; `shareLinkView(dto: ShareLinkDto, now: Date): { id; state: 'active' | 'expired' | 'revoked'; expiresLabel; createdBy; revokedNote? }`; `shareMessage(input: { title: string; number: string; companyName: string; url: string }): string` ("<Company>: <title> <number>. Open: <url>").
  - `#lib/utils/whatsapp.ts`: `waMeLink(text: string, phoneE164?: string | null): string` (`https://wa.me/<digits>?text=…`, or `https://wa.me/?text=…` without a number); `whatsappReminderLink` keeps its signature and calls it. The one helper of the program (S5).
  - `api.ts`: `createShareLink(ref: DocumentRef, body: { variant?: 'print' | 'share'; expires_in_days?: number }): Promise<{ id; token; path; expires_at }>` (sends `from` / `to` from `ref.params` when set, R-S12), `listShareLinks(ref)`, `revokeShareLink(ref, linkId, reason)`; `queries.ts` `shareLinksQuery(ref)`; `mutations.ts` `createShareLinkMutation()`, `revokeShareLinkMutation()` (invalidate the ref's share-links key). A `503 renderer_unavailable` on create maps to "The document service is busy. Try again in a moment."
  - `DocumentActions.svelte` props `{ ref: DocumentRef; title: string; number: string; companyName: string; recipientPhone?: string | null; canShare: boolean; layout?: 'footer' | 'menu' }`; reads `page.data.scopeContext` from `$app/state` for the hrefs; Print (primary only when the host view passes `layout="footer"` and has no other primary), Download (`download` attribute + `disposition=attachment`), Share (opens `ShareDocumentSheet` through `LazyComponent`).
  - `ShareDocumentSheet.svelte`: opening lists the earlier links (`ShareLinksList`) and offers the days (`ui/segmented`: 1, 7, 30; default 7) and a **Create link** button; only that press creates a link (N16: each link is an audited, never-deleted row). After creating: Copy link (`CopyButton`, toast "Link copied"), WhatsApp (`waMeLink(shareMessage(…), recipientPhone)`, `<a target="_blank" rel="noopener">`), the expiry. An active earlier link offers the same Copy and WhatsApp without creating another. Revoke asks a reason (`FormDialog`).

- [ ] **Step 1: Regenerate** the contract from leadkart-go `main`; `npm run check` → PASS (no consumers yet).
- [ ] **Step 2: Write the failing tests**

```ts
// open-route.test.ts (server project)
it('refuses a path outside the two shapes without calling Go'); // /open/documents/unknown/<id>, /open/files/<id>
it('sends a signed-out visitor to sign in');
it('refuses a cross-site request'); // Sec-Fetch-Site: cross-site → 403
it('answers the out-of-date page for a stale context'); // ctx mismatch → 409 html, goFetch not called
it('streams the pdf with Go content-disposition and no-store');
it('turns renderer_unavailable into the busy page with retry-after');
// app-server-files.test.ts: the new entry in all four tables (fails first: unknown unguarded file)
// whatsapp.test.ts
it('builds a chat link with the digits of an Indian mobile'); // '+919812345678' → https://wa.me/919812345678?text=...
it('builds a pick-a-chat link without a number'); // undefined and null → https://wa.me/?text=...
// view-models.test.ts
it('documentHref adds the range for a statement, attachment for a download, and ctx');
it('shareLinkView marks expired and revoked'); // faker ShareLinkDto, override expires_at / revoked_at only
// api.test.ts
it('createShareLink sends variant and the statement range');
// DocumentActions.test.ts
it('print is a link to /open with the print variant opening a new tab'); // href, target=_blank, rel=noopener
it('download carries the download attribute and attachment disposition');
it('hides share without canShare');
// ShareDocumentSheet.test.ts
it('opening creates nothing'); // mutation not called
it('create link then offers copy and whatsapp'); // called once with expires_in_days 7
it('no mobile: whatsapp opens wa.me without a number');
it('revoke asks a reason and refreshes the list');
// documents-actions.spec.ts (e2e, mock PDF fixture via bodyBase64)
test('print opens the pdf from the click'); // context.waitForEvent('page') → /open/documents/invoice/<id>?variant=print…, content-type application/pdf
test('share makes a link on Create link and copies it'); // mock POST share-links 201; clipboard has <origin>/d/<token>
```

- [ ] **Step 3: Run** `npx vitest run --project server tests/unit/server/open-route.test.ts tests/unit/server/app-server-files.test.ts`, `npx vitest run src/lib/features/documents src/lib/utils/whatsapp.test.ts` and `npx playwright test documents-actions` → FAIL.
- [ ] **Step 4: Implement**; read the whole route file once more, compute its hash with the test helper, fill the four tables; add both components to `/styleguide` (Documents section) with faker props; `svelte-autofixer` clean.
- [ ] **Step 5: Run** → PASS; `npm run check`; `npx vitest run src/lib/features/payments` (the migrated reminder link) → PASS.
- [ ] **Step 6: Commit** `feat(documents): print, download and share for Go's archived PDFs; the /open route; one wa.me helper` with a body: "Protected change: new unguarded server file open/[...path]/+server.ts. Review: GET only; two path shapes; session, Sec-Fetch-Site and scope fingerprint checked before goFetch; no cookie written; responses no-store. Four tables updated with the reviewed hash."

---

### Task W2: The public shared-document route `/d/[token]` (protected change)

**Files:**

- Create: `src/routes/d/[token]/+server.ts`; `tests/unit/server/shared-document.test.ts`; `tests/e2e/shared-document.spec.ts`
- Modify (reviewed): `src/hooks.server.ts` (`'/d/'` joins `NO_REFRESH_PREFIXES`: a visitor holding only a refresh cookie is never refreshed or written to on this route), `src/lib/server/security-headers.ts` (`stamp` keeps a `referrer-policy` the response already set instead of overwriting it; every other response unchanged), their tests; `tests/unit/server/app-server-files.test.ts` (all four tables: `UNGUARDED['d/[token]/+server.ts']` "Public shared document: no session, no cookie; streams Go's PDF for a token; proven by shared-document.test.ts"; `UNGUARDED_CALLEES` exactly `src/lib/server/config.ts#config`, `src/lib/server/client-address.ts#setClientAddress` (and `currentClientAddress` only if used), `src/lib/server/proxy.ts#upstreamTimeout`; `UNGUARDED_LOCAL_IMPORTS` exactly what it imports; `UNGUARDED_REVIEWED` the helper-computed hash)

**Interfaces:**

- Consumes: Go Task 6 `GET /api/v1/shared-documents/{token}`.
- Produces: `GET /d/<token>`: token shape `^[A-Za-z0-9_-]{43}$` else 404 without calling Go; plain `fetch` to `config.GO_API_URL` + `/api/v1/shared-documents/<token>` (never `goFetch`: it would send the visitor's Bearer), with `upstreamTimeout` and the client address written by `setClientAddress`; no Authorization, no tenant header, no cookie read; 200 → streams the body with Go's `content-type`, `content-disposition`, plus `cache-control: private, no-store`, `x-robots-tag: noindex`, `referrer-policy: no-referrer`; Go 404 → a minimal text/html 404 "This link has expired or was withdrawn." (no company, no layout, no script); 429 → 429 with `retry-after` and "Too many requests. Try again in a minute."; Go unreachable or 5xx → 503 "The document is not available right now. Try again in a moment.".

- [ ] **Step 1: Write the failing tests**

```ts
// shared-document.test.ts (server project)
it('refuses a malformed token without calling Go');
it('streams the pdf with no-store, noindex and no-referrer');
it('answers one 404 page for Go 404'); // body has no company name
it('passes 429 and retry-after through');
it('never sends a cookie or an Authorization header to Go and sets no cookie'); // inspect the fetch init and the response headers
// hooks test: a /d/ request with only lk_refresh runs no refresh and sets no cookie
// security-headers test: a response that set referrer-policy keeps it; one that did not gets strict-origin-when-cross-origin
// app-server-files.test.ts: the new entry in all four tables
// shared-document.spec.ts (e2e, signed out)
test('a shared link opens the pdf');
test('a withdrawn link shows the plain page');
```

- [ ] **Step 2: Run** `npx vitest run --project server tests/unit/server/shared-document.test.ts tests/unit/server/app-server-files.test.ts` and the hooks / security-headers tests → FAIL.
- [ ] **Step 3: Implement**; read the whole new file once more; compute its hash with the test helper; fill the four tables.
- [ ] **Step 4: Run** → PASS; `npx playwright test shared-document` → PASS.
- [ ] **Step 5: Commit** `feat(bff): public shared-document route /d/[token]` with a body: "Protected change: new unguarded server file d/[token]/+server.ts. Review: no cookie read or written (/d/ skips the session refresh in hooks); Go called with plain fetch on config.GO_API_URL, no Authorization or tenant headers; only config, setClientAddress, upstreamTimeout; token shape checked before any call; responses no-store/noindex/no-referrer (security-headers keeps a route's own referrer-policy). Four tables updated with the reviewed hash."

---

### Task W3: Drug licences as a list (1.6)

**Files:**

- Create: `src/lib/features/tenant/{api.ts,queries.ts,mutations.ts}` (the licence list's client gateway; the tenant's profile and statutory sections keep their server actions), `src/lib/features/tenant/components/{DrugLicencesPanel.svelte,DrugLicenceSheet.svelte}` + tests; `src/routes/(app)/settings/tenant/licences/{+page.svelte,+page.ts}`; `tests/e2e/drug-licences.spec.ts`
- Modify: `src/lib/features/tenant/{view-models.ts,schemas.ts,validate.ts,server.ts}` and `components/TenantStatutoryForm.svelte` (the drug-licence field leaves), `src/routes/(app)/settings/tenant/statutory/+page.svelte` (copy: "GSTIN and PAN used on tax filings."), `src/routes/(app)/operator/scope/profile/+page.svelte` and `src/lib/features/operator/tenants/components/CompanyDetail.svelte` (the "Drug licence" row is removed: the licences have their own section; the operator opens Settings › Drug licences inside the scope), `src/lib/components/feedback/missing-field-links.ts` (`drug_licence` → `/settings/tenant/licences`), `src/lib/config/nav.ts` (`tenantLicences: { href: '/settings/tenant/licences', label: 'Drug licences', section: 'administration', context: 'own', access: anyOf(P.identityTenantsView), hidden: true }`), `nav-icons.ts`, `src/routes/(app)/settings/tenant/+layout.svelte` (tab), `tests/a11y/routes.spec.ts`; the tests that name the tenant's `drug_licence_number`: `tests/e2e/tenant-settings.spec.ts`, `tests/unit/components/{tenant-client-validation,tenant-form-errors}.test.ts`, `tests/unit/features/tenant/{schemas,view-models}.test.ts`, `tests/unit/contract/fixture-contract.test.ts`, `tests/support/fake/{hints.ts,factories.ts}`, `tests/e2e/helpers/fake-jwt.ts` (only if it names the tenant field), `tests/live/company.ts` (re-grep `drug_licence_number` under `src` and `tests` first; the CRM lead and supplier fields of the same name stay)

**Interfaces:**

- Consumes: Go Task 7 routes (`/api/v1/tenants/{tenantId}/drug-licences…`), codes `drug_licence_duplicate`, `drug_licence_limit`, `drug_licence_version_conflict`. The tenant id is `data.tenant.id` from `settings/tenant/+layout.server.ts` (never in the URL bar); in operator scope the call runs inside the scope as every path-door call (`path-door-callers.test.ts`).
- Produces: `drugLicenceRow(dto, today: CalendarDate)` VM (forms joined "20B, 21B", number, valid range "From 1 Apr 2026 · No end", status pill active / expired / inactive); `DrugLicencesPanel` (`DataTable`, `StatusChips` for status, `SearchInput` on number, sorted by valid-to soonest client-side: ≤ 20 rows); `DrugLicenceSheet` (`FormSheet`: forms as a `CheckboxGroup` of the ten forms, number `TextField`, issuing state `TextField` (the state code, as the contact section enters it today), valid from/to `DatePicker`s, `expected_version` on edit); Deactivate / Activate in the open row's `ActionFooter`. Refusals: `drug_licence_duplicate` → number field "Another licence has this number."; `drug_licence_limit` → form-level "A company can keep at most 20 licences."; `drug_licence_version_conflict` → the conflict tray "Someone else changed this licence. Reload to see their change."; `ValidationError` fields per key. Empty state: "Add the company's drug licences. Invoices need one that is valid today."

- [ ] **Step 1: Failing tests**: VM status table; sheet maps the duplicate and version-conflict refusals; statutory form has no drug-licence input; `companyHref('drug_licence')` is the licences page; operator `CompanyDetail` has no drug-licence row; e2e add → list shows it, deactivate → pill Inactive; nav guard hides the tab without `identity.tenants.view`.
- [ ] **Step 2–4:** run FAIL, implement, run PASS (`npx vitest run src/lib/features/tenant src/lib/components/feedback tests/unit/features/tenant tests/unit/components`, `npx playwright test drug-licences tenant-settings`), a11y check for `/settings/tenant/licences`; `npm run check`.
- [ ] **Step 5: Commit** `feat(tenant): drug licences as a list with validity`.

---

### Task W4: Settings › Documents (1.5)

**Depends on:** Go Tasks 3, 8; **program task X1** (per-path body caps in the BFF proxy) on `main`.

**Files:**

- Create: `src/lib/components/form/ImageField.svelte` (+ test; exported from `#lib/components/form/index.ts`; joins styleguide) — a `FileDropZone` wrapper showing the current image (`<img src={fileContentHref(id, ctx)}>`), Replace and Remove (remove sets the id to empty: the file itself is never deleted); `src/lib/features/company-settings/components/{DocumentSettingsPanel.svelte,DocumentSettingsForm.svelte,LetterheadPreview.svelte}` + tests; `src/lib/features/company-settings/mutations.ts`; `src/routes/(app)/settings/tenant/documents/{+page.svelte,+page.ts}`; `tests/e2e/document-settings.spec.ts`
- Modify: `src/lib/features/company-settings/{api.ts,queries.ts,view-models.ts}` (document settings get/put; `uploadImage(purpose, file)` via `api.postForm('/v1/files', form, …)`), X1's per-path cap table (the file X1 names; register `POST /api/v1/files` at 1,048,576 + 65,536 bytes, Go's own cap), `src/routes/(app)/operator/scope/settings/+page.svelte` (the panel shows Documents under the company's settings, read-only without impersonation as the other panels), `nav.ts` (`tenantDocuments`, `P.companySettingsRead`, hidden), `nav-icons.ts`, settings `+layout.svelte` tab, `tests/a11y/routes.spec.ts`. `BODY_SIZE_LIMIT` is not touched (X1 owns the global limit).

**Interfaces:**

- Consumes: Go Tasks 3, 8; bank accounts list (existing `bankAccountsQuery`); X1's typed `413 file_too_large`.
- Produces: form groups (each a tray): Letterhead (logo `ImageField`, phone, email, website; the address, GSTIN, PAN come from the contact and statutory sections with a link "Edit in Contact" / "Edit in Statutory"), Signatory (name, title, signature `ImageField`), Payment details (`Select` of active bank accounts, UPI ID, Show UPI QR `Switch`), Terms (invoice terms, declaration, jurisdiction `TextareaField`s), Copies (per configurable kind: three `TextField`s, empty = unused). `LetterheadPreview` renders the header block from the form's current values in HTML (not a PDF), labelled "Preview". Client checks before upload: type PNG/JPEG, ≤ 1,000,000 bytes ("Choose a PNG or JPEG of at most 1 MB."); Go's `413 file_too_large` / `422 errors.file` land on the same field. `document_settings_version_conflict` → `StatusTray` "Someone else saved these settings. Reload to see their changes." keeping the draft (`createDraft`).

- [ ] **Step 1: Failing tests**: ImageField refuses a 2 MB file and a GIF before calling upload; upload 413 `file_too_large` → the field error; the stored logo `src` is an `/open/files/…` URL; save sends `expected_version`; conflict shows the tray and keeps values; UPI QR switch requires a UPI ID (client mirror of Go's rule); copy label > 40 characters refused; e2e save flow with mock; operator scope settings shows the panel; fit at `FIT_SCREENS`.
- [ ] **Step 2–4:** FAIL, implement, PASS; a11y check `/settings/tenant/documents`.
- [ ] **Step 5: Commit** `feat(company-settings): document settings: letterhead, signatory, payment details, terms and copies`.

---

### Task W5: Customer master on the lead (1.7)

**Files:**

- Modify: `src/lib/features/leads/components/LeadFormSheet.svelte` (a "Billing details" group: GSTIN, PAN, address lines, contact person, email, drug licence numbers; on create and edit; no notes field: notes are w3-lists-daily plan 9's append-only lead notes, X6), the lead detail component that shows the profile (read it first; under `src/lib/features/leads/components/`), `src/lib/features/leads/{schemas.ts,view-models.ts,api.ts}`; `tests/e2e/leads.spec.ts` (add cases)

**Interfaces:**

- Consumes: Go Task 9 (`CreateLeadRequest`, `UpdateLeadRequest` fields, codes `gstin_state_mismatch`, `gstin_pan_mismatch`).
- Produces: GSTIN typed → state and PAN fill when empty (the same rule as Go, shown, not enforced client-side beyond format); `gstin_state_mismatch` → state field "The GSTIN belongs to another state."; `gstin_pan_mismatch` → PAN field "The PAN does not match the GSTIN.". Detail shows a Billing block (`ListRow`s) with a `MissingFieldNote` per gap Go reports. w3-lists-daily and w2-marketplace edit the same two components for other fields: merge mechanically.

- [ ] **Step 1: Failing tests**: form sends the new fields only when changed on edit; mismatch codes land on their fields; e2e create with GSTIN shows the state.
- [ ] **Step 2–4:** FAIL, implement (mechanical edits only in leads: it is a pending-rebuild feature), PASS.
- [ ] **Step 5: Commit** `feat(leads): billing details on the customer: GSTIN, PAN, address, email, licences`.

---

### Task W6: Purchase documents on Go's PDFs; the browser-print purchase order goes

**Files:**

- Modify: `src/lib/features/purchase/components/OrderDetail.svelte` (Print button → `DocumentActions` `{kind: 'purchase-order'}`, `canShare` with `purchase.orders.read`, supplier mobile as recipient), the debit note and job-work challan detail components under `src/lib/features/purchase/components/` (read them; add `DocumentActions` in their `ActionFooter`); `tests/e2e/purchase*.spec.ts` (the existing print case becomes the link case)
- Delete: `src/lib/features/purchase/components/OrderPrint.svelte` and its tests only. `src/styles/print.css` and `src/lib/utils/portal.ts` stay (w1-registers-exports' report print). If registers web Task 8 is not yet on `main`, `portal.ts` loses its last caller and Knip fails: then this task waits for registers Task 8, or the two land in one merge train (R-B3).

**Interfaces:** Consumes W1, Go Task 11. A draft PO shows no Print (Go answers `document_not_ready`); a pending debit note likewise.

- [ ] **Step 1: Failing tests**: OrderDetail renders a print link to `purchase-order`; no Print on a draft; `npm run lint:dead` clean.
- [ ] **Step 2–4:** FAIL, implement, PASS (`npx vitest run src/lib/features/purchase`, `npx playwright test purchase`, `npm run lint:dead`).
- [ ] **Step 5: Commit** `feat(purchase): purchase order, debit note and job-work challan print from Go; browser print removed`.

---

### Task W7: Payments: deposit slip and receipts

**Files:**

- Modify: `src/lib/features/payments/components/SlipDetail.svelte` (`DocumentActions` `{kind: 'deposit-slip'}`, `canShare` false: a slip goes to the bank on paper); the receipt detail apply credit plan 4 web adds (`DocumentActions` `{kind: 'receipt'}`, share to the customer's mobile); tests

**Interfaces:** Consumes W1, Go Tasks 11 and 15; the receipt half waits for plan 4 web's receipt detail on `main` (do the slip half first and commit it alone if plan 4 is not merged).

- [ ] **Step 1–4:** failing tests (slip detail has a print link to `deposit-slip`; a receipt detail has print and share), implement, PASS.
- [ ] **Step 5: Commit** `feat(payments): deposit slip and receipt print from Go`.

---

### Task W8: The Invoices view (1.12)

**Files:**

- Create: `src/lib/features/invoices/{api.ts,queries.ts,view-models.ts,filters.ts}` + tests; `src/lib/features/invoices/components/{InvoicesApp.svelte,InvoiceDetail.svelte,InvoiceFilters.svelte}` + tests; `src/routes/(app)/orders/invoices/[[id=uuid]]/{+page.svelte,+page.ts}`; `tests/e2e/invoices.spec.ts`
- Modify: `src/lib/config/nav.ts` (the orders app's routes and its SectionNav entries gain Invoices, `access: anyOf(P.ordersInvoicesRead)`: read the `APPS` orders entry and `src/lib/features/orders/components/OrdersApp.svelte` first and follow how Orders / Quotations are declared; `orderkind` in `src/params.ts` is not widened: spec call 14), `nav-icons.ts` if a section icon is keyed, `tests/a11y/routes.spec.ts`

**Interfaces:**

- Consumes: Go Tasks 12, 14, 15 (`GET /api/v1/orders/invoices`, `GET /api/v1/orders/invoices/{id}`).
- Produces:
  - `filters.ts`: `InvoiceFilters = { number?: string; customer?: string; issued?: { from: string; to: string }; status?: 'open' | 'overdue' | 'paid' | 'cancelled'; sort: 'issued_at:desc' | 'issued_at:asc' }`; `toQuery(f)` / `fromSearchParams(sp)` (filters live in the URL query: business records may); `number` and `customer` are one search box: digits or an invoice-number shape → `number`, else `customer` (Go refuses both together). w1-registers-exports' invoice export reuses `toQuery` and adds its call to this feature's `api.ts`.
  - `invoiceRow(dto, today)` VM: number, date, customer, total, outstanding, due ("Due in 3 days" / "Overdue 12 days", red only when overdue), status pill.
  - `InvoicesApp`: `AppFrame` + `DataTable` (cursor paging "Load more"), `ListToolbar` with `SearchInput`, `StatusChips` for status, `DateRangePicker` for issued, sort (Newest / Oldest, `ui/segmented`); empty, loading, error states; first screen via `loadFirstScreen` with the list read; phone: filters in a sheet.
  - `InvoiceDetail` (`DetailPane`): header (number, date, status), parties (bill to from the snapshot), lines with batch and expiry, tax summary, totals with amount in words, due and terms, `LinkedRecords` for the order and the invoice's credit notes (`InvoiceDto.credit_notes`; receipts are not listed here: the order detail shows them), `ActionFooter` with `DocumentActions` (`invoice`, recipient = buyer phone) and "Statement" (opens W10's sheet for the customer).

- [ ] **Step 1: Failing tests**: filters round-trip through search params; search box routes digits to `number`; VM overdue wording; app renders rows from faker DTOs; only the two sorts offered; e2e list → open → print link; phone fit at 360 × 740; `FIT_SCREENS` fit; a11y `/orders/invoices`.
- [ ] **Step 2–4:** FAIL, implement, PASS.
- [ ] **Step 5: Commit** `feat(invoices): invoices view with search, status, date filters and reprint`.

---

### Task W9: Order detail and dispatch use the engine (mechanical)

**Files:**

- Modify: `src/lib/features/orders/components/OrderDetail.svelte` (the invoice block gains `DocumentActions` `invoice`, and each credit / cancellation note row `credit-note`; mechanical only: orders is a pending-rebuild feature; w1-sales-rules web adds `EinvoiceBlock` to the same block, merge mechanically), the consignment note detail under `src/lib/features/dispatch/components/` (`DocumentActions` `packing-slip`, shown once the order has an invoice); tests

**Interfaces:** Consumes W1, Go Task 15. "Generate invoice" refusals stay as they are today (`order_stock_not_held` is w1-sales-rules' to map; this plan adds no stock code).

- [ ] **Step 1–4:** failing tests (links present with the right kinds; packing slip hidden before an invoice), implement, PASS (`npx vitest run src/lib/features/orders src/lib/features/dispatch`, `npx playwright test dispatch orders`).
- [ ] **Step 5: Commit** `feat(orders): invoice, credit note and packing slip print from Go`.

---

### Task W10: Customer statement (1.16)

**Files:**

- Create: `src/lib/features/payments/components/StatementSheet.svelte` (+ test), `src/lib/features/payments/view-models-statement.ts` (+ test); `tests/e2e/customer-statement.spec.ts`
- Modify: `src/lib/features/payments/{api.ts,queries.ts}` (`statementQuery(customerLeadId, from, to)`), `src/lib/features/payments/components/CustomerDetail.svelte` (a "Statement" action), `src/lib/features/invoices/components/InvoiceDetail.svelte` (W8: the same action)

**Interfaces:**

- Consumes: Go Task 16 (`GET /api/v1/orders/customers/{customerLeadId}/statement`, codes `customer_not_found`, `statement_too_long`, `range_too_long`, `after_to`), W1.
- Produces: `StatementSheet` props `{ customerLeadId: string; customerName: string; recipientPhone?: string | null; open: boolean }` (the id is page state, never in the URL); range defaults to the current financial year to date (IST, `CalendarDate`, `toDateOnly`); `DateRangePicker`; opening, rows (`DataTable`: date, document, narration, debit, credit, balance), closing; open bills below; `DocumentActions` `{kind: 'customer-statement', id, params: {from, to}}` (its share link carries the range: W1's `createShareLink`). `statement_too_long` → "This range has too many entries. Choose a shorter range."; `range_too_long` on the range field.

- [ ] **Step 1: Failing tests**: default range is 1 April of the current FY to today; VM balance labels ("Dr" / "Cr" suffix for the customer's side); too-long refusal message; e2e open from a customer → rows → print link has `from` and `to`.
- [ ] **Step 2–4:** FAIL, implement, PASS.
- [ ] **Step 5: Commit** `feat(payments): customer statement for any range, printable and shareable`.

---

### Task W11: Heavy verification

- [ ] Regenerate the contract from the final Go `main`; `npm run verify`, `npm run check`, full Vitest with coverage (floors hold), `npm run build`, `size:critical` (≤ 408 kB), full e2e (chromium), a11y (three new routes), visual where the specs added baselines (Linux baselines only via CI `[regen-visuals]`).
- [ ] `tests/live/documents-live.spec.ts` against real Go with MinIO and Gotenberg running: issue an invoice → Print opens a PDF (`%PDF-`) through `/open`; share → `/d/<token>` opens signed out; revoke → plain 404 page; drug licence add; document settings save with a logo (the logo shows through `/open/files`); statement opens. Run in Chromium, Firefox and WebKit: the PDF opens in the viewer under the BFF's CSP (if a browser blocks the inline PDF, the fix is in `src/lib/server/security-headers.ts` for `application/pdf` responses only, reviewed).
- [ ] Screenshots in context (light, dark, desktop, phone, fit sizes) for Settings › Documents, Drug licences, Invoices, the statement sheet and the share sheet, attached to the PR.
- [ ] One review, one fix wave; commit `chore(documents): wave 1 documents web verified`.

---

## Self-review notes (pre-flight amendments, 2026-12-17)

Applied the controller's pins and the pre-flight rulings: R-B3 (only `OrderPrint.svelte` deleted; W6 waits on registers web Task 8), R-B7 (one guarded `/open` route, proxy untouched; the image `src` uses it too), R-S2 (registers reuses `invoices/{api,filters}.ts`), R-S5 (`waMeLink` is the one helper, owned here), R-S9 (operator `CompanyDetail`, missing-field link, tests), R-S12 (share sends variant and range), R-S13 (all three: `/d/` skips the refresh, the route's own `referrer-policy` is kept, base URL from `config.ts`, callees pinned to functions that exist), R-S14 as corrected (X1 per-path cap, client check kept, no `BODY_SIZE_LIMIT` change), R-S16 (only existing primitives; `features/tenant/{api,queries,mutations}.ts` and `company-settings/mutations.ts` are Create), N3, N7, N10 (gone with R-B2), N11 (credit notes listed; receipts dropped from `InvoiceDetail`), N13 (static `invoices` route, spec call 14), N16 (explicit Create link).

Counter-rulings: none. One deviation in detail, recorded for review:

- Ruling: the `/open` route takes the page's scope fingerprint as a `ctx` query parameter. Why: a link cannot send a header, and without a fingerprint check a stale tab could stream another company's PDF. The fingerprint is a comparison value, not a credential (`scope-context.ts`: "trusting a client-supplied one is safe"), and the PDF has no outbound links to leak it through `Referer`. Cost if wrong: a fingerprint in browser history. It grants nothing without the session cookie.

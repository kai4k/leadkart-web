# Wave 2 marketplace: Web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A company opens **Marketplace** in the dock, browses verified leads (filters, sorts, search, masked identity, "Free during pilot"), buys one or a cart and assigns it on the way, and reads its purchases and allowance. LeadKart staff work the **Supply** app (queue, contact detail, log call, verify with tier and consent, reject, edit, do-not-contact, bulk upload and batch approval, catalogue, tiers, pilots) and set a company's allowance inside its scope. A manager hands the Unassigned pool out in bulk and sets distribution rules.

**Architecture:** Two feature folders over the moved Go routes: `src/lib/features/marketplace/` (company plane: `/v1/marketplace/*`, `/v1/lead-wallet`) and `src/lib/features/operator/supply/` (staff plane: `/v1/platform/{unverified-contacts,contact-uploads,catalogue,lead-entitlements}`; inside the platform-wide `features/operator/` the `check-no-platform-paths` gate already allows, never widened). Each is Gateway → Service → ViewModel → Component. Two dock apps (`marketplace`, `supply`), each with **one root nav entry** (as leads and dispatch); views are `SectionNav` items. The leads feature gains bulk assign (BulkActionBar) and a distribution-rules view. The purchase saga's `pending` state is shown and polled, never hidden.

**Tech Stack:** SvelteKit 2 (adapter-node, SSR), Svelte 5 runes, TypeScript, svelte-query, Zod, bits-ui via shadcn-svelte, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-17-w2-marketplace-design.md` (design calls by number). **Go contract:** `docs/superpowers/plans/2026-12-17-w2-marketplace-go.md` (route paths, DTO fields, refusal codes copied verbatim from there; leadkart-go `docs/BFF_API_CHANGES.md` is the record once merged).

**Repo:** `leadkart-web` (clone under `D:/tmp/`, branch `feat/w2-marketplace-web` off `main`). Read `CLAUDE.md`, `docs/svelte-canon-prompt.md`, `docs/superpowers/plans/2026-11-20-phase-2-ui-foundation.md` §9 first; Svelte MCP `svelte-autofixer` on every component.

**Order and lanes:** every task belongs to exactly one lane; within a lane, tasks run in the order listed. "Go Tn" = the Go plan's task, merged on the Go branch and regenerated here (`LEADKART_GO_DIR=<go clone> npm run openapi:codegen -- --update`).

| Lane                    | Tasks, in order                 | Go tasks each needs                                                                                                                                                                                                       |
| ----------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Head** (one agent)    | 1 → 2 → 3a → 3b                 | T1: Go 1–2 (merge as a pair with them); T2, T3a, T3b: none new                                                                                                                                                            |
| **Company** (one agent) | 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 | T4: Go 3, 6, 7, 8; T5: Go 7, 12; T6: Go 6, 12, 14; T7: Go 3, 7; T8: Go 8, 13; T9: Go 8; T10: Go 16 (with 12, 14); T11: no Go task (today's `/v1/crm/leads/bulk-assign`); rebases onto w3 plan 4 Task 6 if that has landed |
| **Staff** (one agent)   | 12 → 13 → 14 → 15 → 16          | T12: Go 9, 10, 15 (tiers read); T13: Go 11; T14: Go 15; T15: Go 4; T16: Go 17, and the company lane's T11 merged (both edit the leads app)                                                                                |
| **Tail**                | 17                              | both lanes merged                                                                                                                                                                                                         |

`nav.ts`, `permissions.ts`, `src/lib/i18n/locales/en.json`, `src/lib/api/code-copy.ts`, the mock server and `tests/a11y/routes.spec.ts` are touched by both lanes: rebase before each edit.

**Depends on other slices:** w3 lists plan 2 (`plans/2026-12-17-w3-lists-daily-2-framework-web.md`) owns the list contract and its contract wins (cross-slice ruling X1): `ListSortSpec` / `ListSortOption` (`value: 'key:asc' | 'key:desc'`) / `createListSort` / `readListSort` (its Task 2), `ListToolbar`'s `sort?: ListSort` and `SortMenu` (its Task 2), `ListPane`'s `selection?: BulkSelection<{ id: string }>` and `bulkActions?: BulkAction[]` with the row checkbox `ListRow` draws when `selection` is set (its Task 4), multi-value filters as repeated params. Tasks 3a and 3b build exactly those pieces, to that plan's names, files and tests, only if it has not merged when they run; otherwise they are dropped. w3 lists plan 4 Task 6 owns the leads bulk bar (`LeadBulkBar.svelte`, `ListPane.bulkActions`, Reassign first); Task 11 here adds Distribute to it (ruling X2). Wave 1.15 `ExportAction` for the purchases export (Task 8 adds it only if merged; else a follow-up line). Wave 3.6 (notification polling) surfaces the allowance alerts; nothing here waits on it.

> **Owner amendment (2026-12-18), supersedes every mention below of `in_crm`, `hide_in_crm`, `lead_in_crm` and `confirm_in_crm`:** no hint before buying that the buyer already holds a number (design call 15). Browse and the lead detail carry no `in_crm`; there is no `hide_in_crm` filter; checkout and purchase take no `confirm_in_crm` and never refuse `lead_in_crm`; a bought number the company holds attaches to that CRM lead, which keeps its owner. Verify and approval refusals are per-field codes of 422 `validation_failed` (ruling R31).

## Global Constraints

- Every rule in `CLAUDE.md` (Owner rules, Hard rules, Visual system, Architecture). In particular: people and tenants never in a URL (rule 10). A supply contact, an upload, a catalogue lead, a marketplace lead and a purchase are business records and may carry ids (`[[id=uuid]]`, only on the record views). Tiers and Pilots take no id; a company in Pilots opens as a scope entry via `createEnterScope().start({slug, display_name}, 'operator/scope/marketplace')` only.
- Nav: one root entry per app (`/marketplace`, `/supply`), like leads and dispatch: `guardAppRoute` resolves a `[view=…]` route by the longest href prefix, so per-view entries over a `[view]` route would match nothing. Each view's permission is checked by its `SectionNav` item list and the page's universal load (Go's refusal stands behind it). A nav entry lands in the same task as its page.
- The staff plane lives in `src/lib/features/operator/supply/`; `scripts/arch/check-no-platform-paths.mjs` is not widened.
- Reuse first: the second occurrence becomes shared; a new shared component joins `/styleguide` and migrates every occurrence in the stable features in the same commit. Feature components (LeadCard, AllowanceBanner, …) do not go in the styleguide.
- Every mutation is `createResourceMutation({ fn, writes, invalidate })`; gateways type `T | null` for writes. The purchase create answers the pending resource (`201`); the UI shows it and polls `GET /v1/marketplace/purchases/{id}` every 1.5 s until `confirmed` with `crm_lead_id`, `failed`, or 20 s (then "Still confirming. It will appear in My purchases.").
- Zod: **response** schemas keep Zod's default strip (never `.strict()`), so an additive Go field never breaks a page and an unknown key never reaches a view model; **request** schemas may be `.strict()`.
- Lists: every list's sort is a `ListSortSpec` whose option values are exactly the Go list's offered `key:dir` sorts (Go plan, per task), driven by `createListSort` into `ListToolbar`'s `sort`; multi-value filters go to Go as repeated params; selection and bulk actions go through `ListPane`'s `selection` + `bulkActions` (one bar per list, never a second); an `invalid_cursor` on a next page restarts the list from its first page silently (w3 rule).
- Refusals are matched by typed error + `code`, never message. List codes (`invalid_sort`, `sort_not_offered`, `too_many_values`, `invalid_filter`) take w3's copy. Every other code this slice can meet has one sentence in `src/lib/api/code-copy.ts`: `lead_not_found`, `lead_sold_out`, `already_owned`, `purchase_pending`, `allowance_exhausted`, `daily_cap_reached`, `entitlement_ended`, `paid_mode_unavailable`, `assignee_not_eligible`, `assign_not_allowed`, `invalid_lines`, `contact_duplicate`, `contact_not_editable`, `do_not_contact`, `contact_already_terminal`, `consent_required`, `consent_declined`, `upload_not_yours`, `write_conflict`, `invalid_tier`, `invalid_sale_limit`, `invalid_price`, `invalid_entitlement`, `reason_required`, `limit_below_buyers`, `already_unlisted`, `already_listed`, `already_approved`, `invalid_cursor`, `invalid_sort`, `tenant_scope_reason_required`. Of these, `consent_required`, `consent_declined`, `invalid_tier`, `invalid_sale_limit`, `invalid_price` and `reason_required` arrive as per-field codes of a 422 `validation_failed` (`ValidationError` fields: consent_given, tier, sale_limit, price_override_paisa, reason; ruling R31), so their copy is the field line, not a banner. `already_approved` (409) also answers a chunk sent to an upload that is already approved; `write_conflict` (409) asks to send the same chunk again.
- Copy: every task that brings Go write routes in through codegen adds their `audit.request.<method>:<path>` sentences to `src/lib/i18n/locales/en.json` (the spec-walking copy test); permission labels and `nav.items.*` go in the same file, in the task that adds them. English only.
- Money shows as rupees from integer paisa through the existing money formatter (`MoneyCell` / `#lib/utils`; no float maths). A complimentary quote reads "Free during pilot" with the list price struck beside it in `muted-foreground`, and the account's block sentence beside it when buying is blocked (design call 28).
- Each page's universal `+page.ts` runs `loadFirstScreen(event, plan)` with the same key + read pair as its queries.
- Tests: TDD per task; Vitest beside the feature (`tests/unit/features/<feature>/`), components via `mount` / `flushSync`; e2e `tests/e2e/<name>.spec.ts` over the mock server (faker overrides only what the test asserts); live `tests/live/marketplace.live.spec.ts` on real Go. Fit: `FIT_SCREENS` + `expectScreenFits`, `SHORT_SCREENS` + `expectScreenReachable`, phones, 200% zoom.
- Gates per task: `npm run check`, targeted `npx vitest run <paths>`, `npm run lint`, `npm run lint:css`, `npm run arch:check`; one heavy run at the end (Task 17).
- Commits: Conventional Commits, `git add <paths>` only, message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`, amend or push.

## Review Focus

1. **No PII reaches the storefront.** Response schemas strip unknown keys; the browse and detail view models read only `MarketplaceLeadDto` / `MarketplaceLeadDetailDto` fields; verification history is `[{at, outcome}]`. Test: Task 4 `a PII key in a browse fixture never reaches toLeadCard`.
2. **A pending purchase is honest.** The Buy button disables on request, the pane shows "Confirming…", a decline shows its code's sentence and the lead is still buyable. Test: Task 6 `buy shows pending, then owned` and `a declined purchase says why and frees the button`.
3. **The cart cannot double-buy or leak.** Lines already owned, pending or sold out are marked from the checkout answer; a reload keeps the cart; sign-out and a company switch clear it; the key is per company. Test: Task 10 `checkout reports each line`, `the cart clears on sign-out`, `another company never sees this cart`.
4. **Impersonation and operator scope never buy.** Marketplace is absent in a scope; Buy and Checkout are hidden while impersonating (a capability rule); the BFF no longer special-cases any `/v1/platform/*` path. Test: Task 1 `impersonation sends every platform path as the operator`, `purchase is not allowed while impersonating`.
5. **Staff screens are platform-only.** Supply is guarded by platform permissions and absent from a company dock. Test: Task 2 `supply is never shown in a company context`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                                                        | Responsibility                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `src/lib/api/generated/*` (regenerated)                                                                                                                                                                                                                                                                                                                     | Contract                                      |
| `src/lib/features/auth/permissions.ts`, `src/lib/features/auth/capabilities.ts` (if the impersonation rule lives there), `src/lib/features/roles/permissions-catalogue.ts`, `tests/support/go-personas.ts` (modify)                                                                                                                                         | Permission names, the impersonation rule      |
| `src/lib/server/impersonation.ts`, `tests/unit/server/{impersonation,proxy-impersonation,app-server-files}.test.ts` (modify)                                                                                                                                                                                                                                | Drop the platform special case                |
| `src/lib/config/{nav.ts,nav-icons.ts}`, `src/lib/layouts/dock-keys.ts`, `src/params.ts`, `src/styles/theme/palettes.css`, `src/styles/utilities.css`, `src/lib/icons/index.ts` (modify)                                                                                                                                                                     | Apps, routes, colours, icons                  |
| `src/lib/i18n/locales/en.json`, `src/lib/api/code-copy.ts` (modify)                                                                                                                                                                                                                                                                                         | Copy                                          |
| `src/lib/components/data/{list-config.ts,SortMenu.svelte,ListToolbar.svelte,ListPane.svelte,ListRow.svelte}`, `src/lib/hooks/use-list-sort.svelte.ts` (create/modify, only if w3 lists plan 2 has not merged: its contract)                                                                                                                                 | Sort, selection and the one bulk bar (shared) |
| `src/lib/features/marketplace/{api.ts,schemas.ts,queries.ts,mutations.ts,view-models.ts,filter-fields.ts,cart.svelte.ts,purchase-watch.svelte.ts,first-screen.ts,lazy.ts,index.ts,components/*}` (create)                                                                                                                                                   | Company plane                                 |
| `src/lib/features/operator/supply/{api.ts,schemas.ts,queries.ts,mutations.ts,view-models.ts,filter-fields.ts,first-screen.ts,lazy.ts,index.ts,import-kind.ts,components/*}` (create)                                                                                                                                                                        | Staff plane                                   |
| `src/lib/features/operator/scope/view-models.ts` (modify: `ScopeLanding` + `'operator/scope/marketplace'`)                                                                                                                                                                                                                                                  | Scope landing                                 |
| `src/lib/api/query-client.ts` (modify: `clearUserBrowserState` clears `lk_mkt_cart:*`)                                                                                                                                                                                                                                                                      | Cart hygiene                                  |
| `src/lib/features/leads/{components/LeadsApp.svelte,components/BulkAssignDialog.svelte,distribution/*}` (modify/create)                                                                                                                                                                                                                                     | Bulk assign, distribution rules               |
| `src/routes/(app)/marketplace/{+page.ts,+layout.server.ts,+error.svelte,[view=marketview]/[[id=uuid]]/{+page.svelte,+page.ts}}`; `src/routes/(app)/supply/{+page.ts,+layout.server.ts,+error.svelte,[view=supplyview]/[[id=uuid]]/…,tiers/…,pilots/…,upload/…}`; `src/routes/(app)/operator/scope/marketplace/…`; `src/routes/(app)/leads/rules/…` (create) | Routes                                        |
| `tests/e2e/mock-server/server.mjs` (+ `handlers/marketplace.mjs`, `handlers/supply.mjs`)                                                                                                                                                                                                                                                                    | Mock                                          |
| `tests/unit/features/{marketplace,operator/supply}/*`, `tests/unit/config/nav.test.ts`, `tests/e2e/{marketplace,supply,leads-distribution}.spec.ts`, `tests/a11y/routes.spec.ts`, `tests/live/marketplace.live.spec.ts`, `src/routes/(dev)/styleguide/*`                                                                                                    | Tests and catalogue                           |

---

### Task 1: Contract, gateway paths, permission names and the impersonation rule (2.1)

**Files:**

- Regenerate: `LEADKART_GO_DIR=<go clone> npm run openapi:codegen -- --update`
- Modify: `src/lib/features/auth/permissions.ts` (`P.platformMarketplaceBrowse/Purchase`, `P.platformLeadCreditsRead` → `P.marketplaceLeadsBrowse`, `P.marketplaceLeadsPurchase`, `P.marketplacePurchasesRead`, `P.marketplaceWalletRead`; add `P.platformLeadEntitlementsManage`, `P.platformMarketplaceCatalogueManage`, `P.crmDistributionRulesManage`; `SCOPE_UNSUPPORTED` holds purchase; no `NON_SUPER_BLOCKED_READS` entry (marketplace names are tenant-plane, where reads in a scope are already super-only; preflight S3); remove `platform.lead_credits.read` / `.topup`), a capability rule: `marketplace.leads.purchase` is not allowed while `capabilities.impersonation` is set (beside the existing impersonation rules; preflight N13), `src/lib/features/roles/permissions-catalogue.ts` (marketplace group with the four tenant names in the company catalogue; the platform names in the platform catalogue), `src/lib/i18n/locales/en.json` (permission labels; `audit.request.post:/v1/marketplace/purchases`), `tests/support/go-personas.ts`, `src/lib/server/impersonation.ts` (delete `TENANT_PLANE_UNDER_PLATFORM` and its branch in `bearerFor`), `tests/e2e/mock-server/server.mjs` (old paths removed; new paths answer 404 until Task 4)
- Test: `tests/unit/server/impersonation.test.ts`, `tests/unit/server/proxy-impersonation.test.ts` (lines 104–105 move to the new paths), `tests/unit/features/auth/tier.test.ts` (lines 114–115 and 140), `tests/unit/features/roles/*`, `tests/e2e/operator-impersonation.spec.ts` (line 280 test), `tests/live/impersonation.live.spec.ts` (lines 63, 68, 81)

`src/lib/server/impersonation.ts` is not hash-pinned and `api/[...path]/+server.ts` is untouched, so no pin or hash changes. In `tests/unit/server/app-server-files.test.ts`, keep the 2026-12-11 entry (lines 405–406) as written and **append** a dated review line ("2026-12-17 w2: the marketplace left `/platform`; `bearerFor` has no platform case"); say so in the commit message (preflight N1).

- [ ] **Step 1: Write the failing tests**: `impersonation sends every platform path as the operator` (`bearerFor('v1/platform/anything')` is the operator token); `marketplace paths go as the company while impersonating`; `purchase is not allowed while impersonating`; `marketplace names are tenant-plane, not platform`; the e2e impersonation spec posts `/api/v1/marketplace/purchases` and expects the mock's `impersonation_not_allowed`; the live spec's paths move.
- [ ] **Step 2: Run** `npx vitest run tests/unit/server tests/unit/features/auth tests/unit/features/roles` → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS; `npm run check`.
- [ ] **Step 5: Commit** `feat(marketplace)!: routes and permission names follow Go's move (D5)`. Merge together with Go Tasks 1–2.

### Task 2: Two apps in the dock: Marketplace and Supply

**Files:**

- Modify: `src/lib/config/nav.ts` (`AppKey` gains `'marketplace' | 'supply'`; `NAV_ROUTES.marketplace` `/marketplace`, `section: 'main'`, `context: 'own'`, `anyOf(P.marketplaceLeadsBrowse, P.marketplacePurchasesRead, P.marketplaceWalletRead)`; `NAV_ROUTES.supply` `/supply`, `context: 'own'`, `anyOf(P.platformUnverifiedContactsManage, P.platformMarketplaceCatalogueManage, P.platformLeadEntitlementsManage)`; `APPS`: `marketplace` (`context: 'own'`, `routes: ['marketplace']`, phonePriority 62, `create: Buy leads` → `/marketplace/browse`) after Payments, `supply` (`context: 'own'`, `routes: ['supply']`, phonePriority 35) before People), `src/lib/config/nav-icons.ts` (`marketplace`: `Store`; `supply`: `PhoneCall`), `src/lib/icons/index.ts` (re-exports), `src/lib/layouts/dock-keys.ts` (chords only if a free letter exists; else none), `src/params.ts` (`marketview: oneOf(['browse','purchases','wallet'])`, `supplyview: oneOf(['queue','contacts','uploads','catalogue'])`: the record views only; tiers and pilots are static folders, preflight N16), `src/styles/theme/palettes.css` (`--app-marketplace`, `--app-supply` for the four palettes, light and dark), `src/styles/utilities.css` (`.app-marketplace`, `.app-supply`), `src/lib/i18n/locales/en.json` (`nav.items.marketplace`, `nav.items.supply`)
- Create: `src/routes/(app)/marketplace/{+layout.server.ts,+error.svelte,+page.ts}` (the `+page.ts` redirects to `/marketplace/browse`); `src/routes/(app)/supply/{+layout.server.ts,+error.svelte,+page.ts}` (redirects to `/supply/queue`); each `+layout.server.ts` is `guardAppRoute`, the pattern of `src/routes/(app)/dispatch/`
- Test: `tests/unit/config/apps.test.ts`, `tests/unit/config/nav.test.ts` (every listed entry points at a route that exists), `tests/unit/layouts/tabbar.test.ts`, `tests/unit/styles/brand-palette.test.ts`, `tests/unit/contract/arch-token-contrast.test.ts`, `tests/unit/contract/no-person-ids-in-routes.test.ts` (unchanged; must pass)

- [ ] **Step 1: Write the failing tests**: `marketplace shows for a holder of browse in their own company`; `marketplace is absent in a scope`; `supply is never shown in a company context`; `a manager's tab bar keeps Leads and Orders above Marketplace`; `the guard resolves /marketplace/browse and /supply/queue/<id> to their root entries`; `the new app colours pass contrast in every palette`.
- [ ] **Step 2–4:** fail, implement, pass (`check-token-contrast` included in `npm run arch:check`).
- [ ] **Step 5: Commit** `feat(nav): Marketplace and Supply apps`.

### Task 3a: The list sort, to w3 lists plan 2 Task 2's contract (only if it has not merged)

**Files and interfaces:** exactly w3 lists plan 2 Task 2: create `src/lib/components/data/list-config.ts` (`ListSortOption { value: \`${string}:${'asc' | 'desc'}\`; label }`, `ListSortSpec { options; default? }`), `src/lib/hooks/use-list-sort.svelte.ts` (`createListSort(spec | () => spec): ListSort`, `readListSort(spec, params)`; URL `sort`, default never written), `src/lib/components/data/SortMenu.svelte`(radio group, trigger "Sort: {label}",`aria-label`"Sort"); modify`ListToolbar.svelte` (`sort?: ListSort`), `hooks/index.ts`, `components/data/index.ts`, the styleguide entry, `en.json` (`list.*` copy that plan names). Tests: that plan's Task 2 test names, verbatim. No definitions of our own; w3 then rebases onto these.

- [ ] Steps 1–5. Commit `feat(lists): a sort menu in the list toolbar` (that plan's commit subject).

### Task 3b: Selection and the one bulk bar, to w3 lists plan 2 Task 4's contract (only if it has not merged)

**Files and interfaces:** the selection part of w3 lists plan 2 Task 4 only: `ListPane.svelte` gains `selection?: BulkSelection<{ id: string }>` and `bulkActions?: BulkAction[]` (renders `BulkActionBar` in the pane head on desktop and through `shellBottomSlot` on phones), `ListRow.svelte` draws a row checkbox when the pane has `selection` (Space toggles without opening). Tests: `ListPane shows the bulk bar while rows are selected and hides it when cleared`, `ListRow toggles selection with Space without opening the record` (that plan's names). The toolbar migration of the stable apps stays w3's Task 4.

- [ ] Steps 1–5. Commit `feat(lists): bulk selection in the list pane`.

### Task 4: Marketplace gateway, schemas, queries and view models

**Files:**

- Create: `src/lib/features/marketplace/{api.ts,schemas.ts,queries.ts,mutations.ts,view-models.ts,filter-fields.ts,first-screen.ts,index.ts}`; `tests/e2e/mock-server/handlers/marketplace.mjs` (+ registration in `server.mjs`); `tests/support/fake/` overrides only if the generated faker lacks a type; `src/lib/api/code-copy.ts` (the marketplace codes of the Global list)
- Test: `tests/unit/features/marketplace/{schemas,view-models,api,queries}.test.ts`

**Interfaces:**

- `api.ts`: `browseLeads(q: BrowseQuery, via?)`, `getLead(id, via?)`, `requestPurchase(body: { lead_id; assign_to_membership_id?; confirm_in_crm? }): Promise<Purchase | null>`, `getPurchase(id, via?)`, `listPurchases(q, via?)`, `checkout(body: { lead_ids; assign_to_membership_id?; confirm_in_crm? })`, `getWallet(via?)`, `listWalletEntries(q, via?)`. Paths `v1/marketplace/leads`, `v1/marketplace/leads/{id}`, `v1/marketplace/purchases`, `v1/marketplace/purchases/{id}`, `v1/marketplace/checkouts`, `v1/lead-wallet`, `v1/lead-wallet/entries`.
- `BrowseQuery` = the Go filter names (multi-values as repeated params), `slots_min`, `sort`, `q`, `hide_in_crm`, `cursor`, `page_size`.
- `MARKETPLACE_BROWSE_SORT: ListSortSpec` = options `last_verified_at:desc` "Newest" (default), `price:asc` "Price, low to high", `price:desc` "Price, high to low", `slots:desc` "Most slots left", `order_value:desc` "Highest order value": exactly Go's offered sorts. Likewise `PURCHASES_SORT` (`purchased_at:desc` "Newest", `purchased_at:asc` "Oldest") and `WALLET_ENTRIES_SORT` (`at:desc`, `at:asc`). First-screen loads read them with `readListSort`.
- Response schemas use Zod's default strip (no `.strict()`; preflight S18); request bodies may be `.strict()`.
- `view-models.ts`: `toLeadCard(dto)` → `{ id, title /*masked name*/, place /*city, district*/, pincode /*masked*/, tier: { label, tone }, quote: { free: boolean; text; listText? }, slots: { text: "3 of 6 bought" | "Exclusive", bought, total }, inCrm, verifiedAgo, gstVerified, chips: string[] }`; `toLeadDetail(dto)` (verification history `[{at, outcome}]` only); `toPurchaseRow(dto, memberName: (id) => string)`; `toWallet(dto)` → `{ modeText, allowanceText /*"38 of 50 left" | "Unlimited"*/, endsText, capText, usedTodayText, meter: { value, max } | null }`; `toWalletEntry(dto)` (lead masked name and city, list price, amount, balance after, allowance used after); `allowanceBlock(wallet, todayIst)` → `null` or code (one function, used by Tasks 5, 6, 7, 10); refusal sentences come from `code-copy.ts`.
- `filter-fields.ts`: `FilterBar` fields: state, district, city (multi-select; options from the source `features/leads/filter-fields.ts` uses), pincode prefix (text), business type, medicine system, order value, buy timeline, tier, product range, dosage form (multi-select), drug licence, GST, GST verified, exclusive, hide in CRM (boolean), max price (text, rupees → paisa), verified within (select 7/30/90), slots left (select 1/2/3+ → `slots_min`).
- Query keys `['marketplace', 'leads', q]`, `['marketplace', 'lead', id]`, `['marketplace', 'purchases', q]`, `['marketplace', 'purchase', id]`, `['marketplace', 'wallet']`, `['marketplace', 'wallet-entries', q]`.

- [ ] **Step 1: Write the failing tests**: `a PII key in a browse fixture never reaches toLeadCard`; `an unknown additive field parses`; `toLeadCard shows Free during pilot with the list price`; `toLeadCard reads 3 of 6 bought, or Exclusive`; `toWallet unlimited and fixed`; `allowanceBlock each code`; `browseLeads sends multi-select filters as repeated params and slots_min`; `the browse sort spec offers exactly Go's five sorts`; `every marketplace code has a sentence`.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** `feat(marketplace): gateway, schemas and view models`.

### Task 5: Storefront (2.6)

**Files:**

- Create: `src/lib/features/marketplace/components/{MarketplaceApp.svelte,BrowseView.svelte,LeadCard.svelte,AllowanceBanner.svelte,MarketplaceSectionNav.svelte}`, `src/lib/features/marketplace/lazy.ts`; `src/routes/(app)/marketplace/[view=marketview]/[[id=uuid]]/{+page.svelte,+page.ts}`
- Test: `tests/unit/features/marketplace/browse-view.test.ts`, `tests/e2e/marketplace.spec.ts`

Shape: `AppFrame` (list + detail); list = `ListToolbar` (search, `FilterBar` fields from Task 4, `sort={createListSort(MARKETPLACE_BROWSE_SORT)}`, chips via `filterAccept` + `use-url-filters`; or w3's `createListState` if merged) over `ListPane` of `LeadCard` rows (`ListPane` `selection`, for the cart in Task 10) with `InfiniteListFooter`; `AllowanceBanner` (`ui/alert variant="tray"`: "Free during pilot · 38 of 50 left · ends 31 Mar", or the block sentence from `account_block`) above the list; `EmptyState` per case (no leads, filters exclude all, allowance ended). `SectionNav`: Browse, My purchases, Wallet, each shown only with its permission.

- [ ] **Step 1: Write the failing tests**: `browse lists cards with tier, quote and slots`; `filters write the URL and survive reload`; `each sort reorders` (mock sorts); `owned leads never show`; `hide in CRM removes flagged cards`; `the banner reads the allowance`; `a blocked complimentary account still quotes free with the sentence`; `section nav hides a view without its permission`; fit (`FIT_SCREENS`, `SHORT_SCREENS`, phone).
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** `feat(marketplace): storefront with filters, sorts, search and allowance banner (2.6)`.

### Task 6: Lead detail and Buy (2.6)

**Files:**

- Create: `src/lib/features/marketplace/components/{LeadDetail.svelte,BuyDialog.svelte,QuoteBreakdown.svelte}`, `src/lib/features/marketplace/purchase-watch.svelte.ts` (`createPurchaseWatch(): PurchaseWatch` polls `getPurchase` every 1.5 s while `state === 'pending'` or `confirmed` without `crm_lead_id`; stops at `failed`, at `crm_lead_id`, at 20 s, or on leave; preflight N20)
- Test: `tests/unit/features/marketplace/{purchase-watch,buy-dialog}.test.ts`, `tests/e2e/marketplace.spec.ts`

Shape: `DetailPane` with the card facts, verification history (dates and outcomes only), consent recorded yes/no, public note, `QuoteBreakdown` (list price, volume discount, "Free during pilot"); `ActionFooter` one primary **Buy** (hidden without `marketplace.leads.purchase` or while impersonating, Task 1). `BuyDialog` (`FormDialog`): optional **Assign to** (`OwnerField` + `createMemberPicker`, shown only with `crm.leads.assign`), and when the card says `in_crm` a required checkbox "Buy anyway: this number is already in your CRM" (sends `confirm_in_crm: true`). After 201 the pane shows "Confirming…", then owned with "Open in Leads" (`/leads/all/{crm_lead_id}` once linked) or the refusal sentence.

- [ ] **Step 1: Write the failing tests**: `buy shows pending, then owned`; `the watch waits for crm_lead_id`; `a declined purchase says why and frees the button`; `lead_in_crm asks to confirm`; `assign to lists only eligible members`; `Buy is hidden while impersonating`; `verification history shows dates and outcomes only`.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** `feat(marketplace): lead detail and buy with assign and pending state (2.6, 2.8)`.

### Task 7: Allowance states across the app (2.2)

**Files:** `src/lib/features/marketplace/components/AllowanceBanner.svelte` (modify), `LeadCard.svelte`, `BuyDialog.svelte`; test `tests/unit/features/marketplace/allowance.test.ts`.

The wallet read and `allowanceBlock(wallet, todayIst)` drive: Buy disabled with the sentence when the allowance is used up, the daily cap reached or the end date passed; the quote stays "Free during pilot" (design call 28). Paid mode shows the list price and Buy disabled with the `paid_mode_unavailable` sentence.

- [ ] Steps 1–5 (`allowance blocks buying when used up`, `daily cap resets at IST midnight`, `ended allowance`, `paid mode not open yet`). Commit `feat(marketplace): the allowance gates Buy everywhere (2.2)`.

### Task 8: My purchases (2.7)

**Files:** `src/lib/features/marketplace/components/{PurchasesView.svelte,PurchaseDetail.svelte}`; the `purchases` view of the route; test `tests/unit/features/marketplace/purchases.test.ts`, `tests/e2e/marketplace.spec.ts`.

Shape: `DataTable` (columns: lead, place, tier, state (`StatusPill`: Confirming, Bought, Failed), price ("Free" + list price, or amount), bought at, bought by, CRM link) with `ListToolbar` filters (state, mode, tier, date range, search) and `sort` (`PURCHASES_SORT`). **Bought by** resolves `buyer_membership_id` through the member directory read `createMemberPicker` already uses (one keyed query); "You" for the caller; "A teammate" when the directory read is refused (design call 30). Detail pane shows the purchase and "Open in Leads" ("Added to an existing lead" when `crm_linked_existing`). Export via `ExportAction` if wave 1.15 has merged.

- [ ] Steps 1–5 (`bought by shows a name, You, or A teammate`, `free purchases show the list price`). Commit `feat(marketplace): my purchases (2.7)`.

### Task 9: Wallet and statement (2.14)

**Files:** `src/lib/features/marketplace/components/WalletView.svelte`; the `wallet` view; test `tests/unit/features/marketplace/wallet.test.ts`.

Shape: `StatCard`s (Allowance left with `ui/progress variant="meter"`, Used today / daily cap, Ends on, Balance ₹0 under paid mode), then the statement `DataTable` (date, kind "Free lead" / "Purchase", lead (masked name, city), list price, amount, balance after, allowance used after) with kind and date filters and `WALLET_ENTRIES_SORT`. The two entry kinds are the only ones (no `release`).

- [ ] Steps 1–5. Commit `feat(marketplace): allowance and statement (2.14)`.

### Task 10: Cart and checkout (2.13)

**Files:** `src/lib/features/marketplace/cart.svelte.ts` (`createCart(): Cart`, context-provided from `MarketplaceApp`; lead ids only (no PII) in `sessionStorage` under `lk_mkt_cart:<company id from the session context in page data>`; on creation it removes every other `lk_mkt_cart:*` key, so a company switch starts clean; max 50), `src/lib/api/query-client.ts` (`clearUserBrowserState` also removes every `lk_mkt_cart:*` key, so sign-out clears it; preflight S15), `components/{CartSheet.svelte,CartButton.svelte,CheckoutResult.svelte}`; test `tests/unit/features/marketplace/cart.test.ts`, `tests/unit/api/query-client.test.ts`, `tests/e2e/marketplace.spec.ts`.

Shape: selecting cards (the browse `ListPane`'s `selection`) adds to the cart through the list's one bar, `ListPane.bulkActions` = ["Add N to cart"]; `CartButton` in the toolbar opens `CartSheet` (`ui/sheet`, lazy via `LazyComponent`) listing lines with quotes and the allowance after checkout; **Checkout** (one primary) with Assign to and the in-CRM confirmation when any line is flagged; `CheckoutResult` lists each line's result sentence; requested lines are watched (Task 6) and the cart keeps only lines that failed for a reason the buyer can fix.

- [ ] Steps 1–5 (`checkout reports each line`, `invalid_lines has a sentence`, `the cart caps at 50`, `the cart survives reload`, `the cart clears on sign-out`, `another company never sees this cart`). Commit `feat(marketplace): cart and checkout (2.13)`.

### Task 11: Distribute from Leads › Unassigned (2.8)

**One bar (cross-slice ruling X2).** The leads list has one bulk bar: `LeadBulkBar.svelte`, the `ListPane.bulkActions` of w3 lists plan 4 Task 6, which owns bulk assign (Reassign). This task adds **Distribute** to that bar on the Unassigned view; it never draws a second bar. If w3 plan 4 Task 6 has not landed, this task creates `LeadBulkBar.svelte` with Reassign first over the existing `handover/api.ts bulkAssign` (that plan's own fallback rule) and adds Distribute; w3 plan 4 rebases onto it.

**Files:** `src/lib/features/leads/components/LeadBulkBar.svelte` (+ the Distribute action, shown on the Unassigned view with `crm.leads.assign`), `src/lib/features/leads/components/DistributeDialog.svelte` (`FormDialog`; members via `createMemberPicker`, one or more; reason optional; shows "N leads each to M members" before sending), `src/lib/features/leads/handover/service.ts` (`distribute(leadIds, memberIds)`: splits the selection evenly over the members in list order and sends one `bulkAssign` per member, each its own write; returns per-member results; no fetch in the component), `src/lib/features/leads/handover/api.ts` (reuse `bulkAssign`); test `tests/unit/features/leads/distribute.test.ts`, `tests/e2e/leads.spec.ts`.

On the phone shell the selection replaces the tab bar (the `ListPane` bar's behaviour).

- [ ] Steps 1–5 (`distribute splits the selection evenly over the chosen members`, `one member is a plain assign`, `the leads list has one bulk bar`, `the bar replaces the tab bar on a phone`, `an ineligible member is refused with the sentence`). Commit `feat(leads): hand out the unassigned pool in bulk (2.8)`.

### Task 12: Supply queue, contact detail and its actions (2.4)

**Files:**

- Create: `src/lib/features/operator/supply/{api.ts,schemas.ts,queries.ts,mutations.ts,view-models.ts,filter-fields.ts,first-screen.ts,index.ts}`, `components/{SupplyApp.svelte,QueueView.svelte,ContactDetail.svelte,LogCallDialog.svelte,VerifyDialog.svelte,RejectDialog.svelte,EditContactSheet.svelte,DoNotContactDialog.svelte,SupplySectionNav.svelte}`; `src/routes/(app)/supply/[view=supplyview]/[[id=uuid]]/{+page.svelte,+page.ts}`; `tests/e2e/mock-server/handlers/supply.mjs`; `en.json` audit sentences for the contact routes; `code-copy.ts` supply codes
- Test: `tests/unit/features/operator/supply/*.test.ts`, `tests/e2e/supply.spec.ts`

Shape: `AppFrame`; **Queue** (states new, in call, busy; `QUEUE_SORT`: `created_at:asc` "Oldest first" (default), `created_at:desc` "Newest", `callback_at:asc` "Callback soonest"; a "Callback due" filter) and **Contacts** (all states; filters: state, upload, geography (sent as `state_geo`), date range, search by name or number); `ContactDetail` (`DetailPane`) with every field, duplicates (`LinkedRecords`), call history (`PagedTimeline`), DNC `StatusPill`, "Publishing…" while `publishing`; `ActionFooter`: **Log call** (outcome, notes, and the consent question in design call 10's fixed copy, verbatim: "May we share your number with up to N pharma companies who may call you about supplies?", N = the tier's sale limit), **Verify** (tier select with its default limit and price from `GET /v1/platform/catalogue/tiers`, sale limit, price override in rupees, GST verified switch, the same consent question (required yes), public note), Reject (reason code select + reason), Edit (`FormSheet`), Do not contact / Lift (reason). The supply `LogCallDialog` stays separate from the leads one: their outcomes differ (busy / callback / verified vs CRM call outcomes; preflight N21).

- [ ] **Step 1: Write the failing tests**: `queue sorts oldest first by default`; `the callback-due filter shows due callbacks`; `verify needs the consent yes`; `the consent question is the fixed copy`; `verify shows the tier default limit and price`; `a duplicate number on edit names the holder`; `do not contact disables call and verify`; `a verified contact shows Publishing until its lead exists`; fit.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** `feat(supply): queue, contact detail, log call, verify, reject, edit and do-not-contact (2.4)`.

### Task 13: Add contact, bulk upload and batch approval (2.5)

**Files:** `src/lib/features/operator/supply/import-kind.ts` (an `ImportKind<ContactRow>` strict kind for `ImportWizard` from `features/imports/types.ts`: columns (mobile column header "Mobile", wire field `mobile_e164`), template, row schema, `submit` to `v1/platform/unverified-contacts/bulk`), `components/{AddContactSheet.svelte,UploadsView.svelte,UploadDetail.svelte,ApproveUploadDialog.svelte}`; `src/routes/(app)/supply/upload/{+page.svelte,+page.ts}` (the wizard; `ImportAction` on Queue and Contacts opens it); `en.json` audit sentences for the upload routes; test `tests/unit/features/operator/supply/import-kind.test.ts`, `tests/e2e/supply.spec.ts`.

Shape: Uploads list (file, rows, created, state (`open | approving | approved`), state counts, approval), sort `uploaded_at:desc` / `uploaded_at:asc`; detail lists its contacts (Contacts view filtered by `upload_id`); **Approve as verified** (tier, sale limit, price override, reason; one primary) → "Approving… N of M verified" read from the counts.

- [ ] Steps 1–5 (`the row sends mobile_e164`, `a duplicate row is shown before commit`, `commit lands unverified`, `approve once, then read-only`). Commit `feat(supply): add contacts one by one or by upload; approve an upload (2.5)`.

### Task 14: Catalogue and tiers (2.12)

**Files:** `components/{CatalogueView.svelte,CatalogueLeadDetail.svelte,EditListingSheet.svelte,UnlistDialog.svelte,ReverifyDialog.svelte,TiersView.svelte,EditTierDialog.svelte}`; `src/routes/(app)/supply/tiers/{+page.svelte,+page.ts}` (static, no id); `en.json` audit sentences for the catalogue routes; test `tests/unit/features/operator/supply/catalogue.test.ts`, `tests/e2e/supply.spec.ts`.

Shape: Catalogue `DataTable` (listing state, availability, tier, verified via, GST verified, date range, search; sort `last_verified_at:desc` "Newest" / `purchase_count:desc` "Most bought" / `slots:asc` "Fewest slots"); detail with buyers (company name, date, free or paid, list price); actions Edit listing (tier, sale limit, price override, GST verified, public note, reason), Unlist / Relist (reason), Re-verify (the fixed consent question + notes; the detail refetches as `last_verified_at` moves by event). Tiers: three rows with default limit and base price, Edit (reason; shown only with `platform.marketplace_catalogue.manage`); copy says "Applies to leads published from now on".

- [ ] Steps 1–5 (`limit below buyers is refused with the sentence`, `unlist hides from browse` (mock), `tier edit says new leads only`, `a verifier reads tiers but cannot edit`). Commit `feat(supply): catalogue and tiers (2.12)`.

### Task 15: Pilots and the scope's Marketplace section (2.2)

**Files:** `src/lib/features/operator/supply/components/{PilotsView.svelte,ScopeMarketplace.svelte}` (one feature: Pilots and the scope page share the entitlement gateway); `src/routes/(app)/supply/pilots/{+page.svelte,+page.ts}` (static, no id); `src/lib/features/operator/scope/view-models.ts` (`ScopeLanding` gains `'operator/scope/marketplace'`; preflight B3); `src/lib/config/nav.ts` (`scopeMarketplace` `/operator/scope/marketplace`, `anyOf(P.platformLeadEntitlementsManage)`, joins `companies.routes`; `ScopeSectionNav` at `src/routes/(app)/operator/scope/ScopeSectionNav.svelte` reads it from `nav.ts`, no edit there; preflight N10); `src/routes/(app)/operator/scope/marketplace/{+page.svelte,+page.ts}`; `en.json` (`nav.items.scopeMarketplace`, audit sentence for the entitlement PUT); test `tests/unit/features/operator/supply/pilots.test.ts`, `tests/e2e/operator-scope-reason.spec.ts` (extend), `tests/unit/contract/path-door-callers.test.ts` (the new caller runs inside the scope).

Shape: Pilots lists `lead-entitlements` (company, mode, allowance used/left, ends on, daily cap, used today; sort `allowance_used:desc` "Most used" / `ends_on:asc` "Ending soonest" / `company_name:asc` "Name"). A row calls `createEnterScope().start({ slug, display_name: company_name }, 'operator/scope/marketplace')` with the row's `slug`; no tenant id or slug in the URL. `ScopeMarketplace` is the entitlement form (mode, allowance N or Unlimited, ends on (`CalendarDate`, `toDateOnly`), daily cap, reason) over `PUT v1/platform/lead-entitlements/{tenantId}`, the scope's tenant id from page data, never the URL.

- [ ] Steps 1–5 (`set a 50-lead allowance ending 31 Mar`, `unlimited hides the number`, `the form needs a reason`, `the pilots row enters the scope by slug on the Marketplace page`). Commit `feat(operator): set a company's free allowance in its scope (2.2)`.

### Task 16: Distribution rules (2.11)

**Files:** `src/lib/features/leads/distribution/{api.ts,schemas.ts,queries.ts,mutations.ts,view-models.ts,components/DistributionRules.svelte,components/RuleEditor.svelte}`, `src/routes/(app)/leads/rules/{+page.svelte,+page.ts}`, `nav.ts` (`leadsRules` `/leads/rules`, `anyOf(P.crmDistributionRulesManage, P.crmLeadsAssign)`, in the leads app's routes; shown as a `SectionNav` entry "Rules"; added here once, with its page; preflight S22), `en.json` (`nav.items.leadsRules`, audit sentence for the PUT); test `tests/unit/features/leads/distribution.test.ts`, `tests/e2e/leads-distribution.spec.ts`.

Wire shape (Go Task 17, exact): `{rules: [{kind: 'territory' | 'round_robin', pincode_prefixes, districts, states, members}], cap_open_leads, fallback_membership_id, first_call_hours, reason}`; the answer adds `updated_at, updated_by_membership_id, version`, no round-robin position.

Shape: ordered rule list (territory: pincode prefixes / districts / states → members; round-robin: members), move up/down, cap on open leads, fallback member, first-call hours, reason; read-only for holders of `crm.leads.assign` without `crm.distribution_rules.manage`. Members via `createMemberPicker`.

- [ ] Steps 1–5 (`rules save in order`, `a left member cannot be picked`, `read-only without manage`). Commit `feat(leads): distribution rules (2.11)`.

### Task 17: a11y, fit, live and the heavy run

**Files:** `src/routes/(dev)/styleguide/` (shared components only: the w3 pieces if Tasks 3a / 3b built them, with that plan's entries), `tests/a11y/routes.spec.ts` (`/marketplace/browse`, `/marketplace/purchases`, `/marketplace/wallet`, `/supply/queue`, `/supply/contacts`, `/supply/uploads`, `/supply/catalogue`, `/supply/tiers`, `/supply/pilots`, `/supply/upload`, `/operator/scope/marketplace`, `/leads/rules`), `tests/live/marketplace.live.spec.ts` (staff creates a contact, logs a call, verifies with consent, the lead publishes; sets a company allowance in scope; the company browses, buys free, sees it in My purchases and Leads; a second buy of an in-CRM number asks to confirm and attaches), `scripts/size/key-routes.mjs` (add `/marketplace/browse` only if the owner names it a key route; else unchanged).

- [ ] **Step 1:** write the a11y and live checks. **Step 2:** heavy run: `npm run verify`, `npx vitest run`, rebuild + full `npm run test:e2e`, `npm run test:a11y`, `npm run test:live` against the Go branch. **Step 3:** screenshots (light, dark, desktop, phone, fit sizes) for the PR. **Step 4: Commit** `test(marketplace): a11y, live and styleguide`.

---

## Self-review

- Spec coverage: 2.1 → T1; 2.2 → T7, T15; 2.3 → T4, T5; 2.4 → T12; 2.5 → T13; 2.6 → T5, T6; 2.7 → T8; 2.8 → T6, T10, T11; 2.9 (UI) → T5 (`hide_in_crm`), T6 (confirm); 2.11 → T16; 2.12 → T14; 2.13 → T10; 2.14 → T7, T9.
- Names copied from the Go plan: paths, query params, DTO fields, refusal codes, permission names, the distribution wire shape. No person, member or tenant id in any URL; marketplace leads, purchases, contacts, uploads and catalogue leads carry ids as business records, on the record views only.
- Nothing deletes a record: reject, unlist and do-not-contact are states with reasons.

### Pre-flight amendments (`D:/tmp/product-audit/preflight-w2-marketplace.md`)

Every web finding was adopted with its proposed ruling (B1, B2 and S5, S15, S18 as pinned by the controller); none countered.

- **B1** one root nav entry per app; views via `SectionNav` (Global Constraints, T2). **B2** the staff plane is `features/operator/supply/`; the gate is not widened. **B3** Pilots enter the scope by the `slug` Go now answers; `ScopeLanding` gains the marketplace page (T15). **S3** Marketplace is `context: 'own'`; no `NON_SUPER_BLOCKED_READS` entry; test "absent in a scope" (T1, T2). **S4** and **S5** the lane table names every task's lane, order and Go tasks. **S8** verification history `[{at, outcome}]` (T4, T6). **S11** `mobile_e164` (T13). **S12** tiers read open to verifiers (T12, T14). **S13** "Bought by" from the member directory with "You" and "A teammate" fallbacks; wallet entries show the lead (T8, T9). **S14** the distribution wire shape (T16). **S15** cart key per company, cleared on sign-out and company switch (T10). **S16** `en.json` audit, permission and nav copy in each task that brings routes. **S17** T3 split into 3a (sort) and 3b (selection); after ruling X1 both build w3 plan 2 pieces and run only if it has not merged, so selection never depends on a dropped task. **S18** response schemas strip, never `.strict()`. **S19** "3 of 6 bought" or "Exclusive"; "Balance after" (with "Allowance used after"); the fixed consent copy; the "Slots left" filter. **S22** `scopeMarketplace` lands in T15 and `leadsRules` once in T16, each with its page.
- Notes: **N1** the app-server-files trail gains a dated line; the old entry stays (T1). **N7** free quote plus block sentence (T5, T7). **N10** `ScopeSectionNav` needs only the `nav.ts` entry (T15). **N11** queue default oldest first (T12). **N12** every code in `code-copy.ts` (Global Constraints). **N13** a capability rule hides purchase while impersonating (T1). **N14** web T1 merges with Go 1–2. **N16** ids on record views only; tiers and pilots are static (T2, T14, T15). **N20** the watch waits for `crm_lead_id` (T6). **N21** two `LogCallDialog`s, recorded in T12. The styleguide holds shared components only (T17).

### Cross-slice rulings (w3-lists-daily pre-flight)

- **X1** w3 lists plan 2's contract wins: Tasks 3a / 3b build its pieces (`ListSortSpec`, `createListSort`, `SortMenu`, `ListToolbar` `sort`, `ListPane` `selection` + `bulkActions`, the `ListRow` checkbox) to its names and tests only if it has not merged; every list's sort spec holds Go's exact `key:dir` values; multi-value filters are repeated params (Depends, Global Constraints, T4, T5, T8, T9, T12–T15).
- **X2** one bulk bar per list: Distribute is an action on `LeadBulkBar` (`ListPane.bulkActions`, owned by w3 lists plan 4 Task 6; T11), and the cart's "Add N to cart" is the browse list's `bulkActions` (T10). No second bar.
- **X5** Go only: the Go plan's Task 17 creates `first_call` only when the lead has no pending reminder.

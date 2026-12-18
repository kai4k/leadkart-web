# Wave 2: the lead marketplace (design)

2026-12-17. Slice `w2-marketplace`. Roadmap: `2026-12-17-product-roadmap.md` §3 wave 2 (2.1–2.9, 2.11–2.14; 2.10
dropped), decisions D1, D2, D5, D9 (trimmed), D15, §6 owner rulings. Audits: `03-crm.md` §4, §6.1, §7 (MKT-_, CQ4–CQ8,
CQ12, CQ13), `04-platform-admin.md` §3.4 (PA-M_). Plans: `../plans/2026-12-17-w2-marketplace-go.md`,
`../plans/2026-12-17-w2-marketplace-web.md`.

## Intent

LeadKart staff source pharma buyers' contacts, verify them on a call (one consent question), and publish them as
leads. A company browses those leads like a shop (cards, filters, sort, search), buys one or a cart of them, and
hands them to its reps. The pilot company buys free under an allowance LeadKart staff set; the paid path exists as a
seam and stays off until the gateway. Every lead a company buys lands in its Leads app, assigned or in the pool,
never as a second copy of a number it already holds.

## Scope

| Item | Delivers                                                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 2.1  | Company routes under `/v1/marketplace/*` and `/v1/lead-wallet`; `/v1/platform/*` keeps the supply console, catalogue, tiers, entitlements   |
| 2.2  | Lead account per company (paisa wallet + entitlement, one aggregate); purchase saga with `pricing_mode`, `amount_paisa`, `list_price_paisa` |
| 2.3  | Browse contract: tier, quote, slots, exclusive, owned excluded, `in_crm`, sorts, keyword search, multi-value geography, masked name         |
| 2.4  | Supply console: queue, contact detail + calls, log call, edit, verify (tier, sale limit, price, GST verified, consent), reject, DNC         |
| 2.5  | Bulk contact upload (strict kind `platform_contacts`), duplicates by mobile, uploads list, batch approve as verified (D15)                  |
| 2.6  | Storefront web: cards, filters, sort, search, lead detail, Buy now with confirm, owned / sold-out / in-CRM states, allowance banner         |
| 2.7  | My purchases (endpoint + page; export when 1.15 lands)                                                                                      |
| 2.8  | Bulk assign from Leads › Unassigned (adopts `BulkActionBar`); "Assign to…" at checkout (Go optional field)                                  |
| 2.9  | Dedupe: hashed-phone projection CRM → platform ("Already in your CRM"); a bought number the company holds attaches to that lead             |
| 2.11 | Distribution rules (P1): territory, round-robin, caps, fallback; auto-assign on purchase, import, create; first-call SLA reminder           |
| 2.12 | Catalogue and tier admin (P1): list all leads, buyers, unlist / relist / re-verify (never delete), tier / limit / price; edit tiers         |
| 2.13 | Cart (P1): select N leads, one checkout, per-line results, idempotent                                                                       |
| 2.14 | Wallet ledger in paisa (P1): entries, statement page, allowance-low alert                                                                   |

## Non-goals

- Payment gateway, self-serve top-up, LeadKart's own GST invoices (MKT-20, owner: out of scope). No route raises a
  balance; the existing top-up route is retired (owner: no fake top-ups).
- Claims, refunds, replacements (D2: purchases are final). No "report a bad lead".
- Legal review gate (D9 trimmed). Privacy policy text is P.11.
- Facet counts beside filter values (each costs a grouped scan of the catalogue per request; revisit with MKT-19).
- Saved searches and alerts (MKT-15), quality score (MKT-16), ratings (MKT-17), recommendations (MKT-18), supply
  analytics (MKT-19): backlog.
- Agent queue assignment and agent productivity on the supply side.
- Field-rep location (owner ruling).

## Decisions that apply

- **D1** The wallet holds paisa; a paid purchase debits the computed price; `purchaseChargeCredits` is gone.
- **D2** Purchases are final; nothing reverses a confirmed purchase.
- **D5** Route move before any web code.
- **D9 (trimmed)** One consent question on the verification call: yes / no, who asked, when; a do-not-contact flag.
- **D15** Upload lands unverified; a platform admin may approve a whole upload as verified with tier and reason.
- **Owner 2026-12-13/15** Modules cooperate only by events; one aggregate, one lock, per transaction, even inside a
  module; a step that can refuse is a saga with a visible Pending state.
- **ADR 0074** writes answer the resource; **ADR 0082** event fields only added as optional, a breaking change is a
  new topic and the old one deleted pre-launch; **ADR 0083** one event per fact; **ADR 0087** every write audited at
  the edge.

## Calls made in writing this (controller's calls)

1. **A purchase is a saga inside the platform module.** The lead (sale limit) and the company's account (allowance,
   wallet) are two aggregates. Step 1 reserves a slot on the lead and records the purchase `pending`; the account
   then takes the allowance or the charge, or declines; the lead then confirms or releases the slot. `POST` answers
   201 with the pending purchase; the web polls `GET` until `confirmed` or `failed` (seconds). Why: the owner's
   one-aggregate-per-transaction rule; today's purchase locks credit and lead in one transaction. **One opacity
   exception:** a lead the buyer can no longer see because it sold out answers `409 lead_sold_out` on purchase (the
   buyer saw the card; slots are public listing data); an unlisted or never-listed lead answers `404 lead_not_found`.
   The new ADR records the exception.
2. **Entitlement and wallet are one per-company aggregate, `LeadAccount`** (`platform.lead_accounts` + append-only
   `lead_account_entries`), replacing `lead_credits`. Why: allowance, daily cap and balance are one money boundary
   under one lock; two aggregates would need a saga for every purchase.
3. **Permissions move with the routes:** `marketplace.leads.browse`, `marketplace.leads.purchase`,
   `marketplace.purchases.read`, `marketplace.wallet.read` (renamed from the `platform.*` names);
   `platform.lead_entitlements.manage`, `platform.marketplace_catalogue.manage` (new);
   `platform.lead_credits.topup` removed; `crm.distribution_rules.manage` (new, 2.11). Why: the web derives scope
   behaviour from a permission's module (`SCOPE_IGNORED_MODULES`), and tenant-plane names under `platform.*` would be
   misread as platform-wide.
4. **Entitlement writes run inside the company's operator scope:** `GET/PUT /v1/platform/lead-entitlements/{tenantId}`
   carry `TenantScopeMatchesPath("tenantId")`; the web edits them on a new scope page (`/operator/scope/marketplace`).
   `GET /v1/platform/lead-entitlements` lists every company (Supply › Pilots). Why: web rule 10 (every operator call
   into a company runs inside its scope, with a reason).
5. **Every list here uses the wave 3 list contract** (w3 lists plans 1 and 2; cross-slice ruling X1): `sort=key:dir`
   parsed by `listquery.ListSpec`, cursor v2 (`pagination.Cursor` with its version, sort key and typed value), multi-value
   filters as repeated params (at most 25 values, `too_many_values`), codes `invalid_sort`, `invalid_filter`,
   `invalid_cursor`; on the web `ListSortSpec` / `createListSort`, `ListToolbar`'s `sort`, `SortMenu`, and
   `ListPane`'s `selection` + `bulkActions`. If those pieces have not merged when a task needs them, the task builds them
   to that contract (their names, files and shapes), never its own. Browse sorts: `last_verified_at:desc` (Newest,
   default), `price:asc`, `price:desc`, `slots:desc` (Most slots left), `order_value:desc`. Why: 2.3 is P0 and names
   the sorts; one grammar across the product.
6. **The lead row carries its listing facts**, maintained by the lead aggregate: `sale_limit` (snapshot of the tier
   default at publish, never NULL), `base_price_paisa` (tier price at publish, or the staff override),
   `purchase_count` (pending + confirmed), `current_price_paisa` (the computed next price), `listing_state`
   (`listed | unlisted`), `order_value_rank`. Tier edits apply to leads published after them. Why: price and slots
   sorts need indexed columns; replaces the per-row `count(*)` (CQ13, MKT-21 pulled in).
7. **Owned leads are left out of browse** (not flagged); `GET /v1/marketplace/leads/{id}` answers `owned: true` with
   the purchase for a lead the company holds. Why: keeps the browse plan on one index per sort; My purchases lists
   owned leads.
8. **Keyword search** matches lower-cased tokens (city, district, state, product ranges) by prefix, as a filter along
   the chosen sort's index. No facet counts. Why: no Sort over multi-page sets (plan canon); catalogue is small.
9. **Masking:** each word of the contact name keeps its first letter followed by `***`, except a closed list of
   trade words (Medical, Medicals, Pharma, Pharmacy, Chemist, Chemists, Stores, Store, Agency, Agencies,
   Distributors, Traders, Enterprises, Healthcare, Drug, Drugs, House, Hall, And, &) kept whole; pincode shows its
   first 3 digits then `***`. City, district and state are shown. Why: identity cannot be guessed; the trade is useful.
10. **Consent (D9 trimmed):** verify requires `consent_given: true`; the lead records `consent_asked_by` (the
    verifier) and `consent_at` (now); the question text is fixed copy in the console ("May we share your number with
    up to N pharma companies who may call you about supplies?"), used verbatim on Log call, Verify and Re-verify. A
    "No" is a reject with reason `no_consent`. Batch approval (D15) records `verified_via = batch` and no consent; the
    lead detail says "Verified in bulk". The storefront shows verification history as `[{at, outcome}]` only: no
    call notes, no staff id.
11. **Do-not-contact** on a contact blocks calls and verify; on a published lead's source contact it unlists the lead
    (event inside the module). It can be lifted with a reason. Purchases already made stand (D2).
12. **Duplicates on supply:** a mobile held by a live contact (new, in call, busy, verified) or a platform lead is
    refused (`409 contact_duplicate`, naming the holder); a mobile only on rejected contacts is accepted with a
    `previously_rejected` warning.
13. **Bulk upload is a strict import kind `platform_contacts`** over `common/bulkimport` (dry run → verdicts; commit
    all-or-nothing per chunk; the wizard excludes rows to fix). The imports module and its inbox are not involved;
    platform records each upload in `platform.contact_uploads`, which is the upload's log: the kind emits no chunk
    event to the imports log (ADR 0080) and the tenant inbox never lists it. Rows name the mobile `mobile_e164`, as
    the create body does. Batch approve is a saga: the upload records the approval (the route answers the upload,
    `state` derived `open | approving | approved`), a subscriber verifies each still-open contact in its own
    transaction, and each verified contact publishes its lead by event (call 27).
14. **Dedupe projection:** CRM events carry the raw phone (as `LeadSnapshot` already does): `crm.leads_registered.v1`
    gains optional `items[].phone_e164`; a new `crm.lead_phone_changed.v1`. Platform stores only
    HMAC-SHA-256 keys (`platform.tenant_lead_phones`), keyed by a key derived from the server secret the account
    pseudonyms use, label `platform-lead-phone/v1`; `platform_leads.phone_key` uses the same keyer. Rotating that
    secret re-keys both (runbook line, P.10).
15. **Buying a number already in your CRM** (owner amendment 2026-12-18) gives no hint before buying: no `in_crm` on cards, no `hide_in_crm` filter, no `lead_in_crm` refusal, no `confirm_in_crm`. The purchase goes through and attaches to the CRM lead that holds the number, which keeps its owner. Any pre-purchase hint lets a company test the numbers it holds for active demand without buying.
16. **CRM attaches, never duplicates:** ingesting a purchase whose phone a lead of the company already holds records
    the purchase on that lead (`crm.lead_purchase_links`) and emits `crm.purchase_attached.v1`; otherwise it creates
    the lead as today (`crm.leads_registered.v1` with optional `items[].purchase_id`). Platform projects the CRM lead
    id onto the purchase from both.
17. **Assign at checkout:** optional `assign_to_membership_id`. The platform port requires `crm.leads.assign` and the
    buyer's lead scope (`authn.ResolveLeadScope` with CRM's names) to allow the member; CRM assigns on ingest when the
    member is still current, else the lead stays in the pool. An attached (existing) lead keeps its owner.
18. **Cart** is client state (marketplace layout context, lead ids mirrored to `sessionStorage` under a key
    namespaced by the company, `lk_mkt_cart:<company>`), max 50 lines; sign-out (`clearUserBrowserState`) and a
    company switch clear it. `POST /v1/marketplace/checkouts` requests each line's purchase in its own transaction and
    answers per line; the purchase pre-checks (in-CRM, early account refusal, assign eligibility) are one code path
    shared by single buy and checkout.
19. **Impersonation stays refused** on purchase and checkout (ADR 0069 pending owner confirmation). The Marketplace
    app is own-company only: it is not offered inside an operator scope. Go's tenant-plane reads under `X-Tenant-Id`
    stay super-user-only, as for every module.
20. **Allowance alerts** fire at fixed points: 20% left, none left, daily cap reached. No alert settings.
21. **Staff catalogue paths** are `/v1/platform/catalogue/leads[...]` and `/v1/platform/catalogue/tiers[...]`, so no
    path is reused with a new meaning after the move.
22. **Company names on platform screens** come from a projection in `lead_accounts` fed by
    `identity.tenant_registered.v1` (name = `display_name`, plus `slug`) and `identity.tenant_profile_updated.v1`
    (`new_display_name`); no cross-module read. The slug lets Pilots enter a company's scope (web rule 10: the BFF
    enters by slug only).
23. **Distribution rules (2.11)** are one CRM aggregate per company: an ordered list of rules (territory by pincode
    prefix / district / state → member; round-robin over chosen members), a cap of open leads per member, a fallback
    member, and `first_call_hours`. Routing reacts to `crm.leads_registered.v1` items with no assignee; it picks
    (rule aggregate, own transaction, records the pick per lead), then assigns (lead aggregate). The first-call SLA is
    a CRM reminder of new type `first_call` created on `crm.lead_assigned.v1` for a lead never called and holding no
    pending reminder (one to-do per intent, D3; cross-slice ruling X5). Wire shape
    `{rules:[{kind, pincode_prefixes, districts, states, members}], cap_open_leads, fallback_membership_id,
first_call_hours, reason}`; the round-robin position stays inside the aggregate. A lead assigned on purchase
    ingest carries `assignee` on its registration item, so routing skips it.
24. **Re-verify** logs a fresh call with consent on the source contact and moves the lead's `last_verified_at` by
    event (call 27); freshness and "newest" read it.
25. **The daily cap counts IST business days** (`expiry.BusinessDay(now, 330)`); the allowance end date is inclusive.
26. **A new ADR** (next free number at merge) records calls 1, 2, 3, 6, 13 and 27 and the opacity exception of
    call 1; ADR 0065 gets an amendment line.
27. **Verify publishes by event, one aggregate per transaction.** The contact and its verification calls are one
    aggregate (a call is a child record written under the contact's lock, as Log call already does). The lead is a
    second aggregate. Verify (single or batch) marks the contact verified, mints the lead id, stores it on the contact
    and enqueues `platform.contact_verified.v1` with the publish facts; a platform subscriber adds the lead with that
    id in its own transaction (idempotent: the id is the key, `source_contact_id` is unique) and emits
    `platform.lead_verified.v1` as today. Re-verify logs a call on the contact and enqueues
    `platform.contact_reverified.v1`; a subscriber runs `Reverify` on the lead. Until the lead exists the contact
    detail shows "Publishing…". Why: the owner's 2026-12-15 rule; today's verify writes contact and lead in one
    transaction, and batch approval would repeat that per contact.
28. **The quote follows the account's mode.** A complimentary account always quotes "Free during pilot", even when
    the allowance, the daily cap or the end date blocks buying; the block sentence shows beside it. A paid account
    quotes the price.
29. **Tier defaults are readable by verifiers:** `GET /v1/platform/catalogue/tiers` is open to
    `platform.unverified_contacts.manage` or `platform.marketplace_catalogue.manage`; the `PUT` stays catalogue-only.
30. **Names beside ids.** Wallet entries carry `lead {masked_name, city}`; "Bought by" resolves on the web from the
    company's member directory (platform holds no member names).

## Data model (platform schema unless noted)

- `lead_accounts` (replaces `lead_credits`): `tenant_id PK, company_name, company_slug, balance_paisa ≥ 0, pricing_mode
('paid'|'complimentary'), allowance_total NULL (NULL = unlimited), allowance_used, ends_on date NULL,
daily_cap NULL, used_on date, used_today, version, created_at, updated_at, entitlement_set_at,
entitlement_set_by_person_id`. RLS: tenant reads own, platform all; writes platform only.
- `lead_account_entries` (append-only; SELECT + INSERT only): `id, tenant_id, kind ('complimentary_use'|'charge'),
purchase_id, amount_paisa, list_price_paisa, balance_after_paisa, allowance_used_after, at` (the gateway task adds
  a top-up kind when it exists; nothing writes one now). Index
  `(tenant_id, at DESC, id DESC)`; unique `(purchase_id, kind)` (idempotency).
- `platform_leads` + `listing_state, sale_limit NOT NULL, base_price_paisa, price_override_paisa NULL,
purchase_count, current_price_paisa, order_value_rank smallint, last_verified_at, verified_via ('call'|'batch'),
consent_at NULL, consent_asked_by NULL, public_note, phone_key bytea, search_tokens text[], unlisted_reason,
version`. Partial indexes over `listing_state = 'listed' AND purchase_count < sale_limit`:
  `(last_verified_at DESC, id DESC)`, `(current_price_paisa, id)`, `((sale_limit - purchase_count), id)`,
  `(order_value_rank, last_verified_at, id)`; GIN `search_tokens`; `(mobile_e164)`; `(phone_key)`; unique
  `(source_contact_id)` (a contact publishes once).
- `lead_purchases` + `state ('pending'|'confirmed'|'failed'), pricing_mode NULL until charged, list_price_paisa,
amount_paisa ≥ 0, failure_code, assign_to_membership_id NULL, confirm_in_crm bool, crm_lead_id NULL,
crm_linked_existing bool, confirmed_at, failed_at`; `UNIQUE(lead_id, tenant_id)` becomes a partial unique index
  over `state <> 'failed'`: a failed purchase keeps its row and the company may try again (a pending one answers
  `purchase_pending`, a confirmed one `already_owned`). Index `(tenant_id, purchased_at DESC, id DESC)` exists.
- `unverified_contacts` + `do_not_contact, dnc_reason, dnc_at, upload_id NULL, edited_at, edited_by,
platform_lead_id NULL` (minted at verify, call 27). Indexes
  `(state, busy_callback_at, id)` for the callback queue, `(upload_id, state)`.
- `verification_calls` + `consent_given NULL` (asked on this call: true / false / not asked).
- `contact_uploads`: `id (= import_id), file_name, rows, created, uploaded_by, uploaded_at, approval_tier NULL,
approval_sale_limit NULL, approval_price_override_paisa NULL, approval_reason, approved_by, approved_at, version`;
  approved count and `state` are read from its contacts' states, never counted into the row.
- `tenant_lead_phones`: `(tenant_id, lead_id) PK, phone_key bytea`; index `(tenant_id, phone_key)`.
- `lead_tiers` unchanged in shape; gains `updated_at, updated_by`.
- CRM: `crm.lead_purchase_links (purchase_id PK, tenant_id, lead_id, platform_lead_id, attached_at)`;
  `crm.distribution_rules` (one row per company, rules jsonb validated by the aggregate, version) and
  `crm.distribution_picks (tenant_id, lead_id PK, rule_index, member, picked_at)`; reminder type `first_call`.

## API contract (sketch; the Go plan has the exact shapes)

Company (tenant plane; X-Tenant-Id read honoured; writes refuse operator scope and impersonation):

| Route                                | Gate                                                                                     | Answer                                                                                  |
| ------------------------------------ | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `GET /v1/marketplace/leads`          | `marketplace.leads.browse`                                                               | page of `MarketplaceLeadDto` + `account_block` (null or code); filters and `sort` below |
| `GET /v1/marketplace/leads/{id}`     | `marketplace.leads.browse`                                                               | `MarketplaceLeadDetailDto` (summary, quote breakdown, owned)                            |
| `POST /v1/marketplace/purchases`     | `marketplace.leads.purchase`                                                             | 201 `PurchaseDto` (state `pending`)                                                     |
| `GET /v1/marketplace/purchases`      | `marketplace.purchases.read`                                                             | page of `PurchaseDto`                                                                   |
| `GET /v1/marketplace/purchases/{id}` | `marketplace.purchases.read` or `marketplace.leads.purchase` (then only the buyer's own) | `PurchaseDto`                                                                           |
| `POST /v1/marketplace/checkouts`     | `marketplace.leads.purchase`                                                             | 200 `{lines:[{lead_id, purchase_id?, result}]}`                                         |
| `GET /v1/lead-wallet`                | `marketplace.wallet.read`                                                                | `LeadWalletDto` (mode, allowance, daily, ends_on, balance, block)                       |
| `GET /v1/lead-wallet/entries`        | `marketplace.wallet.read`                                                                | page of `LeadWalletEntryDto`                                                            |

Browse filters: `state, district, city` (repeated params), `pincode_prefix` (repeated, 3–6 digits),
`business_type, medicine_system, order_value, buy_timeline, tier` (repeated), `product_ranges, dosage_forms`
(repeated; overlap), `has_drug_licence, has_gst, gst_verified, exclusive, hide_in_crm` (bool), `price_max_paisa`,
`verified_within_days` (7|30|90), `slots_min`, `q`, `sort`, `cursor`, `page_size`.

`MarketplaceLeadDto`: `id, masked_name, city, district, state, pincode_masked, business_type, medicine_system,
product_ranges, dosage_forms, order_value, buy_timeline, has_drug_licence, has_gst, gst_verified, tier,
quote {pricing_mode, amount_paisa, list_price_paisa}, buyers, sale_limit, slots_left, exclusive, in_crm,
last_verified_at, verified_via`.

Purchase refusals: `lead_not_found` 404, `lead_sold_out` 409, `already_owned` 409, `purchase_pending` 409,
`lead_in_crm` 409, `allowance_exhausted` 409, `daily_cap_reached` 409, `entitlement_ended` 409,
`paid_mode_unavailable` 409, `assignee_not_eligible` 422, `assign_not_allowed` 403. Failed purchase codes (on the
resource): `allowance_exhausted`, `daily_cap_reached`, `entitlement_ended`, `paid_mode_unavailable`.

Platform (staff; `RequirePlatformGate`; impersonation refused):

| Route                                                                                                                                                                                  | Gate                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `GET/POST /v1/platform/unverified-contacts`, `GET/PATCH …/{id}`, `GET/POST …/{id}/calls`, `POST …/{id}/verify`, `…/reject`, `…/do-not-contact`, `…/do-not-contact/lift`, `POST …/bulk` | `platform.unverified_contacts.manage`   |
| `GET /v1/platform/contact-uploads`, `GET …/{id}`, `POST …/{id}/approvals`                                                                                                              | `platform.unverified_contacts.manage`   |
| `GET /v1/platform/catalogue/leads`, `GET/PATCH …/{id}`, `POST …/{id}/unlist`, `…/relist`, `…/reverifications`; `PUT /v1/platform/catalogue/tiers/{code}`                               | `platform.marketplace_catalogue.manage` |
| `GET /v1/platform/catalogue/tiers`                                                                                                                                                     | either of the two above                 |
| `GET /v1/platform/lead-entitlements`; `GET/PUT /v1/platform/lead-entitlements/{tenantId}` (scope path)                                                                                 | `platform.lead_entitlements.manage`     |

CRM: `GET/PUT /v1/crm/distribution-rules` (`crm.distribution_rules.manage`; GET also `crm.leads.assign`).

## Events

| Topic                                    | Change    | Fact                                                                                 | Consumers                      |
| ---------------------------------------- | --------- | ------------------------------------------------------------------------------------ | ------------------------------ |
| `platform.lead_credit_adjusted.v1`       | retired   | (wallet in credits)                                                                  | —                              |
| `platform.lead_entitlement_set.v1`       | new       | staff set a company's entitlement                                                    | —                              |
| `platform.lead_purchase_requested.v1`    | new       | a slot is held for a buyer (purchase pending)                                        | platform (account)             |
| `platform.lead_purchase_charged.v1`      | new       | the account took the allowance or the charge                                         | platform (lead), notifications |
| `platform.lead_purchase_declined.v1`     | new       | the account refused, with a code                                                     | platform (lead)                |
| `platform.lead_purchased.v1`             | optional+ | purchase confirmed (+ `pricing_mode`, `list_price_paisa`, `assign_to_membership_id`) | CRM                            |
| `platform.lead_purchase_failed.v1`       | new       | slot released, purchase failed with a code                                           | —                              |
| `platform.lead_listing_changed.v1`       | new       | tier / limit / price / note / GST verified / unlisted / relisted / re-verified       | —                              |
| `platform.contact_verified.v1`           | new       | a contact was verified (call or batch) with its publish facts                        | platform (publish the lead)    |
| `platform.contact_reverified.v1`         | new       | a re-verification call was logged with consent                                       | platform (lead `Reverify`)     |
| `platform.contact_do_not_contact_set.v1` | new       | DNC set or lifted on a contact                                                       | platform (lead unlist)         |
| `platform.contact_upload_approved.v1`    | new       | staff approved an upload as verified                                                 | platform (verify each)         |
| `crm.leads_registered.v1`                | optional+ | `items[].phone_e164`, `items[].purchase_id`                                          | platform (projection)          |
| `crm.lead_phone_changed.v1`              | new       | a lead's phone was edited                                                            | platform (projection)          |
| `crm.purchase_attached.v1`               | new       | a bought number was attached to the lead already holding it                          | platform (purchase link)       |
| `crm.lead_routed.v1`                     | new       | a distribution rule picked a member for a lead                                       | CRM (assign)                   |

New topics name their timestamp `occurred_at_utc`, as the released catalogue does.

## Screens, filters and sorts

**Marketplace app** (company; dock app `marketplace`, own company only; `/marketplace/[view]/[[id]]`):

- _Leads for sale_ (`browse`): allowance banner (tray); card list (masked name, place, business type and system,
  product chips, order value, timeline, DL / GST / GST-verified badges, tier, quote: "Free during pilot" with the list
  price struck, or the price; "3 of 6 bought" meter or "Exclusive"; "In your CRM" badge; verified n days ago). Toolbar:
  search, filters (state, district, pincode prefix, business type, medicine system, order value, buy timeline,
  product ranges, dosage forms, tier, price up to, verified within, slots left, exclusive, DL, GST, GST verified,
  hide leads already in my CRM), sort (Newest, Price low to high, Price high to low, Most slots left, Highest order
  value). Detail pane: verification summary (verified on a call / in bulk, date, consent recorded, public note),
  what you get, quote breakdown, Buy now (confirm dialog: price or free, allowance left after, in-CRM warning,
  optional Assign to). States: owned ("You bought this on …", open in Leads), sold out, pending ("Confirming…"),
  failed with the reason. Cart: select cards, cart sheet, checkout with per-line results. Phone: cards one column,
  detail as a sheet, bulk bar replaces the tab bar.
- _My purchases_ (`purchases`): DataTable: lead (masked name, place), bought on, by, price ("Free" + list price),
  state, CRM link. Filters: state, pricing mode, tier, bought date range, search (city / product). Sort: newest,
  oldest. Export once 1.15 lands.
- _Allowance_ (`wallet`): entitlement card (mode, used / total or unlimited, today / cap, ends on), statement
  DataTable (date, kind, lead, list price, amount, balance after, allowance used after). Filters: kind, date range.
  Sort: newest, oldest.

**Leads app**: _Unassigned_: the one bulk bar of the list (`ListPane.bulkActions`, owned by w3 lists plan 4 Task 6,
which carries Reassign; cross-slice ruling X2) gains **Distribute**: choose one or more members; the selected leads are
split evenly over them in list order, one bulk-assign write per member. No second bar. _Rules_ view (2.11):
the ordered rules, cap, fallback, first-call hours (FormSheet; `crm.distribution_rules.manage`).

**Supply app** (LeadKart staff; dock app `supply`; `/supply/[view]/[[id]]`, the id only on the record views
queue, contacts, uploads and catalogue; tiers and pilots take none; web code under `features/operator/supply/`, the
platform-wide feature):

- _Queue_ (`queue`): contacts to call: new, busy with a callback due, in call. Filters: state (multi), callback due,
  created date range, upload, state/city, search (name, mobile). Sort: oldest first (default), newest, callback
  soonest. Detail: form facts with PII, duplicates tray, calls timeline, actions Log call / Verify / Reject / Edit /
  Do not contact.
- _All contacts_ (`contacts`): every state incl. verified and rejected; the same filters.
- _Uploads_ (`uploads`): upload list (file, rows, created, approved count, by, when); detail: its contacts by state,
  Approve as verified (tier, sale limit, price, reason). Upload page `/supply/upload` (import wizard).
- _Catalogue_ (`catalogue`, 2.12): every lead. Filters: listing state, availability (open, sold out), tier,
  verified via, verified date range, GST verified, search. Sort: newest, most bought, fewest slots. Detail: full
  facts, buyers (company, date, price or free), edit (tier, sale limit, price, GST verified, public note), Unlist /
  Relist (reason), Re-verify.
- _Tiers_ (`tiers`, 2.12): three tiers, default sale limit, base price; edit sheet.
- _Pilots_ (`pilots`): every company with its entitlement (mode, used / total, today / cap, ends on). Filters:
  mode, ended. Sort: most used, ending soonest, name. Opening one enters the company's scope on its Marketplace page.

**Operator scope tree**: _Marketplace_ page (`/operator/scope/marketplace`): the company's entitlement and usage,
Set allowance (FormSheet: mode, allowance or unlimited, ends on, daily cap, reason).

Every list: filters, sort, search, empty / loading / error states, phone layout; exports where 1.15 provides them.

## Open questions left to the owner

None blocking. The seeded grants (Owner and Administrator buy through `tenant.admin`; Senior Manager and Sales
Manager browse, read purchases and the allowance) are a default the owner can change through the roles admin.

# 03 — CRM, lead marketplace, follow-ups, performance (product gap audit)

Area: the lead marketplace (platform supply, browse, purchase, credits), CRM leads and customers, assignment and
distribution, calls, reminders and tasks, timeline, notes and attachments, communication, campaigns, targets and rep
performance, CRM reports and widgets, lead import and export, field force.
Evidence: `leadkart-go@main` and `leadkart-web@main` as of 2026-12-17, read-only. "Guess" marks an inference I did not
confirm in code.

The owner added two requirements during the audit. They have their own sections: **§4 Lead marketplace** and
**§5 Employee performance, CRM reports and widgets**.

---

## 1. Summary

- **Go CRM is solid underneath; the web uses less than half of it.** The aggregates (`CrmLead`, `CallLog`, `Reminder`,
  `AssignmentHistory`), lead scope (own / team / all), handover, bulk assign, the reminder lifecycle and the Tasks
  module all exist with tests (91 test files under `internal/crm`). The web has one Leads app: list, detail, stage
  stones, temperature, log call, reminder, reassign, edit, plus the handover queue.
- **The marketplace has no UI at all.** Go has browse, purchase, balance, top-up and the platform verification
  pipeline. The web has no marketplace, no wallet, no purchase history and no supply console for LeadKart staff. Buy is
  also unusable today: every tenant starts with a zero credit balance, only a platform top-up adds credits, and the
  owner has ruled out fake top-ups. A free mode has to be designed (§4.3).
- **Reps' daily loop is incomplete.** There is no follow-up list (Home's "View all" opens the Leads list), no
  click-to-call or WhatsApp on a lead, no phone search and no bulk select. The lead form cannot hold the customer
  fields Go already accepts (GSTIN, address, drug licence numbers, contact person). So the "address missing" gap that
  "Complete your data" sends people to fix cannot be fixed in the UI.
- **No performance tracking beyond sales against target.** Reports has only Targets. Home has `team_performance`
  (sales against target). Calls, follow-up discipline, conversions, collections per rep, funnel, source ROI and
  leaderboards do not exist.

Gap counts (§6): **P0 15 · P1 35 · P2 15** (65 gaps). Quality problems in what exists: §7 (16 items).

---

## 2. Inventory: what exists

### 2.1 Go

**CRM module `internal/crm`** (`ports/http.go:78-101`, `ports/import_http.go:42-43`)

| Route                                                                                     | Gate                     | Web uses                                 |
| ----------------------------------------------------------------------------------------- | ------------------------ | ---------------------------------------- |
| `GET /crm/leads` (cursor; filters below)                                                  | `crm.leads.read` + scope | yes                                      |
| `POST /crm/leads` (hand-entered; duplicate-phone refusal names the holder)                | manage                   | yes                                      |
| `PATCH /crm/leads/{id}` (profile incl. GSTIN, address 1/2, DL nos, contact person)        | manage                   | partly: the web form sends only 8 fields |
| `GET /crm/leads/{id}`                                                                     | read                     | yes                                      |
| `POST /crm/leads/{id}/assign`                                                             | assign                   | yes                                      |
| `POST /crm/leads/bulk-assign` (`lead_ids` ≤500, or from a member, or from a batch)        | assign                   | only inside the handover / book flow     |
| `GET /crm/leads/handover-summary`                                                         | read                     | yes                                      |
| `GET /crm/leads/{id}/assignments`, `/reminder-assignments`, `/closed-reminders`, `/calls` | read                     | yes (LeadActivity tabs)                  |
| `POST /crm/leads/{id}/stage`, `/temperature`, `/calls`, `/convert`, `/lose`               | manage                   | yes (no callback window on calls)        |
| `POST /crm/leads/{id}/reminders`                                                          | manage                   | yes                                      |
| `GET /crm/reminders` (across leads)                                                       | read                     | **only per lead**: no cross-lead list    |
| `POST /crm/reminders/{id}/sent`, `/cancel`                                                | manage                   | yes                                      |
| `POST /crm/customers/bulk`, `/bulk/retry` (workbook import of customers)                  | `crm.customers.import`   | yes (workbook wizard)                    |

- List filters (`domain/crmlead/repository.go:121`): stage(s), temperature, assignee, city, pincode, business type,
  medicine system, product ranges, dosage forms, `name` (pg_trgm), unassigned, source, missing, batch.
  **No sort parameter, no phone search, no date range** (`ports/http.go:627-672`).
- Domain:
  - Stage `new → contacted → interested → negotiation`, then converted or lost; both are terminal with no reopen
    (`stage.go`).
  - Temperature hot, warm, cold or dead.
  - Source purchased, manual or imported (`source.go`).
  - Lost reason is free text, up to 1000 bytes (`crmlead.go:115`).
  - Call outcome is a closed set of 9, with an optional callback window (`calllog.go:59-67`). No direction, duration or
    recording.
  - Reminder type callback, mature_lead or manual (`reminder/type.go`). A daily mature-lead scan (`app/jobs/`) applies
    the 3-month rule.
  - Profile `Extra` (JSONB): PAN, email, notes. It has **no write path** (`ProfilePatch` lacks them,
    `profile_edit.go:30`).
- Events: `LeadsRegistered, LeadAssigned, LeadStageChanged, LeadTemperatureChanged, LeadConverted, LeadLost,
CallLogged, Reminder{Created,Cancelled,MarkedSent,Reassigned}, LeadsHandedOver, CustomersImported`. **No
  reminder-due event, and no read model of the stage or temperature history.**
- Tables: `crm.crm_leads, call_logs, reminders, assignment_history, reminder_assignment_history`.

**Platform module `internal/platform`** (`ports/http.go`)

| Route                                                                               | Gate                                                   | Web  |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------ | ---- |
| `POST/GET /platform/unverified-contacts`, `POST …/{id}/calls`, `/verify`, `/reject` | platform anchor + `PlatformUnverifiedContacts.Manage`  | none |
| `GET /platform/marketplace/leads` (filters; keyset on `verified_at desc`)           | `PlatformMarketplace.Browse`                           | none |
| `POST /platform/marketplace/leads/{id}/purchase` (empty body)                       | `PlatformMarketplace.Purchase`, rejects operator scope | none |
| `POST /platform/lead-credits/topup`                                                 | platform anchor                                        | none |
| `GET /platform/lead-credits/balance`                                                | `PlatformLeadCredits.Read`                             | none |

- Tables:
  - `platform.unverified_contacts` (states new, in_call, verified, rejected, busy) and `verification_calls`.
  - `platform_leads` (tier standard, priority or premium; per-lead `sale_limit`).
  - `lead_tiers`: standard 6 buyers at ₹500, priority 4 at ₹1000, premium 2 at ₹2000.
  - `lead_purchases` (`UNIQUE(lead_id, tenant_id)`, `amount_paisa > 0`).
  - `lead_credits`: one balance row per tenant, no ledger.
- Pricing (`platformlead/pricing.go`): the tier base price, less 5% per prior buyer (capped at 30%), less a package
  discount (constant 0), with a 1-paisa floor.
- Purchase (`app/command/purchase_lead.go`) in one platform transaction:
  1. Charges **1 credit** (`purchaseChargeCredits = 1`).
  2. Records the computed **paisa** price.
  3. Emits `lead-purchased`.

  CRM ingests the lead **unassigned**, at stage New and temperature Warm (`crmlead.go:320-327`: "auto-assign is a
  slice 2+ concern").

**Tasks module `internal/tasks`** (`ports/http.go:56-66`)

- Routes: create, list, dashboard, get, assignments, start, complete, cancel, reassign, bulk-reassign,
  handover-summary.
- Types: manual, callback_reminder, reorder_reminder, follow_up, custom. An overdue scan job exists.
- The web uses only the list (a lead's Tasks tab and a leaver's tasks), the handover summary, bulk reassign and
  assignments. **It cannot create, start or complete a task. There is no Tasks app.**

**Targets (in `internal/orders`)**

- Routes: `GET/PUT /sales-targets`, `PUT /sales-targets/{periodId}`, `GET …/{membershipId}/{periodId}/history`.
- A monthly value target per member, with product lines.
- "Achieved" is sales on a basis (`orders/adapters/target_reader_pg.go:110`), with a subtree roll-up.

**Home (`internal/home`)**

- CRM widgets: `follow_ups` and `next_visit` (both are reminders), `team_performance` (sales against target per
  member), `sales_target`, `target`.
- The Today line `follow_ups_to_call`.

**Notifications.** Categories `reminder` and `lead_converted` are declared (`notification/category.go:22,50`) but
**never emitted**. Only `lead_assigned` is wired (`ports/subscribers/subscribers.go:88`).

**Search.** `GET /v1/search` is operator-only (persons, tenants: `identity/app/query/search.go`). There is no tenant
search over leads or customers.

**Files.** There is no object storage anywhere in Go, so attachments have no foundation.

### 2.2 Web

- Routes:
  - `(app)/leads`, `leads/[view=leadview]/[[id=uuid]]`, `leads/[id=uuid]`.
  - `(app)/reports/targets`, `reports/targets/set`, `reports/targets/[view=targetview]`.
  - The customer import under `payments/import/customers`.
- Features:
  - `features/leads`: `LeadsApp`, `LeadDetail`, `LeadActivity`, `LeadFormSheet`, `LogCallDialog`, `ReminderDialog`,
    `ReassignDialog`, plus `handover/`.
  - `features/targets` (board, set grid, spread quarter, product lines).
  - `features/tasks` (gateway for handover only).
  - `features/completeness`.
- Leads views (`view-models.ts:191`): All, Mine, Unassigned, Needs a new owner. Filter bar: stage, temperature,
  source, missing, plus an owner chip and a name search (`filter-fields.ts`). **No sort control, no bulk select, no
  export.**
- Detail facts show has-DL / has-GST flags but **not** the GSTIN, address, DL numbers, contact person, email or PAN
  (`LeadDetail.svelte` `facts()`).
- Phone is plain text: no `tel:` link and no WhatsApp link. The payments app already has `whatsappReminderLink`
  (`features/payments/view-models`) to reuse.
- Nav (`config/nav.ts`): Leads; Reports holds only Targets. **No Marketplace, Follow-ups, Tasks, Wallet or Supply
  console.**
- Tests: `tests/e2e/leads.spec.ts` (27 tests) and `targets.spec.ts`. No marketplace tests (no UI).

### 2.3 Go endpoints with no UI, and UI with no endpoint

- **Go without UI:**
  - The whole marketplace: browse, purchase, balance.
  - The whole supply pipeline: unverified contacts, verification calls, verify / reject, top-up.
  - `GET /crm/reminders` across leads.
  - Tasks create, start, complete, cancel, reassign and dashboard.
  - Bulk assign by `lead_ids` from the list.
  - List filters for city, pincode, business type, medicine system, product ranges and dosage forms.
  - PATCH of GSTIN, address, DL numbers and contact person.
  - The callback window on a logged call.
- **UI without endpoint:**
  - Home follow-ups "View all" (no follow-up list to land on).
  - "Add a mobile to call or WhatsApp" copy, but no call or WhatsApp action exists.

---

## 3. Benchmark: what a top-tier product in this space has

Benchmarks: Salesforce Sales Cloud / HubSpot / Zoho CRM (pipeline, activities, assignment rules, reports); IndiaMART
Lead Manager / TradeIndia / JustDial (lead buying, Indian SMB reps on phones, WhatsApp-first); Amazon / Flipkart
(catalogue, filters, PDP, cart, orders, returns, saved searches); MARG / Busy / Vyapar (customer master with DL and
GSTIN; the party ledger is a finance area).

For pharma PCD:

- **Customers.** A customer carries drug licences (20B/21B, or 20/21, with expiry), GSTIN and a state code (place of
  supply). Selling Schedule H/H1 stock needs a valid buyer DL, and its number belongs on the invoice.
- **Reps.** Reps work by phone and WhatsApp in their territories (district or pincode).
- **Lead sources.** Leads come from lead portals (IndiaMART and TradeIndia pull APIs are the industry norm; their
  importance here is a guess), exhibitions, referrals, MR visits and now the LeadKart marketplace.
- **Compliance.** TRAI DLT for SMS templates, WhatsApp Business opt-in, and DPDP consent / purpose for marketing
  messages (erasure is deferred per ADR 0071).

---

## 4. Owner requirement A: the lead marketplace (main revenue line)

### 4.1 What exists, in depth

| Capability                                                            | State                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Supply: add a contact                                                 | `POST /platform/unverified-contacts` (full lead form, `leadform.New`). **No duplicate check on mobile**, though `idx_uvc_mobile` exists. No bulk upload. No edit. No `GET /{id}`. No call-history read.                                                                                                                                                                  |
| Supply: verification calls                                            | `POST …/{id}/calls`, outcome verified, rejected, busy, no_answer or wrong_number, with a callback window. No agent queue assignment or agent productivity.                                                                                                                                                                                                               |
| Supply: publish                                                       | `POST …/{id}/verify` has an **empty body**: every lead publishes as tier `standard` with the tier's sale limit. No way to set tier, sale limit, price or quality, or to mark GST verified (`gst_verified` has an UPDATE query but no domain method or route, so it is always false). No unpublish or withdraw.                                                           |
| Catalogue browse                                                      | `GET /platform/marketplace/leads`. Filters: state, city, district, pincode, business type, medicine system, order value, buy timeline, has DL, has GST, GST verified, product ranges, dosage forms (BRD §4.3). **One sort only** (`verified_at desc`). No search, no tier or price filter (BRD §4.3 lists a price band), no freshness filter, no multi-select geography. |
| Listing card data                                                     | DTO (`ports/dto.go:88`) has no tier, **no price**, no "N of M companies bought / slots left", and no "you own this" flag. **Leads the caller already bought are still listed** (SQL comment `platform_leads.sql:57`), so Buy returns 409. Email, phone, GSTIN, PAN and street are omitted (H12), but **`contact_name` is shown**.                                        |
| Buy now                                                               | `POST …/{id}/purchase`: row lock, sale-limit check, `UNIQUE(lead,tenant)`, an event to CRM. Charges **1 credit** while recording a **tiered paisa price**: two currencies. Needs balance ≥ 1, which a new tenant does not have (initialised to 0). The domain and the DB refuse `amount_paisa = 0`.                                                                      |
| Wallet                                                                | One balance row per tenant. **No ledger**: the `Adjusted` events are only in the outbox. Top-up is platform-only. No statement, no low-balance alert.                                                                                                                                                                                                                    |
| Purchase history and invoices                                         | `lead_purchases` is indexed by `(tenant_id, purchased_at)` but **has no read endpoint**. No tax invoice for a lead sale.                                                                                                                                                                                                                                                 |
| After purchase                                                        | The CRM lead lands **unassigned** (the pool). The web Unassigned view assigns one lead at a time. There are no distribution rules. A purchased lead whose phone the company already holds **creates a duplicate** (the phone guard index is partial, manual-only: `migrations/20261126100031`).                                                                          |
| Exclusivity                                                           | Supported in the model (per-lead `sale_limit`, tier defaults 6/4/2), but not settable and not shown.                                                                                                                                                                                                                                                                     |
| Refunds, replacements, ratings, saved searches, recommendations, cart | none. BRD §4.2 says "permanent purchases, no refunds": needs an owner decision.                                                                                                                                                                                                                                                                                          |

### 4.2 The e-commerce target (how Amazon / Flipkart / IndiaMART would ship it)

**Buyer (company) side**

1. **Storefront**: a grid or list of lead cards with a masked identity (for example "R\*\*\* Medical, Indore 452\*\*\*",
   with the business type, medicine system, product ranges, order value, buy timeline, DL / GST / GST-verified badges,
   verified _n_ days ago, tier, price, "3 of 6 companies bought" and "Exclusive" when the sale limit is 1).
2. **Filters** as facets with counts:
   - multi-select state, district or pincode prefix;
   - business type, medicine system, order value, buy timeline;
   - product ranges and dosage forms;
   - compliance flags;
   - tier, price band, freshness (verified in 7 / 30 / 90 days) and slots left;
   - "hide leads already in my CRM".
3. **Sort**: newest verified, price low to high or high to low, most slots left, highest order value, best match.
4. **Search**: keyword over city, district and product ranges.
5. **Lead detail (PDP)**: the masked preview, the verification summary (date, outcome, agent notes without PII), what
   you get after buying, the price breakdown (tier base, volume discount, plan discount).
6. **Buy now**, plus **cart** for bulk: select N leads, one checkout, a per-line result (bought, sold out, already
   owned), idempotency key.
7. **Assign at checkout**: pick a rep or a distribution rule, so a bought lead never sits in the pool.
8. **My purchases** (order history): lead, date, price, buyer member, link to the CRM lead, claim status. Exportable.
   Tax invoice per purchase or monthly when payment goes live.
9. **Wallet**: balance, ledger (top-ups, charges, refunds, adjustments), plan or complimentary allowance, low-balance
   alert.
10. **Bad-lead claims** (refund or replacement) inside a window (for example 7 days):
    - Reasons: wrong number, not reachable after N attempts, duplicate of a lead already owned, shop closed, not a
      buyer.
    - LeadKart staff review them in a queue; an approved claim refunds credit or gives a replacement lead.
    - This conflicts with BRD §4.2 and needs an owner decision.
11. **Feedback / rating** per purchased lead (quality 1-5 plus a reason). It feeds the lead's quality score and the
    agent's quality.
12. **Saved searches and alerts**: "new leads matching my filters", as an in-app notification or daily digest (the
    notifications module needs a new category).
13. **Recommendations**: leads similar to the ones the company converted (district, product ranges, order value), and
    "complete your territory".
14. **Purchase limits** (abuse guard, essential in free mode): per company per day or month.

**Supply (LeadKart staff) side**

1. A **supply console** in the operator area:
   - an unverified queue (new, busy with callback due, in call) assigned to agents;
   - a contact detail page with call history;
   - log call, verify (set tier, sale limit, price override, quality notes, GST verified), reject (with a reason);
   - edit a contact.
2. **Bulk upload** of raw contacts (CSV / XLSX) through the existing bulk-import pipeline (preview → approve), with
   duplicate detection by mobile, both within the file and against existing contacts and published leads.
3. **Catalogue management**: unpublish or withdraw (never delete), re-verify a stale lead, change tier or sale limit.
4. **Tier and pricing admin** (edit `lead_tiers`, plan discounts) and a **complimentary-allowance** admin per company
   (free mode, §4.3).
5. **Quality score** per lead (completeness, GST verified, DL, freshness, buyer ratings, claim rate) and per agent.
6. **Supply analytics**: contacts in and verified, verify rate, time to verify, sell-through by tier and district,
   revenue (₹0 in free mode, still counted in leads), claims rate.

### 4.3 Free mode for the first company (no gateway, no fake top-ups)

The model today cannot sell at ₹0:

- the `lead_purchases.amount_paisa > 0` CHECK;
- `RecordPurchase` refuses a price ≤ 0 (`platformlead.go:333`);
- the 1-paisa floor in `ComputePurchasePricePaisa`;
- the purchase always charges 1 credit, and the balance starts at 0.

Recommended design (Go, platform module, about M):

- **A purchase carries a `pricing_mode`**: `paid` (wallet) or `complimentary`.
  - A complimentary purchase records `amount_paisa = 0` (relax the CHECK to `>= 0` with the mode) and the **list
    price** it would have cost (`list_price_paisa`), so the revenue you gave away is known.
  - It does not touch the wallet. The sale limit, `UNIQUE(lead, tenant)` and the CRM ingest stay as they are.
- **Entitlement, per company, set by LeadKart staff** (a new `platform.lead_entitlements` row, audited, platform-gated
  route):
  - `mode = complimentary`, an optional allowance (N leads, or unlimited) and an optional end date;
  - otherwise `paid`.
  - The purchase command reads it: while complimentary and inside the allowance, it buys at ₹0; otherwise it uses the
    paid path (still gated off until the gateway).
  - This is not a top-up. Nothing moves in the wallet, and switching the company to paid later is one field.
- **One unit of money**: make the wallet hold **paisa** (charge the computed price), or keep credits and drop the paisa
  price. Today it charges 1 credit and records a ₹500-2000 price. **Decide this before paid mode.** Free mode does not
  depend on it, but the ledger does.
- **Guard rails in free mode**: a per-company daily cap. Show "Free during pilot" (with the list price struck through)
  on the card, in the cart and in My purchases.
- Web: the price chip reads from the entitlement, so the same storefront serves both modes.

### 4.4 After purchase: distribution to staff

Exists:

- the pool (`unassigned` view, `crm.leads.read_unassigned`);
- per-lead assign;
- bulk assign by `lead_ids` (Go only);
- handover by book or member;
- assignment history;
- the `lead_assigned` notification.

Missing:

- multi-select assign from the Unassigned view;
- assign at checkout;
- **distribution rules**: round-robin over a chosen set of reps, territory (pincode / district / state → rep or team),
  capacity caps (max open leads per rep), and a fallback to a manager;
- "first call due within X hours" SLA reminders on a new lead;
- reports on the pool's age.

---

## 5. Owner requirement B: employee performance, CRM reports and widgets, filters and sorting

### 5.1 What exists

- Targets: a monthly value target per member, product lines, achieved by sales basis, subtree roll-up, history, and a
  Home `team_performance` / `target` / `sales_target`.
- Home `follow_ups` (reminders due today), `next_visit` and the Today line.
- No per-rep activity metrics anywhere in Go. Call logs, reminders and assignment history are all queryable within
  CRM, but there is no aggregate read.

### 5.2 Target

**Rep scorecard** (per member, per team with roll-up, date range, compared with the previous period):

- **Activity**: calls logged (by outcome), connected rate, leads touched, new leads, first-response time (assigned →
  first call).
- **Follow-up discipline**: reminders done on time, late or missed (overdue at close); open overdue now; tasks
  completed on time.
- **Pipeline**: leads by stage, stage velocity (days in stage), conversions, conversion rate, lost (by reason).
- **Revenue**: quotations, orders, invoiced sales (exists as "achieved"), **collections** (receipts on the rep's
  customers), outstanding on the rep's book, against target.
- **Marketplace**: leads bought or received, converted, revenue from bought leads (ROI per tier or district).

**Leaderboards**: rank by sales, collections, conversions or calls, in the company or a team, this month; a Home
widget (top 5 plus "you are #n") and a Reports page.

**CRM reports**: each is a table with the shared report shell. Shell features:

- date range and compare period;
- group by rep, team, district, state, source, tier or business type;
- every column sortable;
- drill down to the filtered list;
- CSV / XLSX / PDF export;
- saved and scheduled views (P2).

The reports themselves:

- funnel (stage conversion);
- lead source and channel conversion and ROI;
- lost-reason analysis;
- lead aging (untouched for N days, pool age);
- follow-up compliance;
- calls by outcome and hour;
- customers without a reorder (mature-lead rule);
- territory coverage.

**Manager widgets**: team overdue follow-ups, the unassigned pool count and its oldest lead, hot leads not called in
48 h, leads per rep (load), the leaderboard, and pipeline value by stage.

**List filters and sorting everywhere in CRM**:

- Leads:
  - sort by created, last contacted, next follow-up, stage age, name or city;
  - filters for state, district, city, pincode, business type, medicine system, product ranges, dosage forms (Go has
    most), created date range, last contacted before, has an overdue follow-up, owner or team, and tag;
  - phone search;
  - saved views.
- The same for follow-ups (due range, type, owner, overdue) and for the marketplace (§4.2).

---

## 6. Gap table

Columns: **ID · Gap · Why · P · Size · Deps · Side · Partial piece to build on**

### 6.1 Marketplace (owner requirement A)

| ID     | Gap                                                                                                                                                                        | Why                                                                                        | P                               | Size | Deps                                                                                                   | Side                                 | Partial                                                          |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------- | ---- | ------------------------------------------------------------------------------------------------------ | ------------------------------------ | ---------------------------------------------------------------- |
| MKT-1  | Marketplace storefront UI: cards, facet filters, sort, PDP preview, Buy now, owned / sold-out states                                                                       | Main revenue line; zero UI today                                                           | P0                              | L    | MKT-2,3,4                                                                                              | web                                  | Go browse + purchase routes; `FilterBar`, `ListPane`, `AppFrame` |
| MKT-2  | Free (complimentary) purchase mode: entitlement per company, ₹0 purchase with list price recorded, no wallet move, daily cap                                               | The first company runs free; today Buy always fails (balance 0, CHECK > 0, 1-paisa floor)  | P0                              | M    | —                                                                                                      | Go+web                               | `PurchaseLeadHandler`, `lead_purchases`                          |
| MKT-3  | Browse DTO and query: tier, quoted price, slots left / buyers so far, exclusive flag, "already owned" (exclude or flag), sort parameter (fresh, price, slots, order value) | A buyer must see price and availability; today an owned lead is listed and Buy answers 409 | P0                              | M    | —                                                                                                      | Go                                   | `MarketplaceBrowse` SQL, `pricing.go`                            |
| MKT-4  | Mask `contact_name` before purchase (partial name), keep city and pincode prefix                                                                                           | Name + city + pincode is enough to bypass buying; privacy                                  | P0                              | S    | —                                                                                                      | Go                                   | H12 projection already omits other PII                           |
| MKT-5  | Supply console (operator): unverified queue, contact detail, log call, verify with tier / sale limit / price override / GST verified, reject, edit                         | LeadKart staff must add the leads; no UI, and verify cannot set anything                   | P0                              | L    | Go: `GET /{id}`, `GET /{id}/calls`, `PATCH`, verify body, GST-verified method                          | Go+web                               | 5 platform routes, operator area                                 |
| MKT-6  | My purchases: tenant purchase history endpoint + page (lead, date, price / "free", member, CRM link)                                                                       | Order history is basic e-commerce; audit of what was taken free                            | P0                              | M    | MKT-2                                                                                                  | Go+web                               | `idx_lp_tenant_purchased`                                        |
| MKT-7  | Multi-select assign from the Unassigned view + assign at checkout                                                                                                          | Bought leads land unassigned; one-by-one assign doesn't scale                              | P0                              | S    | —                                                                                                      | web (+Go optional field on purchase) | Go `bulk-assign` with `lead_ids`; handover selection UI          |
| MKT-8  | Duplicate guard on supply (mobile vs contacts and published leads) and on buy (warn "already in your CRM", don't create a second CRM lead)                                 | Paying for, or distributing, a lead you already have                                       | P0                              | M    | needs a phone lookup from platform into CRM: an event-fed hashed-phone projection (no cross-module tx) | Go                                   | `idx_uvc_mobile`, `idx_crm_leads_tenant_phone`                   |
| MKT-9  | Bulk upload of raw contacts for platform staff (preview → approve)                                                                                                         | Staff will add leads in volume                                                             | P1                              | M    | MKT-5, MKT-8                                                                                           | Go+web                               | `common/bulkimport`, imports wizard                              |
| MKT-10 | Cart / bulk buy with idempotency key and per-line results                                                                                                                  | Buying 20 leads by tapping 20 times is not e-commerce                                      | P1                              | M    | MKT-1                                                                                                  | Go+web                               | purchase command                                                 |
| MKT-11 | Wallet ledger (`lead_credit_entries`) + statement page + one money unit (paisa)                                                                                            | No statement possible today; credits and paisa mismatch                                    | P1                              | M    | owner decision on the unit                                                                             | Go+web                               | `leadcredit.Adjusted` events                                     |
| MKT-12 | Tier and pricing admin (edit `lead_tiers`, plan discount, per-lead price override)                                                                                         | Pricing is hard-coded seed rows + constant 0 package discount                              | P1                              | M    | —                                                                                                      | Go+web                               | `lead_tiers`, `pricing.go`                                       |
| MKT-13 | Unpublish / withdraw / re-verify a published lead (never delete)                                                                                                           | Bad or stale leads stay on sale forever                                                    | P1                              | S    | MKT-5                                                                                                  | Go+web                               | —                                                                |
| MKT-14 | Bad-lead claims: refund or replacement within a window, staff review queue                                                                                                 | Trust in a paid catalogue; conflicts with BRD §4.2 "no refunds" (owner decision)           | P1                              | M    | MKT-11                                                                                                 | Go+web                               | approvals pattern in orders                                      |
| MKT-15 | Saved searches + new-matching-lead alerts (in-app, daily digest)                                                                                                           | Repeat buying; main engagement loop                                                        | P1                              | M    | notifications category                                                                                 | Go+web                               | notifications module                                             |
| MKT-16 | Quality score and freshness badge per lead (completeness, GST / DL, verified age, ratings, claims)                                                                         | Ranking and pricing input; buyer trust                                                     | P1                              | M    | MKT-17                                                                                                 | Go                                   | —                                                                |
| MKT-17 | Buyer rating / feedback per purchased lead                                                                                                                                 | Quality loop to agents and pricing                                                         | P2                              | S    | MKT-6                                                                                                  | Go+web                               | —                                                                |
| MKT-18 | Recommendations ("like the leads you converted", territory fill)                                                                                                           | Conversion of the storefront                                                               | P2                              | M    | MKT-3                                                                                                  | Go                                   | CRM converted-lead facts via events                              |
| MKT-19 | Supply and marketplace analytics (verify rate, sell-through, revenue or free value by tier / district, claim rate, agent productivity)                                     | Running the revenue line                                                                   | P2                              | M    | MKT-2, MKT-11                                                                                          | Go+web                               | —                                                                |
| MKT-20 | Payment gateway, self-serve top-up, GST tax invoice for lead purchases (LeadKart as supplier)                                                                              | Paid mode                                                                                  | P1 (out of scope now per owner) | L    | MKT-11                                                                                                 | Go+web                               | —                                                                |
| MKT-21 | Browse performance: replace the per-row `count(*)` sub-select with a maintained `purchase_count`                                                                           | Correlated count per row on every page; degrades with catalogue size                       | P2                              | S    | —                                                                                                      | Go                                   | `MarketplaceBrowse`                                              |

### 6.2 CRM core

| ID     | Gap                                                                                                                                                                                           | Why                                                                                     | P   | Size                           | Deps                                                                       | Side                                                      | Partial                                                        |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | --- | ------------------------------ | -------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------- |
| CRM-1  | Lead / customer form and detail: GSTIN, address 1/2, DL numbers, contact person (Go PATCH has them) + email, PAN, notes (no Go write path)                                                    | Invoice and dispatch need them; the "address missing" gap is unfixable in UI            | P0  | S (web) + S (Go `Extra` patch) | —                                                                          | web+Go                                                    | `UpdateLeadRequest`, `SupplierFormSheet` GSTIN → state pattern |
| CRM-2  | Follow-ups app or view: my and team reminders, overdue / today / upcoming, mark done, reschedule, open lead                                                                                   | Reps' daily driver; Home "View all" dead-ends                                           | P0  | M                              | —                                                                          | web (+Go sort / filter on `GET /crm/reminders` if needed) | `GET /crm/reminders`, `ReminderDialog`, `reminderRow` VM       |
| CRM-3  | Click-to-call (`tel:`) and WhatsApp click-to-chat (prefilled template) on lead detail and rows; offer "log call" after                                                                        | Indian reps work by phone and WhatsApp                                                  | P0  | S                              | —                                                                          | web                                                       | `whatsappReminderLink` in payments (2nd use → shared piece)    |
| CRM-4  | Phone search in leads (and the follow-ups list)                                                                                                                                               | "Who is calling?" lookup; name-only search today                                        | P0  | S                              | —                                                                          | Go+web                                                    | `idx_crm_leads_tenant_phone`                                   |
| CRM-5  | Leads (prospects) importer: stage, temperature, owner, source / channel, notes, next follow-up                                                                                                | Company's existing lead sheets (known gap); customers import makes only converted leads | P0  | M                              | —                                                                          | Go+web                                                    | `crm/customers/bulk`, `NewImported`, workbook wizard           |
| CRM-6  | Lead list sort + full filter bar (district, state, pincode, business type, medicine system, product ranges, dosage forms, created range, last contacted, has overdue follow-up) + saved views | Owner: "all kinds of filters and sorting"                                               | P1  | M                              | `last_contacted_at` / `next_follow_up_at` columns kept by CRM's own events | Go+web                                                    | Go filters exist for most; `FilterBar`                         |
| CRM-7  | Bulk actions on the leads list: assign, temperature, reminder, export                                                                                                                         | Managers distribute and clean in bulk                                                   | P1  | M                              | CRM-8                                                                      | web (+Go bulk temperature)                                | `bulk-assign`, `BulkActionBar`                                 |
| CRM-8  | Export leads / customers / follow-ups (CSV, XLSX)                                                                                                                                             | Known no-export gap; owners want their data                                             | P1  | S                              | shared export piece (cross-area)                                           | Go or web                                                 | import result exports                                          |
| CRM-9  | Unified activity timeline + stage / temperature history read (calls, stage, temperature, assignment, reminders, quotes, orders, invoices, payments)                                           | One customer story; the new owner "sees complete lead history" (BRD §4.9)               | P1  | M                              | events from orders and payments                                            | Go+web                                                    | `PagedTimeline`, `LeadStageChanged` events                     |
| CRM-10 | Free notes on a lead (append-only, author, time)                                                                                                                                              | Context beyond call notes                                                               | P1  | S                              | —                                                                          | Go+web                                                    | `Extra.Notes` (single text, no write path)                     |
| CRM-11 | Attachments (DL copy, GST certificate, visiting card, shop photo)                                                                                                                             | KYC before the first Schedule H sale                                                    | P1  | L                              | object storage (none in Go)                                                | Go+web                                                    | `FileDropZone`                                                 |
| CRM-12 | Lost-reason catalogue (closed set + note) and reopen / win-back of a lost lead; undo a mistaken convert (guarded)                                                                             | Analytics need a closed set; lost is a dead end                                         | P1  | S                              | —                                                                          | Go+web                                                    | `Lose`, `ReasonConfirmDialog`                                  |
| CRM-13 | Duplicate detection (phone across all sources, GSTIN, name + pincode) and merge (the loser becomes merged-into, never deleted; history moves)                                                 | Purchased and imported duplicates already possible                                      | P1  | L                              | MKT-8                                                                      | Go+web                                                    | `leads_by_phone` query                                         |
| CRM-14 | Multiple contacts and phones per customer (owner, purchase in-charge, alternate number)                                                                                                       | Pharmacies have several people; one phone today                                         | P1  | M                              | —                                                                          | Go+web                                                    | `ContactPerson` text                                           |
| CRM-15 | Log call with callback window + outcome-driven next step (callback → reminder; not interested → offer Lost)                                                                                   | Go supports the window; web makes it two steps                                          | P1  | S                              | —                                                                          | web                                                       | `CallbackWindow`, CRM and Tasks subscribers                    |
| CRM-16 | Reminder-due and lead-converted notifications (declared, never emitted)                                                                                                                       | Reps miss follow-ups unless they open Home                                              | P1  | M                              | a due-scan job in CRM                                                      | Go                                                        | `CategoryReminder`, overdue scan in Tasks                      |
| CRM-17 | Tasks app (create, assign, start, complete, my / team, dashboard)                                                                                                                             | Go module fully built, unusable from web                                                | P1  | M                              | CRM-2 (decide one to-do surface)                                           | web                                                       | `tasks/ports/http.go` routes, dashboard                        |
| CRM-18 | Assignment rules: round-robin, territory (pincode / district / state → rep or team), caps, auto-assign on purchase, import and create                                                         | Distribution after purchase (owner A); fairness                                         | P1  | L                              | territory model                                                            | Go+web                                                    | `AssignInBatch`, bulk assign                                   |
| CRM-19 | Drug licence register per customer (type 20B/21B/20/21, number, expiry), expiry alerts, block or warn invoicing to an expired DL                                                              | Compliance for Schedule H / H1 sales; invoice buyer block                               | P1  | M                              | billing area (invoice buyer block)                                         | Go+web                                                    | `DrugLicenceNumbers` single text                               |
| CRM-20 | Lead channel taxonomy (IndiaMART, TradeIndia, JustDial, website, referral, exhibition, field, walk-in) + campaign tag                                                                         | Source ROI; today only purchased / manual / imported                                    | P1  | S                              | —                                                                          | Go+web                                                    | `Source`                                                       |
| CRM-21 | IndiaMART / TradeIndia lead pull integration (API key per company, de-dup, auto-assign)                                                                                                       | Likely the biggest inbound source for PCD companies (guess)                             | P1  | L                              | CRM-13, CRM-18, CRM-20                                                     | Go                                                        | —                                                              |
| CRM-22 | Tenant search over leads and customers in omni-search (name, phone, GSTIN)                                                                                                                    | Find a customer from anywhere                                                           | P1  | M                              | —                                                                          | Go+web                                                    | `/v1/search` (operator-only today)                             |
| CRM-23 | Manager "pool" and SLA: new lead not called within X hours → reminder or escalation                                                                                                           | Bought leads go cold                                                                    | P1  | S                              | CRM-16                                                                     | Go                                                        | mature-lead scan job pattern                                   |
| CRM-24 | WhatsApp Business API (templates, opt-in, delivery status, message log on the timeline)                                                                                                       | Scaled messaging                                                                        | P2  | L                              | consent (CRM-27)                                                           | Go+web                                                    | —                                                              |
| CRM-25 | SMS (DLT-registered templates) and email templates                                                                                                                                            | Reminders and offers; TRAI DLT compliance                                               | P2  | M                              | consent                                                                    | Go                                                        | `common/email`                                                 |
| CRM-26 | Campaigns / bulk messaging to a segment (saved filter), with opt-out and frequency caps                                                                                                       | Reorder drives, new launches                                                            | P2  | L                              | CRM-24/25, CRM-27                                                          | Go+web                                                    | —                                                              |
| CRM-27 | Consent and DND record per contact (purpose, source, time, opt-out)                                                                                                                           | DPDP Act purpose and consent; WhatsApp opt-in                                           | P2  | M                              | —                                                                          | Go                                                        | —                                                              |
| CRM-28 | Telephony integration (click-to-call bridge, auto call log with duration, recording link)                                                                                                     | Removes manual logging; QA of calls                                                     | P2  | L                              | provider choice                                                            | Go+web                                                    | `CallLog` (no duration / direction)                            |
| CRM-29 | Web-to-lead capture (company site form → lead, channel = website)                                                                                                                             | Inbound                                                                                 | P2  | M                              | CRM-20                                                                     | Go                                                        | `POST /crm/leads` rules                                        |
| CRM-30 | Field visits: planned visit / beat, geo check-in (PWA geolocation), visit log on the timeline                                                                                                 | Area managers visit distributors; partial fit for PCD                                   | P2  | M                              | —                                                                          | Go+web                                                    | `next_visit` widget (reminder-based)                           |
| CRM-31 | Configurable mature-lead threshold and reorder cadence per company                                                                                                                            | BRD §4.7 phase 2                                                                        | P2  | S                              | company settings                                                           | Go                                                        | mature-lead scan                                               |
| CRM-32 | Tags / custom fields on leads                                                                                                                                                                 | Company-specific segmentation                                                           | P2  | M                              | —                                                                          | Go+web                                                    | —                                                              |

### 6.3 Performance, reports, widgets (owner requirement B)

| ID     | Gap                                                                                                                                                                       | Why                                        | P   | Size | Deps                          | Side           | Partial                                               |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | --- | ---- | ----------------------------- | -------------- | ----------------------------------------------------- |
| RPT-1  | Rep activity read model in CRM (calls by outcome, leads touched, first-response time, follow-ups on time / late / missed, conversions, lost by reason) per member and day | Basis of every performance view            | P0  | M    | —                             | Go             | `call_logs`, `reminders`, `assignment_history` tables |
| RPT-2  | Rep scorecard page (member / team roll-up, date range, compare period, sortable columns, drill-down)                                                                      | Owner: employee performance tracking       | P0  | M    | RPT-1, RPT-6                  | web (+Go read) | targets board subtree roll-up, `StatCard`             |
| RPT-3  | Collections and outstanding per rep (receipts on the rep's customers)                                                                                                     | Pharma PCD reps are measured on collection | P1  | M    | finance area projections      | Go             | `target_reader_pg.achievedByMember`                   |
| RPT-4  | Leaderboard (Home widget + Reports page; sales, collections, conversions, calls)                                                                                          | Motivation; management view                | P1  | S    | RPT-1, RPT-3                  | Go+web         | `team_performance` widget                             |
| RPT-5  | Funnel and conversion report (stage conversion, velocity, by source / channel / tier / district)                                                                          | Pipeline health; marketplace ROI           | P1  | M    | CRM-9 (stage history), CRM-20 | Go+web         | stage events                                          |
| RPT-6  | Shared report shell (filters, group-by, sortable `DataTable`, totals, drill-down, CSV / XLSX / PDF export)                                                                | Every report needs it; reuse rule          | P1  | M    | export piece                  | web            | `DataTable`, Targets pages                            |
| RPT-7  | Lost-reason, lead-aging, follow-up-compliance and calls-by-hour reports                                                                                                   | Standard CRM reporting                     | P1  | M    | CRM-12, RPT-1                 | Go+web         | —                                                     |
| RPT-8  | Manager widgets: team overdue follow-ups, pool size and age, hot leads not called 48 h, load per rep, pipeline by stage                                                   | Owner: widgets                             | P1  | M    | RPT-1                         | Go+web         | Home widget registry                                  |
| RPT-9  | Activity targets (calls, visits, new customers, collections) beside value targets                                                                                         | Targets measure sales value only           | P1  | M    | RPT-1, RPT-3                  | Go+web         | `targetplan`                                          |
| RPT-10 | Marketplace ROI per company (bought → converted → revenue, by tier / district)                                                                                            | Shows customers the value of buying        | P1  | S    | MKT-6, RPT-5                  | Go+web         | `source_purchase_id` on the CRM lead                  |
| RPT-11 | Incentive / commission calculation on targets (slabs, % of collection)                                                                                                    | Common in PCD sales teams                  | P2  | M    | RPT-3                         | Go+web         | —                                                     |
| RPT-12 | Saved and scheduled reports (email PDF / XLSX)                                                                                                                            | Owners read on mail                        | P2  | M    | RPT-6, email                  | Go             | —                                                     |

### 6.4 Counts

- **P0 (15)**: MKT-1–8, CRM-1–5, RPT-1, RPT-2. The P0 quality problems Q1 and Q4 (§7) are fixed by CRM-1 and MKT-2.
  RPT-1/2 are P0 because the owner raised them; strictly, the first company could run its first days without them.
- **P1 (35)**: MKT-9–16, MKT-20, CRM-6–23, RPT-3–10.
- **P2 (15)**: MKT-17–19, MKT-21, CRM-24–32, RPT-11–12.

---

## 7. Quality problems in what exists (separate from missing features)

1. **Q1 — Dead end: customer gaps cannot be fixed.**
   - "Complete your data" links to `/leads?missing=address`, and the tray says the gap blocks dispatch.
   - `LeadFormSheet` has no address, GSTIN, DL-number or contact-person fields, and detail does not show them
     (`LeadFormSheet.svelte`, `LeadDetail.svelte facts()`). Go's PATCH accepts them.
   - P0, S. (Same fix as CRM-1.)
2. **Q2 — Home follow-ups "View all" opens the Leads list**, not the reminders it counts (`home/row-widgets.ts:198`;
   the comment admits it). (Fixed by CRM-2.)
3. **Q3 — Notification categories `reminder` and `lead_converted` are declared and never emitted.** A due reminder
   never notifies anyone.
4. **Q4 — Marketplace purchase is unusable for a normal tenant.**
   - The balance initialises to 0 and only a platform top-up raises it, so Buy always answers insufficient credits.
   - In the same purchase, 1 credit is charged while a ₹500-2000 `amount_paisa` is recorded: two currencies.
   - P0. (Fix with MKT-2 and MKT-11.)
5. **Q5 — Browse lists leads the caller already bought** (filtered only at purchase → 409) and **exposes
   `contact_name`** before purchase.
6. **Q6 — Verify publishes every lead as `standard` and can never set `gst_verified`.** A persisted column has no
   domain setter, so the GST-verified filter and badge are always false.
7. **Q7 — Duplicates.**
   - No duplicate check on `POST /platform/unverified-contacts`, although the mobile index exists.
   - A purchased lead whose phone the company already holds creates a second CRM lead: the unique index is partial,
     manual only.
8. **Q8 — Purchased leads arrive unassigned with no UI to distribute them in bulk.** Go supports `lead_ids` bulk
   assign; the Unassigned view assigns one at a time.
9. **Q9 — Lost is terminal with no reopen, and convert is irreversible.**
   - The detail says a lost lead "can still be reassigned", but it can never be worked again.
   - One mis-tap on the last stone plus Confirm converts permanently.
10. **Q10 — Profile `Extra` (email, PAN, notes) is read-only forever.** `ProfilePatch` has no fields for it, so an
    email captured on a purchased lead can never be corrected.
11. **Q11 — Two to-do systems for one callback (likely; confirm).** A call with a callback window makes both a CRM
    `callback` reminder (`crm/ports/subscribers/call_logged.go`) and a Tasks `callback_reminder` work item
    (`tasks/ports/subscribers/call_logged.go`). The web never sends a window, so neither fires from the UI today.
    Decide one surface before CRM-2 and CRM-17.
12. **Q12 — No wallet ledger table.** Credit adjustments live only in outbox events, so a statement or a dispute about
    a charge cannot be answered from a read model.
13. **Q13 — The marketplace browse query runs a correlated `count(*)` per row** against `lead_purchases`. It is fine
    at pilot size and will not be at catalogue scale (MKT-21).
14. **Q14 — Lead list "Activity" is calls only.** Stage, temperature and profile changes are not visible anywhere in
    the UI, although events exist and the audit trail is the outbox.
15. **Q15 — The leads list has no sort.** Always the server order. With reps holding hundreds of leads, "who do I call
    next" is unanswerable without the follow-ups view.
16. **Q16 — Omni-search is operator-only.** A company user cannot find a customer from the top bar.

Permissions and audit look right for what exists:

- `crm.leads.read / read_team / read_all / read_unassigned / manage / assign` and `crm.customers.import`;
- the platform routes are anchored to the platform tenant; purchase rejects operator scope;
- every write goes through the outbox, which is the audit log.

New surfaces will need new permissions: marketplace orders read, wallet read, entitlement manage (platform), reports
read (team / all scope per ADR 0075), and export.

---

## 8. In flight and out of scope

- **Apply credit** (bill-wise settlement): in flight. Not reported.
- **Payment gateway** for lead purchases: out of scope now per the owner (MKT-20 is recorded only for sequencing).
- Invoice print, sales-document PDFs and the GST invoice buyer block: billing area. CRM-19 (DL register) feeds the
  buyer block.
- Exports in general: a cross-area known gap. CRM-8 and RPT-6 fold into it.

## 9. Suggested order (P0)

1. **Get the pilot buying.**
   - MKT-2 free mode;
   - MKT-3 / MKT-4 browse DTO and masking;
   - MKT-5 supply console;
   - MKT-1 storefront;
   - MKT-6 My purchases;
   - MKT-7 bulk assign;
   - MKT-8 duplicate guard.
2. **Fix reps' daily loop.** CRM-1 / Q1 customer fields, CRM-2 follow-ups, CRM-3 call and WhatsApp, CRM-4 phone
   search.
3. **Bring in their existing leads.** CRM-5 prospects importer.
4. **Show the owner performance.** RPT-1 read model, then RPT-2 scorecard on the RPT-6 shell. Then the P1 leaderboard
   and widgets.

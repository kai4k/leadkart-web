# Wave 2 marketplace: Go Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Companies browse, buy (free under a staff-set allowance, paid path gated off) and receive verified leads through `/v1/marketplace/*` and `/v1/lead-wallet`; LeadKart staff source, verify, upload, approve and manage those leads through `/v1/platform/*`; CRM never holds a bought number twice and can route new leads by rules.

**Architecture:** The platform module gains a per-company `leadaccount` aggregate (paisa wallet + entitlement, replacing `leadcredit`) and turns a purchase into a saga between the lead (`platformlead`, which holds the sale limit) and the account: requested (slot held, purchase pending) → charged or declined (account) → confirmed (event to CRM) or failed (slot released). The lead row carries its listing facts (sale limit, prices, purchase count, listing state, search tokens, phone key) so browse sorts walk partial indexes. CRM publishes phones on its registration and phone-change events; platform keeps an HMAC-keyed projection for "Already in your CRM". CRM attaches a bought number to the lead that already holds it, and (P1) routes unassigned leads by per-company distribution rules.

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 (`go tool sqlc generate`) + pgx/v5, goose, Watermill outbox (ADR 0067), testify + go-cmp, testcontainers (`//go:build integration`, pgtest).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w2-marketplace-design.md` (every "Call made" there is settled; cite it by number as "design call N").

**Repo:** `leadkart-go` (a clone under `D:/tmp/`, branch `feat/w2-marketplace-go` off `main`). Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md`, `docs/doctrine/tdl_canon.md`, ADRs 0059, 0065, 0074, 0075, 0076, 0080, 0082, 0083, 0086, 0087 first; invoke tdl-discipline before touching `domain/ app/ ports/ adapters/`.

**Order and lanes:** every task belongs to exactly one lane; within a lane, tasks run in the order listed.

| Lane                     | Tasks, in order                                                          | Waits for                                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| **Head** (one agent)     | 1 → 2                                                                    | nothing; merge Go 1–2 and web Task 1 as a pair (web main's impersonation live spec and permission tests read these names) |
| **Platform** (one agent) | 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → 12b → 13p → 14 → 15 → 16 → 18 → 19 | Head merged. 12b waits for 12a; 13p waits for 13c; 14 waits for 13c (both edit CRM ingest); 19 waits for wave 1.15        |
| **CRM** (one agent)      | 12a → 13c → 17                                                           | Head merged; 13c waits for 12a (same lane); 17 waits for 14 (the registration item's `assignee`, N18)                     |
| **Tail**                 | 20                                                                       | both lanes merged                                                                                                         |

12a / 12b and 13c / 13p are the CRM and platform halves of Tasks 12 and 13. `cmd/api/wire_*.go`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, `internal/architecture/testdata/released_events.txt` and `internal/architecture/db_schema_arch_test.go` are touched by both lanes: rebase before each, never resolve a golden-file conflict by hand (re-record).

**Depends on other slices:** wave 1.15 (shared Go exporter, `*.export` permission convention) for Task 19 only; w3 lists plan 1 (`internal/common/listquery` `ListSpec`/`ParseSort`/`Multi`, cursor v2 `pagination.DecodeFor`, `httpanswer.ListQueryProblem`, `pgtest.SortGate`; its Tasks 2–5) for every list task here (4, 7, 8, 9, 11, 15): if it has not merged when Task 4 starts, Task 4 builds those pieces to that plan's contract (its names, files, codes) and w3 rebases onto them (cross-slice ruling X1). Nothing else in waves 1 or 3 blocks Tasks 1–18.

> **Owner amendment (2026-12-18), supersedes every mention below of `in_crm`, `hide_in_crm`, `lead_in_crm` and `confirm_in_crm`:** no hint before buying that the buyer already holds a number (design call 15). Browse and the lead detail carry no `in_crm`; there is no `hide_in_crm` filter; checkout and purchase take no `confirm_in_crm` and never refuse `lead_in_crm`; a bought number the company holds attaches to that CRM lead, which keeps its owner. Verify and approval refusals are per-field codes of 422 `validation_failed` (ruling R31).

## Global Constraints

- Modules cooperate only by events (outbox, typed cqrs handlers, idempotency markers `arch-test:idempotency-via-*`); no cross-schema read or write; ONE aggregate under ONE lock per transaction, even inside platform (owner 2026-12-15). A step that can refuse is a saga with a visible state (`pending → confirmed | failed`).
- Every write is audited at the edge (ADR 0087): every new write route is in `api/openapi.yaml` (`TestArch_RouteHasSpecOperation`, `TestWriteAudit_EveryWriteRouteIsAudited`). Exports (Task 19) write their own audit row (D12).
- Never delete a business record: contacts reject, leads unlist, purchases fail (kept), ledger entries append (SELECT + INSERT only, pinned in `pg.TablePrivilegeExceptions`). Pre-launch: `lead_credits` is dropped with no backfill; dev databases are recreated.
- Writes answer per ADR 0074 through `httpanswer.Answer` with one `readXDto` loader per resource; creates answer 201 with the resource (or `{id}` without read); envelopes (checkout, bulk upload, batch approve) are listed in ADR 0074 §4 in the same commit. `X-Command-Id` replays are the middleware's; every write route gets an e2e replay test.
- RFC 9457 errors with the typed codes this plan names, exactly; a field refusal carries `errors[field] = [code]`. A record the caller may not see answers 404 before any 409/422 (ADR 0075 opacity).
- Events: ADR 0082 (an existing topic only gains `omitzero` fields; a breaking change is a new topic and the old topic + golden lines deleted in the same commit with one line in ADR 0082); ADR 0083 one event per fact. Record with `LK_RECORD_EVENTS=1 go test -run '^TestArch_ReleasedEventSchemasAreStable$' ./internal/architecture`; never hand-edit `released_events.txt`.
- Money is integer paisa (`int64`), never float; dates on the wire `YYYY-MM-DD`; the daily cap counts IST business days (`expiry.BusinessDay(now, 330)`).
- Plan-gate canon for every new list/read statement: planned under `pgtest.ShippedStatement(...).Plan` AND `.GenericPlan` beside `pgtest.SeedTail` (realistic tail: 5 companies; 5,000 platform leads with 30% sold out and 10% unlisted; 20,000 contacts across states; 3,000 purchases), `sharedPG.GiveBack`, the gate runs `sharedPG.Analyze` on its own tables; exact index sets (`pgtest.IndexNames`), no Seq Scan or Sort over multi-page sets, `pgtest.RequireSeekWalk` for keyset walks, `pgtest.UniqueKeysWith(...).RequireProbes` for key reads. No hints, `enable_*` or statistics-only fixes. Fixtures build only reachable states (through repositories or the shipped statements).
- Lists follow the w3 list contract (design call 5, cross-slice ruling X1): each list declares a `listquery.ListSpec` (offered sorts, filters) in its module's `ports/listspecs.go` and is returned from that module's `ListSpecs()` (`platformports.ListSpecs()` for every list here, keys `platform.<list>` in snake_case; no package-level spec variable, no spec literal elsewhere: w3 plan 1's arch scan and registry refuse both); every operation with a `sort` parameter carries `x-list-key` (refused without it); page-state keys (member ids a saved view stores) are snake_case and each is one of the spec's own `Filters`; `sort=key:dir` parsed by `ParseSort` (`""` → default; unknown → 400 `invalid_sort` listing the offered values); multi-value filters are **repeated params** through `listquery.Multi` (≤ 25 values, `too_many_values`; invalid value `invalid_filter`); cursors are `pagination.Cursor` v2 (`Encode` / `DecodeFor(raw, sortKey, kind)`), so a cursor of another sort or version is 400 `invalid_cursor`; errors answer through `httpanswer.ListQueryProblem`; plan gates through `pgtest.SortGate`; each list's offered sorts equal its OpenAPI `sort` enum (w3's spec-check test). No module-local cursor.
- **Migration versions are assigned at merge time, monotonic on `main` (program-wide).** The `20261217200NNN` names in this plan are working names only. A lane that rebases renumbers its unmerged migrations above the newest version on `main` (rename the file; goose reads the version from the name), so a kept dev database never meets an out-of-order version. Dev databases may still be recreated pre-launch. sqlc: `go tool sqlc generate`; `task sqlc:check` clean.
- Every new table: FORCE RLS and an entry in `internal/architecture/db_schema_arch_test.go` (exemptions keep their reasons); the stale `platform.lead_credits` entries go in Task 3. Never widen an exemption to get green.
- New event topics name their timestamp `occurred_at_utc` (the released catalogue's convention); fields beyond it as written per task.
- Gates per task (verify-green): `gofmt -l` empty, `go build ./...`, `go build -tags=integration ./...`, `go vet ./...`, `task test:arch`, `task test:int:compile`, `task lint`, `task sqlc:check`, targeted `go test` (unit) and targeted integration (`-tags=integration -run`), one full integration run per task that changes SQL.
- Commits: Conventional Commits, `git add <paths>` only, message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; verify-green before every commit; never `--no-verify`, amend or push.

## Review Focus

1. **Two companies buy the last slot at once.** Both requests lock the lead row in turn; the second is refused `lead_sold_out` at request time (the first holds the slot while pending). Test: Task 6 `TestRequestPurchase_ConcurrentLastSlotQueues` (integration, `pgtest.RequireQueued`).
2. **The allowance runs out between the read-check and the charge.** The account declines with `allowance_exhausted`; the lead releases the slot; the purchase is `failed`; no CRM lead appears. Test: Task 6 `TestPurchaseSaga_DeclineReleasesTheSlot`.
3. **An event is delivered twice** (requested, charged, declined, purchased). The account writes one entry per `(purchase_id, kind)`; the lead confirms once; CRM ingests once. Tests: Task 6 `TestChargeAccount_ReplayIsANoOp`, `TestConfirmPurchase_ReplayIsANoOp`; Task 13 `TestIngest_AttachReplayIsANoOp`.
4. **A bought number the company already holds.** Without `confirm_in_crm` the request is `409 lead_in_crm`; with it, CRM attaches the purchase to the oldest holder and platform links the purchase to that lead. Tests: Task 12 `TestRequestPurchase_InCrmNeedsConfirmation`; Task 13 `TestIngest_AttachesToTheLeadHoldingThePhone`.
5. **Browse never leaks.** Masked name and pincode only; email, mobile, GSTIN, PAN, street never selected; an unlisted or sold-out lead is invisible to a company that does not own it (RLS). Test: Task 7 `TestBrowse_ProjectionHoldsNoPII`, `TestRLS_UnlistedLeadInvisibleToNonOwner`.
6. **A tampered or cross-sort cursor** is 400 `invalid_cursor`, never a 500 or a wrong page. Test: Task 7 `TestBrowse_CursorOfAnotherSortIsInvalid`.
7. **Verify never writes two aggregates.** Verify, batch verify and re-verify write the contact (with its calls) and publish or re-verify the lead by event (design call 27). Tests: Task 10 `TestVerify_WritesOnlyTheContact`, `TestPublishLead_ReplayIsANoOp`; Task 15 `TestReverify_LeadMovesByEvent`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                                 | Responsibility                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `internal/identity/domain/permission/{permission.go,implication.go}`, `internal/identity/domain/authority/policy.go`, `internal/identity/app/seed/role_catalog.go`, `internal/identity/ports/authn/{session_policy.go,impersonation_refusal_test.go}`, `internal/architecture/session_policy_arch_test.go` (modify)                  | Permission names, grants, impersonation lists (each list is restated in the two tests) |
| `internal/architecture/db_schema_arch_test.go` (modify)                                                                                                                                                                                                                                                                              | Exemptions and FORCE RLS for the new tables                                            |
| `internal/platform/domain/leadaccount/{leadaccount.go,entitlement.go,events.go,repository.go}` + `leadaccounttest/fake_repository.go` (create); `domain/leadcredit/` (delete)                                                                                                                                                        | The company's account: wallet in paisa + entitlement                                   |
| `internal/platform/domain/platformlead/{platformlead.go,listing.go,purchase.go,pricing.go,mask.go,repository.go}` (modify/create)                                                                                                                                                                                                    | Listing facts, purchase states, masking                                                |
| `internal/platform/domain/unverifiedcontact/{unverifiedcontact.go,edit.go,dnc.go}` (modify/create); `domain/contactupload/` (create)                                                                                                                                                                                                 | Edit, DNC, upload                                                                      |
| `internal/platform/app/command/*.go`, `app/query/*.go`, `app/app.go` (create/modify)                                                                                                                                                                                                                                                 | Handlers                                                                               |
| `internal/platform/adapters/{lead_account_repository_pg.go,platform_lead_repository_pg.go,browse_reader_pg.go,purchase_reader_pg.go,contact_upload_repository_pg.go,phone_keyer.go,tenant_lead_phone_repository_pg.go}`, `adapters/lead_tier_reader_pg.go` (extend, never duplicate), `adapters/sql/*.sql`, regenerate `adapters/db` | Persistence                                                                            |
| `internal/platform/ports/purchase_prechecks.go` (create)                                                                                                                                                                                                                                                                             | The one pre-check path shared by single buy and checkout                               |
| `internal/platform/integrationevents/*.go`                                                                                                                                                                                                                                                                                           | New and retired topics                                                                 |
| `internal/platform/ports/{http.go,marketplace_http.go,wallet_http.go,supply_http.go,catalogue_http.go,entitlement_http.go,upload_http.go,dto.go,errcodes.go,listspecs.go}`, `ports/subscribers/*.go`                                                                                                                                 | Routes, DTOs, subscribers                                                              |
| `internal/crm/{domain/crmlead,integrationevents,app/command,ports/subscribers,adapters}` (modify); `internal/crm/domain/distribution/` (create)                                                                                                                                                                                      | Phone events, attach, assign on ingest, distribution rules                             |
| `internal/notifications/{domain/notification/category.go,ports/subscribers/marketplace_alerts.go,app/command}`                                                                                                                                                                                                                       | Allowance alerts                                                                       |
| `cmd/api/{wire_platform.go,wire_crm.go,wire_notifications.go,main.go}`                                                                                                                                                                                                                                                               | Wiring                                                                                 |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, `docs/MODULES.md`, `docs/adr/00NN-lead-marketplace-saga-account-entitlement.md`, `docs/adr/0065-*.md`, `docs/adr/0074-*.md` §4, `docs/adr/0082-*.md`                                                                                                                                  | Contract and records                                                                   |
| `migrations/202612172000NN_*.sql`                                                                                                                                                                                                                                                                                                    | Schema                                                                                 |
| Tests beside each file; `cmd/api/marketplace_e2e_test.go`, `cmd/api/supply_e2e_test.go`, `cmd/api/distribution_e2e_test.go`; `internal/platform/adapters/*_explain_integration_test.go`                                                                                                                                              | Tests                                                                                  |

---

### Task 1: Permission names follow the routes

**Files:**

- Modify: `internal/identity/domain/permission/permission.go` (struct `platformMarketplacePermissions`/`platformLeadCreditsPermissions` → `marketplacePermissions{Leads{Browse,Purchase}, Purchases{Read}, Wallet{Read}}`; `PlatformLeadEntitlements{Manage}`, `PlatformMarketplaceCatalogue{Manage}`; `Crm.DistributionRules{Manage}`; `allNames()`), `implication.go` (`platformReserved`: drop `PlatformLeadCredits.Topup`, add the two new platform names), `internal/identity/domain/authority/policy.go` (`adminMustHold`: `Marketplace.Leads.Purchase`, `Marketplace.Wallet.Read`), `internal/identity/app/seed/role_catalog.go` (Senior Manager and Sales Manager gain browse, purchases read, wallet read), every Go reference (`git grep -n 'PlatformMarketplace\|PlatformLeadCredits'`)
- Test: `internal/identity/domain/permission/permission_test.go`, `implication_test.go`, `internal/identity/app/seed/role_catalog_test.go`, `internal/identity/domain/authority/policy_test.go`

**Interfaces:**

- Produces the names (exact): `marketplace.leads.browse`, `marketplace.leads.purchase`, `marketplace.purchases.read`, `marketplace.wallet.read`, `platform.lead_entitlements.manage`, `platform.marketplace_catalogue.manage`, `crm.distribution_rules.manage`; removes `platform.marketplace.browse`, `platform.marketplace.purchase`, `platform.lead_credits.read`. `platform.lead_credits.topup` stays until Task 3 deletes it with its route, handler and tests (preflight S2).
- The routes that still live under `/platform` until Task 2 are re-gated on the new names in this task (browse, purchase, balance), so the branch builds and serves at every commit.
- Go accessors: `p.Marketplace.Leads.Browse`, `p.Marketplace.Leads.Purchase`, `p.Marketplace.Purchases.Read`, `p.Marketplace.Wallet.Read`, `p.PlatformLeadEntitlements.Manage`, `p.PlatformMarketplaceCatalogue.Manage`, `p.Crm.DistributionRules.Manage`.

- [ ] **Step 1: Write the failing tests**: `TestCatalogue_MarketplaceNames` (each new name `IsKnown`, each of the three removed names not); `TestPlatformReserved_EntitlementsAndCatalogue` (`IsPlatformReserved` true for both platform names, false for the four `marketplace.*`); `TestImpliedByTenantAdmin_MarketplaceNames` (true for the four, false for the platform two); `TestDefaultRoleCatalog_ManagersBrowseAndRead` (Senior Manager, Sales Manager hold browse, purchases read, wallet read and not purchase); `TestAdminMustHold_PurchaseAndWallet`.
- [ ] **Step 2: Run** `go test ./internal/identity/...` → FAIL (unknown names).
- [ ] **Step 3: Implement**; the old migration `20261119000001` keeps its strings (it touches no row on a fresh database); `internal/common/pg/identity_role_tiers_migration_integration_test.go` asserts the migration's own literals and stays unchanged.
- [ ] **Step 4: Run** unit + `task test:arch` + `go test -tags=integration -run 'RoleTiers|Permission' ./internal/...` → PASS.
- [ ] **Step 5: Commit** `feat(identity): marketplace permissions are tenant-plane names; entitlement, catalogue and distribution permissions`.

### Task 2: Route move (2.1, D5)

**Files:**

- Modify: `internal/platform/ports/http.go` (split: `AddRoutes` keeps the platform group; new `marketplace_http.go` `AddMarketplaceRoutes`, `wallet_http.go` `AddWalletRoutes`), `ports/route_registration_test.go`, `ports/route_spec_test.go`, `ports/http_test.go`; `internal/identity/ports/authn/session_policy.go` (delete `impersonationOpenPlatformReads` and `ImpersonationOpenPlatformReads()`; `impersonationRefusedRoutes` gains `POST /api/v1/marketplace/purchases` only: the checkout entry lands with its route in Task 16, preflight B4), `internal/identity/ports/authn/impersonation_refusal_test.go` and `internal/architecture/session_policy_arch_test.go` (both restate the lists: drop `impersonationOpenPlatformReads` and its loop, add the purchase route to `impersonationRefusedOutsideThePlatformPlane`), one line in the impersonation ADR those tests name (ADR 0069: "the marketplace reads left `/platform`; no platform path is open to an impersonation token"); `cmd/api/main.go` (register the new groups); `api/openapi.yaml`; `docs/BFF_API_CHANGES.md` (new section "Marketplace routes moved (D5)")
- Test: `cmd/api/marketplace_e2e_test.go` (create), `cmd/api/platform_e2e_test.go` (move the browse/purchase steps), `internal/identity/ports/authn/session_policy_test.go`

**Interfaces:**

- `GET /api/v1/marketplace/leads` (browse, unchanged body until Task 7) gated `RequirePermission(Marketplace.Leads.Browse)`; no marker (tenant plane honours X-Tenant-Id read).
- `POST /api/v1/marketplace/purchases` body `{"lead_id": uuid}` gated `RequirePermission(Marketplace.Leads.Purchase)` + `authn.RejectTenantScope`; answers as today until Task 6.
- `GET /api/v1/lead-wallet` gated `RequirePermission(Marketplace.Wallet.Read)`; answers `{balance: <credits>}` until Task 3.
- Removed: `GET /api/v1/platform/marketplace/leads`, `POST /api/v1/platform/marketplace/leads/{id}/purchase`, `GET /api/v1/platform/lead-credits/balance`.

- [ ] **Step 1: Write the failing tests**: `TestRoutes_MarketplaceUnderTenantPlane` (registered patterns exact; the three old patterns absent); `TestE2E_Marketplace_BrowseAsTenant`, `TestE2E_Marketplace_PurchaseRefusesOperatorScope` (403 `tenant_scope_not_supported`), `TestE2E_Marketplace_PurchaseRefusedWhileImpersonating` (403 `impersonation_not_allowed`), `TestE2E_Marketplace_BrowseUnderOperatorScopeIsARead`; `TestSessionPolicy_NoOpenPlatformReads` (every `/api/v1/platform/` route refused to an impersonation token).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** unit, arch, `go test -tags=integration -run 'E2E_Marketplace|E2E_Platform' ./cmd/api` → PASS.
- [ ] **Step 5: Commit** `feat(platform)!: company marketplace and wallet routes leave /platform (D5)`.

### Task 3: The lead account: wallet in paisa and entitlement, one aggregate (D1, 2.2)

**Files:**

- Create: `internal/platform/domain/leadaccount/{leadaccount.go,entitlement.go,events.go,repository.go}`, `leadaccounttest/fake_repository.go`; `migrations/20261217200001_platform_lead_accounts.sql`; `adapters/sql/lead_accounts.sql`, `adapters/lead_account_repository_pg.go`
- Create: `app/query/lead_account.go` (`GetLeadAccountHandler` → `LeadAccountView{Mode, AllowanceTotal, AllowanceUsed, EndsOn, DailyCap, UsedToday /*for today IST*/, BalancePaisa, CompanyName, CompanySlug}` + `func (v LeadAccountView) Block(today time.Time) string` returning `""` or one of `allowance_exhausted | daily_cap_reached | entitlement_ended | paid_mode_unavailable`): the one account read Tasks 4, 6, 7, 8 and 16 reuse (preflight S7)
- Modify: `app/command/initialise_lead_credits.go` → `initialise_lead_account.go` (`InitialiseLeadAccountHandler`, takes the company name = `TenantRegisteredV1.DisplayName` and slug = `TenantRegisteredV1.Slug`), `ports/subscribers/tenant_registered.go`, new `ports/subscribers/tenant_profile_updated.go` (`RenameLeadAccountHandler` from `NewDisplayName`; slugs never change), `integrationevents/` (delete `lead_credit.go`; create `lead_account.go` with `LeadEntitlementSetV1`), `internal/architecture/testdata/released_events.txt`, ADR 0082 (one line: `platform.lead_credit_adjusted.v1` deleted, its fact retired with top-ups), `pg/privileges.go` (pin `platform.lead_account_entries` SELECT, INSERT), `internal/architecture/db_schema_arch_test.go` (drop the `lead_credits` entries; add the two new tables), `internal/identity/domain/permission/{permission.go,implication.go}` (remove `platform.lead_credits.topup`, preflight S2)
- Delete: `domain/leadcredit/`, `app/command/topup_lead_credits*.go`, `app/query/get_lead_credit_balance*.go`, `adapters/lead_credit_repository_pg*.go`, `adapters/sql/lead_credits.sql`, the top-up route and DTOs, `tests` referencing the top-up name
- Test: `domain/leadaccount/leadaccount_test.go`, `entitlement_test.go`; `adapters/lead_account_repository_pg_integration_test.go`; `internal/common/pg/platform_lead_accounts_migration_integration_test.go`

**Interfaces:**

- `type PricingMode string` (`ModePaid = "paid"`, `ModeComplimentary = "complimentary"`).
- `type Entitlement struct{ Mode PricingMode; AllowanceTotal *int; EndsOn *time.Time /*date*/; DailyCap *int }` with `func NewEntitlement(mode PricingMode, allowance *int, endsOn *time.Time, dailyCap *int, today time.Time) (Entitlement, error)` (allowance ≥ 1 when set; ends on ≥ today; cap ≥ 1; paid mode carries none of the three).
- `type LeadAccount` (tenant id, company name, company slug, balance paisa, entitlement, allowance used, used-on day + used today, version); `func NewForTenant(tenantID TenantID, companyName, companySlug string, now time.Time) (*LeadAccount, error)` (paid mode, zero balance); `func (a *LeadAccount) SetEntitlement(e Entitlement, byPerson string, reason string, now time.Time) error` (records `EntitlementSet`); `func (a *LeadAccount) Charge(purchaseID string, listPricePaisa int64, now time.Time) (Charge, error)` → complimentary: within allowance, cap and end date, `Charge{Mode: complimentary, AmountPaisa: 0, ListPricePaisa: list}` and an entry `complimentary_use`; paid: `ErrPaidModeUnavailable` (the gateway seam: `type WalletFunder interface{}` named in a comment only, no implementation); refusals `ErrAllowanceExhausted`, `ErrDailyCapReached`, `ErrEntitlementEnded`; `func (a *LeadAccount) Rename(name string)`; `PullEntries() []Entry`, `PullEvents() []Event`.
- `Repository`: `Add`, `UpdateByTenant(ctx, TenantID, func(*LeadAccount) (bool, error)) error`, `GetByTenant`; entries drained into `lead_account_entries` in the same transaction; unique `(purchase_id, kind)` → the adapter answers `ErrEntryExists` (the handler treats it as a replay).
- Table shapes: design "Data model". RLS: SELECT `tenant_id = app.current_tenant() OR app.is_platform()`; writes platform only.
- Entry kinds: `complimentary_use`, `charge` (CHECK on exactly these two; the gateway task adds its kind when it exists, preflight N6).
- Event `platform.lead_entitlement_set.v1` `{tenant_id, mode, allowance_total?, ends_on?, daily_cap?, set_by_person_id, reason, occurred_at_utc}` (tenant-scoped; optional fields `omitzero`).

- [ ] **Step 1: Write the failing tests**: `TestNewEntitlement_Rules` (table: allowance 0, ends yesterday, cap 0, paid with allowance → ErrInvalid); `TestCharge_ComplimentaryWithinAllowance` (amount 0, list price kept, used 1, entry kind `complimentary_use`); `TestCharge_AllowanceExhausted`, `TestCharge_DailyCapCountsIstBusinessDay` (two charges 23:30 and 00:10 IST count on two days), `TestCharge_EndsOnIsInclusive`, `TestCharge_Unlimited`, `TestCharge_PaidModeUnavailable`; adapter `TestLeadAccountRepository_EntryPerPurchaseOnce`, `TestLeadAccountRepository_TenantReadsOwnRowOnly` (RLS); migration `TestMigration_LeadAccountEntriesAreAppendOnly` (UPDATE/DELETE refused); subscribers `TestInitialiseLeadAccount_NameAndSlugFromRegistration`, `TestRenameLeadAccount_UsesNewDisplayName`; query `TestLeadAccountView_Block` (table: each code, none, unlimited, IST day roll).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement**; `go tool sqlc generate`; record events. **Step 4: Run** unit, arch, integration for the new files, `TestArch_ReleasedEventSchemasAreStable`, `TestArch_EveryEventTopicIsPinned` → PASS.
- [ ] **Step 5: Commit** `feat(platform)!: the lead account holds paisa and the entitlement; credits and top-ups retired (D1)`.

### Task 4: Entitlement admin (2.2)

**Files:**

- Create: `internal/platform/app/command/set_entitlement.go`, `app/query/entitlements.go` (`ListEntitlementsHandler`, `GetEntitlementHandler`), `ports/entitlement_http.go`, `adapters/sql/lead_accounts.sql` (`ListLeadAccountsPage`, by sort), `adapters/lead_account_reader_pg.go`, `adapters/lead_account_reader_explain_integration_test.go`; migration `20261217200002_platform_lead_accounts_indexes.sql`
- Modify: `app/app.go`, `cmd/api/wire_platform.go`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`
- Test: `app/command/set_entitlement_test.go`, `ports/entitlement_http_test.go`, `cmd/api/marketplace_e2e_test.go`

**Interfaces:**

- `GET /api/v1/platform/lead-entitlements?mode=&ended=&q=&sort=allowance_used:desc|ends_on:asc|company_name:asc&cursor=&page_size=` gated `RequirePlatformGate(PlatformLeadEntitlements.Manage)` → page of `EntitlementDto{tenant_id, company_name, slug, mode, allowance_total|null, allowance_used, allowance_left|null, ends_on|null, daily_cap|null, used_today, set_at, set_by_person_id}`.
- `GET /api/v1/platform/lead-entitlements/{tenantId}` and `PUT …/{tenantId}` body `{mode, allowance_total|null, ends_on|null, daily_cap|null, reason}` (reason 1–500) gated the same + `authn.TenantScopeMatchesPath("tenantId")`; PUT answers 200 `EntitlementDto` (ADR 0074 via `readEntitlementDto`). Refusals: `invalid_entitlement` 422 with `errors[allowance_total|ends_on|daily_cap|mode]`, `reason_required` 422, `tenant_not_found` 404.
- Indexes: `(company_name, tenant_id)`, `(allowance_used DESC, tenant_id)`, `(ends_on, tenant_id) WHERE ends_on IS NOT NULL`.

- [ ] **Step 1: Write the failing tests**: `TestSetEntitlement_RecordsWhoAndWhy`; `TestEntitlementRoutes_TenantClaimRefused` (403 without the platform anchor); `TestE2E_Entitlement_SetInsideScopeOnly` (no scope → 400 `tenant_scope_reason_required`; inside the scope → 200 equal to the GET); `TestE2E_Entitlement_ReplayWritesOnce`; plan gate `TestListLeadAccountsPage_UsesItsSortIndex` (each sort, custom + generic).
- [ ] **Step 2–4:** fail, implement, pass (unit, arch, targeted integration).
- [ ] **Step 5: Commit** `feat(platform): staff set a company's free allowance inside its scope (2.2)`.

### Task 5: The lead carries its listing facts

**Files:**

- Create: `migrations/20261217200003_platform_lead_listing.sql`; `domain/platformlead/listing.go`, `mask.go`, `purchase.go` (purchase states), `adapters/phone_keyer.go` (`NewPhoneKeyer(secret []byte) PhoneKeyer`, HMAC-SHA-256 under `HMAC(secret, "platform-lead-phone/v1")`)
- Modify: `domain/platformlead/platformlead.go`, `pricing.go`, `repository.go`; `adapters/platform_lead_repository_pg.go`, `adapters/sql/platform_leads.sql`, `adapters/sql/lead_purchases.sql`; `app/command/verify_unverified_contact.go` (snapshot tier limit and price at publish; Task 10 then splits it by event); `integrationevents/platform_lead.go` (`LeadListingChangedV1` topic `platform.lead_listing_changed.v1` `{platform_lead_id, what, by_membership_id?, reason?, occurred_at_utc}` and its outbox mapping, defined here with the domain event so every later unlist or edit is published; Task 15 only adds `what` values, preflight S21), `internal/architecture/testdata/released_events.txt`; `cmd/api/wire_platform.go` (keyer from `pseudonymSecret(cfg)` in `cmd/api/wire_host.go`)
- Test: `domain/platformlead/{listing_test.go,mask_test.go,platformlead_test.go,pricing_test.go}`, `adapters/platform_lead_repository_pg_integration_test.go`, `internal/common/pg/platform_lead_listing_migration_integration_test.go`

**Interfaces:**

- Columns per design "Data model" (`platform_leads`, `lead_purchases`); `uq_pl_source_contact ON platform_leads (source_contact_id)` (a contact publishes once; the publish subscriber of Task 10 relies on it). `lead_purchases.amount_paisa CHECK (amount_paisa >= 0)`; `UNIQUE(lead_id, tenant_id)` replaced by `uq_lp_lead_tenant_live ON (lead_id, tenant_id) WHERE state <> 'failed'`; RLS `pl_select` rewritten: `app.is_platform() OR (listing_state = 'listed' AND purchase_count < sale_limit) OR EXISTS (own purchase row with state <> 'failed')`.
- `type ListingState string` (`listed`, `unlisted`); `type VerifiedVia string` (`call`, `batch`).
- `NewFromUnverifiedContact(id, sourceContactID, form, verifiedBy, publish Publish, now)` where `type Publish struct{ Tier Tier; SaleLimit int; BasePricePaisa int64; PriceOverridePaisa *int64; GstVerified bool; VerifiedVia VerifiedVia; Consent *Consent; PublicNote string }`, `type Consent struct{ AskedBy unverifiedcontact.MembershipID; At time.Time }`.
- Methods: `SetGstVerified(bool, now)`, `ChangeTier(tier, saleLimit int, basePricePaisa int64, now)` (refuses a limit below `PurchaseCount()`: `ErrLimitBelowBuyers`), `SetPriceOverride(*int64, now)`, `SetPublicNote(string, now)`, `Unlist(reason, now)`, `Relist(now)`, `Reverify(consent Consent, now)`; each records `ListingChangedEvent{What string}`.
- `CurrentPricePaisa()` = `ComputePurchasePricePaisa(base-or-override, PurchaseCount(), 0)`; `ComputePurchasePricePaisa` loses the 1-paisa floor (a zero base prices 0; free mode never reads it as the charge).
- `func MaskName(name string) string`, `func MaskPincode(pin string) string` (design call 9; table-driven).
- `order_value_rank`: Below5000 1, Upto25000 2, Upto50000 3, Above50000 4. `search_tokens`: lower-cased city, district, state and each product range, de-duplicated.
- `PhoneKeyer interface{ Key(e164 string) []byte }` in `app/command/deps.go`; the lead repository writes `phone_key` on `Add`.

- [ ] **Step 1: Write the failing tests**: `TestMaskName` (table: "Ramesh Medical Stores" → "R*** Medical Stores", "Shree Ganesh Pharma" → "S*** G*** Pharma", single word, "&", empty), `TestMaskPincode`; `TestPublish_SnapshotsTierLimitAndPrice`; `TestChangeTier_RefusesLimitBelowBuyers`; `TestUnlistRelist`; `TestCurrentPrice_FollowsPurchaseCountAndOverride`; `TestComputePurchasePrice_ZeroBaseIsZero`; adapter `TestPlatformLeadRepository_WritesListingColumns` (search tokens, rank, phone key), `TestRLS_UnlistedLeadInvisibleToNonOwner`, `TestRLS_SoldOutLeadVisibleToItsBuyer`, `TestPlatformLeadRepository_ListingChangeIsPublished` (an `Unlist` enqueues `platform.lead_listing_changed.v1`).
- [ ] **Step 2–4:** fail, implement, pass.
- [ ] **Step 5: Commit** `feat(platform): a lead keeps its sale limit, prices, purchase count and listing state`.

### Task 6: The purchase saga (2.2)

**Files:**

- Create: `app/command/request_purchase.go`, `charge_account.go`, `settle_purchase.go` (`ConfirmPurchaseHandler`, `FailPurchaseHandler`); `app/query/purchase.go` (`GetPurchaseHandler`); `ports/purchase_prechecks.go` (`func (h HttpServer) purchasePrechecks(ctx, tenantID, assignTo string) *problem` — the early account refusal through `GetLeadAccountHandler(...).Block(todayIST)`; Task 14 adds assign eligibility to it; Task 16's checkout calls the same function, preflight S6); `ports/subscribers/{purchase_requested.go,purchase_charged.go,purchase_declined.go}`; `integrationevents/purchase.go`
- Modify: `domain/platformlead/{platformlead.go,purchase.go}` (`RequestPurchase`, `ConfirmPurchase`, `FailPurchase`), `adapters/platform_lead_repository_pg.go` (purchase rows insert + state update), `ports/marketplace_http.go`, `ports/dto.go`, `ports/errcodes.go`, `integrationevents/platform_lead.go` (`LeadPurchasedV1` gains `Tier string json:"tier,omitzero"` (the lead's tier code at purchase, from the lead aggregate; consolidation item 1, consumer w4 go-2 Task 9), `PricingMode string json:"pricing_mode,omitzero"`, `ListPricePaisa int64 json:"list_price_paisa,omitzero"`, `AssignToMembershipID string json:"assign_to_membership_id,omitzero"`; the golden payload test pins all four); `app/command/purchase_lead.go` (delete), `app/app.go`, `ports/subscribers/registration.go`, `cmd/api/wire_platform.go`, `api/openapi.yaml`, ADR 0074 (none: creates answer the resource)
- Test: `domain/platformlead/purchase_test.go`, `app/command/{request_purchase_test.go,charge_account_test.go,settle_purchase_test.go}`, `ports/subscribers/*_test.go`, `adapters/purchase_saga_integration_test.go`, `cmd/api/marketplace_e2e_test.go`

**Interfaces:**

- Domain: `func (l *PlatformLead) RequestPurchase(purchaseID string, tenantID TenantID, by unverifiedcontact.MembershipID, assignTo string, confirmInCrm bool, now time.Time) error` (refuses `ErrUnlisted`, `ErrSoldOut`, `ErrAlreadyOwned` (a confirmed row), `ErrPurchasePending` (a pending row); holds the slot: `purchase_count + 1`; records the list price = `CurrentPricePaisa()` before the increment; event `PurchaseRequestedEvent`); `ConfirmPurchase(purchaseID string, mode string, amountPaisa int64, now) error` (pending → confirmed; already confirmed → no-op `false`); `FailPurchase(purchaseID, code string, now) error` (pending → failed; releases the slot; already failed → no-op).
- Commands: `RequestPurchaseCommand{LeadID, TenantID, MembershipID, AssignTo string, ConfirmInCrm bool}` → `RequestPurchaseResult{PurchaseID string}` (one `leads.UpdateByID`; enqueues `LeadPurchaseRequestedV1`); `ChargeAccountCommand{PurchaseID, TenantID, ListPricePaisa}` (one `accounts.UpdateByTenant`; enqueues `LeadPurchaseChargedV1` or `LeadPurchaseDeclinedV1`; `ErrEntryExists` → no-op); `ConfirmPurchaseCommand{LeadID, PurchaseID, Mode, AmountPaisa}` (enqueues `LeadPurchasedV1` with the snapshot, tier, mode, list price, assign-to); `FailPurchaseCommand{LeadID, PurchaseID, Code}` (enqueues `LeadPurchaseFailedV1`).
- Events (all tenant-scoped, `uuid.UUID` tenant): `platform.lead_purchase_requested.v1 {tenant_id, purchase_id, platform_lead_id, list_price_paisa, requested_by_membership_id, occurred_at_utc}`; `platform.lead_purchase_charged.v1 {tenant_id, purchase_id, platform_lead_id, pricing_mode, amount_paisa, list_price_paisa, allowance_left?, allowance_total?, daily_cap_reached?, occurred_at_utc}`; `platform.lead_purchase_declined.v1 {tenant_id, purchase_id, platform_lead_id, code, occurred_at_utc}`; `platform.lead_purchase_failed.v1 {tenant_id, purchase_id, platform_lead_id, code, occurred_at_utc}`.
- Errors → codes: `ErrLeadNotFound` and `ErrUnlisted` (and a lead never listed) → 404 `lead_not_found`; `ErrSoldOut` → 409 `lead_sold_out`, the one opacity exception (design call 1; recorded in the Task 20 ADR, preflight S9).
- Subscribers (handler names CI-stable): `platform.subscribers.ChargeAccountOnPurchaseRequested`, `platform.subscribers.ConfirmPurchaseOnCharged`, `platform.subscribers.FailPurchaseOnDeclined`; each `arch-test:idempotency-via-natural-key-precheck`.
- HTTP: `POST /api/v1/marketplace/purchases` body `{lead_id, assign_to_membership_id?, confirm_in_crm?}` → 201 `PurchaseDto` (`readPurchaseDto`). Before the write the port runs `purchasePrechecks` (early `allowance_exhausted`, `daily_cap_reached`, `entitlement_ended`, `paid_mode_unavailable`, 409); the saga stays the authority. `GET /api/v1/marketplace/purchases/{id}` gated `RequireAnyPermission(Marketplace.Purchases.Read, Marketplace.Leads.Purchase)`; a holder of purchase only reads purchases they bought (404 otherwise), so the session-policy arch test sees a gated route (preflight N2). `PurchaseDto{id, lead_id, state, pricing_mode|null, amount_paisa|null, list_price_paisa, failure_code|null, purchased_at, confirmed_at|null, failed_at|null, buyer_membership_id, crm_lead_id|null, crm_linked_existing, lead:{masked_name, city, district, state, tier}}`.
- Refusal codes (exact): `lead_not_found` 404, `lead_sold_out` 409, `already_owned` 409, `purchase_pending` 409, `allowance_exhausted` 409, `daily_cap_reached` 409, `entitlement_ended` 409, `paid_mode_unavailable` 409, `invalid_body` 400.

- [ ] **Step 1: Write the failing tests**: domain `TestRequestPurchase_HoldsASlot`, `TestRequestPurchase_RefusesPendingAndOwned`, `TestFailPurchase_ReleasesTheSlot`, `TestConfirmPurchase_ReplayIsANoOp`; commands `TestChargeAccount_ReplayIsANoOp`, `TestChargeAccount_DeclinesWithCode` (each code); saga integration `TestPurchaseSaga_ComplimentaryConfirms` (requested → charged → confirmed → `LeadPurchasedV1` with amount 0, mode complimentary, list price), `TestPurchaseSaga_DeclineReleasesTheSlot`, `TestRequestPurchase_ConcurrentLastSlotQueues` (`pgtest.RequireQueued`); e2e `TestE2E_Marketplace_BuyFreeEndToEnd` (POST 201 pending → GET confirmed → a CRM lead with source purchased), `TestE2E_Marketplace_PurchaseReplayWritesOnce`, `TestE2E_Marketplace_EarlyRefusalWritesNothing`, `TestE2E_Marketplace_PaidModeUnavailable`, `TestE2E_Marketplace_UnlistedIs404SoldOutIs409`, `TestE2E_Marketplace_GetPurchaseOnlyTheBuyerWithoutRead`.
- [ ] **Step 2–4:** fail, implement, record events, pass (unit, arch, `go test -tags=integration -run 'PurchaseSaga|E2E_Marketplace' ./...`).
- [ ] **Step 5: Commit** `feat(platform)!: a purchase is a saga between the lead and the company's account (2.2)`.

### Task 7: Browse contract and lead detail (2.3)

**Files:**

- Create: the browse spec in `ports/listspecs.go`: `func ListSpecs() []listquery.ListSpec` returns it (key `platform.marketplace_leads`, route `GET /api/v1/marketplace/leads`, the sorts and filters below); no package-level `ListSpec` variable and no spec literal outside that file (w3 plan 1 `TestArch_EveryListSpecsIsRegistered`; `platform` joins the module list `modules` in `cmd/internal/listregistry/registry.go`); the `sort` parameter in `api/openapi.yaml` carries the operation's `x-list-key: platform.marketplace_leads` (an operation with a `sort` parameter and no `x-list-key` is refused), `adapters/browse_reader_pg.go`, `adapters/sql/marketplace_browse.sql` (one statement per sort: `BrowseNewest`, `BrowsePriceAsc`, `BrowsePriceDesc`, `BrowseSlots`, `BrowseOrderValue`; one `GetMarketplaceLead`), `adapters/browse_reader_explain_integration_test.go`; `app/query/lead_detail.go`; migration `20261217200004_platform_browse_indexes.sql`
- Modify: `app/query/browse_marketplace.go` (`BrowseMarketplaceQuery{Filter, Sort, Cursor, PageSize, TenantID}`), `domain/platformlead/repository.go` (`MarketplaceFilter` multi-value fields), `app/query/read_models.go` (`MarketplaceBrowser`, `MarketplaceLeadGetter`), `ports/marketplace_http.go`, `ports/dto.go`; delete `MarketplaceBrowse` from `platform_leads.sql`
- Test: `app/query/browse_marketplace_test.go`, `app/query/lead_detail_test.go`, `ports/marketplace_http_test.go`, `cmd/api/marketplace_e2e_test.go`

**Interfaces:**

- `MarketplaceFilter{States, Districts, Cities, PincodePrefixes, BusinessTypes, MedicineSystems, OrderValues, BuyTimelines, Tiers, ProductRanges, DosageForms []string; HasDrugLicence, HasGst, GstVerified, Exclusive *bool; PriceMaxPaisa *int64; VerifiedWithinDays *int; SlotsMin *int; Q string}`; each multi-value filter `= ANY($n)`; `PincodePrefixes` 3–6 digits, `LIKE ANY` over `prefix || '%'`; `Q` lower-cased and split on spaces, each token prefix-matched against `search_tokens` (`EXISTS (SELECT 1 FROM unnest(search_tokens) t WHERE t LIKE $tok || '%')`); `VerifiedWithinDays` ∈ {7, 30, 90}.
- Offered sorts (exact, spec order; the first is the default): `last_verified_at:desc` (Newest), `price:asc`, `price:desc` (on `current_price_paisa`), `slots:desc` (Most slots left, `sale_limit - purchase_count`), `order_value:desc` (`order_value_rank`, then `last_verified_at`). Cursor value kinds: time for `last_verified_at`, num for the others. Multi-value filters are repeated params (`state=MH&state=GJ`).
- Every statement: `listing_state = 'listed' AND purchase_count < sale_limit AND NOT EXISTS (SELECT 1 FROM platform.lead_purchases lp WHERE lp.lead_id = pl.id AND lp.tenant_id = $tenant AND lp.state <> 'failed')`; selects no PII column (H12); keyset on its sort key + id.
- Quote follows the account's mode (design call 28): the port reads the caller's account once per request through `GetLeadAccountHandler`; complimentary mode → `quote{pricing_mode: "complimentary", amount_paisa: 0, list_price_paisa: current_price}` whether or not a block applies; paid mode → `quote{pricing_mode: "paid", amount_paisa: current_price, list_price_paisa: current_price}`. The page answer carries `account_block` (`null` or the code) once, so the web shows the sentence beside the quote.
- `MarketplaceLeadDto` per design "API contract" (`in_crm` false until Task 12); `GET /api/v1/marketplace/leads/{id}` → `MarketplaceLeadDetailDto` = the card + `public_note, consent_recorded, verification_calls: [{at, outcome}] /* no notes, no staff id: design call 10, preflight S8 */, quote_breakdown{base_paisa, volume_discount_bps, list_price_paisa, pricing_mode, amount_paisa}, owned, purchase|null` (a lead the caller bought: its `PurchaseDto`; an unlisted or sold-out lead not owned: 404 `lead_not_found`).
- Indexes per design "Data model" (partial on `listing_state = 'listed' AND purchase_count < sale_limit`): `idx_pl_listed_newest`, `idx_pl_listed_price`, `idx_pl_listed_slots`, `idx_pl_listed_order_value`, `idx_pl_search_tokens_gin`; drop `idx_pl_verified_keyset`, `idx_pl_state_city`, `idx_pl_district_pincode`, `idx_pl_business`, `idx_pl_compliance`, `idx_pl_tier` if no shipped statement plans through them (the gate decides; the drop is listed in the migration comment).

- [ ] **Step 1: Write the failing tests**: `TestBrowseSpec_OffersExactlyTheFiveSorts`, `TestBrowse_CursorOfAnotherSortIsInvalid` (a `price:asc` cursor sent with `slots:desc`), `TestBrowse_TooManyValues` (26 states); `TestBrowse_ProjectionHoldsNoPII` (reflect over the card row, the detail row and the verification-call item: no email, mobile, gst_number, pan_number, street, notes, logged_by); `TestBrowse_QuoteStaysFreeWhenBlocked` (exhausted complimentary account: quote complimentary, `account_block` `allowance_exhausted`); `TestBrowse_OwnedLeadsLeftOut`; `TestBrowse_QuoteFreeDuringPilot`; `TestBrowse_FiltersMultiValue` (table over each filter); `TestBrowse_SearchMatchesTokenPrefix`; `TestLeadDetail_OwnedAnswersPurchase`, `TestLeadDetail_SoldOutNotOwnedIs404`; plan gate `TestBrowseStatements_WalkTheirSortIndex` (each statement, custom + generic, with and without the state filter and a search: `RequireSeekWalk` on its index, no Seq Scan, no Sort); e2e `TestE2E_Marketplace_BrowseSortsAndPages` (each sort, two pages, no row twice).
- [ ] **Step 2–4:** fail, implement, pass.
- [ ] **Step 5: Commit** `feat(platform): browse with tier, quote, slots, sorts, search and masked identity (2.3)`.

### Task 8: My purchases, the wallet summary and its statement (2.7, 2.14)

**Files:**

- Create: `app/query/{purchases.go,wallet.go,wallet_entries.go}`, `adapters/purchase_reader_pg.go`, `adapters/sql/purchases_read.sql` (`ListTenantPurchasesNewest`, `ListTenantPurchasesOldest`), `adapters/sql/lead_account_entries.sql` (`ListAccountEntriesPage`), `adapters/purchase_reader_explain_integration_test.go`; migration `20261217200005_platform_purchase_read_indexes.sql` (`(tenant_id, state, purchased_at DESC, id DESC)`; `lead_account_entries (tenant_id, kind, at DESC, id DESC)`)
- Modify: `ports/marketplace_http.go`, `ports/wallet_http.go`, `ports/dto.go`, `app/app.go`, `cmd/api/wire_platform.go`, `api/openapi.yaml`
- Test: query tests, `ports/wallet_http_test.go`, `cmd/api/marketplace_e2e_test.go`

**Interfaces:**

- `GET /api/v1/marketplace/purchases?state=&pricing_mode=&tier=&from=&to=&q=&sort=purchased_at:desc|purchased_at:asc&cursor=&page_size=` gated `Marketplace.Purchases.Read` → page of `PurchaseDto` (`state`, `pricing_mode`, `tier` repeated params; `from`/`to` dates on `purchased_at` IST; `q` prefix over the lead's search tokens).
- `GET /api/v1/lead-wallet` → `LeadWalletDto{mode, allowance_total|null, allowance_used, allowance_left|null, ends_on|null, daily_cap|null, used_today, balance_paisa, company_name, block|null}` (built from `GetLeadAccountHandler`, Task 3; no second account read).
- `GET /api/v1/lead-wallet/entries?kind=&from=&to=&sort=at:desc|at:asc&cursor=&page_size=` → page of `LeadWalletEntryDto{id, kind, purchase_id, lead_id, lead{masked_name, city}, amount_paisa, list_price_paisa, balance_after_paisa, allowance_used_after, at}` (the lead's masked name and city joined from platform's own `platform_leads`, same masking as browse; preflight S13).
- Buyer names are not platform's (it holds no member names): `PurchaseDto.buyer_membership_id` stays an id; the web resolves it (design call 30).

- [ ] **Step 1: Write the failing tests**: `TestListPurchases_FiltersAndSorts`; `TestWallet_ComplimentarySummary`; `TestWalletEntries_Pages`; plan gates for each statement and sort; e2e `TestE2E_Marketplace_MyPurchasesShowsFreeWithListPrice`, `TestE2E_Wallet_ReadUnderOperatorScopeIsSuperOnly`.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** `feat(platform): my purchases and the allowance statement (2.7, 2.14)`.

### Task 9: Supply console reads, edit, duplicates and do-not-contact (2.4)

**Files:**

- Create: `domain/unverifiedcontact/{edit.go,dnc.go}`; `app/command/{edit_contact.go,set_do_not_contact.go}`; `app/query/{contact_detail.go,contact_calls.go}`; `ports/supply_http.go` (moves the contact handlers out of `http.go`); `ports/subscribers/contact_dnc.go` (unlist the lead); migration `20261217200006_platform_contacts_supply.sql`; `adapters/sql/unverified_contacts.sql` statements `ListContactsNewest`, `ListContactsOldest`, `ListContactsCallbackDue`, `FindLiveContactByMobile`, `FindLeadByMobile`; `adapters/unverified_contact_reader_explain_integration_test.go` (extend)
- Modify: `domain/unverifiedcontact/unverifiedcontact.go` (DNC refuses `StartCall`, `MarkVerified`, `MarkBusy`), `app/command/create_unverified_contact.go` (duplicate check), `app/query/list_unverified_contacts.go` (filters, sorts), `ports/dto.go`, `ports/errcodes.go`, `integrationevents/unverified_contact.go` (`ContactDoNotContactSetV1`), `app/app.go`, `cmd/api/wire_platform.go`, `api/openapi.yaml`
- Test: domain, command, query, `ports/supply_http_test.go`, `cmd/api/supply_e2e_test.go` (create)

**Interfaces:**

- `GET /api/v1/platform/unverified-contacts?state=<repeated>&callback_due=true&upload_id=&state_geo=&city=&from=&to=&q=&sort=created_at:asc|created_at:desc|callback_at:asc&cursor=&page_size=` (`q`: name prefix (trigram if the gate needs it) or a mobile in any typed form via `phone.ParseIndianMobile`).
- `GET …/{id}` → `ContactDetailDto` (every form field incl. PII, state, DNC, upload, duplicates `[{kind: contact|lead, id, state, at}]`, calls count, platform lead id); `GET …/{id}/calls` → page of `VerificationCallDto{id, outcome, notes, consent_given|null, callback_window, logged_at, logged_by_membership_id}`.
- `PATCH …/{id}` (the form fields; contact in new, in_call or busy; a changed mobile re-checks duplicates) → 200 `ContactDetailDto`; refusals `contact_not_editable` 409, `contact_duplicate` 409 (body names `holder_kind`, `holder_id`), `invalid_lead_form` 422 with fields.
- `POST /api/v1/platform/unverified-contacts` refuses `contact_duplicate`; answers 201 `ContactDetailDto` (+ `warnings: ["previously_rejected"]` when a rejected contact held the mobile).
- `POST …/{id}/do-not-contact {reason}` / `POST …/{id}/do-not-contact/lift {reason}` → 200 `ContactDetailDto`; event `platform.contact_do_not_contact_set.v1 {contact_id, platform_lead_id?, on, reason, by_membership_id, occurred_at_utc}` (platform-scoped); subscriber `platform.subscribers.UnlistLeadOnDoNotContact` unlists the lead with reason `do_not_contact` (the lead then publishes `platform.lead_listing_changed.v1`, defined in Task 5).
- Default sort `created_at:asc` (oldest first, design "Screens").

- [ ] **Step 1: Write the failing tests**: `TestEdit_OnlyOpenStates`; `TestDoNotContact_BlocksCallsAndVerify`; `TestCreate_RefusesLiveDuplicate`, `TestCreate_WarnsPreviouslyRejected`; `TestListContacts_CallbackDueOrder`, `TestListContacts_DefaultIsCreatedAtAsc`; plan gates per sort and with `callback_due`; e2e `TestE2E_Supply_ContactDetailAndCalls`, `TestE2E_Supply_DoNotContactUnlistsTheLead`, `TestE2E_Supply_EditReplayWritesOnce`, `TestE2E_Supply_DoNotContactSetAndLiftReplayWriteOnce` (preflight S20).
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** `feat(platform): supply console reads, edit, duplicates and do-not-contact (2.4)`.

### Task 10: Verify by event with tier, limit, price, GST and consent; reject with a reason code (2.4, D9)

**Files:**

- Create: `app/command/publish_lead.go` (`PublishLeadHandler`: one `leads.Add` with the id minted at verify; `platform.ErrLeadExists` on the id or `uq_pl_source_contact` → no-op), `ports/subscribers/contact_verified.go` (`platform.subscribers.PublishLeadOnContactVerified`, `arch-test:idempotency-via-natural-key-precheck`), `integrationevents/unverified_contact.go` gains `ContactVerifiedV1` topic `platform.contact_verified.v1` `{contact_id, platform_lead_id, tier, sale_limit, base_price_paisa, price_override_paisa?, gst_verified, verified_via, consent_asked_by?, consent_at?, public_note?, verified_by_membership_id, occurred_at_utc}` (platform-scoped; the tier default limit and price are read at verify, so the snapshot is the verifier's moment)
- Modify: `app/command/verify_unverified_contact.go` (`VerifyUnverifiedContactCommand` gains `Tier, SaleLimit *int, PriceOverridePaisa *int64, GstVerified bool, ConsentGiven bool, PublicNote string`; the handler now does ONE `contacts.UpdateByID` (mark verified, mint and store `platform_lead_id`) and enqueues `ContactVerifiedV1`; `leads.Add` and `LeadVerifiedV1` move to `PublishLeadHandler`, which emits `platform.lead_verified.v1` unchanged), `app/command/log_verification_call.go` (+ `ConsentGiven *bool`), `app/command/reject_unverified_contact.go` (+ `ReasonCode`), `domain/verificationcall/verificationcall.go` (consent), `domain/unverifiedcontact/unverifiedcontact.go` (reason code, `platform_lead_id`), migration `20261217200007_platform_verification_consent.sql` (+ `unverified_contacts.platform_lead_id`), `ports/supply_http.go`, `ports/dto.go`, `ports/errcodes.go`, `api/openapi.yaml`, ADR 0074 §4 (verify and reject leave the list: both answer the contact)
- Test: command tests, `app/command/publish_lead_test.go`, `domain/verificationcall/verificationcall_test.go`, `cmd/api/supply_e2e_test.go`

**Aggregate boundary (design call 27, preflight S10):** the contact and its verification calls are one aggregate (calls are written under the contact's lock, as `LogVerificationCallHandler` already does); the lead is another. Verify writes the contact only and publishes the lead by event; batch verify (Task 11) and re-verify (Task 15) follow the same path. `ContactDetailDto.publishing` is true while `platform_lead_id` is set and the lead does not exist yet (read of platform's own table).

**Interfaces:**

- `POST …/{id}/verify` body `{tier, sale_limit?, price_override_paisa?, gst_verified, consent_given, public_note?}` → 200 `ContactDetailDto` (with `platform_lead_id`, `publishing`; the addressed resource is the contact, preflight N5). Refusals: 422 `validation_failed` with per-field codes (ruling R31): `errors.consent_given` `consent_required`, `errors.tier` `invalid_tier`, `errors.sale_limit` `invalid_sale_limit` (1..50), `errors.price_override_paisa` `invalid_price` (0..10,000,000 paisa); `contact_already_terminal` 409, `contact_do_not_contact` 409.
- `POST …/{id}/calls` body adds `consent_given?: bool`.
- `POST …/{id}/reject` body `{reason_code: wrong_number|not_a_buyer|no_consent|duplicate|unreachable|other, reason}` → 200 `ContactDetailDto` (ADR 0074 §4 loses its reject row: the contact is readable to the rejecting staff; update §4 in this commit).

- [ ] **Step 1: Write the failing tests**: `TestVerify_RequiresConsent`, `TestVerify_WritesOnlyTheContact` (the fake lead repository sees no call; one `ContactVerifiedV1` enqueued), `TestVerify_SnapshotsTierDefaultsUnlessOverridden`, `TestVerify_GstVerifiedSet`, `TestPublishLead_ReplayIsANoOp`, `TestPublishLead_EmitsLeadVerified`, `TestLogCall_RecordsConsentAnswer`, `TestReject_ReasonCodeClosedSet`; e2e `TestE2E_Supply_VerifyPublishesWithTierAndConsent` (200 publishing → the lead appears in browse), `TestE2E_Supply_VerifyRejectAndCallReplayWriteOnce` (preflight S20).
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** `feat(platform): verify sets tier, limit, price, GST verified and records consent (2.4, D9)`.

### Task 11: Bulk contact upload and batch approval (2.5, D15)

**Files:**

- Create: `internal/platform/domain/contactupload/{contactupload.go,repository.go}`, `contactuploadtest/`; `app/command/{import_contacts.go,approve_upload.go,verify_upload_contact.go}`; `app/query/uploads.go`; `ports/upload_http.go`; `ports/subscribers/upload_approved.go`; `adapters/contact_upload_repository_pg.go`, `adapters/sql/contact_uploads.sql`; migration `20261217200008_platform_contact_uploads.sql`
- Modify: `internal/common/bulkimport/contract.go` (`KindPlatformContacts Kind = "platform_contacts"` appended to `kinds`), `internal/identity/ports/authn/import_kinds.go` (`ImportPermission(KindPlatformContacts) = PlatformUnverifiedContacts.Manage`), `internal/imports/...` only if a kind switch there must name every kind (`git grep -n 'bulkimport.Kind'`; the inbox enumerations skip a kind with no held rows; a tenant's `may(k)` stays false for `platform_contacts` because tenants never hold `platform.unverified_contacts.manage`), `cmd/api/main.go` (`bulkRoutes()` gains the route), `integrationevents/` (`ContactUploadApprovedV1`), `api/openapi.yaml`, ADR 0074 §4 (the upload envelope only; the approval answers the resource, preflight N4)
- The kind emits **no** chunk event to the imports log (ADR 0080): `platform.contact_uploads` is its log (design call 13, preflight N8). If an imports test enumerates `bulkimport.Kinds()` expecting a log consumer per kind, the kind is named there as platform-owned with that reason; the users-kind assertion in `ingest_test.go` stays as is.
- Test: domain, command, `ports/upload_http_test.go`, `cmd/api/supply_e2e_test.go`, `internal/common/bulkimport/contract_test.go`

**Interfaces:**

- `POST /api/v1/platform/unverified-contacts/bulk` (strict kind; `bulkimport.Request[command.ImportContactRow]`; `bulkimporthttp.Decode`, `Admit` over the platform company's budget, `WriteResults`, `WriteError`); row codes: `required`, `invalid`, `duplicate_in_import`, `contact_duplicate` (a live contact or lead holds the mobile), `invalid_lead_form`; a commit is all-or-nothing per chunk and records/extends the upload `{id: import_id, file_name, rows, created}`; contacts carry `upload_id`.
- `ImportContactRow` = the create body fields (`contact_name, mobile_e164, email, pincode, city, district, state, street, has_drug_licence, has_gst, gst_number, has_pan, pan_number, business_type, medicine_system, product_ranges, dosage_forms, order_value, buy_timeline`).
- `GET /api/v1/platform/contact-uploads?sort=uploaded_at:desc|uploaded_at:asc&cursor=` → page of `ContactUploadDto{id, file_name, rows, created, uploaded_by_membership_id, uploaded_at, state: open|approving|approved, state_counts{new, in_call, busy, verified, rejected}, approval|null{tier, sale_limit|null, price_override_paisa|null, reason, by, at, approved_count}}`; `GET …/{id}` the same. `state` is derived: no approval → `open`; approval and open contacts (new, in_call, busy, not DNC) remain → `approving`; none remain → `approved`.
- `POST /api/v1/platform/contact-uploads/{id}/approvals {tier, sale_limit?, price_override_paisa?, reason}` → 200 `ContactUploadDto` (approval recorded, state `approving`); refusals `already_approved` 409, 422 `validation_failed` with `errors.reason` `reason_required` (ruling R31); event `platform.contact_upload_approved.v1 {upload_id, tier, sale_limit?, price_override_paisa?, reason, by_membership_id, occurred_at_utc}`; subscriber `platform.subscribers.VerifyUploadContacts` pages the upload's open contacts (new, in_call, busy; not DNC) and runs `VerifyUploadContactHandler` per contact in its own transaction: one `contacts.UpdateByID` (`verified_via = batch`, no consent, mint `platform_lead_id`) + `ContactVerifiedV1`, so each lead is published by Task 10's subscriber (design call 27); a terminal contact is skipped (idempotent); `approved_count` is read from contact states, not counted.

- [ ] **Step 1: Write the failing tests**: `TestImportContacts_DryRunVerdicts` (duplicates in file and against live contacts/leads), `TestImportContacts_RowFieldIsMobileE164`, `TestImportContacts_CommitAllOrNothing`, `TestApproveUpload_Once`, `TestVerifyUploadContact_WritesOnlyTheContact`, `TestVerifyUploadContacts_SkipsTerminalAndDnc`, `TestContactUpload_StateDerived`, `TestBulkKinds_PlatformContactsHasItsPermission`; e2e `TestE2E_Supply_UploadThenApprovePublishesBatch`, `TestE2E_Supply_UploadCommitNeedsCommandID`, `TestE2E_Supply_ApprovalReplayWritesOnce` (preflight S20).
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** `feat(platform): staff upload contacts in bulk and approve an upload as verified (2.5, D15)`.

### Task 12: Dedupe projection: "Already in your CRM" (2.9, part 1)

**Files (12a, CRM lane):**

- Modify: `internal/crm/domain/crmlead/{events.go,profile_edit.go}` (`Registered.Phone string`; new `PhoneChangedEvent{LeadID, TenantID, Phone, At}` from `UpdateProfile` when the phone changes), `internal/crm/integrationevents/{registered.go,lead.go,mapping.go}` (`RegisteredLead.PhoneE164 string json:"phone_e164,omitzero"`, `RegisteredLead.PurchaseID string json:"purchase_id,omitzero"`; `CrmLeadPhoneChangedV1` topic `crm.lead_phone_changed.v1` `{tenant_id, lead_id, phone_e164, occurred_at_utc}`), `released_events.txt`
- Test: `internal/crm/domain/crmlead/profile_edit_test.go`, `internal/crm/integrationevents/mapping_test.go`

**Files (12b, platform lane):**

- Create: `adapters/tenant_lead_phone_repository_pg.go`, `adapters/sql/tenant_lead_phones.sql`, migration `20261217200009_platform_tenant_lead_phones.sql`, `app/command/project_lead_phone.go`, `ports/subscribers/{crm_leads_registered.go,crm_lead_phone_changed.go}`
- Modify: browse statements (`in_crm` via `EXISTS (… tenant_lead_phones WHERE tenant_id = $tenant AND phone_key = pl.phone_key)`; `hide_in_crm` filter), `app/query/lead_detail.go`, `domain/platformlead/purchase.go` (`InCrm bool` input: refuses `ErrInCrmUnconfirmed` unless `ConfirmInCrm`), `app/command/request_purchase.go` (the handler reads platform's own projection through a `TenantLeadPhones.Holds(ctx, tenantID, phoneKey) (bool, error)` port before the lead's `UpdateByID`, so single buy and every checkout line get the check from one place, preflight S6), `ports/errcodes.go`
- Test: `app/command/project_lead_phone_test.go`, subscriber tests, browse plan gate (with `hide_in_crm`), `cmd/api/marketplace_e2e_test.go`

**Interfaces:**

- Projection rows `(tenant_id, lead_id) → phone_key` (upsert; a later event for the same lead replaces the key); subscriber names `platform.subscribers.ProjectCrmLeadPhones`, `platform.subscribers.ProjectCrmLeadPhoneChange` (`arch-test:idempotency-via-upsert`).
- `MarketplaceLeadDto.in_crm` true when a lead of the company holds the number; `hide_in_crm=true` leaves those out.
- Refusal `lead_in_crm` 409 unless `confirm_in_crm: true`.

- [ ] **Step 1: Write the failing tests**: `TestUpdateProfile_PhoneChangeRecordsEvent`; `TestMapping_RegisteredCarriesPhone`; `TestProjectLeadPhone_UpsertsPerLead`; `TestBrowse_InCrmFlagAndHide`; `TestRequestPurchase_InCrmNeedsConfirmation`; e2e `TestE2E_Marketplace_ManualLeadPhoneMarksInCrm`.
- [ ] **Step 2–4:** fail, implement, record events, pass. **Step 5: Commit** (two commits, one per lane) `feat(crm): registration and phone-change events carry the phone` / `feat(platform): the marketplace knows which numbers a company already holds (2.9)`.

### Task 13: A bought number attaches to the lead that holds it (2.9, part 2)

**Files (13c, CRM lane):**

- Create: `internal/crm/domain/crmlead/purchase_link.go` (`AttachPurchase(purchaseID, platformLeadID string, at time.Time) error` recording `PurchaseAttachedEvent`), migration `20261217200010_crm_lead_purchase_links.sql`, `internal/crm/integrationevents/purchase_attached.go` (`crm.purchase_attached.v1 {tenant_id, purchase_id, platform_lead_id, lead_id, occurred_at_utc}`)
- Modify: `internal/crm/app/command/ingest_purchased_lead.go` (dedup by purchase id across `source_purchase_id` and links; then `PhoneFinder.FindByPhone(tenant, phone, "")` → attach to the holder (`leads.UpdateByID`) instead of `Add`), `internal/crm/adapters/crm_lead_repository_pg.go` (links drained, `GetBySourcePurchaseID` also reads links), `internal/crm/integrationevents/mapping.go` (purchased registration carries `purchase_id`)
- Test: `ingest_purchased_lead_test.go`, `internal/crm/adapters/crm_lead_purchase_links_integration_test.go`

**Files (13p, platform lane, after 13c and Task 6):** `app/command/link_purchase_to_crm.go`, `ports/subscribers/{crm_purchase_attached.go,crm_purchased_registered.go}` (the purchased items of `crm.leads_registered.v1` set `crm_lead_id`; `crm.purchase_attached.v1` sets `crm_lead_id` + `crm_linked_existing`), `domain/platformlead/purchase.go` (`LinkCrmLead(purchaseID, crmLeadID string, existing bool)` on the lead aggregate; replay no-op)

**Interfaces:** `PurchaseDto.crm_lead_id`, `crm_linked_existing` filled once CRM reports.

- [ ] **Step 1: Write the failing tests**: `TestIngest_AttachesToTheLeadHoldingThePhone`, `TestIngest_AttachReplayIsANoOp`, `TestIngest_NoHolderCreatesAsBefore`; `TestLinkPurchaseToCrm_FromBothEvents`; e2e `TestE2E_Marketplace_BuyingAHeldNumberAttaches` (one CRM lead, purchase shows it, `crm_linked_existing` true).
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** (per lane) `feat(crm): a bought number the company holds attaches to its lead` / `feat(platform): a purchase links to its CRM lead`.

### Task 14: Assign at checkout (2.8, Go field; platform lane, after 13c)

**Files:**

- Modify: `ports/purchase_prechecks.go` (the shared pre-check gains assign eligibility, so Task 16 inherits it; when `assign_to_membership_id` is set: `authn.Satisfies(ctx, Crm.Leads.Assign)` else 403 `assign_not_allowed`; `authn.ResolveLeadScope(ctx, team, leadscope.Perms{ReadAll: Crm.Leads.ReadAll, ReadTeam: Crm.Leads.ReadTeam, ReadUnassigned: Crm.Leads.ReadUnassigned})`, restricted and `!scope.MayAssignTo(member)` → 422 `assignee_not_eligible`), `cmd/api/wire_platform.go` (bind the same identity `TeamReader` CRM's ports use), `internal/crm/app/command/ingest_purchased_lead.go` (a created lead with `AssignTo` → `Assign` when `CurrentMemberChecker.IsCurrentMember`, assigned by the buyer, and its `crm.leads_registered.v1` item carries `assignee` so Task 17's routing skips it (preflight N18); an attached lead keeps its owner), `internal/crm/ports/subscribers/lead_purchased.go`
- Test: `ports/marketplace_http_test.go`, `ingest_purchased_lead_test.go`, `cmd/api/marketplace_e2e_test.go`

- [ ] **Step 1: Write the failing tests**: `TestPurchase_AssignNeedsAssignPermission`, `TestPurchase_AssigneeOutsideTeamRefused`, `TestIngest_AssignsToCurrentMember`, `TestIngest_AssignedRegistrationCarriesAssignee`, `TestIngest_LeftMemberLeavesLeadInPool`; e2e `TestE2E_Marketplace_BuyAndAssign` (the rep gets `crm.lead_assigned.v1` and a notification).
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** `feat(platform,crm): assign a bought lead at checkout (2.8)`.

### Task 15: Catalogue and tier admin (2.12, P1)

**Files:**

- Create: `ports/catalogue_http.go`, `app/command/{edit_listing.go,unlist_lead.go,relist_lead.go,reverify_contact.go,reverify_lead.go,set_tier.go}`, `ports/subscribers/contact_reverified.go` (`platform.subscribers.ReverifyLeadOnContactReverified`), `app/query/catalogue.go`, `adapters/sql/catalogue.sql` (`ListCatalogueNewest`, `ListCatalogueMostBought`, `ListCatalogueFewestSlots`, `ListLeadBuyers`), `adapters/catalogue_reader_explain_integration_test.go`, migration `20261217200011_platform_catalogue_indexes.sql` (`(last_verified_at DESC, id DESC)`, `(purchase_count DESC, id)`, `((sale_limit - purchase_count), id)`, `(listing_state, last_verified_at DESC, id DESC)`; `lead_tiers` + `updated_at`, `updated_by`)
- Modify: `adapters/lead_tier_reader_pg.go` (extend the existing tier reader with the list and the update; no second tier adapter), `domain/platformlead/listing.go`, `integrationevents/platform_lead.go` (new `what` values only: the topic exists since Task 5), `integrationevents/unverified_contact.go` (`ContactReverifiedV1` topic `platform.contact_reverified.v1` `{contact_id, platform_lead_id, call_id, consent_asked_by, consent_at, occurred_at_utc}`), `app/app.go`, `cmd/api/wire_platform.go`, `api/openapi.yaml`
- Test: command and query tests, `cmd/api/supply_e2e_test.go`

**Re-verify by event (design calls 24, 27):** `ReverifyContactHandler` logs the call with consent on the source contact (contact aggregate, one lock) and enqueues `ContactReverifiedV1`; `ReverifyLeadHandler` runs `lead.Reverify(consent, at)` in its own transaction (replay: a reverify at or before `last_verified_at` is a no-op). The route answers the catalogue detail as read after the first write (`last_verified_at` moves a moment later; the web refetches).

**Interfaces:**

- `GET /api/v1/platform/catalogue/leads?listing_state=&availability=open|sold_out&tier=&verified_via=&gst_verified=&from=&to=&q=&sort=last_verified_at:desc|purchase_count:desc|slots:asc&cursor=` → page of `CatalogueLeadDto` (full facts incl. PII, tier, sale limit, purchase count, prices, listing state, unlisted reason).
- `GET …/{id}` → `CatalogueLeadDetailDto` (+ `buyers[{tenant_id, company_name, purchased_at, state, pricing_mode, amount_paisa, list_price_paisa}]`, company names from `lead_accounts`).
- `PATCH …/{id} {tier?, sale_limit?, price_override_paisa?|null, gst_verified?, public_note?, reason}` → 200 detail; `POST …/{id}/unlist {reason}`, `…/relist {reason}`, `…/reverifications {consent_given, notes}` → 200 detail. Refusals `limit_below_buyers` 409, `already_unlisted` 409, `already_listed` 409, 422 `validation_failed` with `errors.consent_given` `consent_required` (ruling R31), `contact_do_not_contact` 409 (relist of a DNC lead).
- `GET /api/v1/platform/catalogue/tiers` gated `RequirePlatformGate` over any of `PlatformMarketplaceCatalogue.Manage`, `PlatformUnverifiedContacts.Manage` (verifiers read tier defaults for Verify and Approve, design call 29) → `[TierDto{code, default_sale_limit, base_price_paisa, updated_at, updated_by}]`; `PUT …/{code} {default_sale_limit, base_price_paisa, reason}` gated catalogue only → 200 `TierDto` (applies to leads published after it, design call 6).

- [ ] **Step 1: Write the failing tests**: `TestEditListing_LimitBelowBuyersRefused`, `TestUnlistRelist_Reasons`, `TestReverify_LeadMovesByEvent` (the contact handler touches no lead; the subscriber moves `last_verified_at`; replay no-op), `TestSetTier_AppliesToNewLeadsOnly`, `TestTiersRead_OpenToVerifiers`; plan gates; e2e `TestE2E_Catalogue_UnlistHidesFromBrowse`, `TestE2E_Catalogue_BuyersNamed`, `TestE2E_Catalogue_WritesReplayOnce` (PATCH, unlist, relist, reverifications, tier PUT; preflight S20).
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** `feat(platform): staff manage the catalogue and tiers (2.12)`.

### Task 16: Checkout of a cart (2.13, P1)

**Files:** Create `app/command/checkout.go`, `ports/checkout_http.go`; modify `app/app.go`, `api/openapi.yaml`, ADR 0074 §4 (the checkout envelope), `internal/identity/ports/authn/session_policy.go` (`impersonationRefusedRoutes` gains `POST /api/v1/marketplace/checkouts`, now that the route exists, preflight B4), `internal/identity/ports/authn/impersonation_refusal_test.go` and `internal/architecture/session_policy_arch_test.go` (the same entry in both restated lists). Test: `app/command/checkout_test.go`, `cmd/api/marketplace_e2e_test.go`.

**Interfaces:**

- `POST /api/v1/marketplace/checkouts {lead_ids: [uuid] (1..50, distinct), assign_to_membership_id?, confirm_in_crm?}` gated `Marketplace.Leads.Purchase` + `RejectTenantScope`; impersonation refused (this task). The shared `purchasePrechecks` runs once (account block, assign eligibility; Tasks 6, 14); then each line through `RequestPurchaseHandler` in its own transaction, in the order given (the in-CRM check lives in that handler, Task 12b); stops requesting once the account read says the allowance or daily cap is used up (those lines answer that code). Answer 200 `{lines: [{lead_id, result: requested|lead_sold_out|already_owned|purchase_pending|lead_in_crm|lead_not_found|allowance_exhausted|daily_cap_reached|entitlement_ended|paid_mode_unavailable, purchase_id?}]}`.

- [ ] **Step 1: Write the failing tests**: `TestCheckout_PerLineResults`, `TestCheckout_StopsAtTheAllowance`, `TestCheckout_DistinctAndBounded` (51 or a repeated id → 422 `invalid_lines`); e2e `TestE2E_Marketplace_CheckoutReplayWritesOnce`, `TestE2E_Marketplace_CheckoutRefusedWhileImpersonating`, `TestE2E_Marketplace_CheckoutRefusesOperatorScope`.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** `feat(platform): buy a cart of leads in one checkout (2.13)`.

### Task 17: Distribution rules and the first-call SLA (2.11, P1; CRM lane)

**Files:**

- Create: `internal/crm/domain/distribution/{distribution.go,rules.go,repository.go}`, `distributiontest/`; `internal/crm/app/command/{set_distribution_rules.go,route_lead.go,assign_routed_lead.go,create_first_call_reminder.go}`; `internal/crm/app/query/distribution_rules.go`; `internal/crm/ports/distribution_http.go`; `internal/crm/ports/subscribers/{route_registered_leads.go,assign_routed_lead.go,first_call_reminder.go}`; `internal/crm/adapters/{distribution_repository_pg.go,sql/distribution.sql}`; `internal/crm/integrationevents/routed.go` (`crm.lead_routed.v1 {tenant_id, lead_id, member, rule_index, occurred_at_utc}`); migration `20261217200012_crm_distribution_rules.sql`
- Modify: `internal/crm/domain/reminder/type.go` (`TypeFirstCall = "first_call"`), `cmd/api/wire_crm.go`, `api/openapi.yaml`
- Test: domain table tests, command tests, `cmd/api/distribution_e2e_test.go`

**Interfaces:**

- `Rules{Items []Rule; CapOpenLeads *int; Fallback string; FirstCallHours *int}`; `Rule{Kind: territory|round_robin; Match{PincodePrefixes, Districts, States []string}; Members []string; Next int}`; ≤ 20 rules, ≤ 50 members each; validated against current members at write (`CurrentMemberChecker`).
- `Pick(lead LeadFacts{Pincode, District, State}, openCount func(member) int) (member string, ruleIndex int, ok bool)`: first matching rule in order; round-robin advances `Next` past members at cap; none → fallback; none → no pick (pool).
- `GET /api/v1/crm/distribution-rules` (gated `Crm.DistributionRules.Manage` or `Crm.Leads.Assign`) and `PUT` (gated `Crm.DistributionRules.Manage`). Wire shape, exact (design call 23, preflight S14): PUT body `{rules: [{kind: "territory"|"round_robin", pincode_prefixes: string[], districts: string[], states: string[], members: string[] /*membership ids*/}], cap_open_leads: int|null, fallback_membership_id: string|null, first_call_hours: int|null, reason: string}`; 200 `DistributionRulesDto` = the same fields without `reason` + `updated_at, updated_by_membership_id, version`. `Next` (round-robin position) is never on the wire. Recorded in `docs/BFF_API_CHANGES.md` in this task.
- Routing: subscriber on `crm.leads_registered.v1` items without assignee → `RouteLeadHandler` (rules aggregate under its lock; records `distribution_picks` row per lead (unique) → replay no-op; enqueues `crm.lead_routed.v1`) → `AssignRoutedLeadHandler` (lead aggregate; assigns only if still unassigned; actor "rule"). First call: subscriber on `crm.lead_assigned.v1` creates a `first_call` reminder due `assigned_at + first_call_hours` only when `first_call_hours` is set, the lead has no call and the lead holds no pending reminder of any type (one to-do per intent, D3; cross-slice ruling X5), read through a reminder-repository `HasPendingForLead(ctx, tenantID, leadID) (bool, error)`.

- [ ] **Step 1: Write the failing tests**: `TestPick_TerritoryBeforeRoundRobin`, `TestPick_SkipsMembersAtCap`, `TestPick_FallbackThenPool`, `TestRouteLead_ReplayIsANoOp`, `TestAssignRoutedLead_AlreadyAssignedIsLeftAlone`, `TestFirstCallReminder_OnlyForUncalledLeads`, `TestFirstCallReminder_NotWhenAReminderIsPending`; e2e `TestE2E_Distribution_PurchasedLeadIsRouted`, `TestE2E_Distribution_AssignedOnPurchaseIsNotRouted`, `TestE2E_Distribution_ImportedCustomersAreRouted`, `TestE2E_Distribution_PutReplayWritesOnce` (preflight S20).
- [ ] **Step 2–4:** fail, implement, pass. **Step 5: Commit** `feat(crm): distribution rules route new leads; first-call reminder (2.11)`.

### Task 18: Allowance alerts (2.14)

**Files:** `internal/notifications/domain/notification/category.go` (`CategoryMarketplaceAllowance = "marketplace_allowance"`), `internal/notifications/ports/subscribers/marketplace_alerts.go` (on `platform.lead_purchase_charged.v1`: allowance left reaches 20% of total (rounded up) or 0, or the daily cap is reached → one notification per holder of `marketplace.leads.purchase`, recipients through a new `command.MarketplaceAlertRecipientResolver` shaped like `PurchaseAlertRecipientResolver`, expanding implications (a `tenant.admin` holder is a recipient, preflight N17); test `TestAllowanceAlert_AdminByImplicationIsARecipient`), `internal/notifications/app/command/`, `cmd/api/wire_notifications.go`. Test: `marketplace_alerts_test.go` (`TestAllowanceAlert_FiresAtTwentyPercentOnce`, `TestAllowanceAlert_FiresAtZero`, `TestAllowanceAlert_DailyCap`), `arch-test:idempotency-via-dedup-window`.

- [ ] Steps 1–5 as above. Commit `feat(notifications): tell the buyers when the free allowance runs low (2.14)`.

### Task 19: Export of My purchases (2.7; after wave 1.15)

**Files:** `ports/marketplace_http.go` (`GET /api/v1/marketplace/purchases/export?format=csv|xlsx&<the list filters>` through the shared exporter of 1.15), `internal/identity/domain/permission/permission.go` (`marketplace.purchases.export`, per the 1.15 convention), `api/openapi.yaml`. Test: `TestE2E_Marketplace_PurchasesExportAuditedOnce` (one audit row with filters and row count; formula guard on a masked name beginning `=`).

- [ ] Steps 1–5. Commit `feat(platform): export my purchases (2.7)`.

### Task 20: Records and the contract log

**Files:** `docs/adr/00NN-lead-marketplace-saga-account-entitlement.md` (next free number; design calls 1, 2, 3, 6, 13, 27 and the `lead_sold_out` opacity exception of call 1; fitness: the tests named in Review Focus), `docs/adr/0065-*.md` (amendment line: sale limit and base price snapshot at publish; purchase states), `docs/MODULES.md` (platform and CRM rows), `docs/BFF_API_CHANGES.md` (one section per route group with the exact shapes and codes of Tasks 2–17), `api/openapi.yaml` lint (`task ci:openapi`).

- [ ] **Step 1:** write; **Step 2:** `task ci:openapi`, `task test:arch`; **Step 3: Commit** `docs: marketplace ADR, contract log and module map`.

---

## Self-review

- Spec coverage: 2.1 → T2; 2.2 → T3, T4, T6; 2.3 → T5, T7; 2.4 → T9, T10; 2.5 → T11; 2.7 → T8, T19; 2.8 (Go) → T14; 2.9 → T12, T13; 2.11 → T17; 2.12 → T15; 2.13 → T16; 2.14 → T3, T8, T18; D9 → T10, T15; D15 → T11; CQ4–CQ8, CQ12, CQ13 → T3, T5–T7, T9, T12, T13.
- Names that other tasks and the web plan must match: route paths, DTO fields, refusal codes and event topics are written once here and in the design; the web plan copies them verbatim.
- No step deletes a business record; every new table that is a ledger is append-only and pinned.

### Pre-flight amendments (`D:/tmp/product-audit/preflight-w2-marketplace.md`)

Every Go finding was adopted with its proposed ruling; none countered.

- **B4** checkout refusal entry moved from T2 to T16, with its e2e. **S1** T2 edits both restated impersonation lists and adds the ADR line. **S2** the top-up name leaves in T3 with its route. **S5** lane table in the header: every task in one lane, explicit order and waits. **S6** one `purchasePrechecks` (account block, assign eligibility) plus the in-CRM check inside `RequestPurchaseHandler`, shared by T6 and T16. **S7** `GetLeadAccountHandler` created in T3. **S9** `ErrUnlisted` → 404; `lead_sold_out` 409 kept and recorded as the one opacity exception (design call 1, T20 ADR). **S10** verify, batch verify and re-verify write the contact (with its calls, one aggregate by design) and publish or re-verify the lead by event (design call 27; T10, T11, T15). **S11** `mobile_e164`. **S12** tiers GET open to verifiers. **S13** wallet entries carry `lead{masked_name, city}`; buyer names resolved on the web. **S14** distribution wire shape written in T17. **S20** replay tests on every new write route (T9, T10, T11, T15, T17). **S21** `platform.lead_listing_changed.v1` defined in T5.
- **B3 (Go half)** `lead_accounts.company_slug` and `EntitlementDto.slug` (T3, T4).
- Notes: **N2** GET purchase gated by any-of plus a buyer check (T6). **N3** `occurred_at_utc` on new topics (Global Constraints). **N4** the approval answers the resource; only the upload envelope goes in ADR 0074 §4; `state` derived (T11). **N5** verify answers 200 (T10). **N6** no `release` entry kind (T3). **N7** the quote follows the account's mode, `account_block` on the page (T7). **N8** no chunk event for `platform_contacts` (T11). **N9** db-schema exemptions and FORCE RLS (Global Constraints, T3). **N14** Head lane merges with web T1 as a pair. **N15** superseded by the program-wide migration-version rule (Global Constraints). **N17** alert recipients expand implications (T18). **N18** an assigned-on-ingest registration item carries `assignee` (T14; T17 waits for T14). **N19** `company_name` = display name (T3). The web notes (N1, N10–N13, N16, N20, N21) are handled in the web plan.

### Cross-slice rulings (w3-lists-daily pre-flight)

- **X1** every list here uses the w3 list contract: `sort=key:dir` through `listquery.ListSpec`, repeated-param multi-value filters, cursor v2, `ListQueryProblem`, `SortGate` (Global Constraints; T4, T7, T8, T9, T11, T15 sort values rewritten; the module-local browse cursor is gone). If w3 plan 1 has not merged, T4 builds its pieces to its contract.
- **X2** web only (Distribute on the one bulk bar); no Go change: Distribute writes through the existing `/v1/crm/leads/bulk-assign`.
- **X5** T17's `first_call` reminder is created only when the lead has no call and no pending reminder (`HasPendingForLead`), with its test.

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Task 6: `LeadPurchasedV1` gains `Tier string "tier,omitzero"` (item 1; consumer w4 go-2 Task 9); the golden test pins `pricing_mode`, `list_price_paisa`, `assign_to_membership_id`, `tier`. Task 12 (`purchase_id`) and Task 13 (`crm.purchase_attached.v1`) already carried the names w4 go-2 reads.
- w3 plan 1 code review (I-2, I-4, M-3), 2026-12-17: Global Constraints and Task 4: the browse spec lives in `ports/listspecs.go` and is returned from `platformports.ListSpecs()` (key `platform.marketplace_leads`); no package-level `browseListSpec`, no `browse_spec.go`; every operation with a `sort` parameter carries `x-list-key`; page-state keys snake_case and among the spec's own `Filters`.

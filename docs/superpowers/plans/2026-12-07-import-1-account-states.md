# Account states and multi-company Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Members become Active, Inactive (switched off, no hand-over) or Left (hand-over runs); the Team app switches people off, activates them one by one or in bulk (temporary passwords shown once), marks them as left and reactivates them; and one person may be active in several companies, pick one after sign-in and switch later.

**Architecture:** Go identity owns the three states (domain, migration, events), the bulk activation command and the multi-company session (a short-lived signed company-choice token after the password, a switch that mints a new token family for another membership of the same person). Other modules learn "left" from the shared hierarchy reader and the renamed integration events. The SvelteKit BFF keeps owning cookies: the sign-in action parks the choice token in an httpOnly cookie and sends the person to an `(auth)` company picker that works without JS and also serves "Switch company". Team UI goes through existing primitives; the DataTable multi-select of the hand-over panel becomes a shared `PickTable`.

**Tech Stack:** Go 1.26 (sqlc + pgx, goose, golang-jwt v5, Watermill), SvelteKit 3 / Svelte 5 runes, svelte-query, zod (generated from Go OpenAPI), Playwright, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-bulk-import-design.md` (web repo), sections "Owner decisions", "Team members", "Go changes outside the bulk endpoints" items 2 and 3, "Order of delivery" step 1. Common brief: `.superpowers/sdd/2026-12-07-import/plan-writer-common.md`.

Repos: **web** = `D:/tmp/lk-import` (branch `feat/import`), **go** = `D:/tmp/lkgo-import` (branch `feat/import`). Every path below is relative to the repo its task names.

## Global Constraints

- Go membership status values `membership.StatusActive`, `membership.StatusInactive` (switched off, still with the company, no hand-over), `membership.StatusLeft` (ex-employee; today's deactivate-with-hand-over moves here); wire value `active`, `inactive`, `left` in a `status` field on every member/user DTO.
- Rules that require an "active" manager or lead owner accept Active or Inactive and refuse only Left.
- Route names follow the plural-noun rule `TestArch_RoutesUsePluralNouns` checks (never weakened or allowlisted; models: `/company/bank-accounts/{id}/deactivations`, `/activations`) (pre-flight F2): `POST /api/v1/users/{userId}/switch-offs` (switch off), `POST /api/v1/users/{userId}/departures` (mark as left), `POST /api/v1/auth/company-switches` (switch company); `/reactivate` and `/api/v1/auth/login/company[ies]` keep their existing, already allowed segments.
- Bulk activation: `POST /api/v1/users/activations`, body `{ membership_ids: uuid[] | null, all_inactive: boolean, reason?: string }`; each activated person `{ membership_id, name, email, temporary_password?: string, person_existed: boolean }` (name and email so the result list and file name every person without the loaded roster, pre-flight F3).
- "Inactive members are still with the company: an Inactive member may be a reporting manager and may own leads (they only cannot sign in). Only Left members are excluded."
- "A person who is Active in another company (`person_existed`) keeps their login and gets no new password; a person Active nowhere gets a new temporary password on activation, as ADR 0078 does for add-member" (pre-flight F7). Temporary passwords: "shown once and offered as a one-time download; forced change at first sign-in (existing flow); never stored readable."
- "One person, one login, active in several companies at once. After sign-in a person active in more than one company picks the company and can switch." The one-device rule stays per person.
- Never delete business records; no delete UI. English only. Pre-launch: no backfills, compat shims or legacy tolerance (renamed routes and topics are renamed, not aliased).
- Go: modules never import each other's domain/app/ports/adapters; each migration is a goose file in `migrations/`; TDL shape (tdl-discipline skill) for every domain/app/ports change; `task test:arch` green.
- Web protected files: `src/routes/(app)/+layout.svelte` untouched; hash-pinned server files change only with the reviewed rehash (read the whole file, update pins + hash, review note in the commit message); a new unguarded server file joins all four tables in `tests/unit/server/app-server-files.test.ts`; `.dependency-cruiser.cjs`, arch gates, allowlists, size budgets never loosened; no visual baselines from Windows.
- Web rules: Svelte 5 runes, `*.svelte.ts` factories, components never fetch (gateway in `lib/features/<x>/api.ts`), every mutation `createResourceMutation`, RFC 9457 typed errors, tokens only, no raw `<table>/<input>/<select>/<textarea>`, people and tenant ids never in the URL, every new route a check in `tests/a11y/routes.spec.ts`, every new shared component in `/styleguide` in the same commit.
- Commits: `git commit -m "<type>(<scope>): <what>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`; never push.

## Review Focus

1. A person active in companies A and B is switched off or marked as left in A: their B session, B token family and B sign-in keep working (only A's families are revoked; the person's password, temporary password and pending email change are untouched, because they are person-wide and end only when the person has no other Active or Inactive membership, pre-flight F1). Tests: Task 4 `TestSwitchOff_PersonInAnotherCompanyKeepsCredential` (unit), Task 7 `TestE2E_SwitchOff_KeepsTheOtherCompanysSession` (e2e).
2. Between the company-choice answer and the choice, the chosen company is suspended, the person's password is changed, or a membership id that was not offered is posted: no session opens (403 `tenant_suspended`, 401 `company_choice_expired`, 422 `not_offered`). Tests: Task 6 `TestChooseCompany_*`.
3. "Activate all" over more Inactive members than one call takes (120 with a cap of 50): the web loops until `remaining` is 0, every temporary password received is shown once even when the third call fails, and a member the caller may not activate never makes the loop spin. Tests: Task 5 `TestActivateUsers_AllInactive_PagesByCap`, Task 11 `activation.svelte.test.ts` "keeps the passwords of the calls that succeeded".
4. A token of one kind used as another: a company-choice token as a Bearer access token, an access token as a choice token, a switch to a membership of another person or to a Left membership. All refused. Tests: Task 6 `TestVerify_RejectsCompanyChoiceAudience`, Task 7 `TestSwitchCompany_RefusesAMembershipThatIsNotYours`.
5. The last Active owner switched off or marked as left: refused (an Inactive owner cannot sign in, so the company would have no owner able to act). Test: Task 4 `TestSwitchOff_RefusesTheLastActiveOwner`.

---

## File Structure

Go (`D:/tmp/lkgo-import`)

| Path                                                                                                                                                                                          | Responsibility                                                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/adr/0079-account-states-and-multi-company-sessions.md` (new)                                                                                                                            | The decisions of this plan; amends ADR 0076 (L1 "inactive = left"), 0077 (deactivation = mark as left), 0078 (join/reactivate credential rule for people active elsewhere). |
| `internal/identity/domain/membership/{status,membership,events,repository,list_filter}.go`                                                                                                    | Three states, four transitions, events, own status filter and counts.                                                                                                       |
| `internal/identity/domain/membership/membershiptest/fake_repository.go`                                                                                                                       | Fake parity.                                                                                                                                                                |
| `internal/identity/integrationevents/{membership,mapping}.go`                                                                                                                                 | `MembershipLeftV1` (renamed), `MembershipSwitchedOffV1`, `MembershipActivatedV1`.                                                                                           |
| `migrations/20261207000001_identity_membership_left_state.sql` (new)                                                                                                                          | `left` in the status CHECK.                                                                                                                                                 |
| `migrations/20261207000002_identity_memberships_multi_company.sql` (new)                                                                                                                      | Drop `uq_memberships_person_active`, add a plain partial index.                                                                                                             |
| `internal/identity/adapters/sql/{memberships,persons,roles,home_facts}.sql`, `adapters/db/*` (sqlc), `adapters/{membership_repository_pg,auth_router_pg,member_names_pg,member_search_pg}.go` | Queries per state; login resolves every active membership.                                                                                                                  |
| `internal/common/hierarchy/{hierarchy.go,hierarchypg/reader.go}`, `internal/common/leadscope/leadscope.go`                                                                                    | `Node.Left`, `IsCurrentMember`, `LeftMemberIDs`.                                                                                                                            |
| `internal/crm/...`, `internal/tasks/...`, `cmd/internal/bridges/members.go`                                                                                                                   | Consumers of the reader; `assignee_status=left`.                                                                                                                            |
| `internal/identity/domain/authority/{member,policy}.go`                                                                                                                                       | Manager rule: refuse only Left.                                                                                                                                             |
| `internal/identity/app/command/{user_management,user_activation,joining_credentials,user_create,register_tenant,login,company_session,refresh}.go`                                            | Commands. `user_activation.go`, `company_session.go` are new.                                                                                                               |
| `internal/identity/app/jwt/jwt.go`                                                                                                                                                            | Company-choice token.                                                                                                                                                       |
| `internal/identity/app/query/{users,member_names,capabilities,company_choices}.go`                                                                                                            | Reads.                                                                                                                                                                      |
| `internal/identity/ports/{http,users_http,dto,errcodes,me_http,credentials_http}.go`, `ports/authn/idempotency_scope.go`, `ports/subscribers/{revoke_families,registration}.go`               | Routes.                                                                                                                                                                     |
| `internal/common/config/{config,validate}.go`, `cmd/api/main.go`                                                                                                                              | `user_activation` and `company_choice` budgets, wiring.                                                                                                                     |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` (new section `5m`)                                                                                                                              | Contract.                                                                                                                                                                   |

Web (`D:/tmp/lk-import`)

| Path                                                                                                                   | Responsibility                                                                       |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `src/lib/api/generated/**`                                                                                             | Regenerated from Go (never hand-edited).                                             |
| `src/lib/features/auth/view-models.ts`                                                                                 | `userStatus` + `USER_STATUS_OPTIONS` (three states).                                 |
| `src/lib/features/users/**`                                                                                            | Gateway, queries, VMs and components for the states, activation service and dialogs. |
| `src/lib/components/data/PickTable.svelte` (new), `HandoverPanel.svelte`                                               | Shared DataTable multi-select with "X selected" / "X all".                           |
| `src/lib/utils/csv.ts` (new)                                                                                           | RFC 4180 CSV with formula-injection guard.                                           |
| `src/lib/server/{cookies,auth-errors,proxy}.ts`                                                                        | Company-choice cookie, shared sign-in refusal keys, token endpoints.                 |
| `src/routes/(auth)/signin/+page.server.ts` (pinned), `src/routes/(auth)/choose-company/+page.{server.ts,svelte}` (new) | Sign-in choice and picker.                                                           |
| `src/lib/features/auth/components/CompanyPicker.svelte` (new)                                                          | The picker form.                                                                     |
| `src/lib/layouts/{account-entries.ts,UserMenu.svelte,TabBar.svelte}`                                                   | "Switch company".                                                                    |
| `tests/unit/**`, `tests/e2e/**`, `tests/a11y/routes.spec.ts`, `tests/live/**`                                          | Tests.                                                                               |

---

### Task 1: Membership states in the domain, events and ADR (go, `capable`)

**Files:**

- Create: `docs/adr/0079-account-states-and-multi-company-sessions.md`
- Modify: `internal/identity/domain/membership/status.go` (whole file), `membership.go:44-60,313-371`, `events.go:35-56`, `repository.go:17-23`
- Modify: `internal/identity/integrationevents/membership.go:35-131`, `mapping.go:255-275`
- Modify (mechanical renames so the build stays green): `internal/identity/ports/subscribers/{revoke_families.go:105-113,registration.go:48,101}`, `internal/crm/ports/subscribers/{membership_custody.go,member_handover.go,registration.go:32-33}`, `internal/tasks/ports/subscribers/member_handover.go`, `internal/identity/app/command/user_management.go:153-175`
- Test: `internal/identity/domain/membership/status_test.go`, `membership_test.go`, `internal/identity/integrationevents/mapping_test.go` (or the existing mapping test file), `internal/identity/ports/subscribers/revoke_families_tenant_test.go` (pre-flight F13: the file's real name)

**Interfaces:**

- Produces (domain):
  - `const StatusLeft Status` (after `StatusInactive`); `String()` → `"left"`; `ParseStatus("left")`.
  - `func (s Status) IsCurrent() bool` — Active or Inactive (still with the company).
  - `func (m *Membership) SwitchOff(reason string, now time.Time) error` — Active → Inactive; Inactive: no-op, no event; Left: `ErrLeft`. Reason required.
  - `func (m *Membership) Activate(reason string, now time.Time) error` — Inactive → Active; Active: no-op; Left: `ErrLeft`. Reason optional (checked when non-empty).
  - `func (m *Membership) MarkLeft(reason string, plan HandoverPlan, now time.Time) error` — Active or Inactive → Left, sets `leftAt`; Left: no-op. Replaces `Deactivate` and `DeactivateWithHandover` (both deleted).
  - `func (m *Membership) Reactivate(now time.Time) error` — Left → Active, clears `leftAt`; Active: no-op; Inactive: `ErrNotLeft`.
  - `var ErrLeft = errs.New(errs.KindConflict, "membership", "the member has left; reactivate them")`, `var ErrNotLeft = errs.New(errs.KindConflict, "membership", "the member has not left; activate them")`.
  - `const ReasonMaxChars = 500` (renames `DeactivationReasonMaxChars`; the one reason rule `checkReason` shared by SwitchOff, Activate, MarkLeft: trim, textlimit, humantext).
  - Events: `SwitchedOffEvent{MembershipID, PersonID, TenantID, Reason, At}`, `ActivatedEvent{MembershipID, PersonID, TenantID, Reason, At}`, `LeftEvent` (renamed `DeactivatedEvent`, same fields incl. `Handover`), `ReactivatedEvent` unchanged.
- Produces (integration): `MembershipLeftV1` topic `identity.membership_left.v1` (renamed from `MembershipDeactivatedV1`/`identity.membership_deactivated.v1`, same fields), `MembershipSwitchedOffV1` topic `identity.membership_switched_off.v1` and `MembershipActivatedV1` topic `identity.membership_activated.v1` (fields `MembershipID, PersonID uuid.UUID; TenantIDClaim uuid.UUID; Reason string; OccurredAtUTC time.Time`).
- Produces (subscribers): `RevokeFamiliesOnSecurityChange.HandleMembershipLeft` and `.HandleMembershipSwitchedOff`, both the existing per-(person, tenant) revoke with reasons `membership_left` / `membership_switched_off`; handler names `identity.subscribers.RevokeFamiliesOnMembershipLeft`, `identity.subscribers.RevokeFamiliesOnMembershipSwitchedOff`; CRM `HandlerMembershipLeftCustody` replaces `HandlerMembershipDeactivatedCustody`.

- [ ] **Step 1: Write the ADR** `docs/adr/0079-...md` (Nygard: context, decision, consequences). Decisions to record: the three states and four transitions; Inactive keeps manager links, owned leads, tasks and reminders, Left hands over; receivers chosen automatically (team lead, auto hand-over candidates, notification recipients, custody) stay Active-only; a target named by a person (lead owner, task assignee, reporting manager) may be Active or Inactive; `person_existed` = "the person is Active in another company" (Tasks 5, 7; pre-flight F7): only then is the credential kept on activation, join or reactivation (amends ADR 0078 RR-C1, which still holds for the rest); a person Active nowhere (including a returning leaver and an imported person) gets a new temporary password on activation, as ADR 0078 does for add-member; company-choice token and switch (Task 6/7); one device per person unchanged. Also record (pre-flight F1) that switch-off and mark-as-left revoke only that company's refresh families and end the person's temporary password and pending email change only when the person has no other Active or Inactive membership; the security-stamp rotation they cause is person-wide, so a person in company B also needs one refresh there (recovered through the BFF refresh) and an open company-choice token expires. Record (pre-flight F8) the two deviations from the spec: bulk activation answers at most 50 members per call (Argon2 bounds it; the caller loops on `remaining`), and the bulk-import request gains `last_chunk` and `file_name` (Plan 2).

- [ ] **Step 2: Write the failing domain tests** in `status_test.go` and `membership_test.go`:

```go
func TestParseStatus_Left(t *testing.T)              // ParseStatus("left") == StatusLeft; StatusLeft.String() == "left"
func TestStatus_IsCurrent(t *testing.T)              // Active, Inactive true; Left, Unknown false
func TestSwitchOff_ActiveBecomesInactive(t *testing.T) // status Inactive; LeftAt zero; one SwitchedOffEvent with trimmed reason
func TestSwitchOff_NeedsAReason(t *testing.T)        // "  " → errors.Is(err, ErrInvalid); no event
func TestSwitchOff_LeftIsRefused(t *testing.T)       // errors.Is(err, ErrLeft)
func TestActivate_InactiveBecomesActive(t *testing.T) // ActivatedEvent; empty reason accepted
func TestActivate_LeftIsRefused(t *testing.T)         // ErrLeft
func TestMarkLeft_FromActiveAndFromInactive(t *testing.T) // both → StatusLeft, LeftAt == now, LeftEvent carries the plan
func TestMarkLeft_AgainIsANoOp(t *testing.T)          // no second event
func TestReactivate_OnlyFromLeft(t *testing.T)        // Left → Active, LeftAt cleared; Inactive → ErrNotLeft
func TestReasonMaxChars(t *testing.T)                 // 501 runes → textlimit error on all three reason-taking transitions
```

- [ ] **Step 3: Run them to verify they fail**

Run: `go test ./internal/identity/domain/membership/...`
Expected: FAIL (undefined `StatusLeft`, `SwitchOff`, …).

- [ ] **Step 4: Implement the domain** as the Interfaces block says; delete `Deactivate`/`DeactivateWithHandover`; update the package comment's state machine (membership.go:21-23).

- [ ] **Step 5: Write the failing mapping and subscriber tests**: `TestMapping_SwitchedOffEvent` (topic `identity.membership_switched_off.v1`, ids and reason copied), `TestMapping_ActivatedEvent`, `TestMapping_LeftEvent_CarriesTheHandover`; `TestRevokeFamilies_SwitchedOff_RevokesOnlyThatTenant` (a fake family store holding families of tenants A and B for the person: only A's are revoked, reason `membership_switched_off`).

- [ ] **Step 6: Implement** the integration events, the mapping cases, the two revoke handlers, and the mechanical renames listed under Files (CRM custody `HandleLeft`, CRM and Tasks hand-over subscribers take `*MembershipLeftV1`). In `user_management.go:159-165` call `m.MarkLeft(cmd.Reason, p, now)` and resolve the plan when `m.Status().IsCurrent()` (Task 4 renames the command itself).

- [ ] **Step 7: Run unit and arch tests**

Run: `go build ./... && go test ./internal/identity/... ./internal/crm/... ./internal/tasks/... && task test:arch`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add docs/adr/0079-account-states-and-multi-company-sessions.md internal/identity internal/crm internal/tasks
git commit -m "feat(identity): membership states active, inactive, left and their events (ADR 0079)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Persist the states; list, count and name them (go, `standard`)

**Files:**

- Create: `migrations/20261207000001_identity_membership_left_state.sql`
- Modify: `internal/identity/adapters/sql/memberships.sql` (`ListInactiveMembershipsInTenantPage` 317-330, `ListMembershipsFilteredPage` 340-375, `SearchActiveMembersByName` 271-292, `ListMemberNames` 294-304), `roles.sql:84-105`, then `go tool sqlc generate`
- Modify: `internal/identity/domain/membership/{repository.go:96-121,195-215,list_filter.go}`, `membershiptest/fake_repository.go:405-495`
- Modify: `internal/identity/adapters/{membership_repository_pg.go:985-995,1100-1112,member_names_pg.go:66,member_search_pg.go}`
- Modify: `internal/identity/app/query/{users.go:384-415,member_names.go:23-28,member_search.go}`, `internal/identity/app/command/role_management.go:473`, `internal/identity/ports/{users_http.go:132-210,242,dto.go:1040-1058,handover_http.go:77}`, and `users_http.go:61` (`readUserDto` attaches the hand-over when the status is `StatusLeft`, not Inactive; the compiler will not catch it, pre-flight F10)
- Modify: `api/openapi.yaml` (UserDto.status enum, `UserStatusCountsDto`, `MemberNameDto`, `SearchMembersResponse` items, `/api/v1/users` `status` and `manager` parameters), `docs/BFF_API_CHANGES.md` (open section `5m`)
- Test: `internal/identity/adapters/members_filtered_integration_test.go`, `member_names_integration_test.go`, `member_search_integration_test.go`, `internal/identity/ports/users_list_status_test.go` (new)

**Interfaces:**

- Consumes: Task 1 statuses.
- Produces:
  - Migration: `ALTER TABLE identity.tenant_memberships DROP CONSTRAINT <status check>, ADD CONSTRAINT tenant_memberships_status_check CHECK (status IN ('active','inactive','left'))` (look the existing constraint name up with `\d identity.tenant_memberships` in the integration DB). No data change (pre-launch).
  - `membership.StatusFilter` becomes the membership's own `type StatusFilter string` with `FilterActive="active"`, `FilterInactive="inactive"`, `FilterLeft="left"`, `FilterAll="all"`; `func ParseStatusFilter(s string) (StatusFilter, bool)` (empty → Active). `lifecycle.StatusFilter` stays for products, roles and schedule classes.
  - `membership.StatusCounts{Active, Inactive, Left int}`; `query.UserStatusCounts` likewise; wire `UserStatusCountsDto{active, inactive, left}`.
  - `membership.ManagerLeft ManagerFilter = "left"` replaces `ManagerInactive` (`?manager=left`: "reports to a member who has left"; SQL `mgr.status = 'left'`).
  - One statement `ListMembershipsWithStatusInTenantPage(tenant_id, status, before_joined_at, before_id, limit)` replaces `ListInactiveMembershipsInTenantPage` and serves `inactive` and `left`.
  - `SearchActiveMembersByName` → `SearchCurrentMembersByName`: `m.status <> 'left'`, selects `m.status`; `SearchMembersResponse` items gain `status`.
  - `ListMemberNames` unchanged SQL; `query.MemberName.Status string` replaces `IsActive`; `MemberNameDto.status` replaces `is_active`.
  - Role holder counts (`CountActiveHoldersByRole`, `CountActiveHoldersOfRole`) count `m.status <> 'left'`; `DeactivateRoleHandler.inUse` counts `m.Status().IsCurrent()` as active holders.
  - `attachHandovers` (handover_http.go:77) looks at `left` rows.
  - Unchanged on purpose (Active-only, documented in the ADR): `HomeActiveMembers`, `platform_stats.sql`, `permission_holders.sql`, `ListSuperAdminMembershipsInTenant`, `idx_memberships_tenant_active_joined` listing, `permission_requests.sql` (`<> 'active'` passes through Inactive and Left managers, still right).

- [ ] **Step 1: Write the failing integration tests**

```go
func TestMembersFiltered_StatusLeftAndInactiveAreSeparate(t *testing.T) // one member per state: ?status=inactive lists only the switched-off one, left only the leaver, all three
func TestCountByStatus_CountsLeft(t *testing.T)                          // {Active:1, Inactive:1, Left:1}
func TestMembersFiltered_ManagerLeft(t *testing.T)                       // a report of a Left manager is listed; a report of an Inactive manager is not
func TestMemberSearch_FindsInactiveNeverLeft(t *testing.T)                // Inactive hit carries status "inactive"; Left absent
func TestMemberNames_StatusOfEachState(t *testing.T)                      // names resolve for all three with their status
func TestMigration_StatusCheckAcceptsLeft(t *testing.T)                   // raw INSERT with 'left' succeeds, 'gone' fails 23514
```

and the port tests `TestListUsers_StatusParameter` (`?status=left` → 200; `?status=deleted` → 400 `invalid_status_filter` with message "status must be one of active, inactive, left, all") and `TestReadUserDto_HandoverOnlyForLeft` (a `left` member gets the hand-over probe, an `inactive` one none; pre-flight F10).

- [ ] **Step 2: Run them to verify they fail**

Run: `go test -tags=integration ./internal/identity/adapters -run 'TestMembersFiltered|TestCountByStatus|TestMemberSearch|TestMemberNames|TestMigration_StatusCheck' && go test ./internal/identity/ports -run TestListUsers_StatusParameter`
Expected: FAIL.

- [ ] **Step 3: Implement** the migration, queries (`go tool sqlc generate`), repository, fake, query and port changes listed under Interfaces; openapi and `BFF_API_CHANGES.md` 5m (first bullet list: status values, `?status=left`, `?manager=left`, counts, names `status`, search `status`).

- [ ] **Step 4: Run**

Run: `task sqlc:check && go test ./internal/identity/... && go test -tags=integration ./internal/identity/adapters/... && task test:arch`
Expected: PASS (route-spec and openapi arch tests included).

- [ ] **Step 5: Commit** `feat(identity): list, count and name members by active, inactive and left`.

---

### Task 3: The rest of the system learns "left" from the hierarchy reader (go, `standard`)

**Files:**

- Modify: `internal/common/hierarchy/hierarchy.go:1-60`, `internal/common/hierarchy/hierarchypg/reader.go:145-160,189-205,220-262`, `internal/common/leadscope/leadscope.go:160-175`
- Modify: `internal/crm/app/app.go:46-53`, `internal/crm/app/command/assign_lead.go:68-100`, `manual_lead.go:111`, `internal/crm/app/jobs/{custody.go:33-75,custody_refresh.go:13-50}`, `internal/crm/ports/http.go:160-170,238-245,705-710`, `internal/crm/ports/dto.go:303`
- Modify: `cmd/internal/bridges/members.go:15-30`, `internal/tasks/app/command/services.go:12` (+ `create_work_item.go:81`, `reassign_work_item.go:109`)
- Modify: `api/openapi.yaml` (`assignee_status` enum `left`), `docs/BFF_API_CHANGES.md` 5m
- Test: `internal/common/hierarchy/hierarchypg/reader_states_integration_test.go` (new: the reader has no integration test file today, pre-flight F11), `internal/common/leadscope/leadscope_test.go`, `internal/crm/app/command/assign_lead_test.go`, `manual_lead_test.go`, `internal/crm/app/jobs/custody_test.go`, `internal/tasks/app/command/create_work_item_test.go`

**Interfaces:**

- Produces:
  - `hierarchy.Node{ID string; Left bool; Depth int}` (`Active` removed; "Left is true for a member who has left; they stay in the tree (H4)").
  - `(*hierarchypg.Reader) IsCurrentMember(ctx, tenantID tenancy.ID, memberID string) (bool, error)` — `status <> 'left'` on the member's row (replaces `IsActiveMember`).
  - `(*hierarchypg.Reader) LeftMemberIDs(ctx, tenantID tenancy.ID) ([]string, error)` — `status = 'left'` (replaces `InactiveMemberIDs`).
  - `EffectiveManager` unchanged: nearest **Active** member above, else an Active Company Owner (an automatic receiver).
  - `leadscope`: a team scope's assignable set (`s.active`, rename to `s.assignable`) admits every node with `!n.Left`.
  - CRM `MemberDirectory{ LeftMemberIDs; EffectiveManager; IsCurrentMember }`; `assigneeRule` uses `IsCurrentMember`; custody moves only a Left member's reminders (`custody.go` reads `LeftMemberIDs`; `custody_refresh.go` treats `IsCurrentMember == false` as left).
  - `GET /api/v1/crm/leads?assignee_status=left` (value `inactive` refused 400 `invalid_assignee_status`, message "assignee_status must be left").
  - `bridges.ActiveMemberDirectory` → `CurrentMemberDirectory{ IsCurrentMember }`; Tasks `MembershipReader.ExistsCurrentInTenant` (tasks may be assigned to Inactive members, same rule as leads).

- [ ] **Step 1: Write the failing tests**

```go
func TestReader_IsCurrentMember(t *testing.T)            // active true, inactive true, left false, unknown id false
func TestReader_LeftMemberIDs(t *testing.T)              // only the left member's id
func TestReader_SubtreeMarksLeft(t *testing.T)           // nodes carry Left for the left member only
func TestReader_EffectiveManagerSkipsInactive(t *testing.T) // pins existing behaviour (passes before the change, so it is not part of the "fails first" expectation of step 2): manager Inactive → next Active above (pre-flight F11)
func TestTeamScope_MayAssignToInactiveNotLeft(t *testing.T) // leadscope: MayAssignTo(inactiveReport) true, MayAssignTo(leftReport) false
func TestAssignLead_InactiveOwnerAccepted(t *testing.T)  // all-scope caller, IsCurrentMember true for inactive → assigned
func TestAssignLead_LeftOwnerRefused(t *testing.T)       // ErrAssigneeNotEligible
func TestCreateLead_InactiveAssigneeAccepted(t *testing.T)
func TestCustody_InactiveMemberKeepsReminders(t *testing.T) // custody refresh does nothing for an inactive member
func TestCreateWorkItem_InactiveAssigneeAccepted(t *testing.T)
```

plus a CRM port test `TestListLeads_AssigneeStatusLeft` (`left` 200; `inactive` 400).

- [ ] **Step 2: Run to verify they fail**

Run: `go test ./internal/common/leadscope/... ./internal/crm/... ./internal/tasks/... && go test -tags=integration ./internal/common/hierarchy/...`
Expected: FAIL.

- [ ] **Step 3: Implement** per Interfaces (SQL in reader.go: subtree/ancestors select `status = 'left' AS left`; `IsCurrentMember` `SELECT status <> 'left'`; `LeftMemberIDs` `status = 'left'`).

- [ ] **Step 4: Run** the step 2 commands plus `go build ./... && task test:arch` — PASS.

- [ ] **Step 5: Commit** `feat(hierarchy): inactive members stay assignable, only left members hand over`.

---

### Task 4: Switch off, mark as left and reactivate (go, `capable`)

**Files:**

- Modify: `internal/identity/domain/authority/member.go:25-35,98-104,217-218`, `policy.go:710-728,912-939`
- Modify: `internal/identity/app/command/user_management.go:95-433` (rename `DeactivateUser*` → `MarkMemberLeft*`, add `SwitchOffUser*`), `handover.go` (plan for a current member), `app.go` (Commands fields)
- Modify: `internal/identity/ports/{http.go:150-190,users_http.go:293-350,dto.go,errcodes.go:349-357}`, `cmd/api/main.go:930-940` (wiring)
- Modify: `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` 5m, route-gate table (`go test ./internal/architecture -run TestArch_BFFRouteGateTable -update-route-gates`)
- Test: `internal/identity/domain/authority/policy_manager_test.go` (or the existing manager policy test file), `internal/identity/app/command/user_management_test.go`, `cmd/api/account_states_e2e_test.go` (new)

**Interfaces:**

- Consumes: Task 1 transitions, Task 2 filters.
- Produces:
  - `authority.Member` gains `left bool` (status Left) and `canAct bool` (the person can act); `statusActive` is replaced by `current` (status Active or Inactive). `maySetManager` refuses with `ErrManagerNotEligible` only when `mgr.left || !mgr.canAct` ("manager has left"); `mayUnlinkManager` relaxes for `current.left || !current.canAct`; `reportingHolds` reads `current`. `active` (Active and can act) keeps its meaning for `GuardLastOwner` and the fresh actor.
  - `type SwitchOffUserCommand struct{ TenantID tenant.ID; MembershipID membership.ID; Reason string; Actor authority.Actor }`; `SwitchOffUserHandler.Handle(ctx, cmd) error`: under the tenant lock, `actor.MayDeactivate(target, owners)` (rank, ownership gate, last Active owner), `m.SwitchOff`, then when an event was recorded: read the person's other memberships in the same transaction (`otherCurrent` = the person has an Active or Inactive membership in another company; the in-transaction read `lockReturning` uses, so `TestArch_PersonGuard_ReadsMembershipsOnItsOwnTransaction` keeps passing; Task 7 reuses it). Only when `otherCurrent` is false (pre-flight F1): end a still-valid temporary password (`p.ExpireTemporaryPassword`) and cancel the person's pending email change (today's `leaveCredentials`, user_management.go:182-193); when true leave both untouched, and in both cases rotate the stamp (`rotateStampIfChanged(..., "switched_off", now)`); this company's refresh families are revoked by the `MembershipSwitchedOffV1` subscriber (Task 1), the other company's are not.
  - `MarkMemberLeftCommand` / `MarkMemberLeftHandler` = today's `DeactivateUserCommand` / handler renamed; the plan is resolved for a member whose status `IsCurrent()`; everything else unchanged (hand-over, reports, requests) except credentials: `leaveCredentials` runs only when `otherCurrent` is false (pre-flight F1), the same rule as switch-off.
  - Reactivate: `mayReturn` answers `ErrMemberNotLeft` (wraps `membership.ErrNotLeft`) for an Inactive member; Active stays `ErrMemberAlreadyActive`. Still issues a temporary password (Task 7 adds the person-active-elsewhere exception).
  - Routes (plural nouns, pre-flight F2: `TestArch_RoutesUsePluralNouns` refuses a segment that does not end in `s`; the arch test is neither weakened nor allowlisted, and neither `switch-offs` nor `departures` needs an entry): `POST /api/v1/users/{userId}/switch-offs` (body `SwitchOffUserRequest{reason}`, gate `p.Users.Deactivate`, `writable`, answers 200 `UserDto` through `answerUser`); `POST /api/v1/users/{userId}/departures` replaces `/deactivate` (body `MarkUserLeftRequest`, today's `DeactivateUserRequest` renamed); `/reactivate` unchanged path. Error codes: `user_left` (409, "this member has left; reactivate them"), `user_not_left` (409, "this member is switched off; activate them").
- Test helper: `cmd/api` e2e harness (existing `fixture*_e2e_test.go` helpers).

- [ ] **Step 1: Write the failing policy tests**

```go
func TestMaySetManager_InactiveManagerAccepted(t *testing.T) // nil error
func TestMaySetManager_LeftManagerRefused(t *testing.T)      // errors.Is(err, ErrManagerNotEligible)
func TestMaySetManager_SuspendedPersonRefused(t *testing.T)  // canAct false → ErrManagerNotEligible
func TestReportingHolds_InactiveManagerStillOrders(t *testing.T) // re-level under an Inactive manager is checked (ErrRoleLevelBreaksReporting)
```

- [ ] **Step 2: Write the failing command tests** (fakes from `doubles_test.go`):

```go
func TestSwitchOff_ActiveMember(t *testing.T)            // status Inactive; one SwitchedOffEvent; stamp rotated; temporary password ended
func TestSwitchOff_RefusesTheLastActiveOwner(t *testing.T) // errors.Is(err, authority.ErrLastOwnerProtected) (the existing last-owner sentinel, errors.go:24; pre-flight F9)
func TestSwitchOff_PersonInAnotherCompanyKeepsCredential(t *testing.T) // (pre-flight F1) person also Active in company B with a temporary password and a pending email change: switch off in A leaves both untouched, only A's families revoked, B's alive; the same person with no other membership loses both
func TestMarkMemberLeft_PersonInAnotherCompanyKeepsCredential(t *testing.T) // same two cases for mark as left
func TestSwitchOff_LeftMemberIsUserLeft(t *testing.T)    // errors.Is(err, membership.ErrLeft)
func TestMarkMemberLeft_FromInactiveRunsTheHandover(t *testing.T) // plan recorded on LeftEvent; handover row inserted
func TestReactivate_InactiveIsNotLeft(t *testing.T)      // errors.Is(err, ErrMemberNotLeft); no attempt spent
```

- [ ] **Step 3: Write the failing e2e tests** in `cmd/api/account_states_e2e_test.go`:

```go
func TestE2E_SwitchOff_ThenSignInIsRefused(t *testing.T)   // POST switch-offs 200 status "inactive"; login of that member → 401 invalid_credentials
func TestE2E_SwitchOff_KeepsReportsAndLeads(t *testing.T)  // reports_to of their reports unchanged; GET crm leads?assignee_status=left excludes their leads
func TestE2E_MarkLeft_ReplacesDeactivate(t *testing.T)     // POST departures 200 status "left"; POST /deactivate 404
func TestE2E_Reactivate_SwitchedOffIs409UserNotLeft(t *testing.T)
```

(`TestE2E_SwitchOff_KeepsTheOtherCompanysSession` lands in Task 7, once a person can be active in two companies at the database level; the credential rule above is covered here by the fake-repository unit tests.)

- [ ] **Step 4: Run to verify they fail**

Run: `go test ./internal/identity/domain/authority/... ./internal/identity/app/command/... -run 'Manager|ReportingHolds|SwitchOff|MarkMemberLeft|Reactivate_Inactive|PersonInAnotherCompany' && go test -tags=integration ./cmd/api -run 'TestE2E_SwitchOff|TestE2E_MarkLeft|TestE2E_Reactivate_Switched'`
Expected: FAIL.

- [ ] **Step 5: Implement** per Interfaces; update existing tests that call `/deactivate` or `DeactivateUser*` (rename only).

- [ ] **Step 6: Run** step 4 commands, then `go test ./internal/identity/... && go test -tags=integration ./cmd/api/... ./internal/identity/... && task test:arch` — PASS.

- [ ] **Step 7: Commit** `feat(identity): switch off, mark as left and reactivate members; inactive managers stay eligible`.

---

### Task 5: Bulk activation with temporary passwords (go, `capable`)

**Files:**

- Create: `internal/identity/app/command/user_activation.go`, `user_activation_test.go`
- Modify: `internal/identity/app/command/joining_credentials.go:50-73` (`lockReturning` gains the zero-`addr` skip and the `returningPerson` answer here, not in Task 7; pre-flight F12)
- Modify: `internal/identity/app/app.go` (Commands.ActivateUsers), `internal/identity/ports/{http.go,users_http.go,dto.go,errcodes.go}`, `internal/identity/ports/authn/idempotency_scope.go:13-113` (+ `idempotency_scope_test.go`)
- Modify: `internal/common/config/{config.go:226-236,312-316,420-424,validate.go:277}`, `config_test.go`, `validate_test.go`, `cmd/api/main.go:591-605,936-940`
- Modify: `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` 5m, route-gate table
- Test: `cmd/api/user_activation_e2e_test.go` (new)

**Interfaces:**

- Consumes: Task 1 `Membership.Activate`, Task 4 handlers' authority writer.
- Produces:
  - No "usable password" predicate (pre-flight F7): `person_existed` means "the person is Active in another company" and nothing else, so activation decides the credential from `activeElsewhere` alone. A person Active nowhere always gets a new temporary password, whether they have their own password, an expired temporary one, or (Plan 2's imported people, `person.NewAwaitingActivation`, no password hash) no credential at all; this is the ADR 0078 rule for add-member. `HasUsablePassword` is not written, and Plan 2 does not extend it.
  - `lockReturning(ctx, persons, memberships, id, addr, joining) (returningPerson, error)` moves here from Task 7 (pre-flight F12), see Task 7 for its full contract: this task adds `type returningPerson struct{ person *person.Person; activeElsewhere bool }`, the zero-`addr` skip (no address check, no `ErrEmailHasActiveMembership`) and `activeElsewhere` = an Active ref whose tenant ≠ `joining`; the joins keep passing their typed address until Task 7.
  - `const ActivationBatchMax = 50` (members activated per call; Argon2 hashing bounds it).
  - `type ActivateUsersCommand struct{ TenantID tenant.ID; MembershipIDs []membership.ID; AllInactive bool; Reason string; Actor authority.Actor }` — exactly one of `MembershipIDs` (1..50, distinct) or `AllInactive`.
  - `type ActivatedUser struct{ MembershipID membership.ID; DisplayName string; Email string; TemporaryPassword string; PersonExisted bool }` (name and email from the member's person, read in the same transaction; pre-flight F3), `type SkippedUser struct{ MembershipID membership.ID; Code string }`, `type ActivateUsersResult struct{ Activated []ActivatedUser; Skipped []SkippedUser; Remaining int; NotAllowed int }`.
  - `func (h ActivateUsersHandler) Handle(ctx context.Context, cmd ActivateUsersCommand) (ActivateUsersResult, error)`:
    1. `cmd.Actor.MayReturnMembersIn(tenant)` (owner/admin tier or staff with `platform.users.manage`; never impersonating) before anything.
    2. One attempt spent from the new per-acting-person budget (`user_activation`), then a precheck outside any transaction: the candidate members (the ids, or every Inactive member ordered `joined_at, id`), `MayReturnMember` per member (failures → `Skipped{code}` for named ids, counted in `NotAllowed` for `AllInactive`), the first 50 allowed taken, `Remaining` = allowed Inactive members beyond them.
    3. For each taken member whose person has no Active membership in another company (`ListAllForPerson`, outside the transaction; pre-flight F7): a temporary password from `temporaryPasswords.issue` (same generator, policy and Argon2 gate as the admin reset), hashed before the transaction.
    4. One transaction under the tenant authority lock: per member in membership-id order, `updateMember` → `mayReturn`-equivalent check on fresh facts → `lockReturning` with a zero address (returns the person and `activeElsewhere`; pre-flight F12) → `m.Activate(reason)` → when `!activeElsewhere`, `joiningCredentials.issue` (must-change, lifetime, families revoked) else `PersonExisted: true` and the credential untouched; each activated entry also carries the person's display name and email (pre-flight F3). A member whose state changed since the precheck (no longer Inactive, or `activeElsewhere` now false while no password was hashed) is `Skipped{code: "changed"}` and not touched.
    5. All or nothing: any non-skip error rolls the whole call back and no password is returned.
  - Skip codes: `not_inactive` (Active), `left` (use reactivate), `not_found`, `insufficient_rank`, `forbidden`, `changed`.
  - Route `POST /api/v1/users/activations`: gate `p.Users.Reactivate`, `writable`; body `ActivateUsersRequest{membership_ids: uuid[]|null, all_inactive: bool, reason?: string}` (400 `invalid_body` when both or neither are given, or more than 50 ids); 200 `ActivateUsersResponse{activated: [{membership_id, name, email, temporary_password?, person_existed}], skipped: [{membership_id, code}], remaining: int, not_allowed: int}`; 429 `rate_limited` + Retry-After from the budget; 503 `service_busy` from the Argon2 gate. `Cache-Control: no-store`.
  - Idempotency: the route is `idempotency.Ineligible` (the stored answer would hold temporary passwords readable).
  - Config: `RateLimit.UserActivation RouteLimit \`koanf:"user_activation"\``default`{PerMinute: 1, Burst: 20}` (20 calls × 50 = 1,000 members before the budget waits).

- [ ] **Step 1: Write the failing tests**

```go
func TestActivateUsers_ActiveNowhereGetsAPassword(t *testing.T) // pre-flight F7: three Inactive members whose persons are Active nowhere, one with their own password, one with an expired temporary one, one with no credential at all (hash empty): each gets TemporaryPassword != "" and PersonExisted false
func TestActivateUsers_ActiveElsewhereKeepsTheCredential(t *testing.T) // person Active in another company: TemporaryPassword "" and PersonExisted true, hash and temporary password untouched, no families revoked
func TestActivateUsers_NamesEachActivatedMember(t *testing.T) // pre-flight F3: every ActivatedUser carries DisplayName and Email of its person
func TestLockReturning_ZeroAddressSkipsTheAddressCheck(t *testing.T) // pre-flight F12: zero addr, person with an Active membership elsewhere → returningPerson{activeElsewhere: true}, no ErrEmailHasActiveMembership
func TestActivateUsers_AllInactive_PagesByCap(t *testing.T) // 120 Inactive: Activated 50, Remaining 70; second call 50/20; third 20/0
func TestActivateUsers_SkipsWhatItMayNot(t *testing.T)  // named Active → "not_inactive"; Left → "left"; an owner (rank) → "insufficient_rank"
func TestActivateUsers_AllInactive_NotAllowedCounted(t *testing.T) // an Inactive owner is NotAllowed 1, never in Activated, Remaining excludes them
func TestActivateUsers_RefusedInImpersonation(t *testing.T) // authority.ErrImpersonationNotAllowed; no attempt spent
func TestActivateUsers_OneAttemptPerCall(t *testing.T)   // the fake limiter records exactly one spend for 50 members
func TestActivateUsers_RollsBackOnFailure(t *testing.T)  // a failing person write on the 3rd member: no member activated, no password returned
func TestIdempotencyScope_ActivationsIneligible(t *testing.T) // POST /api/v1/users/activations → idempotency.Ineligible
```

and `cmd/api/user_activation_e2e_test.go`:

```go
func TestE2E_Activations_TemporaryPasswordSignsInWithForcedChange(t *testing.T) // create, switch off (ends the temporary password), activate → temporary_password; login with it → 200 must_change_password true
func TestE2E_Activations_ActiveNowhereGetsANewPassword(t *testing.T) // pre-flight F7: member who changed their own password, switched off, activated → temporary_password issued, person_existed false, name and email in the answer; the old password is refused, the temporary one signs in (the person_existed true case is Task 7's multi-company e2e)
func TestE2E_Activations_BodyRules(t *testing.T)            // both fields → 400; 51 ids → 400; a manager-tier caller → 403
func TestE2E_Activations_BudgetSpent(t *testing.T)          // Burst+1 calls → 429 with Retry-After
```

- [ ] **Step 2: Run to verify they fail**

Run: `go test ./internal/identity/... -run 'ActivateUsers|LockReturning|IdempotencyScope_Activations' && go test -tags=integration ./cmd/api -run TestE2E_Activations`
Expected: FAIL.

- [ ] **Step 3: Implement** per Interfaces; config defaults, validation row and `main.go` limiter (`tokenAttempts.userActivation`).

- [ ] **Step 4: Run** step 2, then `go test ./... && go test -tags=integration ./cmd/api/... && task test:arch` — PASS.

- [ ] **Step 5: Commit** `feat(identity): bulk activation answers each temporary password once`.

---

### Task 6: Several active companies; choose one at sign-in (go, `capable`)

**Files:**

- Create: `migrations/20261207000002_identity_memberships_multi_company.sql`, `internal/identity/app/command/company_session.go`, `company_session_test.go`, `internal/identity/app/query/company_choices.go`, `company_choices_test.go`
- Modify: `internal/identity/domain/membership/repository.go:17-23,40-78`, `membershiptest/fake_repository.go:77-95,176-190`, `internal/identity/adapters/membership_repository_pg.go:35-60,162-190,700-740`
- Modify: `internal/identity/adapters/sql/persons.sql:92-141` (+ sqlc), `memberships.sql:1-6`, `internal/identity/adapters/auth_router_pg.go:22-140`
- Modify: `internal/identity/app/command/login.go:25-60,164-215,393-573,587-603,750-860`, `refresh.go:292-307`, `register_tenant.go:266-285,417`, `user_create.go:234-243,446-452`, `user_management.go:401` (drop `ErrAlreadyActive` branches; behaviour kept by explicit checks until Task 7)
- Modify: `internal/identity/app/jwt/jwt.go:37-60,213-330`, `jwt_test.go`
- Modify: `internal/identity/ports/{http.go:49-80,552-620,dto.go:38-64,errcodes.go}`, `cmd/api/main.go:538-545,604-616` (rate limit, wiring), `internal/common/config/config.go` (`company_choice` budget)
- Modify: `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` 5m, route-gate table
- Test: `internal/identity/app/command/login_company_choice_test.go` (new), `internal/identity/adapters/auth_router_integration_test.go` (new), `cmd/api/company_choice_e2e_test.go` (new)

**Interfaces:**

- Produces:
  - Migration: `DROP INDEX identity.uq_memberships_person_active; CREATE INDEX idx_memberships_person_active ON identity.tenant_memberships (person_id) WHERE status = 'active';` and the table comment without "Single-Active-Membership".
  - Repository: `ErrAlreadyActive` deleted; `GetActiveForPerson` replaced by `GetActiveForPersonInTenant(ctx, tenantID tenant.ID, personID person.ID) (*Membership, error)` (backs refresh; `GetActiveMembershipByPersonAndTenant` exists) and `ListActiveForPerson(ctx, personID person.ID) ([]*Membership, error)` (platform scope, tenant order). `register_tenant.go` and `user_create.go` keep refusing a person with any Active membership via `len(ListActiveForPerson) > 0` until Task 7.
  - `type SignInCompany struct{ MembershipID membership.ID; TenantID tenant.ID; Slug string; DisplayName string; TenantStatus tenant.Status }` (command package).
  - `AuthRouter.ResolveByEmail(ctx, e email.Address) (*person.Person, []SignInCompany, error)` — sqlc `GetPersonAndActiveMembershipsByEmail :many` (persons LEFT JOIN active memberships JOIN tenants, ordered by `lower(t.display_name), m.id`); still one round trip on every branch. `AuthRouter.SignInCompanies(ctx, personID person.ID) ([]SignInCompany, error)` — same columns by person id.
  - Login decision after the password verified: `usable` = companies whose `TenantStatus.MembersMaySignIn()`. None → today's branches (no membership: invalid credentials; tenant status: its 403). One usable → today's session. More than one → `*CompanyChoiceRequiredError{Choice CompanyChoice}` after clearing the attempt in its own transaction (person re-read under SHARE: hash still the verified one, `MaySignIn`, temporary password not expired) — no family, no session.
  - `type CompanyChoice struct{ Token string; ExpiresAt time.Time; Companies []SignInCompany }`.
  - jwt: `CompanyChoiceAudienceClaim = "leadkart-company-choice"`, `CompanyChoiceTTL = 5 * time.Minute`; `func (i *Issuer) IssueCompanyChoice(personID, securityStamp string, offered []string) (token string, expiresAt time.Time, err error)` (claims: `sub`, `stamp`, `offered` membership ids, `jti`); `func (i *Issuer) VerifyCompanyChoice(token string) (CompanyChoiceClaims, error)`; `Verify` keeps its closed audience set, so a choice token is never an access token, and `VerifyCompanyChoice` refuses the API audiences.
  - Session opener (extracted from `LoginHandler.Handle` steps 5-8 and `openSession`, login.go:399-573): `sessionOpener.open(ctx, sessionStart) (LoginResult, error)`, used by login, the choice and (Task 7) the switch. The person re-read under SHARE refuses: login → stored hash ≠ verified hash (wrong-password answer, unchanged); choice/switch → `SecurityStamp` ≠ the token's stamp (`ErrCompanyChoiceExpired` / `ErrSessionStale`). `checkSessionTarget` unchanged. `replaceSession(ctx, id, family, reason)` takes the revoke reason (`session_replaced`; `company_switched` in Task 7).
  - `type ChooseCompanyCommand struct{ Token string; MembershipID membership.ID; DeviceLabel string }`; `ChooseCompanyHandler.Handle(ctx, cmd) (LoginResult, error)`; errors `ErrCompanyChoiceExpired` (bad, expired or stale token), `ErrCompanyNotOffered` (id not in `offered`), plus the existing `ErrAccountSuspended`, `ErrTemporaryPasswordExpired`, `ErrTenantSuspended`, `ErrTenantNotActive`.
  - `query.CompanyChoicesHandler.Handle(ctx, token string) (CompanyChoiceView, error)` — verifies the token, answers the offered companies still sign-in-able (`SignInCompanies` filtered by `offered` and `MembersMaySignIn`) with `ExpiresAt`.
  - Routes (all `security: []`, under the `/api/v1/auth/` credential prefix, so never idempotent-replayed):
    - `POST /api/v1/auth/login` → unchanged 200, or **403** `company_choice_required` problem with extensions `company_choice_token`, `expires_at`, `companies: [CompanyOptionDto]` (schema `CompanyChoiceRequiredProblem`; Auth0's `mfa_required` shape).
    - `POST /api/v1/auth/login/companies` body `CompanyChoiceListRequest{company_choice_token}` → 200 `CompanyChoiceListResponse{companies, expires_at}`; 401 `company_choice_expired`.
    - `POST /api/v1/auth/login/company` body `CompanyChoiceRequest{company_choice_token, membership_id, device_label?}` → 200 `LoginResponse`; 401 `company_choice_expired`; 422 `validation_failed` with `fields.membership_id: ["not_offered"]`; 403 as login.
  - `CompanyOptionDto{membership_id, tenant_id, company_name}`.
  - Rate limit: both choice routes spend a new per-person budget `company_choice` (default `{PerMinute: 10, Burst: 10}`) keyed by the token's subject after verification (an unverifiable token is 401 before any budget); add them to `tokenLimitedRoutes`.
  - Refresh (refresh.go:292-307): `GetActiveForPersonInTenant(family.TenantID(), person)`; not found → revoke the family (`membership-not-active`) and `ErrRefreshRejected`. The "moved to a different tenant" branch is deleted.

- [ ] **Step 1: Write the failing tests**

```go
// jwt_test.go
func TestCompanyChoice_RoundTrip(t *testing.T)              // claims carry sub, stamp, offered; ExpiresAt == now+5m
func TestVerify_RejectsCompanyChoiceAudience(t *testing.T)  // Verify(choiceToken) → ErrInvalidToken
func TestVerifyCompanyChoice_RejectsAccessToken(t *testing.T)
// login_company_choice_test.go
func TestLogin_TwoCompaniesAnswersAChoice(t *testing.T)     // errors.As *CompanyChoiceRequiredError; 2 companies by display name; no family added; attempt count cleared
func TestLogin_SuspendedSecondCompanyIsNotAChoice(t *testing.T) // one usable → LoginResult for it
func TestLogin_WrongPasswordNeverRevealsCompanies(t *testing.T) // invalid credentials, no choice
func TestChooseCompany_OpensTheSession(t *testing.T)        // LoginResult.TenantID == chosen; family TenantID == chosen; other families revoked session_replaced
func TestChooseCompany_NotOffered(t *testing.T)             // ErrCompanyNotOffered
func TestChooseCompany_PasswordChangedSince(t *testing.T)   // stamp rotated → ErrCompanyChoiceExpired
func TestChooseCompany_CompanySuspendedSince(t *testing.T)  // ErrTenantSuspended, no family
func TestRefresh_StaysInTheFamilysCompany(t *testing.T)     // person active in A and B, family of B → new token for B
func TestRefresh_SwitchedOffInThatCompany(t *testing.T)     // B membership Inactive → ErrRefreshRejected, family revoked
// auth_router_integration_test.go (tag integration)
func TestResolveByEmail_EveryActiveCompany(t *testing.T)    // two active, one inactive: two rows with names and statuses
// cmd/api/company_choice_e2e_test.go
func TestE2E_CompanyChoice_FullFlow(t *testing.T)           // 403 company_choice_required → /login/companies 200 → /login/company 200 → GET capabilities tenant_id == chosen
func TestE2E_CompanyChoice_ExpiredToken(t *testing.T)       // injected clock +6m → 401 company_choice_expired
```

- [ ] **Step 2: Run to verify they fail**

Run: `go test ./internal/identity/app/... -run 'CompanyChoice|Verify_Rejects|Login_|ChooseCompany|Refresh_' && go test -tags=integration ./internal/identity/adapters -run TestResolveByEmail && go test -tags=integration ./cmd/api -run TestE2E_CompanyChoice`
Expected: FAIL.

- [ ] **Step 3: Implement** per Interfaces. Keep every existing login test green (the extraction is behaviour-preserving for one company).

- [ ] **Step 4: Run** step 2, then `task sqlc:check && go test ./... && go test -tags=integration ./internal/identity/... ./cmd/api/... && task test:arch` — PASS.

- [ ] **Step 5: Commit** `feat(identity): a person active in several companies chooses one at sign-in`.

---

### Task 7: Switch company, companies in capabilities, joins keep the credential (go, `capable`)

**Files:**

- Modify: `internal/identity/app/command/company_session.go` (switch), `joining_credentials.go:20-73`, `user_create.go:220-310`, `register_tenant.go:180-290,360-420`, `user_management.go:287-433` (reactivate), `user_activation.go` (uses the new `lockReturning` answer)
- Modify: `internal/identity/app/query/capabilities.go`, `internal/identity/ports/{http.go:60-80,me_http.go,dto.go:214-255,901-905,users_http.go:327-350,620-660,errcodes.go:29-33,349-352}`
- Modify: `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` 5m (closing the section: every renamed route and topic, "a development database is recreated"), route-gate table
- Test: `internal/identity/app/command/{company_session_test.go,joining_one_connection_integration_test.go,reactivate_user_credentials_test.go,create_user_test.go}`, `cmd/api/multi_company_e2e_test.go` (new); update `cmd/api/account_recovery_reactivation_e2e_test.go` (its `person_active_elsewhere` cases become `person_existed`)

**Interfaces:**

- Consumes: Task 6 `sessionOpener`, `SignInCompanies`, Task 5 activation.
- Produces:
  - `returningPerson` and `lockReturning` exist since Task 5 (pre-flight F12: `type returningPerson struct{ person *person.Person; activeElsewhere bool }`; `func lockReturning(ctx, persons person.Repository, memberships membership.Repository, id person.ID, addr email.Address, joining tenant.ID) (returningPerson, error)`, still the one in-transaction reader, the arch test `TestArch_PersonGuard_ReadsMembershipsOnItsOwnTransaction` keeps passing unchanged; a zero `addr` skips the address check; `activeElsewhere` = an Active ref whose tenant ≠ `joining`). This task removes the typed-address refusal: `lockReturning` no longer returns `ErrEmailHasActiveMembership` for any caller. The switch-off and mark-left handlers (Task 4) reuse its in-transaction membership read for `otherCurrent` (pre-flight F1).
  - Joins (`POST /users` reusing a person, `RegisterTenant` owner): a person active elsewhere joins without a credential change (`PersonExisted: true`, the typed initial password is ignored); a person active nowhere keeps ADR 0078 (initial password issued), the same rule bulk activation applies (pre-flight F7). `ErrEmailHasActiveMembership`, `ErrPersonActiveElsewhere`, codes `email_has_active_membership`, `person_active_elsewhere` are deleted.
  - Reactivate (Left → Active): a person active elsewhere gets no new password; answer `ReactivateUserResponse{temporary_password?: string, person_existed: bool}` (replaces `TemporaryPasswordResponse` on this route only; the reset routes keep it).
  - Activation: `PersonExisted` = `activeElsewhere` (already so since Task 5; pre-flight F7).
  - `type SwitchCompanyCommand struct{ PersonID person.ID; Stamp string; CurrentFamily refreshtoken.FamilyID; MembershipID membership.ID; DeviceLabel string }`; `SwitchCompanyHandler.Handle(ctx, cmd) (LoginResult, error)`: target must be an Active membership of the person (`ErrCompanyNotYours`), its tenant sign-in-able, then `sessionOpener.open` with revoke reason `company_switched` (the one-device rule: the new family is the person's one session).
  - Route `POST /api/v1/auth/company-switches` (plural noun for the arch gate `TestArch_RoutesUsePluralNouns`, never allowlisted; pre-flight F2; signed in, fresh stamp; refused 403 `impersonation_not_allowed` for an impersonation token; must-change tokens get the usual 403 `password_change_required`): body `SwitchCompanyRequest{membership_id}` → 200 `LoginResponse`; 422 `fields.membership_id: ["not_yours"]`; 403 tenant codes. Spends the `company_choice` budget keyed by person; in `tokenLimitedRoutes`.
  - `CapabilitiesDto.companies: CompanyOptionDto[]` — the caller's sign-in-able companies, read fresh (not from the capabilities cache, like `password_policy`); `[]` for an impersonation token.

- [ ] **Step 1: Write the failing tests**

```go
func TestSwitchCompany_OpensTheOtherCompany(t *testing.T)            // LoginResult.TenantID == B; old family revoked company_switched
func TestSwitchCompany_RefusesAMembershipThatIsNotYours(t *testing.T) // another person's membership → ErrCompanyNotYours; own Left membership → ErrCompanyNotYours
func TestCreateUser_PersonActiveElsewhereKeepsTheirPassword(t *testing.T) // PersonExisted true; person hash unchanged; no families revoked
func TestCreateUser_PersonActiveNowhereGetsTheInitialPassword(t *testing.T) // ADR 0078 unchanged
func TestReactivate_PersonActiveElsewhereGetsNoPassword(t *testing.T) // answer "" and PersonExisted true
func TestActivateUsers_ActiveElsewhereExpiredTemporaryKept(t *testing.T) // PersonExisted true, no password (the other company resets); a person active nowhere with the same expired temporary password gets a new one (pre-flight F7)
func TestCapabilities_Companies(t *testing.T)                          // two entries; impersonation → []
// cmd/api/multi_company_e2e_test.go
func TestE2E_MultiCompany_JoinSecondCompany(t *testing.T)   // same email added to company B → 201 person_existed true; login → 403 company_choice_required with A and B
func TestE2E_MultiCompany_Switch(t *testing.T)              // session in A → POST company-switches B → capabilities tenant_id B; A's old refresh token → 401
func TestE2E_SwitchOff_KeepsTheOtherCompanysSession(t *testing.T) // Review Focus 1: switched off in A, B refresh still 200, B sign-in still works
func TestE2E_MarkLeft_KeepsTheOtherCompanysSession(t *testing.T)
func TestE2E_SwitchOff_KeepsTheOtherCompanysCredential(t *testing.T) // pre-flight F1: person with a temporary password issued by B and active in both: switched off in A, still signs in to B with it (must-change unchanged), pending email change intact
func TestE2E_Activations_ActiveElsewhereKeepsCredential(t *testing.T) // pre-flight F7: Inactive in A, active in B: activated in A → person_existed true, no temporary_password, B password still signs in
func TestE2E_Switch_RefusedWhileImpersonating(t *testing.T) // 403 impersonation_not_allowed
```

- [ ] **Step 2: Run to verify they fail**

Run: `go test ./internal/identity/app/... -run 'SwitchCompany|CreateUser_Person|Reactivate_PersonActive|ActivateUsers_ActiveElsewhere|Capabilities_Companies' && go test -tags=integration ./cmd/api -run 'TestE2E_MultiCompany|KeepsTheOtherCompanys|TestE2E_Activations_ActiveElsewhere|TestE2E_Switch_'`
Expected: FAIL.

- [ ] **Step 3: Implement** per Interfaces; update or delete the tests that asserted the one-active rule (`ErrAlreadyActive`, `person_active_elsewhere`, `email_has_active_membership`).

- [ ] **Step 4: Run the Go heavy check for the identity side**

Run: `go vet ./... && go test ./... && go test -tags=integration ./internal/identity/... ./internal/crm/... ./internal/tasks/... ./internal/common/... ./cmd/api/... && task test:arch && task sqlc:check`
Expected: PASS.

- [ ] **Step 5: Commit** `feat(identity): switch company; people active elsewhere keep their password`.

---

### Task 8: Web contract regeneration and the three-state vocabulary (web, `standard`)

**Files:**

- Regenerate: `src/lib/api/generated/**` (`LEADKART_GO_DIR=D:/tmp/lkgo-import npm run openapi:codegen -- --update`, pins Go's `feat/import` HEAD after Task 7)
- Modify: `src/lib/features/auth/view-models.ts:11-15`, `src/lib/features/users/{types.ts:32,50,api.ts:153-175,queries.ts:137-142,317-372,view-models-team.ts:19-22,view-models-hierarchy.ts:24,view-models-lifecycle.ts:22-37,101 (isTransferTarget; pre-flight F13/F18),schemas.ts:44,deactivate-errors.ts}` (rename to `leave-errors.ts`), `src/lib/features/operator/people/components/PersonDetail.svelte:120` (the operator person pane still pairs `userStatus` with a Badge; it moves to `StatusPill` too, pre-flight F18), `src/lib/features/roles/permissions-catalogue.ts` (`identity.users.deactivate` / `identity.users.reactivate` descriptions ("Suspend a member" / "Lift a member suspension", lines 116-117) become "Switch off or mark a member as left" / "Activate or reactivate a member"; pre-flight F19), `components/{TeamApp.svelte,MemberDetail.svelte,ManagerSelectorDrawer.svelte:24,41,TransferReportsDialog.svelte:26,45,OrgTreeNode.svelte,DeactivateUserDialog.svelte}` (rename to `MarkAsLeftDialog.svelte`), `member-picker.svelte.ts`
- Modify: `src/lib/features/leads/{schemas.ts:57,view-models.ts:274}`, `src/lib/features/account-recovery/schemas.ts` (reactivate answer)
- Modify e2e fixtures/specs that name the old contract: `tests/e2e/{team,leaver-handover,leaver-book,org-hierarchy,hierarchy,tenant-user-management,account-recovery}.spec.ts`, `tests/a11y/routes.spec.ts`, `tests/unit/contract/fixture-contract.test.ts` data if it lists paths
- Test: `tests/unit/features/users/{view-models-team,view-models,people-lifecycle,api,pickers}.test.ts`, `tests/unit/features/auth/view-models.test.ts` (or where `userStatus` is tested)

**Interfaces:**

- Consumes: generated `UserDto.status: 'active' | 'inactive' | 'left'`, `UserStatusCountsDto`, `MemberNameDto.status`, `SearchMembersResponse` item `status`, `MarkUserLeftRequest`, `ReactivateUserResponse`.
- Produces:
  - `userStatus` map: `active` → `{label: 'Active', variant: 'success'}`, `inactive` → `{label: 'Inactive', variant: 'warning'}`, `left` → `{label: 'Left', variant: 'neutral'}`; `export const USER_STATUS_OPTIONS: StatusPillOption[]` built from it (exported from `#lib/features/auth/index.ts`).
  - Every member status on screen is `<StatusPill value={m.status} options={USER_STATUS_OPTIONS} />` (TeamApp row, MemberDetail header badge and reports list, OrgTreeNode, operator `PersonDetail`): every Badge + `userStatus` pair is migrated in this commit (pre-flight F18; `grep -rn "userStatus" src` must show no Badge pairing afterwards).
  - `UserStatusFilter = 'active' | 'inactive' | 'left' | 'all'`; `UserFilters.manager?: 'none' | 'left'`; `TEAM_STATUSES = ['active','inactive','left','all']`; `TEAM_LINES = ['none','left']`.
  - Leaver logic keys on `left`: `attributionName` and `memberFilterOptions` ("(left)" when `status === 'left'`), MemberDetail hand-over / reports / reactivate offers (`status === 'left'`), `attachHandovers` rows, `leaverReportsQuery` (`manager: 'left'`), hierarchy view (`manager: 'left'`), leads `assignee_status: 'left'`.
  - Allowed targets: `isTransferTarget` → `u.status !== 'left'`; ManagerSelectorDrawer and TransferReportsDialog read `status !== 'left'` from names; member picker options of an Inactive member read "<name> · Inactive".
  - Gateway: `markMemberLeft(membershipId, body: MarkUserLeftRequest): Promise<UserDto | null>` (`/v1/users/{id}/departures`) replaces `deactivateUser`; `deactivateUserMutation` → `markMemberLeftMutation`; `reactivateUser(membershipId): Promise<ReactivateUserResponse>`.
  - TeamApp status chips: Active, Inactive, Left with `members.meta?.{active,inactive,left}`; the line filter option `{ value: 'left', label: 'Manager has left' }`; `onReturning` sets `status: 'all'`.

- [ ] **Step 1: Regenerate the contract** and run `npm run check` to list every break (that list is this task's work).

- [ ] **Step 2: Write the failing unit tests** (data from the seeded faker, `tests/support/fake/`, overriding only `status`):

```ts
it('userStatus names the three states', ...)                    // left → { label: 'Left', variant: 'neutral' }, inactive → 'Inactive'/'warning'
it('attributionName marks only a member who left', ...)         // status inactive → plain name; left → "Name (left)"
it('isTransferTarget accepts an inactive member, never a leaver', ...)
it('teamListParams reads status=left and line=left', ...)       // { status: 'left', filters: { manager: 'left' } }
it('markMemberLeft posts to departures', ...)                    // api.test.ts: path '/v1/users/<id>/departures'
it('a picker option of an inactive member says so', ...)        // label ends with ' · Inactive'
```

- [ ] **Step 3: Run to verify they fail**

Run: `npx vitest run tests/unit/features/users tests/unit/features/auth`
Expected: FAIL.

- [ ] **Step 4: Implement** per Interfaces (renames via `git mv`), update the e2e fixtures to the new paths and values.

- [ ] **Step 5: Run**

Run: `npx vitest run tests/unit/features tests/unit/contract && npm run check && npm run lint && npm run lint:dead && npm run arch:check && npm run openapi:check && npm run build && E2E_MOCK_PORT_BASE=<yours> E2E_APP_PORT_BASE=<yours> npx playwright test tests/e2e/team.spec.ts tests/e2e/leaver-handover.spec.ts tests/e2e/leaver-book.spec.ts tests/e2e/org-hierarchy.spec.ts tests/e2e/hierarchy.spec.ts tests/e2e/tenant-user-management.spec.ts tests/e2e/account-recovery.spec.ts --project=chromium`
Expected: PASS.

- [ ] **Step 6: Commit** `feat(team): members are active, inactive or left (contract from leadkart-go feat/import)`.

---

### Task 9: Shared PickTable from the hand-over panel (web, `standard`)

**Files:**

- Create: `src/lib/components/data/PickTable.svelte`
- Modify: `src/lib/components/data/HandoverPanel.svelte` (composes PickTable), `src/lib/components/data/index.ts`, `src/routes/(dev)/styleguide/Patterns.svelte` (catalogue entry)
- Test: `tests/unit/components/pick-table.test.ts` (new); existing hand-over e2e stays green

**Interfaces:**

- Produces: `PickTable.svelte` (generics `T extends { id: string }`), props:
  - `list: InfiniteList<T>`, `columns: DataTableColumn<T>[]`, `resetKey: string`, `noun: string`, `caption: string`, `rowLabel: (row: T) => string`, `empty: Snippet`, `mayAct: boolean`
  - `selectedLabel: (count: number) => string`, `allLabel: string`, `onPick: (ids: string[]) => void` (empty array means "all")
  - `busy?: boolean` (disables both buttons)
    It owns `createBulkSelection(() => resetKey)`, renders the two buttons (selected = primary, disabled at 0; all = secondary) above `DataTable` with `selection: { mode: 'multi', state, rowLabel: (r) => \`Select ${rowLabel(r)}\` }`and`pagination: { mode: 'cursor', list }`, exactly as HandoverPanel does today (HandoverPanel.svelte:35-104; the file has 104 lines, pre-flight F13).
  - HandoverPanel keeps its props and the waiting card, and passes `selectedLabel = (count) => $_('common.transfer.reassignSelected', { values: { nouns: noun, count } })`, `allLabel = $_('common.transfer.reassignAll', ...)`, `onPick = reassign`.

- [ ] **Step 1: Write the failing component test** (`mount` + `flushSync`): "Activate selected is disabled until a row is ticked", "picking selected passes the ticked ids", "picking all passes []", "a new resetKey clears the ticks", "mayAct false shows no buttons and no checkboxes".
- [ ] **Step 2: Run** `npx vitest run tests/unit/components/pick-table.test.ts` — FAIL.
- [ ] **Step 3: Implement** PickTable; migrate HandoverPanel; add the styleguide entry with a fake list.
- [ ] **Step 4: Run** `npx vitest run tests/unit/components && npm run check && npm run lint && npm run lint:dead && npm run build && npm run size` (pre-flight F21: Team's budget is 10 kB at 5.89 and the shared entry 480 kB at 478.94, limits only ratchet down, so every task that adds to Team measures it) `&& npx playwright test tests/e2e/leaver-handover.spec.ts tests/e2e/leaver-book.spec.ts tests/e2e/data-table.spec.ts --project=chromium` — PASS.
- [ ] **Step 5: Commit** `refactor(data): PickTable, the DataTable multi-select with "selected" and "all" actions`.

---

### Task 10: Team actions per state (web, `standard`)

**Files:**

- Create: `src/lib/features/users/components/SwitchOffDialog.svelte` (lazy-loaded from MemberDetail like account recovery's two lazy dialogs, so Team's 10 kB budget holds; pre-flight F21)
- Modify: `src/lib/features/users/{api.ts,queries.ts,member-permissions.svelte.ts,view-models.ts}`, `src/lib/api/code-copy.ts` (copy for the new problem codes `user_left`: "This member has left. Reactivate them instead." and `user_not_left`: "This member is switched off. Activate them instead."; pre-flight F19), `components/{MemberDetail.svelte:95-410,MarkAsLeftDialog.svelte}`, `src/lib/features/account-recovery/components/ResetPasswordDialog.svelte` (reactivate answer without a password)
- Test: `tests/unit/features/users/{api,queries,view-models}.test.ts`, `tests/unit/features/account-recovery/*.test.ts`, `tests/e2e/team-states.spec.ts` (new)

**Interfaces:**

- Consumes: Task 8 gateway names, generated `SwitchOffUserRequest`, `ActivateUsersRequest/Response`, `ReactivateUserResponse`.
- Produces:
  - Gateway: `switchOffMember(membershipId: string, reason: string): Promise<UserDto | null>` (`/v1/users/{id}/switch-offs`); `activateMembers(req: ActivateUsersRequest): Promise<ActivateUsersResponse>` (`/v1/users/activations`).
  - Queries: `switchOffMemberMutation()` (`createResourceMutation`, `writes` the answered member, invalidates lists, names, leaver reports); `activateMembersMutation()` (as `reactivateUserMutation`: no `writes`, invalidates lists/details/names/searches, `successToast: ''`, `inlineErrors: true`, `gcTime: 0`).
  - `createMemberPermissions()` gains `switchOff` (= `deactivate`) and `activateIn(scope)` (= `mayReactivateIn(scope)`).
  - `memberActions(user, may, scope): MemberAction[]` (view-models.ts, pure) — the footer per state: Active → Switch off, Mark as left; Inactive → Activate (primary), Mark as left; Left → Reactivate (primary), Hand over work, Move reports (as today). MemberDetail's `ActionFooter` renders that list (replaces the inline `{#if member.status === ...}` blocks at MemberDetail.svelte:359-395).
  - `SwitchOffDialog.svelte` — `FormDialog` with one `TextareaField` reason (`reasonField`), title "Switch off <name>?", description "They can't sign in until you activate them. Their leads, tasks and reports stay with them." submit "Switch off" (destructive).
  - The Activate action is rendered by `memberActions` here but not wired to a dialog yet (disabled until Task 11 wires it to the `ActivationResultDialog`; pre-flight F14: this task creates no dialog it cannot own).
  - ResetPasswordDialog `mode="reactivate"`: when the answer has `person_existed: true` and no `temporary_password`, the done state says "<Name> is back. They sign in with their existing password." (no OneTimeSecret).
  - MarkAsLeftDialog: title "Mark <name> as left", submit "Mark as left", copy otherwise today's.

- [ ] **Step 1: Write the failing unit tests**: `memberActions` per state and permission (four cases + "no permission → []"); `switchOffMember` posts `{ reason }`; reactivate dialog done state without a password.
- [ ] **Step 2: Write the failing e2e** `tests/e2e/team-states.spec.ts` (mock fixtures faker-built, overriding `status`): "switch off asks a reason and shows Inactive", "an inactive member offers Activate and Mark as left", "a left member offers Reactivate, and an existing password is said, not shown", "mark as left keeps today's hand-over dialog".
- [ ] **Step 3: Run** `npx vitest run tests/unit/features/users tests/unit/features/account-recovery && npm run build && npx playwright test tests/e2e/team-states.spec.ts --project=chromium` — FAIL.
- [ ] **Step 4: Implement** per Interfaces (svelte-autofixer on each component).
- [ ] **Step 5: Run** step 3 again plus `npm run check && npm run lint && npm run lint:css && npm run lint:deps && npm run arch:check && npm run build && npm run size` (pre-flight F21) `&& npx playwright test tests/e2e/team.spec.ts tests/e2e/account-recovery.spec.ts --project=chromium --project=firefox` — PASS.
- [ ] **Step 6: Commit** `feat(team): switch off, activate, mark as left and reactivate from the member pane`.

---

### Task 11: Activate selected / Activate all with a one-time password list (web, `capable`)

**Files:**

- Create: `src/lib/utils/csv.ts`, `src/lib/features/users/activation.svelte.ts`, `src/lib/features/users/view-models-activation.ts`, `src/lib/features/users/components/{ActivateMembersSheet.svelte,ActivationResultDialog.svelte}`
- Modify: `src/lib/features/users/components/TeamApp.svelte` (list pane action when the Inactive chip is on; `ActivateMembersSheet` and `ActivationResultDialog` are lazy-loaded, as account recovery's two dialogs are, so Team's 10 kB budget holds; pre-flight F21), `MemberDetail.svelte` (wires the single Activate action Task 10 rendered to the dialog; pre-flight F14), `src/lib/api/code-copy.ts` or the activation view-model (copy for the skip codes, see below; pre-flight F19)
- Test: `tests/unit/utils/csv.test.ts`, `tests/unit/features/users/{activation.svelte.test.ts,view-models-activation.test.ts}`, `tests/e2e/team-activation.spec.ts` (new)

**Interfaces:**

- Consumes: Task 9 `PickTable`, Task 10 `activateMembersMutation`, `saveFile` (`src/lib/utils/save-file.ts`), `OneTimeSecret` wording.
- Produces:
  - `src/lib/utils/csv.ts` is the ONE CSV writer of the web app (pre-flight F4): Plan 2 Task 8 imports it for "rows not imported" and creates no second writer. `export function toCsv(header: readonly string[], rows: ReadonlyArray<readonly string[]>): string` — CRLF lines, every field quoted when it holds `"`, `,`, CR or LF (quotes doubled), a field starting with `=`, `+`, `-`, `@`, TAB or CR prefixed with `'` (OWASP CSV injection); leading BOM `\uFEFF` so Excel reads UTF-8.
  - `export interface ActivatedRow { membershipId: string; name: string; email: string; temporaryPassword?: string; personExisted: boolean }`; `activationRows(answers: ActivatedUserDto[]): ActivatedRow[]` (name and email come from each answer, never from the loaded pages, so "Activate all" over more members than the loaded pages still names everyone; pre-flight F3); `activationCsv(rows: ActivatedRow[]): string` with header `Name, Email, Temporary password, Note` and Note "Signs in with their existing password" for `personExisted`; `activationFileName(today: CalendarDate): string` → `leadkart-activated-members-YYYY-MM-DD.csv`.
  - `export function createActivation(mutation: { mutateAsync: (req: ActivateUsersRequest) => Promise<ActivateUsersResponse>; reset: () => void }): Activation` with getters `running`, `activated: ActivatedUserDto[]`, `skipped: SkippedUserDto[]`, `notAllowed: number`, `error: unknown | null`, and methods `selected(ids: string[]): Promise<void>` (chunks of 50 by `membership_ids`), `all(): Promise<void>` (`all_inactive: true` until `remaining === 0`, stopping when a call activates nobody), `clear(): void` (drops every password and calls `mutation.reset()`). Passwords live only in this factory's local `$state`; never in the query cache, a URL, `page.state`, storage or a toast.
  - `ActivateMembersSheet.svelte` (`ui/sheet`, side end on desktop, bottom on a phone): heading "Activate members", body `PickTable` over `membersList` with `status: 'inactive'` (and the Team page's search and role), columns Name, Email, Roles, Joined; `selectedLabel = (n) => \`Activate selected (${n})\``, `allLabel = \`Activate all (${count})\``(count =`members.meta.inactive`); `busy` while running; on finish closes and opens the result dialog.
  - `ActivationResultDialog.svelte` (`ui/dialog`, milk): title "N members activated"; `Alert variant="tray" tone="warning"`: "You will not see these passwords again. Download or copy them now, then hand each one over by phone or chat. Everyone sets their own password at first sign-in."; a `DataTable` (columns Name, Email, Temporary password with a `CopyButton`, or "Signs in with their existing password"); a "Download list" button (`saveFile(new Blob([activationCsv(rows)], { type: 'text/csv;charset=utf-8' }), activationFileName(today))`); skipped members listed with their reason line, one per skip code (pre-flight F19: `not_inactive` "Already active", `left` "Has left: reactivate them instead", `not_found` "No longer in your company", `insufficient_rank` and `forbidden` "You can't activate this member", `changed` "Changed while activating: try again"); the rows come from the answers (`activated[]` carries `name` and `email`, `skipped[]` is listed by the name the caller already holds or by membership id if not loaded); a failed call shows `error` above the rows that did succeed; closing calls `activation.clear()`.
  - TeamApp: when `params.status === 'inactive'` and `may.activateIn(scope)` and `members.meta?.inactive > 0`, the list pane action shows a secondary "Activate members" button opening the sheet (the "Add member" primary stays the one primary).

- [ ] **Step 1: Write the failing unit tests**

```ts
// csv.test.ts
it('quotes commas, quotes and newlines', ...)          // 'a,b' → '"a,b"', 'say "hi"' → '"say ""hi"""'
it('neutralises formula cells', ...)                    // '=1+1' → "'=1+1", '@x' → "'@x"
it('starts with a BOM and ends lines with CRLF', ...)
// view-models-activation.test.ts
it('a person who existed has no password and says why', ...)
it('names every activated member without a roster', ...)  // pre-flight F3: activationRows(answers) of 120 members across three calls has each name and email, none empty
it('names the file by the day', ...)                    // 2026-12-07 → 'leadkart-activated-members-2026-12-07.csv'
// activation.svelte.test.ts (fake mutation)
it('activates all in calls until nothing remains', ...) // remaining 70, 20, 0 → three calls, activated concatenated
it('keeps the passwords of the calls that succeeded', ...) // third call rejects → activated has the first two calls' rows, error set
it('stops when a call activates nobody', ...)           // remaining 5 but activated [] → one call, no loop
it('sends selected ids in chunks of 50', ...)           // 120 ids → calls of 50, 50, 20
it('clear drops every password', ...)                   // activated [] and mutation.reset called
```

- [ ] **Step 2: Write the failing e2e** `tests/e2e/team-activation.spec.ts`: "Inactive filter offers Activate members; selected activates the ticked rows and shows each password once" (the mock answers two people with `name` and `email`, one `person_existed`); "Activate all keeps calling until nothing remains" (fixture `times: 1` answers `remaining: 1` then `remaining: 0`; `/_mock/calls` shows two POSTs); "Download list saves a CSV" (Playwright `download` event, file name and first line); "closing the dialog forgets the passwords" (reopening the sheet shows none); and an axe check of the open dialog.
- [ ] **Step 3: Run** `npx vitest run tests/unit/utils/csv.test.ts tests/unit/features/users && npm run build && npx playwright test tests/e2e/team-activation.spec.ts --project=chromium` — FAIL.
- [ ] **Step 4: Implement** per Interfaces (svelte-autofixer on each component).
- [ ] **Step 5: Run** step 3 again plus `npm run check && npm run lint && npm run lint:css && npm run lint:dead && npm run arch:check && npm run build && npm run size` (Team stays at 10 kB with the two lazy dialogs; pre-flight F21) `&& npx playwright test tests/e2e/team-activation.spec.ts tests/e2e/team.spec.ts tests/e2e/people-admin-fit.spec.ts --project=chromium --project=firefox` — PASS.
- [ ] **Step 6: Commit** `feat(team): activate selected or all inactive members; passwords shown once with a download`.

---

### Task 12: Company picker after sign-in (web BFF, `capable`)

**Files:**

- Create: `src/routes/(auth)/choose-company/+page.server.ts`, `src/routes/(auth)/choose-company/+page.svelte`, `src/lib/features/auth/components/CompanyPicker.svelte`
- Modify (pinned, reviewed rehash): `src/routes/(auth)/signin/+page.server.ts`
- Modify: `src/hooks.server.ts:45` (`NO_REFRESH_PREFIXES` gains `/choose-company`, pre-flight F22), `src/lib/server/cookies.ts` (choice cookie), `src/lib/server/auth-errors.ts` (shared refusal keys), `src/lib/server/proxy.ts:61-65` (token endpoints), `src/lib/api/signin-notice.ts:22-32` (+ keys), `src/lib/features/auth/{schemas.ts,app.ts,index.ts}`, `src/lib/i18n/locales/en.json`, `tests/unit/server/app-server-files.test.ts` (all four tables)
- Test: `tests/unit/server/{choose-company-action.test.ts (new),auth-actions.test.ts,cookies.test.ts,proxy*.test.ts}`, `tests/unit/components/company-picker.test.ts` (new), `tests/e2e/choose-company.spec.ts` (new), `tests/e2e/auth-fit.spec.ts`, `tests/a11y/routes.spec.ts`

**Interfaces:**

- Consumes: Go `POST /v1/auth/login` 403 `company_choice_required` (generated `CompanyChoiceRequiredProblem`), `POST /v1/auth/login/companies`, `POST /v1/auth/login/company`, `POST /v1/auth/company-switches`, `CapabilitiesDto.companies`.
- Produces:
  - `cookies.ts`: `export const COMPANY_CHOICE_COOKIE = 'lk_company_choice'`; `setCompanyChoice(cookies: Cookies, token: string, expiresAt: string): void` (httpOnly, `secure: isProd()`, `sameSite: 'strict'`, `path: '/choose-company'`, `maxAge` = seconds until `expiresAt`, clamped to 1..300); `readCompanyChoice(cookies: Cookies): string | null`; `clearCompanyChoice(cookies: Cookies): void`; `clearAuthCookies` also clears it. Only Go's opaque token is stored (company names are read from Go on each load, so no cookie size limit applies).
  - `auth-errors.ts`: `export function signInRefusalKey(code: string | undefined): string | undefined` — today's `COMPANY_REFUSAL_KEYS` (signin +page.server.ts:52-59) moved here; used by both actions.
  - `proxy.ts` `TOKEN_ENDPOINTS` adds `v1/auth/login/companies`, `v1/auth/login/company`, `v1/auth/company-switches`.
  - `hooks.server.ts` `NO_REFRESH_PREFIXES` (or its equivalent for the sign-in mode of `/choose-company`) includes `/choose-company` (pre-flight F22): with no access cookie but a stale `lk_refresh`, the silent refresh must not run and, when refused, clear the session and the choice cookie on the way. In switch mode a signed-in person is served normally. Test: `a stale refresh cookie does not break the picker in sign-in mode` (hooks unit test) and the e2e "an expired choice says so on sign-in" with a stale `lk_refresh` present. `hooks.server.ts` is not hash-pinned; read it whole before editing.
  - `SIGNIN_NOTICES` adds `company_choice_expired` → key `auth.notice.companyChoiceExpired` "Choosing a company took too long. Sign in again."
  - Signin action: a 403 whose code is `company_choice_required` → parse `companyChoiceRequiredSchema`, `setCompanyChoice`, `throw redirect(303, next === '/home' ? '/choose-company' : \`/choose-company?next=${encodeURIComponent(next)}\`)`. Everything else unchanged.
  - `choose-company/+page.server.ts`:
    - `load` → `{ mode: 'signin' | 'switch'; companies: CompanyOption[]; current: string | null }`: choice cookie → `goAuthFetch('/v1/auth/login/companies', { body: { company_choice_token } })` (401 → `clearCompanyChoice`, `setSigninNotice(cookies, 'company_choice_expired')`, redirect `/signin`); else access cookie → `loadCapabilities(cookies)` (`companies.length <= 1` → redirect `/home`; `current` = `capabilities.membership_id`); else redirect `/signin`.
    - `actions.default`: form field `membership_id` (uuid, else `failForm(422)`); signin mode → `goAuthFetch('/v1/auth/login/company', { body: { company_choice_token, membership_id } })`; switch mode → `goFetch(cookies, '/v1/auth/company-switches', { method: 'POST', body: JSON.stringify({ membership_id }), scoped: false })`. 200 → `tokenPairSchema` → `establishSession` (clears the operator scope) → `clearCompanyChoice` → redirect `/must-change-password[?next]` or `next` (same rule as sign-in). 401 `company_choice_expired` → as the load. 403 → `failForm(403, { formErrorKey: signInRefusalKey(code) })`. 422 → `formErrorKey: 'auth.errors.companyNotAvailable'` ("That company is no longer available. Choose another."). Outage → `failOutage`; 429 → the countdown like sign-in.
  - `CompanyPicker.svelte` props `{ companies: CompanyOption[]; current: string | null; mode: 'signin' | 'switch'; form: ActionData }`: an `ActionForm` (works without JS); heading "Choose a company" (`h2`), line "You work with more than one company on LeadKart. Choose the one to open." (switch: "Open another company. You stay signed in."); one full-width secondary `Button type="submit" name="membership_id" value={id}` per company (the current one disabled with "Current"); the form error line; link "Use a different account" → `/signin` (signin mode) or "Back" → `/home` (switch mode).
  - `app-server-files.test.ts`: `'(auth)/choose-company/+page.server.ts'` joins `UNGUARDED` ("Chooses the company after the password or switches it: before a session exists, or with one; Go checks the token and the membership"), `UNGUARDED_CALLEES` (each callee with its reason: `proxy.ts#goAuthFetch`, `go.ts#goFetch`, `go.ts#readGoError`, `capabilities.ts#loadCapabilities`, `cookies.ts#ACCESS_COOKIE|readCompanyChoice|clearCompanyChoice|setSigninNotice`, `auth-refresh.ts#establishSession|tokenPairSchema`, `auth-errors.ts#signInRefusalKey`, `form-action.ts#callGoForAction|failForm|failOutage|failFromStatus`, `redirect.ts#safeRedirectPath`), `UNGUARDED_LOCAL_IMPORTS` (`src/lib/features/auth/schemas.ts`, `src/lib/api/errors.ts`), `UNGUARDED_REVIEWED` (hash computed from the file after reading it whole). The signin entry gets `cookies.ts#setCompanyChoice` and `auth-errors.ts#signInRefusalKey` callees and its new reviewed hash with a dated review note.

- [ ] **Step 1: Write the failing server tests** (`choose-company-action.test.ts`, `auth-actions.test.ts`, `cookies.test.ts`, proxy test):

```ts
it('sign-in parks the choice token and redirects to the picker', ...) // 403 company_choice_required → Set-Cookie lk_company_choice httpOnly SameSite=Strict Path=/choose-company; 303 /choose-company?next=%2Fleads
it('the picker lists Go’s companies for the parked token', ...)     // load mode 'signin', 2 companies; Go called once with the token in the body
it('an expired choice goes back to sign-in with its notice', ...)   // 401 → cookie deleted, lk_signin_notice=company_choice_expired, 303 /signin
it('choosing opens the session and forgets the token', ...)         // 200 → access + refresh set, choice cookie deleted, 303 next
it('a temporary password still goes to must-change', ...)           // must_change_password true → 303 /must-change-password
it('switch mode lists capabilities.companies and posts to company-switches', ...)
it('switch mode with one company goes home', ...)
it('a suspended company is said on the form', ...)                  // 403 tenant_suspended → failForm 403 auth.errors.tenantSuspended
it('the browser can never reach the company token endpoints', ...)  // isTokenEndpoint for the three paths
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/server tests/unit/components/company-picker.test.ts` — FAIL.
- [ ] **Step 3: Implement** per Interfaces. Read both pinned files whole (every Go call, cookie, import), then set the pins and hashes on purpose; never from the failure output.
- [ ] **Step 4: Write the e2e and a11y checks**: `tests/e2e/choose-company.spec.ts` ("two companies: sign in, choose, land on Home of the chosen one"; "without JavaScript the picker still signs in" with `javaScriptEnabled: false`; "Switch company from a session replaces the cookies and clears the operator scope"; "an expired choice says so on sign-in"); `auth-fit.spec.ts` adds `/choose-company` at `FIT_SCREENS`; `tests/a11y/routes.spec.ts` adds the `choose-company` route (mock fixtures for login 403 and `/v1/auth/login/companies`).
- [ ] **Step 5: Run** `npm run check && npm run lint && npm run lint:css && npm run lint:deps && npm run arch:check && npm run lint:dead && npx vitest run tests/unit/server tests/unit/components && npm run build && npm run size:critical && npm run size && npx playwright test tests/e2e/choose-company.spec.ts tests/e2e/auth-fit.spec.ts tests/e2e/auth-family.spec.ts tests/e2e/auth-must-change-and-lockout.spec.ts --project=chromium --project=firefox && npx playwright test tests/a11y/routes.spec.ts --project=a11y -g choose-company` — PASS (the `auth` size budget stays at 10 kB).
- [ ] **Step 6: Commit** with the review in the message:

```bash
git commit -m "feat(auth): choose a company after sign-in; switch company" -m "Pinned files reviewed: (auth)/signin/+page.server.ts read in full: one more Go answer handled (403 company_choice_required), one cookie set (lk_company_choice, httpOnly, Path=/choose-company), callees setCompanyChoice and signInRefusalKey added, imports unchanged. New (auth)/choose-company/+page.server.ts read in full: Go calls login/companies and login/company (goAuthFetch), company-switches (goFetch), capabilities (loadCapabilities); cookies establishSession, clearCompanyChoice, setSigninNotice. Hashes set from the files." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: "Switch company" in the user menu and the tab bar (web, `standard`)

**Files:**

- Modify: `src/lib/layouts/account-entries.ts`, `UserMenu.svelte:35-36`, `TabBar.svelte` (More sheet), `src/lib/icons/index.ts` (re-export `ArrowLeftRight` if missing), `src/lib/i18n/locales/en.json`
- Test: `tests/unit/layouts/{account-entries.test.ts (new),topbar.test.ts,tabbar.test.ts}`, `tests/e2e/choose-company.spec.ts` (menu entry case)

**Interfaces:**

- Consumes: `session.capabilities.companies` (Task 8 contract).
- Produces: `BaseEntry.visible?: (caps: Capabilities | null) => boolean`; `export function visibleAccountEntries(caps: Capabilities | null): readonly AccountEntry[]`; new link entry `{ key: 'switchCompany', icon: ArrowLeftRight, labelKey: 'shell.userMenu.switchCompany' ("Switch company"), href: () => resolve('/choose-company'), visible: (caps) => (caps?.companies.length ?? 0) > 1 }` placed after `account`. UserMenu and TabBar render `visibleAccountEntries(session.capabilities)`.

- [ ] **Step 1: Write the failing tests**: "switch company shows only for two or more companies" (0, 1 → absent; 2 → present), UserMenu and TabBar More list it from the same table.
- [ ] **Step 2: Run** `npx vitest run tests/unit/layouts` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run tests/unit/layouts && npm run check && npm run lint && npm run build && npx playwright test tests/e2e/choose-company.spec.ts tests/e2e/tabbar.spec.ts --project=chromium` — PASS.
- [ ] **Step 5: Commit** `feat(shell): Switch company for people in more than one company`.

---

### Task 14: Live tests on real Go (web, `standard`)

**Files:**

- Create: `tests/live/account-states.live.spec.ts`, `tests/live/multi-company.live.spec.ts`
- Modify: `tests/live/flows.ts:220-234` (`deactivateMember` → `markMemberLeft`; add `switchOffMember`, `activateInactive`, `chooseCompany`), `tests/live/enrolment.ts:109-156` (`deactivateLeftovers` posts `/departures`), `tests/unit/live/enrolment.test.ts`
- Test: the two specs

**Interfaces:**

- Consumes: Go `feat/import` running (Tasks 1-7), web Tasks 8-13; `ensureCompany(api, name, options)` (tests/live/company.ts:56; pre-flight F13), `addMember`, `firstSignIn`, `goApi`.
- Produces: `switchOffMember(page: Page, email: string, reason: string): Promise<void>`, `activateInactive(page: Page, emails: string[]): Promise<Map<string, string | null>>` (email → temporary password, `null` when "existing password"), `chooseCompany(page: Page, name: string): Promise<void>`.

- [ ] **Step 1: Write the specs**

```ts
// account-states.live.spec.ts
test('switch off, then activate: a fresh temporary password signs in and must be changed', ...)
test('a member who changed their password and is active nowhere gets a new temporary password when activated', ...)   // pre-flight F7
test('mark as left from switched off runs the hand-over; reactivate brings them back', ...)
test('an inactive member can still be chosen as a manager and as a lead owner', ...)
// multi-company.live.spec.ts
test('one person in two companies chooses one after sign-in', ...)   // ensureCompany('Acme Pharma'), ensureCompany('Bravo Pharma'); same email added to both (second answer person_existed)
test('Switch company opens the other company and keeps one session', ...)
test('switched off in one company, still signed in to the other', ...)   // also: the other company's temporary password still signs in (pre-flight F1)
test('activated in one company while active in the other keeps the existing password', ...)   // pre-flight F7: person_existed, no temporary password shown
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/live && npm run test:live -- tests/live/account-states.live.spec.ts tests/live/multi-company.live.spec.ts` against Go `feat/import` — PASS (a failure here is a contract bug: fix Go or the BFF, never the assertion).
- [ ] **Step 3: Commit** `test(live): account states, bulk activation and multi-company on real Go`.

---

## After the last task (controller)

One heavy run per the owner's process: web full `npm run verify`, `npm test`, coverage floors, `npm run build && npm run size:critical && npm run size`, full e2e (chromium; firefox + webkit), `test:a11y`, `test:live`; Go `go test ./...`, `go test -tags=integration ./...`, `task test:arch`, `task sqlc:check`. Then one review and one fix wave.

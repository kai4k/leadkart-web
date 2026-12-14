# Per-company login: design

Status: owner-approved 2026-12-09 ("go ahead and do it"). Amends the Plan 1 account-states design (`2026-12-07-bulk-import-design.md`, Go ADR 0079) before Plan 1 merges.

## Why

The owner's rule, verbatim: "Email + Company matters. If he is imported in 2 companies he can get a drop down and select the company to login to."

Plan 1 shipped one login (one password, one session stamp) per person, shared by every company the person belongs to. That made each company's admin able to set, reset or rotate a credential another company relies on. The fix wave guarded those paths ("only the person or LeadKart staff may change a shared login", owner decision 2 of 2026-12-08), but the final re-review still found a takeover chain:

1. Company Y imports P, who has no login yet.
2. Company X adds P and types P's password.
3. Y's activation keeps that login.
4. X's admin can now sign in as P inside Y.

Making the login per company removes the shared credential, so the chain and the guards both go away.

## The rule

A login is **(company, email)**. Each membership has its own password, temporary-password state, lockout and session stamp. The person (one row per email) remains only to link the same human across companies: the company choice, the "signed in to another company" notice, and LeadKart staff tooling.

## Goals

1. **Sign-in.**
   - The form stays email + password. Go checks the password against each of the person's Active memberships.
   - One match: sign in to that company.
   - Several matches: the existing company choice (the "drop down") lists only the matched companies.
   - No Active match, but an Inactive membership matches: the switched-off answer, as today (review M7).
   - No match at all: the same generic failure as today.
   - An unauthenticated caller never learns which companies an email belongs to beyond those whose password they proved.
2. **Brute force.** Failed-attempt counting and lockout keep at least today's strength: a failure counts against the email (no membership matched), and lockout blocks every membership of that email. A success resets the counter. The values stay as today; owner decision 5 kept the sign-in limits.
3. **Company switch.**
   - The session remembers the memberships whose password was proven at this sign-in. Switch company lists only those.
   - Any other company needs a fresh sign-in, with no shortcut.
4. **Company admins act only on their own company's login.** They may reset the password, issue a temporary password, change the email (with the existing confirmation to the new address) and sign the member out, always. Each action touches only that membership's credential and stamp. Another company's login of the same person is never touched.
5. **Email change.** Changing the email of a membership moves only that membership to the person with the new email; that person is created if needed. Other companies keep the old email.
6. **Self-service** (Account & Security; forgot password):
   - Changing the password changes the current company's login only.
   - Forgot password: the emailed link proves the address. The reset page then lists the person's current companies, all ticked by default, and sets the new password on the ticked ones.
7. **Joining and activation.**
   - Adding a person whose email is already known elsewhere creates a new membership with its own login.
   - Activation (single or bulk) always issues that company's temporary password; this is the forced-change flow, as today. `person_existed` no longer keeps a login.
   - Plan 2 team import inherits this: every activated member gets a temporary password.
8. **Session stamp per membership.** Switch off, mark as left, a role change or a reset in company X ends only X's sessions.
9. **Kept:**
   - "Adding a person current elsewhere is never blocked" (decision 1).
   - "LeadKart staff emails are never attached by a company" (decision 3).
   - "Notify the old company on every sign-in elsewhere" (decision 4; the person still links them).
   - The rate limits (decision 5).
   - LeadKart staff sign in as before: their platform company is one membership.

## Removed

- The shared-login guards: the `CurrentElsewhere` predicate on credential, email and stamp paths, the `not_allowed_cross_company` refusals, and the "only the person or LeadKart staff" rule of decision 2. `CurrentElsewhere` stays only where decision 4 needs it.
- Staff-only resets of expired temporary passwords.
- Keeping an existing login when a person joins another company.

## Non-goals

- No migration of data. The product is pre-launch: no backfills or compat shims. The schema change rewrites the migration that introduced the shared login, or adds a new one, whichever the repo's migration rules require.
- No change to the one-device rule's scope unless it conflicts. If it does, the implementer rules and records it.

## Approaches

- **Chosen: credentials on the membership, sign-in tries the person's memberships.** It keeps the sign-in form and the company choice screen as they are, leaks no company list, and makes every admin action local.
- **Rejected: ask for the company before the password.** The email-then-company step would list an email's companies to anyone who types it.
- **Rejected: keep one login and keep guarding it.** The re-review showed the guards leave takeover chains, and the owner chose the per-company rule.

## Left to the builder

- Table and column names.
- Whether the "proven memberships" set lives in the access token claims or server-side.
- The exact lockout storage.
- The wording of the reset page.

All within ADR 0079's amendment and `docs/BFF_API_CHANGES.md`.

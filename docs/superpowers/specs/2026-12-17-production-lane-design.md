# Production readiness lane: design

2026-12-17. Roadmap `2026-12-17-product-roadmap.md` §3 "Production readiness lane" (P.1–P.8, P.10–P.13; P.9 object
storage is the **w1-documents** slice's). Audit: `docs/product/2026-12-17-gap-audit/06-engineering-ops.md` (OPS-E1–E9,
E11, OQ1–OQ10, OQ13, OQ14), `04-platform-admin.md` (PA-A1 staff, PA-O1, PA-H1/H3), `05-cross-cutting-ux.md` (Q-6, X-18).
Plans: `../plans/2026-12-17-production-lane-go.md` (leadkart-go: Go code, compose, edge, telemetry, scripts, runbooks),
`../plans/2026-12-17-production-lane-web.md` (leadkart-web).

## Intent

Everything around the application that a first paying company needs before its books live in LeadKart: the data
survives a lost disk, a release can be deployed and undone by one command, the public edge exists and holds the L1
launch gate, a dead worker or a stuck saga pages the owner, a customer's "it failed" can be traced to one log line,
staff accounts that can enter every company carry a second factor, impersonation survives a deploy, the 2 a.m. answers
are written down, the legal pages and a support channel exist, and the contract is proven against real Go in CI.

## Scope and non-goals

In: P.1 backups/PITR + rehearsed restore, P.2 web image + edge, P.3 deploy/rollback, P.4 telemetry/alerts/uptime,
P.5 error tracking, P.6 dead-letter and stuck-saga signals with remedies, P.7 staff MFA + step-up, P.8 durable
impersonation, P.10 runbooks, P.11 legal pages (owner text), P.12 support channel, P.13 staging + live contract in CI.

Not in (backlog ids): ops console (OPS-E10), migration safety gates (OPS-E12), secrets manager (OPS-E19), load tests and
SLO dashboards (OPS-E20), MFA for company users (OPS-E21; the endpoints refuse non-staff with `mfa_not_offered`),
pen test / `security.txt` (OPS-E22), HA / multi-replica (OPS-E24), warm standby (OPS-E25), CSP reporting and a public
status page (OPS-E28), ToS acceptance at first sign-in (PA-A5), the DPDP request workflow (OPS-E13). No third-party
error-tracking SaaS (logs stay in India; see decisions). Field-rep location: out (owner).

## Decisions that apply

- **D14** (approved): managed Postgres with PITR in an Indian region if the budget allows, else VPS Postgres with WAL
  archiving to object storage and off-host copies in a second Indian region; a rehearsed restore before go-live either
  way. The plan carries both paths as mutually exclusive tasks (Go plan Task 4a / 4b) chosen by owner action O-1.
- **D9 (trimmed, owner 2026-12-17)**: one consent question on the verification call, a do-not-contact flag, a privacy
  policy and terms page; **no legal review gate** before paid sales. The terms carry the consent wording for resold
  leads (below); the question itself is wave 2.4's.
- Owner rules: never delete business records (session and factor rows are ended or revoked, never deleted); every write
  audited (ADR 0087 edge audit covers every new write route); English only; pre-launch, no compat shims.

## Calls made in writing this (controller's calls, with reasons)

1. **Both D14 paths planned, one built.** Task 4a (managed) or 4b (self-managed WAL-G) runs after O-1; everything else
   (pre-migrate snapshot, restore drill, deploy) is path-neutral. Reason: D14 is budget-gated and the owner has not
   bought; building both wastes a week, building neither blocks P.3.
2. **One telemetry backend, hosted, India region**: an OpenTelemetry Collector on the VPS ships OTLP to a Grafana Cloud
   stack in `prod-ap-south-1` (Mumbai; offered self-serve per Grafana's regional-availability page), with log retention
   set to 180 days. Alert rules are Prometheus/Loki rule files in the Go repo, unit-tested with `promtool`, synced by a
   script; the external uptime probe is a Grafana Synthetic Monitoring HTTP check from Mumbai. Reason: a sole engineer
   should not run Loki/Mimir; rule files and the collector config keep the vendor swappable. Self-hosting is not built.
3. **Error tracking = structured JSON logs + correlation id, no Sentry.** BFF errors and browser errors land as JSON log
   lines in the same India log store, joined to Go's lines by `X-Correlation-ID`; the error page shows a short
   reference the customer reads to support. Every BFF → Go call carries the id, the generic proxy
   (`src/routes/api/[...path]/+server.ts`, hash-pinned) included: that file changes as a deliberate reviewed change
   (pins and hash in the same commit), because most traffic is proxied. Each log line names the web release
   (`WEB_RELEASE`, declared in `src/env.ts`). Reason: data residency, cost, one place to look.
4. **Edge = Caddy on the VPS** (TLS from Let's Encrypt, `caddy-ratelimit` built in with xcaddy, JSON access logs) fronting
   only the web BFF; Go is never public. L1's "managed challenge" becomes **429 + `Retry-After`** (Caddy has no
   challenge) and the checklist says so; R4 (IPv6 networks) is met by an **IPv4-only origin** (no AAAA record) until a
   CDN is added. R5 (burst) moves from 20 to **50 in 10 s**: as a refusal rather than a challenge, 20 would turn away
   the checklist's own "40 sign-ins at once from one office" case (the two rules only coexisted under a challenge). Reason: no CDN account exists; a CDN in front is an owner option later (O-4).
5. **One release variable per repo.** `compose.prod.yml` pulls `${IMAGE_REGISTRY}/leadkart-go-<target>:${LEADKART_RELEASE}`
   and `${IMAGE_REGISTRY}/leadkart-web:${WEB_RELEASE}`, each `:?`-required: the three Go images cannot carry different
   tags (checklist item 1 made mechanical) and `:latest` is gone (OQ6). The registry is a variable because the compose
   default `ghcr.io/leadkart` does not match the release namespace `ghcr.io/${{ github.repository_owner }}` (found here).
   One exception: the 4b database image follows `POSTGRES_IMAGE_RELEASE` (a data-plane restart is not part of an app
   release).
6. **Main-branch images** (`sha-<7>` and `main`, linux/amd64 only, signed) are published by both release workflows on
   every push to `main`, so web CI can run `tests/live` against the Go image at the web's pinned contract commit
   (`src/lib/api/generated/SOURCE.json`). Tag pushes stay multi-arch. Only a pushed `main` head has an image, so the web
   regenerates its contract against a pushed Go `main` head, and the live job checks the image exists first with a
   message that says so.
7. **Rollback rule**: a release whose schema change is not additive is tagged with `schema: breaking` in the tag message;
   the release workflow labels the migrate image `org.leadkart.schema=breaking|additive`; `rollback.sh` returns to the
   previous release's images only when the release being undone is `additive`, else it stops and names the restore
   runbook. The release job fetches the tag object itself and fails unless it is an annotated tag (a checkout on a tag
   push leaves a lightweight ref whose "contents" are the commit message, which would read as additive). Reason: no
   executable rule exists; OPS-E12's gates will later prove "additive" instead of a label.
8. **Staff MFA scope**: TOTP (RFC 6238, 30 s, 6 digits, ±1 step, replay-refused per factor) + 10 single-use recovery
   codes, **mandatory for every person with an active platform membership**, offered to nobody else yet. Wrong codes
   count toward the existing 10-try sign-in lockout. Library `github.com/pquerna/otp`. Secrets encrypted with AES-256-GCM
   under `LEADKART_IDENTITY__MFA_KEYS` (key id per row, rotation by adding a key). Mode `LEADKART_IDENTITY__STAFF_MFA=
required|optional`, production refuses `optional`; in `optional` an enrolled person is still asked, only enrolment is
   not forced (dev stack and the Go e2e harness only). **The web live suite in CI runs `required`**, as production
   does. The exact behaviour of each mode, and the sign-in order, are in "Two-step sign-in: order and modes" below.
   Recovery codes are HMAC'd under a key id stored with the code set and verified against every configured key, so a
   key rotation keeps them working.
9. **Step-up windows**: starting impersonation needs a step-up in the last **5 minutes** (Go-enforced); entering another
   company's scope needs one in the last 5 minutes (BFF-enforced at entry, from capabilities); every scoped request into
   another company needs one in the last **8 hours** (Go-enforced in `TenantScope`), so a scope outlives no shift. A
   lapsed window answers `403 step_up_required`; the web asks for a code in place. Own company: never. Every gate asks
   for a step-up **only when the person has a live factor or the mode is `required`**: an unenrolled person in
   `optional` passes (capabilities answer `mfa.required = false, enrolled = false` and the BFF entry check skips on that
   pair); in `required` an unenrolled platform member is refused (login forces enrolment first, so this is a backstop).
10. **Durable impersonation in Postgres**, not Redis: `identity.impersonation_sessions`, ended rows kept (`ended_at`,
    `end_reason`), `Store.Remove` gains the reason and stays atomic (one `UPDATE … WHERE ended_at IS NULL RETURNING`).
11. **Dead letters**: a counter at persist time (alerts) and a gauge of dead letters of the last 30 days with no replay
    row, by handler and `replay_safe` (dashboards); stalled sagas: one gauge `leadkart.saga.stalled{saga}` fed by each
    owning module's own count under `TxScopePlatform`. Every non-replay-safe handler has a written remedy, gate-tested.
12. **Legal pages** live in a new route group `(public)` (its own layout and `+error.svelte`): `(auth)` clears the
    browser's cached data on mount, so a signed-in reader opening Terms from the footer would lose theirs. Content is
    typed TypeScript data in `features/legal/documents/` (no markdown library, no `{@html}`); the owner edits the text.
    The `(public)` layout gives the document its own scroller under the one-scroller rule, so the page never scrolls
    from 1280 × 768 up (fit-tested). CLAUDE.md hard rule 1 gains `(public)` and rule 2 gains `lk_mfa` in the same changes.
13. **Support channel** = public env `PUBLIC_SUPPORT_WHATSAPP`, `PUBLIC_SUPPORT_PHONE`, `PUBLIC_SUPPORT_HOURS`, declared
    in `src/env.ts` (`public: true`, read through `$app/env/public`, the repo's one env mechanism; required in
    production by `src/lib/server/config.ts`), one `SupportSheet`, one account entry (desktop menu and phone More sheet render the same list), and
    a `ContactSupportLink` wherever copy says "contact support".
14. **Staging** = a second small VPS in India running the same `compose.prod.yml` with `staging.env`, refreshed from the
    latest production backup by `staging-refresh.sh`; it holds production data under production controls (India
    region, owner-only access, never for demos). Reason: migration and MARG-import rehearsals need real shapes.
15. **ADR numbers** are taken at merge (other slices add ADRs in parallel): "ADR staff-two-step" and an amendment line to
    ADR 0045 (durable sessions) and ADR 0071 (the dead-letter metric now exists).

## Data model (Go, identity schema; migrations `2026121910xxxx`, numbered at merge)

- `identity.mfa_factors` (`arch-test:opt-out-rls`, person-scoped like `refresh_token_families`): `id uuid PK`,
  `person_id uuid NOT NULL → persons`, `kind text CHECK (kind = 'totp')`, `secret_ciphertext bytea NOT NULL`,
  `key_id text NOT NULL`, `created_at`, `confirmed_at NULL`, `last_used_step bigint NULL`, `revoked_at NULL`,
  `revoke_reason text NOT NULL DEFAULT '' CHECK (length ≤ 500)`, `revoked_by_person_id uuid NULL`;
  `UNIQUE (person_id) WHERE revoked_at IS NULL`; `CHECK ((revoked_at IS NULL) = (revoke_reason = ''))`. App role:
  SELECT, INSERT, UPDATE; no DELETE.
- `identity.mfa_factors` also carries `enrolment_challenge_id text NULL` (the `jti` of the sign-in challenge that created
  an unconfirmed factor, so the same challenge gets the same factor back).
- `identity.mfa_recovery_codes`: `id uuid PK`, `factor_id uuid → mfa_factors`, `code_hmac bytea NOT NULL`,
  `key_id text NOT NULL` (the MFA key the HMAC was made under), `created_at`, `used_at NULL`, `revoked_at NULL`; `UNIQUE (factor_id, code_hmac)`; index `(factor_id) WHERE used_at IS
NULL AND revoked_at IS NULL`. No DELETE.
- `identity.refresh_token_families` gains `mfa_at timestamptz NULL` (second factor at sign-in) and `step_up_at
timestamptz NULL`.
- `identity.impersonation_sessions`: `id uuid PK`, `operator_person_id`, `target_tenant_id`, `reason text`
  (10–500), `operator_super_user bool`, `created_at`, `expires_at`, `ended_at NULL`, `end_reason text NULL CHECK IN
('ended_by_operator','expired','stamp_rotated','signed_in_elsewhere')`, `CHECK ((ended_at IS NULL) = (end_reason IS
NULL))`; indexes `(operator_person_id) WHERE ended_at IS NULL`, `(expires_at) WHERE ended_at IS NULL`. No DELETE.
- Saga stall probes: partial indexes `purchase.goods_receipts (requested_at) WHERE status = 'pending'`,
  `purchase.debit_notes (requested_at) WHERE status = 'pending'`, `dispatch.consignment_notes (dispatch_requested_at)
WHERE status = 'dispatching'`; `common.dead_letter (dead_lettered_at)`.
- Monitoring role `leadkart_monitor` (`pg_monitor`, LOGIN, no table grants) for the collector's Postgres receiver.

## API contract sketch (Go)

| Route                                                                                    | Answer                                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/auth/login`                                                                | adds `403 mfa_required {mfa_token, expires_at}` and `403 mfa_enrolment_required {mfa_token, expires_at}`, only after the password verified                                                                                                                                  |
| `POST /api/v1/auth/login/mfa {mfa_token, code}`                                          | `200` session, or `403 company_choice_required`; `401 mfa_code_invalid {attempts_left}`, `401 mfa_challenge_expired`, `423`, `429`                                                                                                                                          |
| `POST /api/v1/auth/login/mfa/enrolment {mfa_token}`                                      | `200 {secret, otpauth_uri}`: the challenge's unconfirmed factor (created on the first call, the **same** one on every later call with that challenge; an unconfirmed factor of an earlier challenge is revoked)                                                             |
| `POST /api/v1/auth/login/mfa/enrolment/confirmation {mfa_token, code}`                   | `200 {recovery_codes[10], session?: <login session>, company_choice?: {company_choice_token, expires_at, companies}}`: always the codes, plus exactly one of a session (with `must_change_password`) or a company choice. Wrong code `401 mfa_code_invalid {attempts_left}` |
| `POST /api/v1/auth/step-up {code}` (signed in)                                           | `200 {access_token, access_token_expires_at, token_type}`; family `step_up_at` set; wrong code `403 mfa_code_invalid {attempts_left}`                                                                                                                                       |
| `GET /api/v1/auth/me/mfa`                                                                | `{required, enrolled, confirmed_at, recovery_codes_left}`                                                                                                                                                                                                                   |
| `POST /api/v1/auth/me/mfa/enrolment` (signed in, step-up ≤ 5 min)                        | `200 {secret, otpauth_uri}`                                                                                                                                                                                                                                                 |
| `POST /api/v1/auth/me/mfa/enrolment/confirmation {code}` (signed in, step-up ≤ 5 min)    | `200 {recovery_codes[10]}` **and no token**: the session is unchanged, `step_up_at` stays; wrong code `403 mfa_code_invalid`                                                                                                                                                |
| `POST /api/v1/auth/me/mfa/recovery-codes {}` (step-up ≤ 5 min)                           | `200 {recovery_codes[10]}`; the old set revoked                                                                                                                                                                                                                             |
| `POST /api/v1/platform/persons/{personId}/mfa-resets {reason}` (`platform.users.manage`) | `200` the person as its GET (`mfa_enrolled: false`); every session of that person ends                                                                                                                                                                                      |
| `GET /api/v1/auth/me/capabilities`                                                       | gains `mfa: {required, enrolled, step_up_at}` (`step_up_at` an RFC 3339 string or null)                                                                                                                                                                                     |
| `POST /api/v1/platform/impersonation/sessions`, any scoped request into another company  | `403 step_up_required` when the window lapsed                                                                                                                                                                                                                               |

Codes: one `code` field takes a TOTP (`^[0-9]{6}$`) or a recovery code (`^[a-z2-7]{5}-?[a-z2-7]{5}$`, case and the dash
ignored); Go tells them apart by format and openapi states both patterns. A wrong code on a signed-in route answers
**403** (`mfa_code_invalid`, no `WWW-Authenticate`), never 401, so the BFF's refresh-and-replay never sends it twice;
`login/mfa*` keep 401 (no session exists). The `/auth/login/mfa*` and `/auth/me/mfa/*` writes are auth writes: no
`X-Command-Id` replay capture (their answers hold secrets); only `mfa-resets` replays.

Claims: access tokens gain `amr` (RFC 8176: `["pwd"]` or `["pwd","otp"]`) and `step_up_at` (unix seconds, omitted when
none); a refresh carries the family's values. Events (ADR 0083, one per fact, pinned in `internal/architecture/testdata/released_events.txt`):
`identity.mfa_enrolled.v1`, `identity.mfa_reset.v1`, `identity.mfa_recovery_codes_regenerated.v1`,
`identity.mfa_recovery_code_used.v1`; the notifications module turns `mfa_reset` and `recovery_code_used` into a security
notice in the person's inbox.

## Two-step sign-in: order and modes (binding for Go Tasks 12–15 and web Tasks 5, 6, 7, 10)

**Order at sign-in.** Password → second factor (or enrolment) → company choice → must-change-password → home. The
second factor comes before company choice because the person, not the membership, owns the factor. Concretely:

1. `POST /auth/login` verifies the password. A person who needs the second factor (below) gets `mfa_required` or
   `mfa_enrolment_required`, and nothing else is decided yet.
2. `login/mfa` (code) or `login/mfa/enrolment/confirmation` (first code of a new factor) then continues **exactly** as a
   password-only sign-in would have: a person Active in several companies gets the company choice; one company gets the
   session, carrying `must_change_password` when set.
3. Enrolment confirmation **always** answers the ten recovery codes in the same `200`, beside the session or the company
   choice, so the person who confirmed the factor always sees them once, whatever comes next. The web shows the codes
   first; "I have saved these" then continues to `/choose-company`, `/must-change-password` or `/home`.
4. Tokens never reach the browser: the BFF consumes the session (sets the cookies) or parks the company choice (its
   cookie) server-side, and hands the page only `{ recoveryCodes: string[10], next: '/choose-company' | '/must-change-password' | '/home' }`.

**Who is asked.**

| Mode                                          | Person                     | At sign-in               | Step-up gates                                                                               |
| --------------------------------------------- | -------------------------- | ------------------------ | ------------------------------------------------------------------------------------------- |
| `required` (production, staging, web live CI) | platform member, no factor | `mfa_enrolment_required` | refused `step_up_required` (backstop; cannot occur after enrolment)                         |
| `required`                                    | platform member, factor    | `mfa_required`           | asked per the windows                                                                       |
| `required` / `optional`                       | company-only person        | never asked              | never (no gate applies outside platform powers)                                             |
| `optional` (dev compose, Go e2e harness)      | platform member, no factor | not asked                | **pass** (capabilities `mfa.required = false, enrolled = false`; the BFF entry check skips) |
| `optional`                                    | platform member, factor    | `mfa_required`           | asked per the windows                                                                       |

In `optional` a person can still enrol from Security only after a step-up, which needs a factor, so enrolment in
`optional` happens only at sign-in when forced: nothing in `optional` enrols. Every enrolment test (Go e2e for the
login pair, the web live `mfa.live.spec.ts`) therefore runs in `required`.

**The web live suite in CI** (`tests/live/compose.ci.yml`) runs `required`. Global setup enrols the Super Admin and each
roster person at their first sign-in through `login/mfa/enrolment*`, keeping each secret in the run's environment only;
later sign-ins answer `login/mfa` with a TOTP computed from it. Go refuses a reused step, so the helper remembers the
last step used per secret and waits for the next 30 s boundary before reusing one. Because every live staff person is
enrolled, the step-up gates apply to the whole suite: the Go-side sign-in helper steps up right after sign-in (the
setup's and teardown's scoped calls pass the 8 h gate), minted browser sessions step up through the BFF, and the UI
helpers for impersonation and scope entry type a fresh code when "Confirm it's you" appears (web plan Tasks 5 and 6).

## Infrastructure shape (leadkart-go `docker/`)

```
internet ─443─► caddy (TLS, rate limits R1/R3/R5/R6, X-Request-Id, JSON access log)
                  └─► web :3000 (BFF; fixed address 10.77.0.10)  ─► api :8080 (trusted proxy = 10.77.0.10/32)
                                                                  worker (outbox, River)
postgres (or managed, Task 4a) ◄── api, worker, migrate (one-shot), bootstrap (profile), backup sidecar (4b)
otel-collector ◄─ OTLP gRPC (api, worker; their logs too) + OTLP HTTP (backup sidecar, 4b) + filelog (docker json logs
               of web and caddy only) + hostmetrics + postgresql + caddy metrics (internal site :2020)
               ─► Grafana Cloud prod-ap-south-1 (metrics, logs 180 d, traces); alert rules synced from the repo
Grafana Synthetic Monitoring (Mumbai) ─► https://<origin>/healthz
```

Every service: `logging: json-file, max-size 50m, max-file 5, labels com.docker.compose.service` (OQ9; the label puts
the service name in each line, which the log alerts select on). Go logs reach the backend once, by OTLP; filelog keeps
only `web` and `caddy` lines. Caddy's admin API stays on its container's localhost; its metrics are served on an
internal, unpublished site `:2020`. One network `leadkart` with subnet `10.77.0.0/24`; only Caddy publishes ports (80,
443); Postgres and admin listeners stay loopback-only. One public hostname variable `PUBLIC_HOST`; the web's `ORIGIN`
and `PUBLIC_SITE_URL` are `https://${PUBLIC_HOST}`.

Backups (Task 4b): a `leadkart-go-postgres` image (postgres 17 + pinned WAL-G), tagged by its own variable
`POSTGRES_IMAGE_RELEASE` (bumped only by a deliberate database upgrade, so an app release never restarts the database;
deploys start each app service with `up -d --no-deps`, after an `infra` step that starts postgres, redis, the collector
and the backup sidecar with `--no-recreate`; `deploy.sh --infra` is the deliberate recreate after a config change or a
`POSTGRES_IMAGE_RELEASE` bump), with `archive_mode=on`,
`archive_timeout=60s` (RPO ≤ 1 min), `archive_command = wal-g wal-push %p`; a `backup` sidecar (same image, supercronic)
runs `backup-push` nightly 01:30 IST, `backup-push --permanent` on the 1st of each month, and `delete retain FIND_FULL`
keeping 35 days; WAL-G encrypts with libsodium (`WALG_LIBSODIUM_KEY`); the bucket (S3 ap-south-1, versioned, object lock
35 days) replicates to a second bucket in ap-south-2 (Hyderabad). Task 4a (managed): RDS PostgreSQL 17 ap-south-1, 35-day
PITR, cross-region automated backups to ap-south-2, `sslmode=verify-full`. Both paths: `snapshot.sh` writes a `pg_dump
-Fc` to the snapshot bucket before every `migrate`, with its sha256 and the release it preceded.

## Alerts (rule files `docker/observability/alerts/`; every rule has `runbook_url`)

| Rule                                                                                                                                                          | Fires when                                                                                                                                                                           | Runbook                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| `OutboxBacklog`                                                                                                                                               | `leadkart_outbox_oldest_unacked_age_seconds > 300` for 5 m                                                                                                                           | worker-down                |
| `WorkerDown`                                                                                                                                                  | `absent_over_time(…{service_name="leadkart-worker"}[5m])` (push-only OTLP has no `up`)                                                                                               | worker-down                |
| `DeadLetterNeedsPerson`                                                                                                                                       | `increase(leadkart_messaging_dead_lettered_total{replay_safe="false"}[10m]) > 0`                                                                                                     | dead-letters               |
| `DeadLetterReplaysExhausted`                                                                                                                                  | dead letters of a replay-safe handler unreplayed for 1 h                                                                                                                             | dead-letters               |
| `SagaStalled`                                                                                                                                                 | `leadkart_saga_stalled > 0` for 15 m                                                                                                                                                 | dead-letters (stuck sagas) |
| `RiverJobDiscarded`                                                                                                                                           | `increase(leadkart_jobs_discarded_total[15m]) > 0`                                                                                                                                   | worker-down                |
| `Argon2Busy` / `Argon2BusyAuthenticated` / `Argon2Queue` / `Argon2Saturated`                                                                                  | the checklist rows                                                                                                                                                                   | sign-in-flood              |
| `TrustedProxyHeaderUnusable`, `AccountLimitCapped`, `PhantomRowsGrowing`                                                                                      | the checklist rows                                                                                                                                                                   | sign-in-flood              |
| `EdgeSigninBlocked` (LogQL)                                                                                                                                   | Caddy 429s on `POST /signin` for 5 m                                                                                                                                                 | sign-in-flood              |
| `BffErrors` (LogQL)                                                                                                                                           | BFF `level=error` lines > 5 / 5 m                                                                                                                                                    | errors                     |
| `HostDiskFull` (> 80%), `HostMemory` (> 90% 10 m), `HostCpu` (> 90% 15 m)                                                                                     | host metrics                                                                                                                                                                         | host                       |
| `PostgresDown`, `PostgresConnections` (> 80% of max), `PostgresDeadlocks`, `PostgresReplicationOrArchiveFailing` (`pg_stat_archiver.failed_count` rising, 4b) | Postgres receiver                                                                                                                                                                    | restore / host             |
| `BackupStale`                                                                                                                                                 | newest base backup older than 26 h (4b: `leadkart_backup_last_success_timestamp_seconds`, which `backup.sh` posts as OTLP/HTTP JSON to the collector; 4a: provider check in runbook) | restore                    |
| `UptimeProbeFailing`                                                                                                                                          | synthetic check fails from Mumbai 2 of 3 runs                                                                                                                                        | host                       |

`leadkart_jobs_discarded_total` is a new counter at River's discard hook (the checklist's "any discarded job" row had no
signal).

## Screens (web)

No list screens in this slice; every new screen is a form or a document:

| Screen                    | Route                                                            | Notes                                                                                                                                                                                                                                            |
| ------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Enter code                | `/signin/verify` (`(auth)`)                                      | 6-digit code, "Use a recovery code instead" toggle, attempts left, works without JS                                                                                                                                                              |
| Set up two-step sign-in   | `/signin/setup` (`(auth)`)                                       | QR (SVG from `uqr`, no `{@html}`) + secret to type, code; a reload shows the same secret; then recovery codes shown once with Copy and Download `.txt`, "I have saved these" continues to the company choice, the forced password change or Home |
| Two-step sign-in card     | `/settings/account/security`                                     | status, codes left, Replace authenticator, New recovery codes (each asks a code first)                                                                                                                                                           |
| Step-up                   | in `EnterScopeDialog`, `ImpersonateModal`, `TenantContextBanner` | a code field appears on `step_up_required`; one shared `StepUpField`                                                                                                                                                                             |
| Reset two-step sign-in    | operator person detail                                           | `ReasonConfirmDialog`, `platform.users.manage`                                                                                                                                                                                                   |
| Privacy, Terms, Grievance | `/privacy`, `/terms`, `/grievance` (`(public)`)                  | linked from the sign-in shell and the app footer                                                                                                                                                                                                 |
| Contact support           | account menu, phone More sheet, sign-in refusals, error pages    | `SupportSheet`: WhatsApp (`wa.me`), call (`tel:`), hours                                                                                                                                                                                         |
| Error page                | every group's `+error.svelte`                                    | shows "Reference: <8 chars>" of the correlation id                                                                                                                                                                                               |

Terms, consent wording for resold leads (D9, owner may edit): "LeadKart verifies every lead it sells on a call. On that
call the contact is asked whether LeadKart may share their name, phone and business details with pharmaceutical
companies looking for partners, and the answer, who asked and when are recorded. LeadKart sells only contacts who said
yes. A company that buys a lead may contact that person only about its pharmaceutical products and partnership, must
stop when the person asks, and must not resell or publish the contact."

## Open questions left to the owner (owner actions; recommendations in the plans' "Owner actions")

O-1 database path (D14), O-2 VPS, O-3 backup and snapshot buckets, O-4 domain/DNS, O-5 Grafana Cloud stack + contact
point, O-6 GHCR access for web CI, O-7 legal text, grievance officer and support numbers, O-8 staging VPS, O-9 staff
authenticators, O-10 CERT-In point of contact, O-11 release tags.

# Production lane: Go and infrastructure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** leadkart-go ships everything a production deploy needs around the app: released images for every service
(bootstrap and the edge included) with one required release variable, the web and Caddy edge in `compose.prod.yml`
with the L1 limits proven, backups with PITR and a rehearsed restore, a scripted deploy and rollback, telemetry with
tested alert rules and an uptime probe, dead-letter and stuck-saga signals with a written remedy per handler, staff
TOTP with recovery codes and step-up, durable impersonation sessions, runbooks, and a staging refresh.

**Architecture:** Infrastructure is code in this repo (`docker/`, `scripts/ops/`, `docs/runbooks/`) and every piece has
a test that runs in CI: arch tests parse the compose, workflow, alert and runbook files; shell scripts have a
`--dry-run` whose printed plan is golden-tested; collector, Caddy and alert files are validated by their own tools in a
new `_ops.yml` job. Go changes follow the TDL shape (domain → app → ports → adapters) in `identity` (MFA, step-up,
impersonation store), `common/messaging` + `common/jobs` (dead-letter and job counters), and each saga-owning module's
adapter (stall counts under `pg.TxScopePlatform`).

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 (`go tool sqlc generate`) + pgx/v5, goose, Watermill outbox,
River, OpenTelemetry SDK (OTLP gRPC), `github.com/pquerna/otp`, testify + go-cmp, testcontainers (`//go:build
integration`, pgtest); Docker Compose, Caddy 2 + `github.com/mholt/caddy-ratelimit`, OpenTelemetry Collector contrib,
WAL-G, Prometheus `promtool`, Grafana Cloud (`mimirtool`), shellcheck, cosign.

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-production-lane-design.md` (all sections; the
"Calls made in writing this" are settled).

**Repo:** `leadkart-go`, branch `feat/production-lane` off `main` in a `D:/tmp` clone. Read `CLAUDE.md`,
`.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md`, `docs/deploy/production-checklist.md`
first; invoke tdl-discipline before touching `domain/ app/ ports/ adapters/`.

**Order and parallelism:**

- Lane A (infra, no Go domain code): 1 → 2 → 3 → (4a | 4b) → 5 → 6; 7 → 8 after 2. Lane A can run beside lane B.
- Lane B (Go): 9 → 10 → 11 (dead letters, sagas, remedies); 12 → 13 → 14 → 15 (impersonation first: 12 and 15 both
  edit `app/command/impersonation.go` and `cmd/api/wire_identity.go`).
- 16 (runbooks, checklist) after 6, 8, 11, 15; 17 (staging) after 5, 6 and 16.
- Runbook files: the first task that names one (4a `restore.md`, 8 `host.md`, 11 `dead-letters.md`) creates it with the
  section skeleton `TestArch_EveryAlertHasARunbook` needs (`## Symptoms`, `## Check`, `## Fix`, `## Verify`, `## Tell`);
  Task 16 creates the rest and fills every one.
- Shared files across lanes, merged in this order: `docker/compose.prod.yml` and `docker/.env.example` (2 → 3 → 4a|4b →
  7 → 13); the lane that merges second rebases.
- Web plan dependencies: web Task 2 (the web image) before Task 2 here is deployed (not before it merges: the compose
  file only names the image); web Tasks 5–7 need Tasks 13–15 merged; web Task 10 needs Task 1 merged.
- Task 4a and 4b are mutually exclusive: run the one owner action O-1 picks.

## Global Constraints

- Go is the API source of truth; module schemas are separate: a module's gauge reads only its own schema; no
  cross-schema reads or writes; modules talk by events (outbox, typed cqrs handlers, idempotency,
  `internal/architecture/testdata/released_events.txt`;
  ADR 0082 optional new fields only; ADR 0083 one event per fact).
- Never delete records: factors and recovery codes are revoked or used, impersonation sessions ended (`ended_at`,
  `end_reason`); the application role gets no DELETE on any new table (`pg.TablePrivilegeExceptions` pins each).
- Every new write route is in `api/openapi.yaml` and audited by the edge middleware (ADR 0087;
  `TestArch_RouteHasSpecOperation`, `TestWriteAudit_EveryWriteRouteIsAudited`); writes answer per ADR 0074; `X-Command-Id`
  replays (ADR 0031) on every non-auth write (`/auth/login/mfa*` and `/auth/me/mfa/*` are auth writes: their answers
  hold secrets, so no replay capture; `mfa-resets` replays); RFC 9457 errors with these codes exactly: `mfa_required`,
  `mfa_enrolment_required`, `mfa_code_invalid`, `mfa_challenge_expired`, `mfa_not_offered`, `step_up_required`. A
  wrong code on a signed-in route is `403 mfa_code_invalid` with no `WWW-Authenticate`; on `login/mfa*` it is 401.
- The spec's "Two-step sign-in: order and modes" is binding: password → factor/enrolment → company choice →
  must-change; gates ask a step-up only when the person has a live factor or the mode is `required`.
- Every new read statement has a plan gate (1214e847 canon: `pgtest.SeedTail` tails, `pgtest.ShippedStatement(...).Plan`
  and `.GenericPlan`, exact index sets, no Seq Scan or Sort over multi-page sets, gates own their statistics, no hints);
  fixtures build only reachable states.
- Images: `${IMAGE_REGISTRY:?…}/leadkart-go-<target>:${LEADKART_RELEASE:?…}`; web `${IMAGE_REGISTRY}/leadkart-web:${WEB_RELEASE:?…}`;
  the one exception, the 4b database image, `…/leadkart-go-postgres:${POSTGRES_IMAGE_RELEASE:?…}`; never `:latest`,
  never a `:-` default; third-party images pinned by digest (`postgres:17-alpine@sha256:…` in scripts too).
- Every compose service: `logging: { driver: json-file, options: { max-size: "50m", max-file: "5", labels: "com.docker.compose.service" } }`.
- Every third-party action in `release.yml` is pinned to a 40-hex commit SHA with a `# vX.Y.Z` comment (OQ7).
- India only: telemetry endpoint `prod-ap-south-1`, buckets `ap-south-1` with copies in `ap-south-2`, log retention 180
  days; English only; no real customer data in fixtures.
- Shell scripts: `#!/usr/bin/env bash`, `set -euo pipefail`, shellcheck-clean, a `--dry-run` that prints one line per
  step (`STEP <name>: <command>`) and runs nothing; secrets only from the environment, never echoed.
- Process: TDD per task; gates before each commit: `gofmt`, `go build ./...`, `go vet ./...`, `task test:arch`,
  `task test:int:compile`, `task lint`, `task sqlc:check`; commits Conventional Commits, `git add <paths>`, message ends
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`, amend or push.
- Migrations `migrations/2026121910NNNN_*.sql` (renumber to the next free timestamp at merge); ADR "staff-two-step" takes
  the next free number at merge.

## Review Focus

1. **A staff member loses the phone mid-shift.** A recovery code signs in once and is spent; the code count drops; the
   person can replace the authenticator from Security after a step-up with another recovery code; with no codes left,
   support resets (`mfa-resets`), every session ends and the next sign-in forces enrolment. Test: Task 14
   `TestE2E_Login_RecoveryCodeSignsInOnce`, Task 15 `TestE2E_MfaReset_EndsSessionsAndForcesEnrolment`.
2. **The same TOTP code is sent twice inside its 30 s step** (a double-submit, or a shoulder-surfer). The second is
   `mfa_code_invalid` and counts as a failure. Test: Task 13 `TestFactor_VerifyRefusesAStepAlreadyUsed`.
3. **A deploy while an operator is impersonating.** The session survives the api restart and still ends on expiry with
   one end event, even with two api processes running the janitor. Test: Task 12
   `TestImpersonationStorePG_ExpiredSessionEndsOnceAcrossTwoJanitors`.
4. **Rollback asked for a release whose migration was breaking.** `rollback.sh` stops before touching any container and
   names `docs/runbooks/restore.md`. Test: Task 6 `TestRollbackScript_RefusesABreakingRelease`.
5. **A scoped read into another company eight hours after the step-up.** Go answers `403 step_up_required`, the own
   company still answers, and impersonation start inside 5 minutes of a step-up works. Test: Task 15
   `TestTenantScope_StepUpWindow` (table: 7h59m allowed, 8h refused, own company never).

---

## File Structure

| Path                                                                                                                                                                                                                                                   | Responsibility                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/release.yml` (modify)                                                                                                                                                                                                               | SHA-pinned actions; `bootstrap`, `caddy`, `postgres` targets; `main` pushes publish `sha-<7>` + `main` (amd64); migrate image label `org.leadkart.schema` |
| `.github/workflows/_ops.yml` (create), `ci.yml` (modify)                                                                                                                                                                                               | shellcheck, Caddy validate + edge proof, collector validate, `promtool test rules`, dry-run goldens                                                       |
| `docker/Dockerfile` (modify)                                                                                                                                                                                                                           | targets `caddy` (xcaddy + caddy-ratelimit) and `postgres` (17 + WAL-G, Task 4b)                                                                           |
| `docker/compose.prod.yml` (rewrite)                                                                                                                                                                                                                    | required release variables, web, caddy, otel-collector, bootstrap profile, backup sidecar (4b), log rotation, fixed network                               |
| `docker/compose.managed-db.yml` (create, 4a)                                                                                                                                                                                                           | override without the postgres service; DSNs to the managed host, `verify-full`                                                                            |
| `docker/caddy/Caddyfile` (create)                                                                                                                                                                                                                      | TLS, routes to web, R1/R3/R5/R6, `X-Request-Id`, JSON access log                                                                                          |
| `docker/otel/collector.yaml` (create)                                                                                                                                                                                                                  | receivers otlp, hostmetrics, postgresql, filelog (docker), prometheus (caddy); exporter otlphttp                                                          |
| `docker/observability/alerts/*.rules.yaml`, `tests/*.test.yaml`, `loki/*.rules.yaml` (create)                                                                                                                                                          | Alert rules and their tests                                                                                                                               |
| `docker/postgres/init.sql` (modify), `docker/.env.example` (modify), `docker/staging.env.example` (create)                                                                                                                                             | `leadkart_monitor` role; every new variable documented                                                                                                    |
| `scripts/ops/{lib.sh,deploy.sh,rollback.sh,bootstrap.sh,snapshot.sh,restore-drill.sh,verify-restore.sql,smoke-prod.sh,edge-proof.sh,sync-alerts.sh,staging-refresh.sh}` (create)                                                                       | Operations                                                                                                                                                |
| `internal/architecture/{release_images_arch_test.go,ops_compose_arch_test.go,ops_scripts_test.go,ops_alerts_arch_test.go,ops_runbooks_arch_test.go}` (modify/create)                                                                                   | Gates over the files above                                                                                                                                |
| `internal/common/messaging/{dlq.go,dead_letter_gauges.go}`, `internal/common/jobs/{jobs.go,telemetry.go}` (modify/create)                                                                                                                              | Dead-letter counter and gauge; River failure and discard counters                                                                                         |
| `internal/common/messaging/saga_stall.go` (modify)                                                                                                                                                                                                     | `RegisterSagaStallGauge` shared instrument                                                                                                                |
| `internal/purchase/adapters/{saga_stall_pg.go,sql/saga_stall.sql}`, `internal/dispatch/adapters/{saga_stall_pg.go,sql/saga_stall.sql}` (create)                                                                                                        | Each module's own stall count                                                                                                                             |
| `cmd/worker/{main.go,wire_purchase.go,wire_dispatch.go,remedies_test.go}` (modify/create)                                                                                                                                                              | Wiring; remedy gate                                                                                                                                       |
| `internal/identity/domain/impersonation/session.go`, `adapters/impersonation_store_pg.go`, `adapters/sql/impersonation_sessions.sql` (modify/create); `adapters/impersonation_inmemory_store.go` → `adapters/impersonationtest/memory_store.go` (move) | Durable sessions                                                                                                                                          |
| `internal/identity/domain/mfa/{factor.go,recovery.go,errors.go,repository.go}`, `mfatest/` (create)                                                                                                                                                    | MFA aggregate                                                                                                                                             |
| `internal/identity/adapters/{mfa_repository_pg.go,mfa_secret_box.go,sql/mfa.sql}` (create)                                                                                                                                                             | Persistence, AES-GCM box                                                                                                                                  |
| `internal/identity/app/command/{mfa_login.go,mfa_enrolment.go,step_up.go,mfa_reset.go,mfa_recovery_codes.go,login.go}` (create/modify)                                                                                                                 | Orchestration                                                                                                                                             |
| `internal/identity/app/jwt/jwt.go` (modify)                                                                                                                                                                                                            | `amr`, `step_up_at`, `IssueMfaChallenge` / `VerifyMfaChallenge`                                                                                           |
| `internal/identity/ports/{mfa_http.go,http.go,platform_http.go,me_http.go,errcodes.go,dto.go}`, `ports/authn/tenant_scope.go` (create/modify)                                                                                                          | Routes, step-up gate                                                                                                                                      |
| `internal/identity/integrationevents/mfa.go`, `internal/notifications/ports/subscribers/mfa_notices.go` (create)                                                                                                                                       | Events, security notices                                                                                                                                  |
| `internal/common/config/{config.go,validate.go}` (modify)                                                                                                                                                                                              | `Identity.MfaKeys`, `Identity.StaffMfa`, `RateLimit.Mfa`                                                                                                  |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` (modify)                                                                                                                                                                                                 | Contract                                                                                                                                                  |
| `docs/runbooks/*.md` (create), `docs/deploy/production-checklist.md`, `docs/adr/00NN-staff-two-step.md`, ADR 0045 / 0071 amendment lines (create/modify)                                                                                               | Runbooks, decisions                                                                                                                                       |

---

### Task 1: Release workflow: pinned actions, every image released, main-branch images, schema label

**Files:**

- Modify: `.github/workflows/release.yml`, `internal/architecture/release_images_arch_test.go`
- Test: `internal/architecture/release_images_arch_test.go`

**Interfaces:**

- Produces: images `ghcr.io/<owner>/leadkart-go-{api,worker,migrate,bootstrap}` (Task 3 adds `caddy` to the matrix
  and the gate's floor, Task 4b adds `postgres`; each Dockerfile target exists only from its own task) on every tag `vX.Y.Z` (tags
  `X.Y.Z`, `X.Y`, `sha-<7>`; multi-arch) and on every push to `main` (tags `sha-<7>`, `main`; linux/amd64 only); every
  digest cosign-signed and SBOM-attested; migrate image label `org.leadkart.schema=additive|breaking` (breaking iff the
  annotated tag message contains a line `schema: breaking`; `main` pushes are `additive`). Task 4b adds `postgres` to the
  matrix. Web plan Task 10 pulls `sha-<7>`.

- [ ] **Step 1: Write the failing tests**

```go
func TestArch_ReleaseWorkflowPinsActionsBySHA(t *testing.T) // every `uses:` in release.yml (not ./ local) matches ^[\w.-]+/[\w./-]+@[0-9a-f]{40}$ and its line carries "# v"
func TestArch_ReleaseMatrixBuildsEveryDockerfileFinalTarget(t *testing.T) // matrix ⊇ floor {api, worker, migrate, bootstrap} (Task 3: + caddy; Task 4b: + postgres); each a Dockerfile target
func TestArch_ReleaseRunsOnMainWithShaTags(t *testing.T) // on.push.branches == [main]; metadata tags include type=sha,prefix=sha-,format=short and type=raw,value=main,enable={{is_default_branch}}; no "latest"
func TestArch_ReleaseLabelReadsTheAnnotatedTag(t *testing.T) // the label step runs `git fetch --force origin "refs/tags/$GITHUB_REF_NAME:refs/tags/$GITHUB_REF_NAME"` and fails unless `git cat-file -t "$GITHUB_REF_NAME"` == tag (spec call 7)
func TestMeta_ReleaseWorkflowPinGateDetects(t *testing.T) // `uses: aquasecurity/trivy-action@master` and `@v4` flagged; a SHA with comment passes
```

- [ ] **Step 2: Run** `go test ./internal/architecture/ -run 'Release'` → FAIL (`trivy-action@master`, no bootstrap, no main trigger).
- [ ] **Step 3: Implement.** Pin every action to its current release commit (look the SHA up with `gh api repos/<o>/<r>/commits/<tag>`); `platforms` = `linux/amd64,linux/arm64` on tags, `linux/amd64` on `main` (an expression on `github.ref_type`); the label step first fetches the tag object explicitly (`actions/checkout` leaves a lightweight ref:
      `git fetch --force origin "refs/tags/$GITHUB_REF_NAME:refs/tags/$GITHUB_REF_NAME"`), exits 1 with "release tags must be
      annotated" unless `git cat-file -t "$GITHUB_REF_NAME"` prints `tag`, then reads `git tag -l --format='%(contents)'
"$GITHUB_REF_NAME"`. Signing and attestation stay in `release.yml` (one workflow publishes and signs). Add a `dependabot.yml` `github-actions` entry if missing so SHA pins are refreshed.
- [ ] **Step 4: Run** the tests → PASS; `actionlint .github/workflows/release.yml` (via `docker run rhysd/actionlint` in CI only) clean.
- [ ] **Step 5: Commit** `ci(release): pin actions by SHA, release bootstrap, publish main-branch sha images, label the schema change from the annotated tag`.

---

### Task 2: `compose.prod.yml`: required release variables, web, bootstrap, log rotation, fixed network

**Files:**

- Modify: `docker/compose.prod.yml` (header rewritten: no "Copy … Caddyfile", env path `docker/.env.example`, the web
  comment states the BFF cookie design, ADR 0043; `sslmode` note: `disable` only on the compose network, `verify-full`
  for any other host, OQ13), `docker/.env.example` (every variable below), `internal/architecture/release_images_arch_test.go`
- Create: `internal/architecture/ops_compose_arch_test.go`

**Interfaces:**

- Produces (Tasks 3, 6, 7 extend the same file): network `leadkart` (`ipam.config[0].subnet: 10.77.0.0/24`); service
  `web` at `ipv4_address: 10.77.0.10`, image `${IMAGE_REGISTRY}/leadkart-web:${WEB_RELEASE:?…}`, env `GO_API_URL=http://api:8080`,
  `WEB_RELEASE: ${WEB_RELEASE:?…}` (the BFF reports it, web Task 3), `NODE_ENV=production`, `ORIGIN=https://${PUBLIC_HOST:?…}`,
  `PUBLIC_SITE_URL=https://${PUBLIC_HOST}` (one variable, `PUBLIC_HOST`, names the site for Caddy and web; any
  other place that needs the origin derives it the same way), `SCOPE_COOKIE_SECRET=${SCOPE_COOKIE_SECRET:?…}`,
  `ADDRESS_HEADER=x-forwarded-for`, `XFF_DEPTH=1`, `BODY_SIZE_LIMIT=1M`, `PUBLIC_SUPPORT_WHATSAPP`, `PUBLIC_SUPPORT_PHONE`,
  `PUBLIC_SUPPORT_HOURS` (all `:?`), healthcheck `["CMD","node","server.ts","--healthcheck"]`, no published port;
  api `LEADKART_HTTP__TRUSTED_PROXIES: "10.77.0.10/32"` (no longer an env choice); service `bootstrap` (`profiles:
[bootstrap]`, owner DSN, `LEADKART_SUPERADMIN__*` from env); anchor `x-logging` used by every service (the Global
  Constraints line: json-file, `max-size: 50m`, `max-file: 5`, `labels: com.docker.compose.service`, so every json log
  line carries its service name; Go ships its logs over OTLP, so the collector's filelog (Task 7) keeps only `web` and
  `caddy` lines and never double-ships api or worker); api and worker env `LEADKART_OTEL__SERVICE_VERSION: ${LEADKART_RELEASE}`.

- [ ] **Step 1: Write the failing tests**

```go
func TestArch_ProdComposeImagesAreReleased(t *testing.T) // (updated) parses `${IMAGE_REGISTRY…}/leadkart-go-<target>:${LEADKART_RELEASE:?…}`; floor {api, worker, migrate, bootstrap}
func TestArch_ProdComposeImagesNeedARelease(t *testing.T) // no LeadKart image has a ":-" default or the word latest; every one uses LEADKART_RELEASE (go), WEB_RELEASE (web) or POSTGRES_IMAGE_RELEASE (postgres, Task 4b; spec call 5); third-party images are pinned by @sha256 digest
func TestArch_ProdComposeEveryServiceRotatesLogs(t *testing.T) // each service's logging.options has max-size, max-file and labels == "com.docker.compose.service"
func TestArch_ProdComposeNamesTheSiteOnce(t *testing.T) // ORIGIN and PUBLIC_SITE_URL derive from PUBLIC_HOST; no PUBLIC_ORIGIN variable
func TestArch_ProdComposeTrustsExactlyTheWebAddress(t *testing.T) // api LEADKART_HTTP__TRUSTED_PROXIES == web ipv4_address + "/32"
func TestArch_ProdComposePublishesOnlyTheEdge(t *testing.T) // only caddy publishes non-loopback ports; postgres/api/worker only 127.0.0.1 (until Task 3 adds caddy, the test allows none)
func TestArch_EnvExampleDocumentsEveryComposeVariable(t *testing.T) // every ${NAME…} in compose.prod.yml and every docker/compose.*.yml override in leadkart-go (today `compose.managed-db.yml`; the live CI compose is the web repo's `tests/live/compose.ci.yml`, not gated here) appears in docker/.env.example
func TestMeta_ProdComposeImagesGateDetects(t *testing.T) // (updated) a ":-…:latest" default and a mixed-tag file are flagged
```

- [ ] **Step 2: Run** `go test ./internal/architecture/ -run 'ProdCompose|EnvExample'` → FAIL.
- [ ] **Step 3: Implement** the compose and `.env.example` edits above; compose parsed with `gopkg.in/yaml.v3` as the existing gate does (anchors resolve).
- [ ] **Step 4: Run** the tests → PASS; `docker compose -f docker/compose.prod.yml --env-file docker/.env.example config -q` in `_ops.yml` (Task 3 adds the job) → PASS.
- [ ] **Step 5: Commit** `feat(deploy): compose.prod pulls one required release, runs the web BFF and bootstrap, rotates every log, fixes stale references`.

---

### Task 3: The edge: Caddy image, Caddyfile with the L1 limits, `_ops.yml`, edge proof

**Files:**

- Modify: `docker/Dockerfile` (stages `FROM caddy:<pinned>-builder AS caddy-build` running
  `xcaddy build --with github.com/mholt/caddy-ratelimit@<pinned commit>`, and `FROM caddy:<pinned> AS caddy`, user
  `caddy` non-root with `cap_net_bind_service`), `docker/compose.prod.yml` (service `caddy`, ports `80:80`, `443:443`,
  volumes `caddy_data`, `caddy_config`, `./caddy/Caddyfile:/etc/caddy/Caddyfile:ro`, env `PUBLIC_HOST`, `ACME_EMAIL`,
  logging `*x-logging`), `.github/workflows/release.yml` (matrix + `caddy`),
  `internal/architecture/release_images_arch_test.go` (floor + `caddy`)
- Create: `docker/caddy/Caddyfile`, `scripts/ops/edge-proof.sh`, `.github/workflows/_ops.yml`, `internal/architecture/ops_edge_arch_test.go`
- Modify: `.github/workflows/ci.yml` (calls `_ops.yml`; `ci-pass` needs it), `docs/deploy/production-checklist.md`
  ("The requests to cover": two rows, `/signin/verify` and `/signin/setup`, same shape)

**Interfaces:**

- Produces: Caddyfile with global `{ email {$ACME_EMAIL}  servers { metrics } }` and no `trusted_proxies` (Caddy is the
  first hop, so `{remote_host}` is the client); an internal site `:2020 { metrics /metrics }` reachable only on the
  compose network (no published port; the collector scrapes `caddy:2020`, Task 7); site `{$PUBLIC_HOST}`: `request_header X-Request-Id {http.request.uuid}`;
  `reverse_proxy web:3000 { header_up X-Forwarded-For {remote_host} }` (replace, never append: the BFF's `XFF_DEPTH=1`
  reads exactly this); `rate_limit` zones keyed `{remote_host}`:
  `signin` (`method POST`, `path /signin /signin/verify /signin/setup`: the factor and enrolment steps are sign-in
  attempts too, spec "Two-step sign-in", 60 events / 1m), `signin_block` (300 / 1m → `respond 429` with
  `Retry-After: 600` for 10 m via a second zone of window 10m), `password` (`POST /must-change-password`,
  `POST /settings/account/security*`, 20 / 1m), `burst` (the R1+R3 paths, 50 / 10s: see call 4), `general` (every request,
  600 / 1m); `log { output stdout format json }`; `/healthz` passes to web; no route to Go. `edge-proof.sh <origin>`
  prints `R1 ok`, `R1-office ok`, `R5 ok`, `R6 ok` and exits 0 only when: the 61st `POST /signin` in a minute is 429;
  40 parallel `POST /signin` from one address all reach the upstream; 51 in 10 s → 429; 601 GETs in a minute → 429.
- `_ops.yml` jobs: `shellcheck scripts/ops/*.sh`; build the `caddy` target and `caddy validate`; `edge` (compose of the
  built Caddy + a stub upstream `caddy respond 200` on port 3000, then `edge-proof.sh http://localhost`); later tasks add
  `collector`, `alerts`, `dry-runs`.

- [ ] **Step 1: Write the failing test** `TestArch_CaddyfileCoversTheLaunchGate(t)` (the Caddyfile text names every L1 path from `production-checklist.md` "The requests to cover" table plus `/signin/verify` and `/signin/setup`, and the numbers 60, 300, 20, 50, 600; no `reverse_proxy api`; `servers { metrics }` set and `metrics` served only on the `:2020` site), and the `_ops.yml` edge job (fails until the Caddyfile exists). The checklist table keeps its shape (path, method, limit); this task adds the two sign-in rows to it.
- [ ] **Step 2: Run** `go test ./internal/architecture/ -run Caddyfile` → FAIL.
- [ ] **Step 3: Implement** Dockerfile stages, Caddyfile, compose service, `edge-proof.sh` (curl + `xargs -P 40`), `_ops.yml`.
- [ ] **Step 4: Run** the arch test → PASS; push the branch and confirm `_ops.yml` `edge` green (the only place Docker runs).
- [ ] **Step 5: Commit** `feat(edge): Caddy with the L1 sign-in limits in front of the BFF, proven in CI`.

---

### Task 4a (O-1 = managed Postgres): managed database override

**Files:** Create `docker/compose.managed-db.yml`, `docs/runbooks/restore.md` (the stub per the runbook rule in
"Order": the five headings, filled with §"Managed (RDS)" here and completed by Task 16); Modify `docker/.env.example` (`POSTGRES_HOST`, `POSTGRES_SSLROOTCERT`), `internal/architecture/ops_compose_arch_test.go`

**Interfaces:** Produces: override setting `services.postgres: !reset null` and every DSN to
`postgres://…@${POSTGRES_HOST:?}:5432/leadkart?sslmode=verify-full&sslrootcert=/etc/leadkart/rds-ca.pem` (mounted
read-only into api, worker, migrate, bootstrap); `depends_on` on postgres removed by the override. Deploy (Task 6) takes
`COMPOSE_FILES="compose.prod.yml compose.managed-db.yml"`. Provisioning notes in the runbook: PostgreSQL 17, `ap-south-1`,
backup retention 35 days, cross-region automated backups to `ap-south-2`, `shared_preload_libraries=pg_stat_statements`,
`log_min_duration_statement=500`, the `leadkart_app` and `leadkart_monitor` roles created before the first migrate
(checklist "The application role"), deletion protection on, a monthly manual snapshot kept 12 months (the long-term copy).

- [ ] **Step 1:** Test `TestArch_ManagedDbOverrideVerifiesTls(t)`: with the override merged, no DSN has `sslmode=disable` and no service depends on `postgres`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS; `_ops.yml` `docker compose -f … -f compose.managed-db.yml config -q`.
- [ ] **Step 5: Commit** `feat(deploy): managed Postgres override with verified TLS`.

### Task 4b (O-1 = self-managed): WAL-G archiving, nightly and monthly base backups, second-region copy

**Files:** Modify `docker/Dockerfile` (stage `FROM postgres:17-alpine@sha256:<pinned> AS postgres` + WAL-G binary at a pinned version,
sha256-checked, + `supercronic` pinned), `.github/workflows/release.yml` (matrix `postgres`), `docker/compose.prod.yml`
(postgres image `${IMAGE_REGISTRY}/leadkart-go-postgres:${POSTGRES_IMAGE_RELEASE:?…}`: its own variable, so a Go
release never restarts the database (spec call 5; `deploy.sh` runs `up -d --no-deps` per service and changes
`POSTGRES_IMAGE_RELEASE` only by a deliberate edit, applied with `deploy.sh --infra`, Task 6), `archive_mode=on`, `archive_timeout=60`,
`archive_command='wal-g wal-push %p'`, `wal_level=replica`; service `backup` with the same image, the data volume
read-only, `command: supercronic /etc/leadkart/backup.cron`); Create `docker/postgres/backup.cron`,
`docker/postgres/backup.sh`, `docs/runbooks/restore.md` (stub, if Task 4a did not run; §"Self-managed (WAL-G)"),
`internal/architecture/ops_backup_test.go`; Modify `internal/architecture/release_images_arch_test.go` (floor +
`postgres`), `docker/.env.example` (`POSTGRES_IMAGE_RELEASE`, `WALG_S3_PREFIX`, `AWS_REGION=ap-south-1`,
`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `WALG_LIBSODIUM_KEY`, `WALG_COMPRESSION_METHOD=brotli`)

**Interfaces:** Produces: `backup.sh nightly` (`wal-g backup-push $PGDATA`, then `wal-g delete retain FIND_FULL
--after "35 days ago" --confirm`, which never removes a `--permanent` backup), `backup.sh monthly`
(`backup-push --permanent`); cron `30 20 * * *` (01:30 IST) and `0 21 1 * *`; after each successful run the script
posts the gauge `leadkart.backup.last_success_timestamp` (unit `s`, Prometheus name `leadkart_backup_last_success_timestamp_seconds`, the spec's "Alerts" name, value = Unix seconds, attribute `kind=nightly|monthly`) as one
OTLP/HTTP JSON request to `http://otel-collector:4318/v1/metrics` (`curl --fail --max-time 10`; a failed post is logged
and does not fail the backup: `BackupStale` then fires, which is the right signal). No textfile, no shared metrics
volume. The second-region copy is the bucket's own replication rule (owner action O-3), checked by the
restore drill restoring from the `ap-south-2` bucket once a quarter.

- [ ] **Step 1:** Tests `TestArch_PostgresArchivesWal(t)` (compose postgres command has the three archive settings), `TestArch_BackupCronSchedulesNightlyAndMonthly(t)`, and dry-run golden `TestBackupScript_DryRun(t)` (`backup.sh --dry-run nightly` prints `STEP base-backup`, `STEP retain-35-days`, `STEP report-success`, the last with the exact OTLP JSON body), and `TestArch_PostgresImageHasItsOwnRelease(t)` (postgres image uses `POSTGRES_IMAGE_RELEASE`, never `LEADKART_RELEASE`).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS; `_ops.yml` builds the `postgres` target and runs `wal-g --version`.
- [ ] **Step 5: Commit** `feat(backup): WAL archiving with 35-day PITR, monthly permanent base backups, encrypted, off host`.

---

### Task 5: Pre-migrate snapshot and the rehearsed restore

**Files:** Create `scripts/ops/lib.sh` (`step`, `require_env`, `compose` helpers), `scripts/ops/snapshot.sh`,
`scripts/ops/restore-drill.sh`, `scripts/ops/verify-restore.sql`, `docs/deploy/restore-drills.md` (log table: date,
path 4a/4b, source backup, target time, minutes to ready, row checks, who), `internal/architecture/ops_scripts_test.go`

**Interfaces:**

- `snapshot.sh <release> [--dry-run]`: `pg_dump -Fc` as the owner role through the `postgres:17-alpine@sha256:<pinned>`
  image (the digest in `lib.sh`, one constant, the same digest as the Dockerfile's base; `TestOpsScripts_PinImagesByDigest`) on the
  compose network (4b) or to `POSTGRES_HOST` (4a), to `s3://${SNAPSHOT_BUCKET}/pre-migrate/<UTC>-<release>.dump` with a
  `.sha256` beside it; prints `SNAPSHOT <key>` last (Task 6 records it).
- `restore-drill.sh [--target-time <RFC3339>] [--from-replica] [--dry-run]`: 4b: a throwaway `leadkart-go-postgres`
  container on an empty volume, `wal-g backup-fetch LATEST` + `recovery_target_time`; 4a: prints the provider steps and
  waits for `POSTGRES_HOST` of the restored instance; then `psql -f verify-restore.sql` and prints `RESTORE ok
minutes=<n>`.
- `verify-restore.sql`: `goose_db_version` max version, row counts of `identity.tenants`, `orders.invoices`,
  `common.audit_log_entry`, newest `common.audit_log_entry.occurred_at` (must be within 1 h of the target time).

- [ ] **Step 1:** `TestSnapshotScript_DryRun`, `TestRestoreDrillScript_DryRun` (golden step lists), `TestOpsScripts_NeverEchoSecrets` (no `echo`/`printf` line names a variable from the secret list in `docker/.env.example`).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS; shellcheck clean.
- [ ] **Step 5: Commit** `feat(ops): pre-migrate snapshot and a scripted, verified restore drill`. The task is done when the dry-run goldens pass; the first real drill needs O-1, O-2, O-3 and O-8, so it is a go-live checklist item (Task 16 adds it: one real drill recorded in `restore-drills.md` before launch), never a step of this task.

---

### Task 6: Deploy, rollback and first-deploy bootstrap

**Files:** Create `scripts/ops/deploy.sh`, `scripts/ops/rollback.sh`, `scripts/ops/bootstrap.sh`, `scripts/ops/smoke-prod.sh`; Modify `internal/architecture/ops_scripts_test.go`

**Interfaces:**

- `deploy.sh <release> --web <web-release> [--dry-run]` steps, in order, stopping at the first failure:
  `verify` (cosign verify every image digest: `--certificate-identity-regexp '^https://github.com/<owner>/leadkart-(go|web)/.github/workflows/release.yml@refs/tags/v'`
  `--certificate-oidc-issuer https://token.actions.githubusercontent.com`), `pull`, `infra` (`up -d --no-recreate` the
  services outside an app release, from `COMPOSE_FILES`: `postgres` (4b only), `redis`, `otel-collector`, `backup` (4b
  only); starts them on a first deploy, never restarts a running one), `snapshot` (Task 5), `migrate`
  (`compose run --rm migrate up`), `worker` (`up -d --no-deps worker`, wait healthy), `api` (`up -d --no-deps api`,
  wait healthy), `web` (`up -d --no-deps web`, wait healthy), `edge` (`up -d --no-deps caddy`, `caddy reload`), `smoke` (`smoke-prod.sh`), `record` (append `<UTC> <release> <web-release>
<snapshot-key> <schema-label>` to `/opt/leadkart/releases.log`). Every app `up` (worker, api, web, caddy) names its service and passes `--no-deps`,
  so a release never recreates postgres or the collector. `deploy.sh --infra [--dry-run]` is the deliberate recreate
  after a config change (collector, Caddyfile, `backup.cron`) or a `POSTGRES_IMAGE_RELEASE` bump: `verify`, `pull`,
  `snapshot` (before touching postgres), `up -d --force-recreate` the infra services named in `COMPOSE_FILES`, wait
  healthy, `caddy reload`, `smoke`, `record` (`infra` in the release column).
- `rollback.sh [--dry-run]`: reads the last two lines of `releases.log`; when the current release's migrate image label
  `org.leadkart.schema` is `additive`, redeploys the previous release's images (no migrate, no snapshot) and smoke-tests;
  when `breaking`, exits 3 printing `rollback refused: <release> changed the schema; follow docs/runbooks/restore.md`.
- `bootstrap.sh [--dry-run]`: first deploy only: `compose --profile bootstrap run --rm bootstrap` (idempotent).
- `smoke-prod.sh`: read-only: `https://$PUBLIC_HOST/healthz` 200; `/signin` 200 with a `content-security-policy`
  header; api `127.0.0.1:9090/ready` 200; worker `/alive` via `docker compose exec`; it creates no record (the dev
  `scripts/smoke.sh` creates tenants and never runs against production).

- [ ] **Step 1:** `TestDeployScript_DryRunOrder` (exact step list above, `infra` included: its `up` carries `--no-recreate` and names postgres/redis/otel-collector/backup per `COMPOSE_FILES` (4a: no postgres, no backup); every app `up` carries `--no-deps` and one service name), `TestDeployScript_InfraDryRunOrder` (`--infra`: snapshot before the recreate, `--force-recreate`, smoke, record), `TestDeployScript_RefusesMissingWebRelease`, `TestRollbackScript_ReturnsToThePreviousAdditiveRelease`, `TestRollbackScript_RefusesABreakingRelease` (a fixture `releases.log` and a fake `docker` on `PATH` answering the label), `TestSmokeProd_IsReadOnly` (no POST/PUT/PATCH/DELETE in the script).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (functions in `lib.sh`; `docker` invoked through `$DOCKER` so tests stub it).
- [ ] **Step 4:** Run → PASS; `_ops.yml` `dry-runs` job runs them on Linux.
- [ ] **Step 5: Commit** `feat(ops): one-command deploy of a release tag with snapshot, ordered start and smoke; rollback rules`.

---

### Task 7: Telemetry pipeline: collector, OTLP from api and worker, host and Postgres metrics, logs

**Files:** Create `docker/otel/collector.yaml`; Modify `docker/compose.prod.yml` (service `otel-collector`, image
`otel/opentelemetry-collector-contrib:<pinned>` by digest, mounts `/var/lib/docker/containers:ro`, `/:/hostfs:ro`
(no backup volume: `backup.sh` posts over OTLP/HTTP, Task 4b); api and worker env `LEADKART_OTEL__OTLP_ENDPOINT: otel-collector:4317`,
`LEADKART_OTEL__SERVICE_NAME: leadkart-api` / `leadkart-worker`, `LEADKART_OTEL__SAMPLE_RATIO: "0.2"`),
`docker/postgres/init.sql` (role `leadkart_monitor` LOGIN with `pg_monitor`, password from `POSTGRES_MONITOR_PASSWORD`),
`docker/.env.example` (`GRAFANA_OTLP_ENDPOINT`, `GRAFANA_OTLP_AUTH` = base64 `instance:token`,
`POSTGRES_MONITOR_PASSWORD`), `.github/workflows/_ops.yml` (`collector` job: `otelcol-contrib validate --config`),
`internal/architecture/ops_compose_arch_test.go`

**Interfaces:** collector receivers: `otlp` with both `grpc` (`:4317`, Go SDK) and `http` (`:4318`, `backup.sh`)
enabled; pipelines: `metrics` ← `otlp`, `hostmetrics` (cpu, memory, filesystem, load, network;
`root_path: /hostfs`), `postgresql` (user `leadkart_monitor`), `prometheus` (scrape `caddy:2020/metrics`, the internal
site from Task 3); `logs` ← `otlp` (api, worker) and `filelog` (`/var/lib/docker/containers/*/*-json.log`, `container`
operator, then a `filter` keeping only records whose `attrs."com.docker.compose.service"` is `web` or `caddy`, that
value promoted to `service.name`, which the `BffErrors` and `EdgeSigninBlocked` Loki rules select on;
api and worker logs arrive once, over OTLP, never also from their json files);
processors `memory_limiter`, `batch`, `resource` (`deployment.environment=${LEADKART_ENVIRONMENT}`); exporter
`otlphttp` to `${GRAFANA_OTLP_ENDPOINT}` with `Authorization: Basic ${GRAFANA_OTLP_AUTH}`. The Go SDK keeps its plaintext
gRPC to the collector on the private network (`internal/common/obs/otel.go` unchanged).

- [ ] **Step 1:** `TestArch_ApiAndWorkerExportTelemetry(t)` (both set the endpoint, a distinct service name, `SERVICE_VERSION` = `${LEADKART_RELEASE}`), `TestArch_CollectorExportsOnlyToTheIndiaEndpoint(t)` (one exporter, `otlphttp`, endpoint from the env variable whose `.env.example` comment says `prod-ap-south-1`), `TestArch_CollectorFileLogsOnlyLabelledContainers(t)` (the filelog pipeline keeps only `com.docker.compose.service` ∈ {web, caddy}; the otlp receiver enables `http`; the prometheus job targets `caddy:2020`).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS; `_ops.yml` collector validate green.
- [ ] **Step 5: Commit** `feat(obs): collector ships api, worker, host, Postgres, edge and container logs to the India backend`.

---

### Task 8: Alert rules, their tests, sync, uptime probe

**Files:** Create `docker/observability/alerts/{leadkart,host,postgres}.rules.yaml`, `docker/observability/loki/{edge,bff}.rules.yaml`,
`docker/observability/alerts/tests/{leadkart,host,postgres}.test.yaml`, `scripts/ops/sync-alerts.sh` (`mimirtool rules
sync` and `cortextool rules sync --backend=loki`, namespace `leadkart`), `internal/architecture/ops_alerts_arch_test.go`;
Modify `_ops.yml` (`alerts` job: `promtool check rules` + `promtool test rules`)

**Interfaces:** the rule set of the design's "Alerts" table, names exact; each rule has labels `severity: page|ticket`
and annotations `summary`, `runbook_url: https://github.com/<owner>/leadkart-go/blob/main/docs/runbooks/<file>.md`.
Metric names are the Prometheus translation of the OTel names: dots → underscores, counters gain `_total`, a unit `s`
adds `_seconds` unless the name already ends with it. Liveness of a pushing service is never `up` (OTLP push has no
scrape target): `WorkerDown` = `absent_over_time(target_info{service_name="leadkart-worker"}[5m])` (spec "Alerts"; the API is
covered by the uptime probe through the BFF).

- [ ] **Step 1:** `TestArch_AlertRulesNameRealInstruments(t)`: every `leadkart_[a-z0-9_]+` in a rule `expr` maps back (inverse translation) to an instrument name registered in non-test Go code (`Float64ObservableGauge|Int64ObservableGauge|Int64Counter|Float64Counter|Float64Histogram("leadkart.…")`) or to an entry of the gate's explicit allowlist of script-emitted names, each pinned with the script that emits it (today exactly one: `leadkart.backup.last_success_timestamp` ← `docker/postgres/backup.sh`; the gate also asserts the script contains that name, and an allowlist entry whose script no longer emits it fails); `TestArch_EveryChecklistAlertHasARule(t)` (each signal in the checklist "Alerts to configure" table appears in a rule); `TestMeta_AlertNameGateDetects` (a rule naming `leadkart_nope` is flagged; a stale allowlist entry is flagged). Promtool tests: `OutboxBacklog` fires at 301 s for 5 m and not at 299 s; `DeadLetterNeedsPerson` fires on one non-replay-safe increment and not on a replay-safe one; `WorkerDown` fires after 5 m with no worker series and not while one arrives; no rule `expr` uses `up{` for a leadkart service.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS (Go) and `_ops.yml` alerts job green.
- [ ] **Step 5:** Create the `docs/runbooks/host.md` stub (the runbook rule in "Order"; Task 16 fills it) and record the uptime check in it: Grafana Synthetic Monitoring HTTP, `GET https://<origin>/healthz`, every 60 s from Mumbai, alert on 2 of 3 failures. **Commit** `feat(obs): tested alert rules for every checklist signal, host, Postgres, edge and BFF`.

---

### Task 9: Dead-letter signals and River job failure counters

**Files:** Modify `internal/common/messaging/dlq.go`, `internal/common/jobs/jobs.go`; Create
`internal/common/messaging/dead_letter_gauges.go`, `internal/common/jobs/telemetry.go`; Create migration
`2026121910000{1}_dead_letter_time_index.sql` (`CREATE INDEX idx_dead_letter_time ON common.dead_letter (dead_lettered_at)`);
Modify `cmd/worker/main.go`; Tests beside each + `internal/common/messaging/dead_letter_gauges_explain_integration_test.go`

**Interfaces:**

- `NewDeadLetterWriter(pool, log, now, replaySafe []string)`: on persist, `leadkart.messaging.dead_lettered` (Int64Counter;
  attributes `handler`, `topic`, `replay_safe` bool) +1, also when the insert failed.
- `func RegisterDeadLetterGauges(ctx context.Context, db obs.RowQuerier, replaySafe []string, now func() time.Time, log *slog.Logger) error`:
  gauge `leadkart.messaging.dead_letters.unreplayed` (attributes `handler`, `replay_safe`) =
  `SELECT handler_name, count(*) FROM common.dead_letter d WHERE d.dead_lettered_at >= $1 AND NOT EXISTS (SELECT 1 FROM common.dead_letter_replay r WHERE r.dead_letter_id = d.id) GROUP BY handler_name`
  with `$1 = now − 30 days`.
- `jobs.Config` gains nothing; `NewClient` installs a `river.ErrorHandler` that counts `leadkart.jobs.failed` (attribute
  `kind`) and, when `job.Attempt >= job.MaxAttempts`, `leadkart.jobs.discarded` (attribute `kind`), and logs ERROR with
  the job id and kind.

- [ ] **Step 1:** `TestDeadLetterWriter_CountsEveryPoisonedMessage` (manual reader; one persist → counter 1 with `replay_safe=false` for an unknown handler, `true` for a listed one; a failed insert still counts), `TestDeadLetterGauges_CountsOnlyUnreplayedInTheWindow` (integration: 3 rows, one replayed, one 31 days old → 1), plan gate `TestDeadLetterGauges_PlanUsesTheTimeIndex` (`ShippedStatement.Plan` and `.GenericPlan` over a 50,000-row tail: Index Scan on `idx_dead_letter_time`, the anti-join probes `dead_letter_replay_dead_letter_id_key`), `TestJobsErrorHandler_CountsDiscardOnLastAttempt`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; worker wires `RegisterDeadLetterGauges` with `ReplaySafeHandlerNames(cqrsHandlers)`.
- [ ] **Step 4:** Run unit + `go test -tags integration ./internal/common/messaging/ -run DeadLetterGauges` → PASS.
- [ ] **Step 5: Commit** `feat(messaging): dead letters and discarded jobs are counted and visible by handler (ADR 0071's promised metric)`; add the ADR 0071 amendment line.

### Task 10: Stalled-saga gauge, fed by each saga's own module

**Files:** Modify `internal/common/messaging/saga_stall.go`; Create `internal/purchase/adapters/saga_stall_pg.go`,
`internal/purchase/adapters/sql/saga_stall.sql`, `internal/dispatch/adapters/saga_stall_pg.go`,
`internal/dispatch/adapters/sql/saga_stall.sql`; migration `…_saga_stall_indexes.sql`
(`idx_purchase_grn_pending_requested ON purchase.goods_receipts (requested_at) WHERE status = 'pending'`,
`idx_purchase_dn_pending_requested ON purchase.debit_notes (requested_at) WHERE status = 'pending'`,
`idx_cn_dispatching_requested ON dispatch.consignment_notes (dispatch_requested_at) WHERE status = 'dispatching'`);
Modify `cmd/worker/wire_purchase.go`, `cmd/worker/wire_dispatch.go` (each returns its module's `map[string]StallCounter`
entries), `cmd/worker/main.go` (merges the maps and makes the one `RegisterSagaStallGauge` call: a second registration
of the same gauge name would double-report); regenerate sqlc

**Interfaces:**

- `type StallCounter func(ctx context.Context, cutoff time.Time) (int64, error)`;
  `func RegisterSagaStallGauge(sagas map[string]StallCounter, now func() time.Time, log *slog.Logger) error` (one gauge
  `leadkart.saga.stalled`, attribute `saga`; cutoff = `now − SagaStallAfter`).
- Purchase: `CountStalledGoodsReceipts`, `CountStalledDebitNotes` (sagas `purchase.goods_receipt`, `purchase.debit_note`);
  Dispatch: `CountStalledDispatches` (saga `dispatch.consignment_note`); each `SELECT count(*) … WHERE status = … AND
requested_at <= $1` (dispatch: `dispatch_requested_at <= $1`, the column its partial index covers) under `pg.TxScopePlatform` (cross-tenant, as `MatureLeadScannerPG`).

- [ ] **Step 1:** `TestRegisterSagaStallGauge_ObservesEachSaga`, integration `TestSagaStallPG_CountsOnlyPendingPastTheCutoff` per module (fixtures built through the aggregates: a pending GRN 6 min old counts, 4 min old does not, a received one never), plan gates `TestSagaStallPG_Plan*` (Index Only Scan on the partial index; tails 5 companies × 5,000 rows).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5: Commit** `feat(sagas): a stalled saga is a metric, counted by the module that owns it`.

### Task 11: A written remedy for every handler that is not replay-safe

**Files:** Create `docs/runbooks/dead-letters.md`, `cmd/worker/remedies_test.go`

**Interfaces:** `dead-letters.md` is created with the runbook skeleton (the five headings of the rule in "Order"; Task 16
checks it, never recreates it) and has "How to read a dead letter" (the `psql` query by handler and time, payload decode),
"Stuck sagas" (per saga in Task 10: what the person sees in the app and the in-app action: "Try again" on a stalled GRN
or debit note, "Send again" on a stalled dispatch), and one `### <handler name>` section per non-replay-safe handler
with: what the handler does, what state a missed event leaves, the check query, the remedy (an in-app action, or a
documented re-publish via `INSERT INTO common.dead_letter_replay` + outbox, only where the section proves it safe), and
who to tell.

- [ ] **Step 1:** `TestWorker_EveryHandlerThatIsNotReplaySafeHasARemedy(t)`: builds `wireModules(newHostDeps(lazyPool, …))` with a `pgxpool` from `ParseConfig` that never connects, collects handler names not in `ReplaySafeHandlerNames`, requires a `### <name>` heading for each and no heading for a handler that no longer exists.
- [ ] **Step 2:** Run → FAIL listing the handlers. **Step 3:** Write the sections (read each handler's code; reserve, consignment note, auto-invoice, CN link/delivery per ADR 0071 included).
- [ ] **Step 4:** Run → PASS. **Step 5: Commit** `docs(runbook): a remedy for every dead letter that waits for a person, gate-tested`.

---

### Task 12: Durable impersonation sessions

**Files:** Modify `internal/identity/domain/impersonation/session.go` (`Store.Remove(ctx, id string, reason EndReason)`;
`UnmarshalSession` gains `operatorSuperUser`; doc comments say Postgres), every `Remove` caller:
`internal/identity/app/command/impersonation.go`, `cmd/api/impersonation_janitor.go` (the janitor lives in `cmd/api`,
not adapters), `internal/identity/adapters/security_stamp_cache.go` (its `EndSession` passes its own `why` as the
reason); Create migration `…_identity_impersonation_sessions.sql` (+ `_kept.sql`: REVOKE DELETE),
`internal/identity/adapters/sql/impersonation_sessions.sql`, `internal/identity/adapters/impersonation_store_pg.go`;
Move `adapters/impersonation_inmemory_store.go` → `internal/identity/domain/impersonation/impersonationtest/memory_store.go`
(test fake only, beside the contract: one `impersonationtest` package);
Create `internal/identity/domain/impersonation/impersonationtest/contract.go` (`func StoreContract(t *testing.T, newStore func() impersonation.Store, clock *testclock)`);
Modify `internal/common/pg/privileges.go` (`TablePrivilegeExceptions` pins `identity.impersonation_sessions`: no
DELETE) + `internal/common/pg/migrations_test.go`, `cmd/api/wire_identity.go`, `docs/deploy/production-checklist.md`
(residual-risk line removed), ADR 0045 amendment line

**Interfaces:** `NewImpersonationStorePG(pool *pgxpool.Pool, tx *pg.Transactor, now func() time.Time) *ImpersonationStorePG`;
`Add` = INSERT; `GetByID` = PK read `WHERE ended_at IS NULL AND expires_at > $now`; `Remove` = `UPDATE … SET ended_at =
$now, end_reason = $reason WHERE id = $1 AND ended_at IS NULL RETURNING …` (no row → `ErrSessionNotFound`);
`ListByOperator` via `(operator_person_id) WHERE ended_at IS NULL`; `ListExpired` via `(expires_at) WHERE ended_at IS
NULL`. All under `TxScopePlatform`; the table carries `arch-test:opt-out-rls` with the reason.

- [ ] **Step 1:** `StoreContract` cases (add/get, expired is absent, remove once, two concurrent removes → one wins, list by operator skips expired, list expired) run against the memory fake (unit) and the PG store (integration); `TestImpersonationStorePG_SurvivesANewStoreInstance`; `TestImpersonationStorePG_ExpiredSessionEndsOnceAcrossTwoJanitors` (two janitors, one end event in the outbox); plan gates for the three reads; `TestMigration_ImpersonationSessionsKept` (no DELETE privilege).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; wire the PG store in `wire_identity.go`.
- [ ] **Step 4:** Run unit, integration and the existing `impersonation_*_e2e_test.go` → PASS (the e2e harness runs `STAFF_MFA=optional` with unenrolled operators; after Task 15 those still pass because a gate asks for a step-up only with a live factor or in `required`, spec call 9). **Step 5: Commit** `feat(identity): impersonation sessions live in Postgres and survive a deploy`.

---

### Task 13: MFA domain, storage and configuration

**Files:** Create `internal/identity/domain/mfa/{factor.go,recovery.go,errors.go,repository.go,secret_box.go}` (the
`SecretBox` port is declared here, in the domain; the adapter implements it), `mfatest/fake_repository.go`;
`internal/identity/adapters/{mfa_secret_box.go,mfa_repository_pg.go,sql/mfa.sql}`; migrations `…_identity_mfa.sql`
(tables of the spec's "Data model" with `mfa_factors.enrolment_challenge_id` and `mfa_recovery_codes.key_id`, the two
`refresh_token_families` columns) and `…_identity_mfa_kept.sql`; Modify
`internal/common/pg/privileges.go` (exceptions for the two tables) + `internal/common/pg/migrations_test.go`, `internal/common/config/{config.go,validate.go}`,
`docker/compose.prod.yml` + `.env.example` (`LEADKART_IDENTITY__MFA_KEYS`, `LEADKART_IDENTITY__STAFF_MFA: required`),
`docker/compose.yml` (`optional`), `go.mod` (`github.com/pquerna/otp`)

**Interfaces:**

- `const Period = 30 * time.Second; const Digits = 6; const Skew = 1; const RecoveryCodeCount = 10`
- `type Factor` with `func Enrol(personID, challengeID string, secret []byte, now time.Time) (*Factor, error)` (the
  challenge `jti` is kept as `enrolment_challenge_id`; Task 14 reuses the factor for the same challenge),
  `func (f *Factor) Confirm(code string, now time.Time) error`, `func (f *Factor) Verify(code string, now time.Time) error`
  (accepts steps now−1..now+1, refuses a step ≤ `lastUsedStep` with `ErrCodeInvalid`, then records the step),
  `func (f *Factor) Revoke(reason string, by string, now time.Time) error`, `func (f *Factor) OTPAuthURI(account string) string`
  (issuer `LeadKart`).
- `type RecoveryCodes` with `func NewRecoveryCodes(rand io.Reader, box SecretBox) (plain []string, keyID string, hashed [][]byte, err error)`
  (format `xxxxx-xxxxx`, alphabet `[a-z2-7]`, HMAC-SHA256 under the current (first) MFA key over the code without the
  dash, lower-cased; the set stores that `key_id`). Verifying computes the HMAC under each configured key and matches
  `(key_id, hmac)`, so codes issued before a rotation keep working while their key stays configured.
- `type Repository interface { LiveFactor(ctx, personID) (*Factor, error); FactorForChallenge(ctx, personID, challengeID string) (*Factor, error); Save(ctx, *Factor) error; UseRecoveryCode(ctx, factorID string, candidates map[string][]byte, now time.Time) (bool, error); ReplaceRecoveryCodes(ctx, factorID, keyID string, hashed [][]byte, now time.Time) error; RecoveryCodesLeft(ctx, factorID string) (int, error) }`
  (`candidates` = key id → HMAC of the typed code under that key).
- `type SecretBox interface { Seal(plain []byte) (keyID string, ct []byte, err error); Open(keyID string, ct []byte) ([]byte, error); MAC(plain []byte) (keyID string, sum []byte); MACAll(plain []byte) map[string][]byte }`
  declared in `domain/mfa` (TDL: ports belong to the domain, adapters implement them); `adapters/mfa_secret_box.go`
  implements it (AES-256-GCM, 12-byte random nonce prefixed; HMAC keys derived per key id with HKDF, info `mfa-recovery`); config `Identity.MfaKeys` = `"<id>:<base64 32 bytes>[,<id>:<…>]"`, the first
  seals; `Identity.StaffMfa` `required|optional`; `RateLimit.Mfa` default 6/min burst 10. Production: `MfaKeys` required,
  `StaffMfa` must be `required` (`config.Validate`).

- [ ] **Step 1:** `TestFactor_ConfirmThenVerifyWithinSkew`, `TestFactor_VerifyRefusesAStepAlreadyUsed`, `TestFactor_VerifyRefusesTwoStepsAway`, `TestFactor_RevokedVerifiesNothing`, `TestRecoveryCodes_TenDistinctWellFormed`, `TestRecoveryCodes_VerifyAfterKeyRotation` (codes issued under key `a`, config becomes `b,a`: a code still verifies once; config `b` alone: it does not), `TestSecretBox_OpensWithAPreviousKey`, `TestConfig_ProductionRefusesOptionalStaffMfa`, `TestConfig_ProductionNeedsMfaKeys`, integration `TestMfaRepositoryPG_OneLiveFactorPerPerson`, `TestMfaRepositoryPG_RecoveryCodeUsedOnce` (two concurrent uses → one true), `TestMigration_MfaTablesKept`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (`pquerna/otp/totp.ValidateCustom` per step for the step number). **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `feat(identity): TOTP factors and recovery codes, encrypted at rest, one live factor per person`.

### Task 14: Sign-in with a second factor and enrolment at sign-in

**Files:** Modify `internal/identity/app/command/login.go` (after the password verifies and before company choice:
platform member or enrolled person → `MfaRequiredError` / `MfaEnrolmentRequiredError` carrying the challenge),
`internal/identity/app/jwt/jwt.go` (`IssueMfaChallenge(MfaChallengeArgs) (token string, expiresAt time.Time, err error)`,
`VerifyMfaChallenge(token) (MfaChallengeClaims, error)`; purpose claim `mfa`, 5 minutes, carries person, stamp,
`enrol` bool and the sign-in's device label; `Claims.Amr []string \`json:"amr,omitzero"\``), Create
`internal/identity/app/command/{mfa_login.go,mfa_enrolment.go}`, `internal/identity/ports/mfa_http.go`; Modify
`ports/http.go`(routes),`ports/errcodes.go`, `ports/dto.go`, `api/openapi.yaml`(code formats: TOTP`pattern: '^[0-9]{6}$'`, recovery `pattern: '^[a-z2-7]{5}-?[a-z2-7]{5}$'`, one `code`field accepting either),`docs/BFF_API_CHANGES.md`, `internal/identity/adapters/sql/refresh_tokens.sql`+ its repository (the family's`mfa_at`written at issue) and regenerated sqlc; Create`internal/identity/integrationevents/mfa.go` (`identity.mfa_enrolled.v1`, `identity.mfa_recovery_code_used.v1`),
`internal/architecture/testdata/released_events.txt` lines

**Interfaces:** routes and answers of the spec's table (login, `login/mfa`, `login/mfa/enrolment`,
`login/mfa/enrolment/confirmation`); a wrong code calls the existing failed-login path (`attempts_left`, `423` after 10);
a challenge token dies after 5 wrong codes (`mfa_challenge_expired`); `RateLimit.Mfa` keyed by the challenge's person; a
successful second factor sets the new family's `mfa_at` and issues `amr: ["pwd","otp"]`, then continues exactly as the
password-only path did (company choice, must-change-password). The BFF proxy must refuse these paths from the browser:
`docs/BFF_API_CHANGES.md` lists them as token endpoints (web plan Task 5 adds them to `TOKEN_ENDPOINTS`).

Binding details (spec "Two-step sign-in: order and modes"):

- Order: password → factor (or enrolment) → company choice → must-change-password. The factor is always asked before
  company choice, so the challenge never carries a company.
- `login/mfa/enrolment` answers the same unconfirmed factor (same secret, same `otpauth_uri`) for the same challenge
  `jti` (`Repository.FactorForChallenge`); it revokes an unconfirmed factor only when that factor belongs to an earlier
  challenge. A reload of the setup screen therefore shows the same QR.
- `login/mfa/enrolment/confirmation` answers one `200 {recovery_codes[10], session?, company_choice?}`: always the
  codes, plus exactly one of `session` (the login session object, with `must_change_password`) or `company_choice:
{company_choice_token, expires_at, companies}`; never codes without a continuation, never a continuation without codes.
- A wrong code on `login/mfa*` answers `401 mfa_code_invalid {attempts_left}` (no session exists there). These routes
  are auth writes: no `X-Command-Id` capture.
- In `optional`, login asks a person with a live factor and never forces enrolment; in `required`, a platform member with
  no live factor gets `mfa_enrolment_required`.

- [ ] **Step 1:** e2e (`cmd/api`): `TestE2E_Login_StaffWithoutFactorMustEnrol`, `TestE2E_Login_EnrolConfirmAnswersSessionAndTenCodes`, `TestE2E_Login_StaffWithFactorNeedsCode`, `TestE2E_Login_WrongCodeCountsTowardLockout`, `TestE2E_Login_ChallengeExpiresAfterFiveWrongCodes`, `TestE2E_Login_RecoveryCodeSignsInOnce`, `TestE2E_Login_CompanyMemberIsNotAsked`, `TestE2E_Login_MfaThenCompanyChoice`, `TestE2E_Login_OptionalModeAsksOnlyEnrolled`, `TestE2E_Login_EnrolThenCompanyChoiceKeepsCodes` (a multi-company staff member: one `200` with ten codes and `company_choice`), `TestE2E_Login_EnrolThenMustChangeKeepsCodes` (codes + session with `must_change_password: true`), `TestE2E_Login_EnrolmentSameChallengeSameFactor` (two enrolment calls with one challenge → same secret; a code from it confirms), `TestE2E_Login_EnrolmentNewChallengeRevokesTheOld`, `TestOpenAPI_MfaCodeFormats`; the e2e harness sets `StaffMfa=optional` except the enrolment tests, which run `required`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run `go test ./cmd/api/ -run Login` and the full `./internal/identity/...` → PASS; `task ci:openapi` clean.
- [ ] **Step 5: Commit** `feat(identity): staff sign in with a second factor; enrolment and recovery codes at first sign-in`.

### Task 15: Step-up, the scope and impersonation gates, self-service and support reset, notices

**Files:** Create `internal/identity/app/command/{step_up.go,mfa_reset.go,mfa_recovery_codes.go}`,
`internal/architecture/mfa_no_replay_arch_test.go`; Modify
`internal/identity/app/command/{impersonation.go,refresh.go}` (refresh copies `mfa_at`, `step_up_at` into the new access
token), `internal/identity/app/jwt/jwt.go` (`Claims.StepUpAt int64 \`json:"step_up_at,omitzero"\``, issued from the
family), `internal/identity/adapters/sql/refresh_tokens.sql`+ its repository (set the family's`step_up_at`; the
rotation query copies `mfa_at`and`step_up_at`) and regenerated sqlc, `internal/identity/ports/authn/tenant_scope.go` (`applyScope`: another company and `step_up_at`older than`StepUpLastsFor`→`403 step_up_required`), `internal/identity/ports/{mfa_http.go,me_http.go,platform_http.go,dto.go}`(capabilities`mfa`block;`GET /auth/me/mfa`; self enrolment pair; recovery codes; `POST /platform/persons/{personId}/mfa-resets`),
`internal/identity/integrationevents/mfa.go` (`identity.mfa_reset.v1`, `identity.mfa_recovery_codes_regenerated.v1`),
Create `internal/notifications/ports/subscribers/mfa_notices.go`(security notice to the person on reset and on a
recovery code used, replay-safe),`api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, ADR `docs/adr/00NN-staff-two-step.md`

**Interfaces:** `const StepUpFreshFor = 5 * time.Minute; const StepUpLastsFor = 8 * time.Hour` (identity domain);
`POST /auth/step-up {code}` → `200 {access_token, access_token_expires_at, token_type}` with `step_up_at`, family updated;
impersonation start refuses `step_up_required` unless `now − step_up_at ≤ StepUpFreshFor`; self enrolment and recovery
regeneration need `StepUpFreshFor`; `mfa-resets` (`platform.users.manage`, reason 10–500, never on oneself) revokes the
factor and its codes, rotates the person's security stamp (every session ends) and answers 200 the person as
`GET /platform/persons/{id}` with `mfa_enrolled: false`. Capabilities `mfa: {required: bool, enrolled: bool, step_up_at: string|null}`
(`step_up_at` an RFC 3339 string in openapi, `format: date-time`, `nullable`).

Binding details (spec "Two-step sign-in: order and modes", call 9):

- **Who a gate asks.** The impersonation gate (5 min) and the scope gate (8 h) ask for a step-up only when the person
  has a live factor **or** the mode is `required`. In `optional` an unenrolled person passes both (capabilities then
  answer `required: false, enrolled: false`, and the BFF skips its entry check on that pair). In `required` an
  unenrolled platform member is refused (`step_up_required`); login forces enrolment first, so this is a backstop.
  Production refuses `optional` (Task 13), so the gate keeps its full strength there.
- **Wrong code on a signed-in route.** `/auth/step-up`, `/auth/me/mfa/enrolment/confirmation` and
  `/auth/me/mfa/recovery-codes` answer `403 mfa_code_invalid {attempts_left}`, no `WWW-Authenticate`, so the BFF never
  refreshes and replays it (each wrong code counts once toward the 10-try lockout).
- **Self enrolment confirmation** answers `200 {recovery_codes[10]}` and no token: the session is unchanged and
  `step_up_at` stays.
- **No replay capture.** `/auth/login/mfa*`, `/auth/step-up` and `/auth/me/mfa/*` are auth writes outside the
  `X-Command-Id` idempotency capture (their answers hold secrets, and a stored copy would be permanent); only
  `mfa-resets` replays.
- The impersonation session checks of Task 12 (`GetByID` live and unexpired) run before the step-up check, so an ended
  session never asks for a code.

- [ ] **Step 1:** `TestTenantScope_StepUpWindow` (table: other company 7h59m → pass, 8h → 403 `step_up_required`, own company with none → pass; `optional` + no factor → pass; `required` + no factor → 403; `optional` + live factor + no step-up → 403), `TestE2E_Impersonation_NeedsAFreshStepUp`, `TestE2E_Impersonation_OptionalUnenrolledPasses`, `TestE2E_Impersonation_RequiredUnenrolledRefused`, `TestE2E_StepUp_WrongCodeIs403AndCountsOnce` (no `WWW-Authenticate`; `attempts_left` drops by one), `TestE2E_StepUp_WrongCodeCountsTowardLockout`, `TestE2E_Refresh_CarriesStepUp` (and `mfa_at`), `TestE2E_MeMfaEnrolmentConfirmation_AnswersCodesAndNoToken` (body has exactly `recovery_codes`; no `Set-Cookie`, no `access_token`), `TestE2E_MfaReset_EndsSessionsAndForcesEnrolment`, `TestE2E_MfaReset_RefusesOneself`, `TestE2E_RecoveryCodes_RegenerateRevokesTheOldSet`, `TestE2E_Capabilities_ReportMfa` (`step_up_at` RFC 3339 or null), `TestMfaNotices_ResetAndRecoveryCodeUsed`, `TestArch_MfaRoutesHaveNoReplayCapture` (no idempotency middleware wraps `/auth/login/mfa*`, `/auth/step-up`, `/auth/me/mfa/*`), the replay test for `mfa-resets` (`X-Command-Id`).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run identity, notifications and `cmd/api` suites + `task ci:openapi` → PASS.
- [ ] **Step 5: Commit** `feat(identity): step-up before impersonation and for scoped reads, support reset, recovery codes, security notices`.

---

### Task 16: Runbooks, checklist, alert-to-runbook gate

**Files:** Create `docs/runbooks/{README.md,worker-down.md,sign-in-flood.md,key-rotation.md,grants-repair.md,breach-cert-in.md,owner-password-reset.md,deploy-rollback.md,mfa-reset.md,errors.md}`;
fill the stubs `restore.md` (from Task 4a/4b) and `host.md` (from Task 8) (create either if its task has not run, with
the same headings); check, never recreate, `dead-letters.md` (Task 11); `internal/architecture/ops_runbooks_arch_test.go`; Modify `docs/deploy/production-checklist.md`
(line 5 links `docs/runbooks/README.md`; L1 text: "429 with Retry-After" for "challenge", R4 met by an IPv4-only origin; R5 at 50 in 10 s (above the 40-at-once office case);
item 3 states the fixed `10.77.0.10/32`; a "Two-step sign-in" section; the impersonation residual risk removed; alerts
table points to the rule files; a go-live item "one real restore drill recorded in `docs/deploy/restore-drills.md`",
runnable once O-1, O-2, O-3 and O-8 are done, with `restore-drill.sh` from Task 5)

**Interfaces:** each runbook: Symptoms (the alert name), Check (exact commands), Fix, Verify, Tell (customer notice
wording where one applies). Required content: `restore.md` (4a and 4b paths, PITR to a time, whole-host loss,
"restore the pre-migrate snapshot", RPO ≤ 1 min / RTO target 2 h); `worker-down.md` (outbox backlog, River discards,
restart, what is delayed); `sign-in-flood.md` (Argon2 signals, edge 429s, tightening Caddy zones, `MAX_CONCURRENT` with
`GOMEMLIMIT`); `key-rotation.md` (JWT with `PREVIOUS_KEYS`, lockout key, `SCOPE_COOKIE_SECRET`, `MFA_KEYS` (add the new key first in the list and keep the old one after it: secrets and recovery
codes sealed or hashed under the old key stay valid while it is configured; drop the old key only once no live factor
and no unused recovery code names its `key_id`, the check query given), DB and
Redis passwords, Grafana and S3 credentials, WAL-G key: never rotate without re-encrypting, keep the old key with the
backups it protects); `grants-repair.md` (moved from the checklist, the loop kept); `breach-cert-in.md` (contain,
preserve logs, report to CERT-In within 6 hours of noticing via incident@cert-in.org.in with the Annexure fields,
notify affected companies, DPDP Board within 72 h when personal data is involved, the log retention 180 days);
`owner-password-reset.md` (ADR 0078 support path, identity check, out-of-band hand-over); `mfa-reset.md` (identity
check before `mfa-resets`); `errors.md` (finding a customer's reference in the logs, joining BFF and Go lines by
correlation id); `host.md` (disk, memory, uptime probe settings, Docker log rotation); `sslmode` doc line (OQ13).

- [ ] **Step 1:** `TestArch_EveryAlertHasARunbook(t)` (every rule's `runbook_url` file exists), `TestArch_RunbookIndexListsEveryRunbook(t)`, `TestArch_EveryRunbookHasTheFiveHeadings(t)` (`## Symptoms`, `## Check`, `## Fix`, `## Verify`, `## Tell`, none empty), `TestArch_ChecklistLinksTheRunbooks(t)`, `TestArch_ChecklistHasTheRestoreDrillGoLiveItem(t)`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Write. **Step 4:** Run → PASS. **Step 5: Commit** `docs(runbooks): the on-call answers for restore, worker, dead letters, floods, keys, grants, breach, resets`.

### Task 17: Staging from the same images

**Depends on:** Task 16 (it edits `deploy-rollback.md`, which Task 16 creates).

**Files:** Create `docker/staging.env.example`, `scripts/ops/staging-refresh.sh`; Modify `docs/runbooks/deploy-rollback.md`
(rehearsal: deploy to staging first; run migrations and the MARG workbook import there on the refreshed data),
`internal/architecture/ops_scripts_test.go`

**Interfaces:** `staging-refresh.sh [--dry-run]`: stop api, worker, web on staging; restore the newest production
backup (4b: `wal-g backup-fetch` from the production prefix with read-only credentials; 4a: restore the newest
automated snapshot to the staging instance); run `verify-restore.sql`; set every tenant's `display_name` prefix
`[STAGING] ` through the owner role (so a screenshot is never mistaken); start. `staging.env.example` differs from
`.env.example` only in `LEADKART_ENVIRONMENT=staging`, `PUBLIC_HOST`, its own secrets, read-only backup credentials.

- [ ] **Step 1:** `TestStagingRefresh_DryRunOrder`, `TestStagingEnv_HasOwnSecrets` (no secret value shared with `.env.example` placeholders except names).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5: Commit** `feat(ops): staging refreshed from the production backup for migration and import rehearsals`.

---

## Owner actions (only the owner can do these; recommendation first)

| #    | Action                 | Recommendation                                                                                                                                                                                                                    |
| ---- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O-1  | Database path (D14)    | **Managed: Amazon RDS for PostgreSQL 17, `ap-south-1` (Mumbai)**, 35-day PITR, cross-region automated backups to `ap-south-2` (Hyderabad), a small Graviton instance; runs Task 4a. If the budget says no: Task 4b on the VPS.    |
| O-2  | Production VPS         | Same provider and region as the database (with RDS: EC2 or Lightsail in `ap-south-1`), 4 vCPU / 8 GB, 80 GB disk, Ubuntu LTS, Docker Engine + compose plugin, SSH keys only.                                                      |
| O-3  | Buckets                | S3 `ap-south-1`: `leadkart-snapshots` (pre-migrate dumps, versioned) and, for 4b, `leadkart-wal` (versioned, object lock 35 days, replication to an `ap-south-2` bucket); an IAM user per writer with put/get on its prefix only. |
| O-4  | Domain and DNS         | An app hostname with an **A record only (no AAAA)** to the VPS; Caddy gets the certificate. A CDN with bot challenge can be added later.                                                                                          |
| O-5  | Telemetry              | A Grafana Cloud stack in **`prod-ap-south-1`**, log retention 180 days, an OTLP token, a rules token, a contact point that reaches the owner's phone, one Synthetic Monitoring HTTP check from Mumbai.                            |
| O-6  | Registry and CI        | GHCR: give the `leadkart-web` repository read access to every `leadkart-go-*` package (package settings, "Manage Actions access"); repository secrets for `sync-alerts.sh` if run from CI.                                        |
| O-7  | Legal and support text | Privacy policy, terms (the D9 wording in the spec is a draft), grievance officer (name, email, phone, address), support WhatsApp and phone numbers and hours.                                                                     |
| O-8  | Staging                | A second small VPS in India (2 vCPU / 4 GB), its own hostname.                                                                                                                                                                    |
| O-9  | Staff authenticators   | Each staff member installs an authenticator app; the Super Admin enrols at first sign-in after Task 14 deploys and keeps the recovery codes offline.                                                                              |
| O-10 | CERT-In                | Designate the point of contact CERT-In's Directions require and record it in `breach-cert-in.md`.                                                                                                                                 |
| O-11 | Releases               | Tag `vX.Y.Z` on both repos to release; add `schema: breaking` to the tag message when a migration is not additive.                                                                                                                |

## Self-review notes

- Spec coverage: P.1 → 4a/4b, 5; P.2 → 1, 2, 3 (+ web 1, 2); P.3 → 6; P.4 → 7, 8; P.5 → web 3, 4 (Go already joins by
  correlation id); P.6 → 9, 10, 11; P.7 → 13, 14, 15 (+ web 5–7); P.8 → 12; P.10 → 11, 16; P.11/P.12 → web 8, 9;
  P.13 → 1 (main images), 17 (+ web 10).
- Names used across tasks: `LEADKART_RELEASE`, `WEB_RELEASE`, `POSTGRES_IMAGE_RELEASE`, `PUBLIC_HOST`, `IMAGE_REGISTRY`,
  `10.77.0.10`, `StepUpFreshFor`, `StepUpLastsFor`, `step_up_required`, `mfa_code_invalid`,
  `leadkart.messaging.dead_lettered`, `leadkart.saga.stalled`, `leadkart.backup.last_success_timestamp` are defined once above.
- Pre-flight (`D:/tmp/product-audit/preflight-production-lane.md`, 2026-12-17) disposition, Go side. Every ruling
  adopted; no counter-ruling.
  - F-B2 → spec call 9 + "Two-step sign-in: order and modes"; Task 15 binding details and tests; Task 12 Step 4 note.
  - F-B3 → spec (live CI runs `required`); the web plan's Task 10 sets it; Go needs no change beyond Task 14's
    `required`-mode enrolment tests.
  - F-B4 → spec API table; Task 15 (`{recovery_codes}`, no token, test).
  - F-B5 → spec order section; Task 14 (one `200`: codes + session or company choice; two tests).
  - F-S1 → Task 15 (403 on signed-in routes; test). F-S3 → Tasks 13 and 14 (`enrolment_challenge_id`,
    `FactorForChallenge`, two tests). F-S4 → Task 13 (`key_id`, `MACAll`, rotation test), Task 16 key-rotation line.
    F-S5 → Task 15 (no capture; arch test).
  - F-S6 → Task 2 (web env). F-S8 → Global Constraints, Task 2, Task 7. F-S9 → Tasks 3 and 7. F-S10 → Tasks 4b and 7.
    F-S11 → Tasks 2, 4b and 6. F-S12 → Task 1. F-S13 → Task 12. F-S14 → Tasks 1, 3 and 4b. F-S15 → Tasks 5 and 16.
    F-S16 → "Order" stub rule; Tasks 4a, 4b, 8, 11, 16 and 17. F-S17 → Tasks 14 and 15.
  - Notes: F-N3 → Task 7 and Task 14 paths. F-N5 → Task 12 (one `impersonationtest` package). F-N6 → Task 13.
    F-N8 → Task 15. F-N9 → Task 14 (openapi patterns). F-N10 → "Order" (compose merge order; 12 → 15 for
    `impersonation.go` / `wire_identity.go`). F-N11 → Task 2. F-N12 → Task 8. F-N14 → Task 3 (zone and checklist rows).
  - F-N1, not fixed here, on purpose: `POST /v1/platform/persons/{id}/mfa-resets` follows the standing operator pattern
    (`password-resets`, `global-suspend`) that `check-no-platform-paths.mjs` already allowlists; CLAUDE.md hard rule 9's
    wording ("never `/v1/platform/{resource}` for … persons") contradicts that practice. The route stays; the wording
    is the owner's to fix.
- Pre-flight re-check (section 6), Go side, all adopted: R-2 → one name `leadkart.backup.last_success_timestamp`
  (`leadkart_backup_last_success_timestamp_seconds`, the spec's) in Task 4b, and Task 8's gate gains an explicit
  allowlist of script-emitted names pinned to their script; R-3 → Task 6 `infra` step (`--no-recreate`) and
  `deploy.sh --infra`, both in the dry-run order tests, spec infrastructure line updated; R-6 → Task 2's env gate names
  `compose.managed-db.yml` and says the live CI compose lives in the web repo.

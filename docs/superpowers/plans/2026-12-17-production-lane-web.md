# Production lane: web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** leadkart-web ships as a signed, scanned, non-root image with a health check; every BFF and browser error is a
JSON log line carrying the correlation id the error page shows; staff sign in with a second factor and confirm it before
entering a company or impersonating; legal pages and a support channel exist; and the live contract suite runs against
real Go in CI.

**Architecture:** Server pieces stay in `src/lib/server/`. Correlation and logging live in a new handle, in `go.ts`, and
in the hash-pinned proxy `api/[...path]/+server.ts`, which builds its own upstream headers and calls `fetch` itself:
Task 3 changes it as a deliberate, reviewed pinned change (spec call 3), so every proxied read and mutation carries the
id. Changed and new server routes update the four `UNGUARDED*` tables with a reviewed hash. New features `legal`, `support` and the MFA pieces in
`auth` follow Gateway → Service → ViewModel → Component; shared pieces (`StepUpField`, `ContactSupportLink`,
`LegalLinks`, `RecoveryCodes`) join `/styleguide`. The public pages get their own route group `(public)`.

**Tech Stack:** SvelteKit (adapter-node BFF, `server.ts`), Svelte 5 runes, svelte-query, zod (generated contract),
bits-ui via `ui/`, `uqr` (QR as a boolean matrix), Vitest (server + client projects), Playwright (e2e on the mock, a11y,
live), Docker (Chainguard node runtime), GitHub Actions (cosign, Syft, Trivy).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-production-lane-design.md` ("Calls made in
writing this" 3, 8, 9, 12, 13 and "Screens").

**Repo:** `leadkart-web`, branch `feat/production-lane-web` in a `D:/tmp` clone. Read `CLAUDE.md` and
`docs/svelte-canon-prompt.md` first; run the Svelte MCP `svelte-autofixer` on every component.

**Order and parallelism:** 1 → 2 (image, release); 3 → 4 (logging, client errors); 8 independent; 9 after 3 and 8;
5 → 6 → 7 need Go plan Tasks 13–15 merged (contract regenerated in Task 5); 10 needs Go plan Task 1 merged (main-branch
images). Lanes {1,2}, {3,4}, {8} can run in parallel branches, then 9 (it needs `RouteError`'s reference from 3 and
`LegalLinks` from 8); {5,6,7} is one lane; 10 last.

**Merge order for shared files** (a later task rebases on the earlier one, never resolves by taking one side):
`tests/unit/server/app-server-files.test.ts` 3 → 4 → 5 → 6; `RouteError.svelte` and `en.json` 3 → 9 (and 5 → 6 → 7 for
the MFA copy); `LegalLinks.svelte` 8 → 9 (Task 8 creates it with the three legal links; Task 9 adds the "Contact
support" entry, nobody else edits it); `src/env.ts` 3 → 9; `tests/e2e/mock-server/server.mjs` 5 → 6 → 7;
`tests/a11y/routes.spec.ts` 5 → 8.

**Two-step sign-in is defined once**, in the spec section "Two-step sign-in: order and modes": the order (password →
factor or enrolment → company choice → must-change-password → home), the modes (`optional` asks only the enrolled and
never forces enrolment; gates ask only with a live factor or in `required`), and the live CI mode (`required`). Tasks 5,
6, 7 and 10 implement it and never restate it differently.

## Global Constraints

- Hash-pinned server files change only as a deliberate, reviewed change: read the whole file, update pins and hash in
  the same commit, review in the commit message, never rehash from failure output; a new unguarded server file joins all
  four tables in `tests/unit/server/app-server-files.test.ts`. `src/routes/(app)/+layout.svelte` untouched.
- The browser never holds a token or calls Go: MFA challenge and step-up answers set cookies in the BFF; the proxy refuses
  `v1/auth/login/mfa`, `v1/auth/login/mfa/enrolment`, `v1/auth/login/mfa/enrolment/confirmation`, `v1/auth/step-up`.
  Every session an enrolment confirmation returns is consumed in the BFF (cookies set server-side); the browser receives
  only the recovery codes and where to go next (Task 5's `EnrolmentConfirmed`). The self enrolment confirmation
  (`/v1/auth/me/mfa/enrolment/confirmation`) answers `{recovery_codes}` and no token at all (spec API table).
- `lk_mfa` (httpOnly, SameSite=Strict, `Path=/signin`) is an auth cookie: `clearAuthCookies` and logout delete it with
  its path, like the rest.
- Env: every new variable is declared in `src/env.ts` (`defineEnvVars`) and read via `$app/env/private` (server) or
  `$app/env/public` (`public: true`); `src/lib/server/config.ts` keeps the production requirements. Never
  `$env/dynamic/*` or `process.env` in app code for a new variable. `ADDRESS_HEADER` (read today as
  `process.env.ADDRESS_HEADER` in `client-address.ts`) is declared in `src/env.ts` by Task 3, which touches that file and
  needs it for `correlationIdFor`; both then read it through `config`. adapter-node's other variables (`PORT`, `HOST`,
  `XFF_DEPTH`, `BODY_SIZE_LIMIT`, …) stay as adapter-node reads them.
- Error codes matched by typed subclass and `code`, never the message: `mfa_required`, `mfa_enrolment_required`,
  `mfa_code_invalid`, `mfa_challenge_expired`, `mfa_not_offered`, `step_up_required`.
- Copy (exact, `en.json`): "Two-step sign-in", "Enter the 6-digit code from your authenticator app", "Use a recovery
  code instead", "Set up two-step sign-in", "Save your recovery codes", "Each code works once. Keep them somewhere safe,
  away from your phone.", "I have saved these", "Confirm it's you", "Replace authenticator", "New recovery codes",
  "Reset two-step sign-in", "Contact support", "Reference", "Privacy policy", "Terms of service", "Grievance officer".
- Tokens only, no px, no raw `<table> <input> <select> <textarea>`, one primary button per view, `focus-visible:` only;
  `FormDialog` / `useForm` for dialogs; `ActionForm` for the `(auth)` forms (they work without JS); `LazyComponent` for
  every sheet and dialog; every new shared component joins `/styleguide`; every new route adds a check to
  `tests/a11y/routes.spec.ts`; people and tenants never in a URL.
- Logs: one JSON object per line on stdout: `{"time","level","msg","correlation_id","route","status",...}`; never a
  cookie, token, password, code, request body, query string or email.
- Tests: schema-driven faker over `src/lib/api/generated` (`tests/support/fake/`), override only what the test needs.
- Gates: `npm run verify`, `npm run check`, targeted `npx vitest run …`, targeted Playwright; Conventional Commits,
  `git add <paths>`, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`, amend or push.

## Review Focus

1. **A staff member opens Terms from the app footer while signed in.** Their session, cached queries and drafts survive
   (the page is in `(public)`, not `(auth)`). Test: Task 8 e2e `legal pages keep the signed-in session`.
2. **The recovery codes page is reloaded or the browser goes back to it.** The codes are never shown again (they live in
   the action's answer only, `Cache-Control: no-store`); the page says they were shown once. Test: Task 5
   `setup confirmation: reload does not show the codes again`.
3. **Step-up lapses while an operator works inside a company.** A scoped call answers `step_up_required`; the banner
   asks for a code in place; after it the page's queries refetch; nothing navigates away. Test: Task 6 e2e
   `scoped read after the step-up window asks for a code and resumes`.
4. **A browser error loop** (an effect that throws every frame). At most 10 reports per page load reach
   `/api/client-errors`, the BFF answers 429 after 30 a minute per address, and the page stays usable. Test: Task 4
   `client error reporter caps a loop at 10`.
5. **Support numbers missing in production.** The server refuses to start naming the variable; in dev and test the
   entry is hidden rather than showing a placeholder number. Test: Task 9 `config: production requires PUBLIC_SUPPORT_*`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                       | Responsibility                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `server.ts` (modify), `Dockerfile`, `.dockerignore` (create)                                                                                                                                                                                                                               | `/healthz`, `--healthcheck`, the image                        |
| `.github/workflows/release.yml`, `_docker.yml` (create), `ci.yml` (modify)                                                                                                                                                                                                                 | Release (sign, SBOM, Trivy SHA-pinned), PR image smoke        |
| `src/lib/server/{log.ts,correlation.ts,client-errors.ts}` (create), `src/lib/server/go.ts`, `src/routes/api/[...path]/+server.ts` (pinned), `src/env.ts`, `src/hooks.server.ts`, `src/hooks.client.ts`, `src/app.d.ts` (modify)                                                            | Logging, correlation, `handleError`, reporting                |
| `src/routes/api/client-errors/+server.ts` (create)                                                                                                                                                                                                                                         | Browser error intake                                          |
| `src/lib/components/feedback/RouteError.svelte` (modify)                                                                                                                                                                                                                                   | Shows the reference                                           |
| `src/lib/server/{cookies.ts,proxy.ts,auth-errors.ts}` (modify)                                                                                                                                                                                                                             | MFA cookie, token endpoints, refusal keys                     |
| `src/lib/server/signin-continuation.ts` (create), `src/routes/(auth)/signin/+page.server.ts` (modify, pinned), `src/routes/(auth)/signin/{verify,setup}/+page.{server.ts,svelte}` (create)                                                                                                 | Second factor at sign-in, one after-password continuation     |
| `src/lib/features/auth/{api.ts,schemas.ts,queries.ts,mfa.ts,step-up.svelte.ts}`, `components/{MfaCodeForm,MfaEnrolment,QrCode,RecoveryCodes,StepUpField,TwoStepCard}.svelte` (create/modify)                                                                                               | MFA pieces                                                    |
| `src/routes/api/auth/step-up/+server.ts` (create), `src/routes/api/operator/scope/+server.ts` (modify, pinned)                                                                                                                                                                             | Step-up, scope entry gate                                     |
| `src/lib/api/errors.ts`, `src/lib/api/query-client.ts` (modify)                                                                                                                                                                                                                            | `StepUpRequiredError`, routed to the banner                   |
| `tests/e2e/mock-server/server.mjs` (modify)                                                                                                                                                                                                                                                | Mock handlers for login MFA, step-up, `me/mfa*`, `mfa-resets` |
| `src/lib/features/operator/{scope/components/EnterScopeDialog.svelte,scope/enter-scope.svelte.ts,impersonation/components/ImpersonateModal.svelte,people/components/PersonDetail.svelte,people/api.ts,people/queries.ts}`, `src/lib/layouts/TenantContextBanner.svelte` (modify)           | Step-up use, support reset                                    |
| `src/routes/(app)/settings/account/security/+page.svelte` (modify)                                                                                                                                                                                                                         | Two-step card                                                 |
| `src/routes/(public)/{+layout.svelte,+error.svelte,privacy/+page.svelte,terms/+page.svelte,grievance/+page.svelte}` (create)                                                                                                                                                               | Public pages                                                  |
| `src/lib/features/legal/{index.ts,types.ts,documents/{privacy,terms,grievance}.ts,components/{LegalDocument,LegalLinks}.svelte}` (create)                                                                                                                                                  | Legal content and rendering                                   |
| `src/lib/features/support/{index.ts,config.ts,links.ts,components/{SupportSheet,ContactSupportLink}.svelte}` (create), `src/lib/layouts/{account-entries.ts,AuthShell.svelte,Footer.svelte}`, `src/lib/server/config.ts`, `src/lib/features/auth/components/SuspendedCard.svelte` (modify) | Support channel                                               |
| `.github/workflows/_live.yml`, `tests/live/{compose.ci.yml,totp.ts,mfa.live.spec.ts}`, `scripts/live/go-image-tag.mjs` (create); `tests/live/{enrolment.ts,mint.ts,global-setup.ts}`, `tests/unit/live/enrolment.test.ts` (modify)                                                         | Live contract in CI                                           |
| `src/lib/i18n/locales/en.json`, `src/routes/(dev)/styleguide/*`, `tests/a11y/routes.spec.ts`, `README.md` (Deployment table) (modify)                                                                                                                                                      | Copy, catalogue, a11y, docs                                   |

---

### Task 1: `/healthz`, `--healthcheck`, the Dockerfile

**Files:** Modify `server.ts`; Create `Dockerfile`, `.dockerignore`, `.github/workflows/_docker.yml`; Modify `ci.yml`
(job `docker` after `build`; `ci-pass` needs it); Test `tests/unit/server/server-entry.test.ts`

**Interfaces:**

- `export const HEALTH_PATH = '/healthz'`; `compressed(handler, compress)` answers `GET`/`HEAD` `/healthz` with `200`
  `ok` (`cache-control: no-store`) before the Kit handler (no hooks, no Go call, liveness only).
- `export async function healthcheck(env: ServerEnv): Promise<number>`: fetches `http://127.0.0.1:${PORT ?? 3000}/healthz`
  with a 3 s timeout, returns 0 on 200 else 1; `node server.ts --healthcheck` exits with it (the compose healthcheck).
  The `--healthcheck` branch runs first in the entry, before `main()` reaches its existing dynamic
  `import('./build/handler.js')`, so a probe never loads the app, validates config or opens connections.
- `Dockerfile`: stage `build` `FROM node:24-alpine@sha256:…` (`npm ci`, `npm run build`, `npm prune
--omit=dev`); stage `runtime` `FROM cgr.dev/chainguard/node:latest@sha256:…` (non-root `node` user; the free tier
  publishes only `latest`, so the digest is the pin and both digests move together in one Dependabot PR), `WORKDIR /app`,
  copies `build/`, `server.ts`, `package.json`, `node_modules/`; `ENV NODE_ENV=production PORT=3000`; `EXPOSE 3000`;
  `ENTRYPOINT ["node", "server.ts"]`; OCI labels like Go's. Dependabot `docker` ecosystem entry added.

- [ ] **Step 1: Write the failing tests** `it('answers /healthz before the app handler')` (the handler mock is never called; 200 body `ok`), `it('passes every other path to the handler')`, `it('healthcheck returns 1 when the server is down')`; `_docker.yml`: build the image, run it with the test env, `docker exec … node server.ts --healthcheck` exits 0, `docker exec … id -u` is not 0, `GET /healthz` 200, and the runtime's Node major equals the build stage's (`node -p "process.versions.node.split('.')[0]"` in both images; a different major fails the job); unit `it('--healthcheck never imports the handler')`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/server/server-entry.test.ts` → FAIL.
- [ ] **Step 3: Implement.** **Step 4: Run** → PASS; push and confirm `_docker.yml` green.
- [ ] **Step 5: Commit** `feat(deploy): web image (non-root), /healthz and a self health check`.

### Task 2: Release workflow

**Files:** Create `.github/workflows/release.yml`, `tests/unit/scripts/release-workflow.test.ts`

**Interfaces:** mirrors leadkart-go's (Go plan Task 1): tag `v*.*.*` → `ghcr.io/${{ github.repository_owner }}/leadkart-web`
tags `X.Y.Z`, `X.Y`, `sha-<7>`, multi-arch; push to `main` → `sha-<7>`, `main`, amd64; cosign keyless sign + Syft SPDX
attest; Trivy CRITICAL/HIGH gate; every action pinned by 40-hex SHA with `# vX.Y.Z`; `permissions` per job.

- [ ] **Step 1:** Tests parse the YAML: `every action is pinned by SHA`, `publishes leadkart-web with sha tags and never latest`, `signs and attests every pushed digest`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `ci(release): signed, SBOM-attested, Trivy-gated web image on tags and main`.

---

### Task 3: Structured logs, correlation id, server `handleError`, the reference on error pages

**Files:** Create `src/lib/server/log.ts`, `src/lib/server/correlation.ts`; Modify `src/hooks.server.ts` (a
`correlationHandle` first in `sequence`, `handleError`), `src/lib/server/go.ts` (every Go call sends
`X-Correlation-ID: event.locals.correlationId`), **`src/routes/api/[...path]/+server.ts` (hash-pinned; see below)**,
`tests/unit/server/app-server-files.test.ts` (the proxy's `UNGUARDED_CALLEES` gains `src/lib/server/log.ts#log`, and
its reviewed hash), `src/env.ts` (`WEB_RELEASE` and `ADDRESS_HEADER`, `{ schema: (input) => input }`, server-only;
`client-address.ts` then reads `ADDRESS_HEADER` through `config` instead of `process.env`), `src/lib/server/config.ts`
(`release`, `'dev'` when unset outside production; production requires it), `src/lib/server/capabilities.ts`,
`src/lib/server/client-address.ts` (their `console.*` → `log`), `src/app.d.ts` (`Locals.correlationId: string`,
`Error.reference?: string`), `src/lib/components/feedback/RouteError.svelte` ("Reference: <first 8 chars>",
selectable); Test `tests/unit/server/{log,correlation,handle-error,api-proxy-correlation}.test.ts`,
`tests/unit/components/route-error.test.ts`

**The pinned proxy change** (spec call 3; the pre-flight's F-B1 ruling): `api/[...path]/+server.ts` builds
`upstreamHeaders` from scratch and calls `fetch` itself, so neither the `go.ts` header nor its 5xx warning reaches
proxied traffic, which is every svelte-query read and mutation. The task reads the whole file (every Go call, cookie
and import), then adds exactly two things: `upstreamHeaders.set('x-correlation-id', event.locals.correlationId)` next
to the other upstream headers, and, after the upstream answers, `log('warn', 'upstream 5xx', { correlation_id, route:
'api/[...path]', method, upstream_status, duration_ms })` when the status is ≥ 500 (never the path: it may carry a
business record id; never the body). It updates the proxy's `UNGUARDED_CALLEES` and reviewed hash in the same commit,
with the review in the commit message (what changed, that no cookie, token or browser header is newly forwarded).

**Interfaces:**

- `log.ts`: `export type LogLevel = 'info' | 'warn' | 'error'`; `export function log(level: LogLevel, msg: string, fields?: LogFields): void`
  (`LogFields` = string/number/boolean values only; keys in a fixed allow-list: `correlation_id`, `route`, `method`,
  `status`, `upstream_status`, `duration_ms`, `error_name`, `error_message`, `stack`, `kind`, `release`); `stack` cut to
  4,000 chars; `release` from `config.release` (`WEB_RELEASE`, declared in `src/env.ts`, read via `$app/env/private`
  inside `config.ts`; compose passes it, Go plan Task 2). For a validation error (`ZodError`, `ValidationError`)
  `error_message` is dropped and only `error_name` is logged: a schema message can quote the offending value, an email
  included.
- `correlation.ts`: `export function correlationIdFor(request: Request, trusted: boolean): string` (the incoming
  `x-request-id` when it is a UUID and the deployment sits behind the edge, i.e. `ADDRESS_HEADER` set; else
  `crypto.randomUUID()`); the handle sets `event.locals.correlationId` and the response header `x-correlation-id`.
- `handleError: HandleServerError` logs `error` with `correlation_id`, `route` (`event.route.id`, never the URL),
  `status`, `error_name`, `stack`; returns `{ message, reference: correlationId }` (the message as today: no internals).
- `go.ts`: a Go answer ≥ 500 is logged `warn` with `upstream_status` and the same id (Go logs the same id: the join).

- [ ] **Step 1:** Tests: `log writes one JSON line and drops a field outside the allow-list`, `log never writes a cookie or authorization value even if passed`, `log drops error_message for a validation error`, `log carries the release`, `correlation id: a trusted UUID x-request-id is kept, anything else replaced`, `goFetch sends X-Correlation-ID`, `proxy sends the request's correlation id upstream` and `proxy logs an upstream 5xx once with the id and no path` (`api-proxy-correlation.test.ts`, the route's `GET`/`POST` with a stubbed `fetch`), `handleError logs and returns the reference`, `RouteError shows the first 8 characters of the reference`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; the proxy change exactly as above, its pins and hash updated by hand after reading the file (never rehashed from failure output).
- [ ] **Step 4:** Run the tests + `tests/unit/server/app-server-files.test.ts` + `npx playwright test tests/e2e/operator-scope*.spec.ts` (proxied traffic unchanged) → PASS.
- [ ] **Step 5: Commit** `feat(obs): JSON logs with one correlation id from the edge through the BFF and its proxy to Go; error pages show the reference (UNGUARDED: api/[...path] pins reviewed)`, the body stating the review.

### Task 4: Browser error reporting

**Files:** Create `src/lib/server/client-errors.ts`, `src/routes/api/client-errors/+server.ts`,
`src/lib/utils/error-reporter.ts`; Modify `src/hooks.client.ts` (`handleError` reports; `init` installs `error` and
`unhandledrejection` listeners), `tests/unit/server/app-server-files.test.ts` (new UNGUARDED entry, callees, local
imports, reviewed hash); Test `tests/unit/server/client-errors-endpoint.test.ts`, `tests/unit/utils/error-reporter.test.ts`

**Interfaces:**

- `POST /api/client-errors` body `{ message: string ≤ 500, stack?: string ≤ 4000, route: string ≤ 200, reference?: uuid, kind: 'error'|'rejection'|'handle' }`
  (zod; the route is the Kit route id or the pathname with every path segment that is a UUID or digits replaced by `:id`);
  CSRF-checked (`assertCsrf`); 30 per minute per client address (in-memory token bucket, single replica as the rest of
  the BFF); answers `204`; logs `error` with `kind: 'client'`.
- `createErrorReporter({ send, max = 10 }): { report(e: ClientErrorReport): void }` (drops after `max` per page load
  and identical messages within 5 s). `send` is `reportClientError` in `src/lib/utils/error-reporter.ts`, which calls
  `api.post('/client-errors', report)` from `#lib/api/client.ts` (CSRF header, the one transport; never a raw
  `fetch` or `sendBeacon`), and swallows its own failure (a reporter never reports itself).

- [ ] **Step 1:** Tests: `accepts a valid report and logs it once`, `refuses without CSRF`, `refuses a body over the caps (400)`, `answers 429 after 30 a minute`, `client error reporter caps a loop at 10`, `the route never carries a query string or an id`, `the reporter sends through the API client with the CSRF header`, `a failed send is swallowed and not reported`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run + `app-server-files.test.ts` → PASS.
- [ ] **Step 5: Commit** `feat(obs): browser errors reach the server log with the page's reference (UNGUARDED: client-errors, reviewed)`.

---

### Task 5: Second factor at sign-in

**Files:** Run `LEADKART_GO_DIR=<go checkout at a pushed main head> npm run openapi:codegen -- --update` (a pushed head,
so Task 10's live job finds `sha-<7>` images for `SOURCE.json`); Modify `src/lib/server/proxy.ts`
(`TOKEN_ENDPOINTS` + the four paths), `src/lib/server/cookies.ts` (`MFA_COOKIE = 'lk_mfa'`, `setMfaChallenge`,
`readMfaChallenge`, `clearMfaChallenge`; httpOnly, SameSite=Strict, `Path=/signin`, max-age = `expires_at`;
`clearAuthCookies` also deletes `lk_mfa` with `Path=/signin`), `src/lib/server/auth-errors.ts`, `src/hooks.server.ts`
(`NO_REFRESH_PREFIXES` already covers `/signin`), `src/routes/(auth)/signin/+page.server.ts` (pinned: its
after-password handling moves into the shared continuation below); Create `src/lib/server/signin-continuation.ts`,
`src/routes/(auth)/signin/verify/+page.server.ts` + `+page.svelte`, `src/routes/(auth)/signin/setup/+page.server.ts` +
`+page.svelte`, `src/lib/features/auth/components/{MfaCodeForm,MfaEnrolment,QrCode,RecoveryCodes}.svelte`,
`src/lib/features/auth/mfa.ts`; `package.json` (`uqr`); Modify `tests/unit/server/app-server-files.test.ts` (two new
UNGUARDED files in all four tables; signin's pins and hash), `tests/e2e/mock-server/server.mjs` (login answering
`mfa_required` / `mfa_enrolment_required` for marked fake staff, `login/mfa`, `login/mfa/enrolment*`, capabilities
`mfa`), `tests/a11y/routes.spec.ts` (`/signin/verify`, `/signin/setup`, each with a parked challenge), `CLAUDE.md` hard
rule 2 (the cookie list gains `lk_mfa`: "the sign-in challenge, `Path=/signin`, httpOnly; never a token the browser
reads"; spec call 12), `tests/live/enrolment.ts` (`signInToGo` and `enrolRoster` answer `mfa_enrolment_required` and
`mfa_required`; new `stepUp`, `mfaSecretFor`), `tests/unit/live/enrolment.test.ts`,
`tests/live/{mint.ts,global-setup.ts,global-teardown.ts,helpers.ts,auth.live.spec.ts}`; Create `tests/live/totp.ts`,
`tests/live/mfa.live.spec.ts`

**Interfaces:**

- `signin-continuation.ts`: `export async function continueSignIn(event: RequestEvent, resp: Response, ctx: { values?: Record<string, string>; next: string | null }): Promise<ActionFailure<…>>`
  (throws `redirect` on every success path). The one mapping of a Go sign-in answer, used by signin, verify and setup
  (the reuse rule): `200` session → `establishSession`, clear `lk_mfa`, 303 `landingAfterSignIn(must_change_password,
next)`; `403 company_choice_required` → the company-choice cookie, 303 `/choose-company`; `403 mfa_required` and `403
mfa_enrolment_required` → `setMfaChallenge` (both set `lk_mfa`), 303 `/signin/verify` or `/signin/setup`; `423`
  (`retryAfterSeconds`), `429` and `503 service_busy` → the existing countdown failures; `401 mfa_code_invalid` →
  `fail(400, { attemptsLeft })`; `401 mfa_challenge_expired` → `clearMfaChallenge`, `setSigninNotice(cookies,
'mfa_expired')` (the existing notice cookie, never `?notice=`), 303 `/signin`. The signin action keeps its own request
  building and calls this for the answer.
- verify page: load answers 303 `/signin` without a challenge cookie; action `default` posts `{mfa_token, code}` to Go and
  hands the answer to `continueSignIn`.
- setup page: load answers 303 `/signin` without a challenge cookie, else calls `login/mfa/enrolment` and returns
  `{ secret, otpauthUri }` (never logged; `Cache-Control: no-store`). Go answers the same factor for the same challenge
  (Go plan Task 14), so a reload shows the same QR and a code from the first scan still confirms.
- setup action `confirm`: posts `{mfa_token, code}` to `login/mfa/enrolment/confirmation`. On `200 {recovery_codes,
session?, company_choice?}` the BFF consumes the continuation itself: a `session` → `establishSession` (cookies set
  server-side); a `company_choice` → the company-choice cookie; then `clearMfaChallenge`. The action data the browser
  receives is exactly:

  ```ts
  /** The only thing the browser ever receives from an enrolment confirmation (spec "Two-step sign-in"). */
  export interface EnrolmentConfirmed {
  	recoveryCodes: string[]; // exactly 10
  	next: '/choose-company' | '/must-change-password' | '/home';
  }
  ```

  never a token, an expiry or the company list. A wrong code or any refusal goes through `continueSignIn`. The page shows
  `RecoveryCodes` first (Copy, Download `leadkart-recovery-codes.txt` from a `Blob`), and "I have saved these" is a link
  to `next`; the codes are always shown to the person who confirmed, whichever way the sign-in continues.

- `QrCode.svelte`: props `{ value: string; label: string }`; renders `encode(value).data` as `<svg>` `<rect>`s with
  `fill="currentColor"` on a `bg-background` square; `role="img"` + `aria-label`.
- `mfa.ts`: `export function normaliseCode(raw: string): { kind: 'totp' | 'recovery'; code: string } | null`, using the
  two patterns openapi states (TOTP `^[0-9]{6}$`; recovery `^[a-z2-7]{5}-?[a-z2-7]{5}$` after trimming spaces and
  lower-casing); a unit test asserts they equal the patterns in `src/lib/api/generated/openapi.yaml`.
- `tests/live/totp.ts`: `export async function nextTotp(secretBase32: string, now = Date.now): Promise<string>` (RFC
  6238 via `node:crypto`). It remembers the last 30 s step used per secret and, when the current step was already
  used, waits for the next step boundary: Go refuses a reused step (Go plan Task 13), so a same-person re-sign-in costs
  up to 30 s, never a red test.
- Live CI runs `STAFF_MFA=required` (Task 10), as production. `enrolment.ts`: `signInToGo` answers
  `mfa_enrolment_required` by enrolling through `login/mfa/enrolment` + `…/confirmation` (keeping the recovery codes
  and the secret) and `mfa_required` with `nextTotp`; `enrolRoster` does the same for each roster person at their
  first sign-in. Secrets and recovery codes live only in the run's environment (`process.env.LK_LIVE_MFA_<n>`, set in
  the global setup before workers start; never a file, never a log line). `mint.ts` follows the BFF's `/signin/verify`
  redirect by posting the next code; `global-setup.ts` enrols the Super Admin first.
- **Live step-up, Go side** (`required` puts every live staff person under the gates, spec call 9):
  `enrolment.ts` gains `export async function stepUp(connect: Connect, session: GoSession, secret: string): Promise<GoSession>`
  (`POST /v1/auth/step-up {code: await nextTotp(secret)}`; answers the session with the new access token) and
  `export function mfaSecretFor(email: string): string` (reads the run's environment; throws naming the email, never the
  secret). `signInToGo` and `enrolRoster` call `stepUp` right after sign-in, so every scoped Go call the setup and
  teardown make through `goApi(…, LIVE_SCOPE_REASON)` (`ensureCompany`, `ensureSellingDetails`, `enrolRoster`, the
  teardown's switch-offs) passes the 8 h scope gate.
- **Live UI sign-in:** `helpers.ts#signIn`, when the form lands on `/signin/verify`, types `nextTotp(mfaSecretFor(email))`
  into the code field and continues; `auth.live.spec.ts` asserts that its staff person lands on `/signin/verify` after
  the password, then reaches Home with the code. The browser-side step-up for impersonation and scope entry needs Task
  6's endpoint and field, so Task 6 adds it.

- [ ] **Step 1:** Tests: `continueSignIn maps 200, company choice, mfa_required, mfa_enrolment_required, 423, 429, 503 service_busy, mfa_code_invalid and mfa_challenge_expired` (table), `signin: mfa_required parks the challenge and goes to verify`, `signin: mfa_enrolment_required parks the challenge and goes to setup`, `verify: right code establishes the session and clears the challenge`, `verify: wrong code shows attempts left`, `verify: a locked account shows the countdown`, `verify: must-change lands on /must-change-password`, `verify: expired challenge sets the sign-in notice`, `verify: no challenge goes back to sign-in`, `setup load: same challenge twice → same secret` (Go stub) and `no-store`, `setup confirmation: a session is consumed server-side and the action data is exactly { recoveryCodes, next: '/home' }`, `setup confirmation: company choice → codes and next '/choose-company', company-choice cookie set`, `setup confirmation: must change → next '/must-change-password'`, `setup confirmation: the action data never carries a token` (deep scan for `token`), `setup confirmation: reload does not show the codes again`, `clearAuthCookies deletes lk_mfa`, `normaliseCode`, `QrCode renders a square matrix with a label`, `proxy refuses the MFA token endpoints`, `nextTotp waits for the next step instead of reusing one`, `signInToGo enrols on mfa_enrolment_required`, `signInToGo and enrolRoster step up right after sign-in`, `a scoped call after signInToGo carries a stepped-up token` (`tests/unit/live/enrolment.test.ts`, its model of Go, which now refuses a scoped call without a step-up as Go does); e2e on the mock `staff signs in with a code` and `staff enrols, sees ten codes, then chooses a company`; a11y for the two routes; live `mfa.live.spec.ts` (a fresh staff person enrols, signs out, signs in with a TOTP, then with a recovery code).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; pins and hashes updated with the review in the commit message.
- [ ] **Step 4:** Run the unit tests, `npx playwright test tests/e2e/auth*.spec.ts`, the two a11y checks, `npm run check` → PASS; live run on a machine with Go in `required` of `auth.live.spec.ts` and `mfa.live.spec.ts` (the impersonation and scope specs need Task 6's browser step-up; the whole suite runs in `required` from Task 6).
- [ ] **Step 5: Commit** `feat(auth): staff second factor at sign-in, enrolment with recovery codes (UNGUARDED: signin/verify, signin/setup; signin pins reviewed)`.

### Task 6: Step-up before entering a company or impersonating, and when a scope lapses

**Files:** Create `src/routes/api/auth/step-up/+server.ts`, `src/lib/features/auth/step-up.svelte.ts`,
`src/lib/features/auth/components/StepUpField.svelte`, `src/lib/features/auth/components/MfaCodeField.svelte` (the code
input and the recovery-code toggle, extracted from Task 5's `MfaCodeForm`, which now uses it; joins `/styleguide`);
Modify `src/lib/api/errors.ts` (`StepUpRequiredError` from code
`step_up_required`), `src/lib/api/query-client.ts` (per-client, like the existing `sessionGuardOf(client)` /
`useSessionGuard()`: a `stepUpSignalOf(client: QueryClient): StepUpSignal` held per `QueryClient` (a `WeakMap` keyed by
the client, so per request and never a module singleton with per-request state) and `useStepUpSignal()` =
`stepUpSignalOf(useQueryClient())`; the `QueryCache` `onError` sets the signal on a `StepUpRequiredError` and skips the
toast. `renderQueryClient()` runs in the byte-locked `(app)/+layout.svelte`, above every context the shell sets, so the
signal travels with the client, never through a context and never by editing that layout), `src/routes/api/operator/scope/+server.ts` (pinned: body
`code?`; another company and a step-up needed → without `code` 403 `step_up_required`, with `code` the step-up call
first (`stepUp` from `#lib/server/auth-refresh.ts`, new), then the entry), `src/lib/server/auth-refresh.ts`
(`export async function stepUp(cookies: Cookies, code: string): Promise<StepUpOutcome>` sets the new access cookie),
`EnterScopeDialog.svelte`, `enter-scope.svelte.ts`, `ImpersonateModal.svelte`, `TenantContextBanner.svelte`,
`tests/unit/server/app-server-files.test.ts`, `tests/e2e/mock-server/server.mjs` (`auth/step-up`, a scoped read
answering `step_up_required` once the mock's window lapses, capabilities `mfa`); live: `tests/live/mint.ts` (a minted
staff session steps up through `POST /api/auth/step-up` with its CSRF token and the next code before it is stored),
`tests/live/flows.ts` (new `confirmItsYou(page: Page, email: string)`: when `StepUpField` shows, types
`nextTotp(mfaSecretFor(email))` and submits; `impersonate()` and `enterCompany()` call it at the point the dialog asks,
so the 5-minute windows are always fresh), `tests/unit/live/mint.test.ts`

**Live specs this touches** (each through the helpers above, none with its own step-up code):
`impersonation.live.spec.ts`, `import-impersonation.live.spec.ts`, `dispatch.live.spec.ts`, `purchase.live.spec.ts`
(via `flows.impersonate`, and `import-flows.ts` / `people.ts` for the import-impersonation profile); `scope.live.spec.ts`,
`account-states.live.spec.ts`, `completeness.live.spec.ts`, `multi-company.live.spec.ts`, `roles.live.spec.ts` (via
`flows.enterCompany`); every spec using a minted staff session (`helpers.ts` → `mint.ts`). Task 5 already covers
`global-setup.ts`, `global-teardown.ts`, `helpers.ts#signIn` and `auth.live.spec.ts`.

**Interfaces:**

- **When the BFF asks** (spec call 9): the scope entry check asks for a step-up only when `capabilities.mfa.enrolled` or
  `capabilities.mfa.required`; with `required: false, enrolled: false` (an unenrolled person in `optional`: dev, the
  e2e mock, the Go e2e harness) it skips, exactly as Go's gate does. Otherwise: another company and `step_up_at` null
  or older than 5 minutes → ask.
- `POST /api/auth/step-up {code}` (CSRF, session required) → `204` with the new access cookie, or Go's refusal as JSON.
  Go answers a wrong code `403 mfa_code_invalid {attempts_left}` with no `WWW-Authenticate`, so the BFF's
  refresh-and-replay never resends it: each wrong code reaches Go once.
- `createStepUp(): { readonly needed: boolean; readonly error: string | null; require(): void; submit(code: string): Promise<void>; reset(): void }`
  (one per dialog or banner). `submit` is a `createContextChangeMutation` (the access token, and with it what the
  caller may read, changes; hard rule 11): its `fn` calls the BFF endpoint through `features/auth/api.ts`, its
  invalidation refetches `capabilities` and the scope's queries; the answer is the refetch, never `await mutate();
await refetch();`.
- `StepUpField.svelte`: props `{ stepUp: StepUp }`; renders `MfaCodeField` (`inputmode="numeric"`,
  `autocomplete="one-time-code"`, "Use a recovery code instead"), shown when `needed`: the second use makes the field
  shared, never a copy.
- Enter scope: the dialog submits `{ slug, reason, code? }`; on `StepUpRequiredError` it calls `stepUp.require()` and
  keeps the reason typed. Impersonation: on `StepUpRequiredError` the modal shows the field; submit = `stepUp.submit`
  then the start again. Banner: `TenantContextBanner` reads `useStepUpSignal()`; when a scoped query fails with
  `StepUpRequiredError` it shows "Confirm it's you" with the field in a `FormDialog`; success clears the signal and
  invalidates every query of the scope.

- [ ] **Step 1:** Tests: `scope endpoint: another company without a fresh step-up answers step_up_required`, `scope endpoint: a code steps up then enters`, `scope endpoint: own company needs none`, `scope endpoint: unenrolled in optional (required=false, enrolled=false) enters without a code`, `scope endpoint: required and unenrolled is asked`, `step-up endpoint: refuses without CSRF`, `step-up endpoint: a wrong code (403) reaches Go once and is answered as is` (the Go stub counts calls; no refresh, no replay), `createStepUp.submit is a context-change mutation and refetches capabilities`, `QueryCache sets stepUpSignalOf(client) on StepUpRequiredError and shows no toast`, `two clients keep separate signals`, `TenantContextBanner opens Confirm it's you from useStepUpSignal()`, `EnterScopeDialog keeps the reason when the code is asked`, `ImpersonateModal retries the start after the code`, `mintSession steps a staff session up` (`tests/unit/live/mint.test.ts`, stubbed fetch); e2e `scoped read after the step-up window asks for a code and resumes`; live: the specs listed above pass in `required` on a machine with Go.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; scope pins and hash updated with the review.
- [ ] **Step 4:** Run unit, `npx playwright test tests/e2e/operator-scope*.spec.ts tests/e2e/operator-impersonation.spec.ts`, `tests/unit/server/operator-scope-endpoint.test.ts`, `npm run arch:check` (`check-no-mutate-then-refetch`) → PASS.
- [ ] **Step 5: Commit** `feat(operator): confirm it's you before entering a company or impersonating (UNGUARDED: auth/step-up; scope pins reviewed)`.

### Task 7: Two-step card on Security; support reset on a person

**Files:** Create `src/lib/features/auth/components/TwoStepCard.svelte`; Modify `src/lib/features/auth/{api.ts,queries.ts,view-models.ts}`,
`src/routes/(app)/settings/account/security/+page.svelte`, `src/lib/features/operator/people/{api.ts,queries.ts}`,
`src/lib/features/operator/people/components/PersonDetail.svelte`, `src/lib/features/auth/schemas.ts` (the self
enrolment confirmation's answer is `z.object({ recovery_codes: z.array(z.string()).length(10) }).strict()`: no token
field exists to parse; the BFF proxy passes it as is because it holds no token), `tests/e2e/mock-server/server.mjs`
(`me/mfa`, `me/mfa/enrolment*`, `me/mfa/recovery-codes`, `platform/persons/{id}/mfa-resets`)

**Interfaces:** `mfaStatusQuery()` (`GET /v1/auth/me/mfa`); mutations `regenerateRecoveryCodesMutation()`,
`replaceAuthenticatorMutation()` (each needs `createStepUp` first; the codes or the QR show in a `FormDialog` via
`LazyComponent`; the confirmation answers `{recovery_codes}` and no token, spec API table, so the session and its
`step_up_at` are unchanged and nothing but the codes reaches the page), `resetPersonMfaMutation()` (`POST /v1/platform/persons/{id}/mfa-resets {reason}`, `ReasonConfirmDialog
variant="danger" reasonMaxLength={500}`, shown when the caller holds `platform.users.manage` and the person is not the
caller). Card states: required and enrolled (codes left, date set up), offered nowhere else (hidden for company users:
`mfa.required === false && !mfa.enrolled`).

- [ ] **Step 1:** Tests: `TwoStepCard shows codes left and the set-up date`, `New recovery codes asks a code first then shows ten`, `Replace authenticator: the confirmation schema refuses a body carrying a token`, `Reset two-step sign-in needs a reason and refetches the person`, `the reset action is hidden on oneself`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run + `tests/e2e/account*.spec.ts` → PASS.
- [ ] **Step 5: Commit** `feat(account): two-step sign-in on Security; support can reset a staff member's second factor`.

---

### Task 8: Legal pages in a `(public)` group

**Files:** Create `src/routes/(public)/{+layout.svelte,+error.svelte}`, `src/routes/(public)/{privacy,terms,grievance}/+page.svelte`,
`src/lib/features/legal/{index.ts,types.ts}`, `documents/{privacy,terms,grievance}.ts`,
`components/{LegalDocument,LegalLinks}.svelte`; Modify `src/lib/layouts/AuthShell.svelte`, `src/lib/layouts/Footer.svelte`
(both render `LegalLinks`), `tests/unit/components/one-h1.test.ts` (the new error page), `tests/a11y/routes.spec.ts`
(three routes), `src/routes/(dev)/styleguide/*` (`LegalLinks`, `LegalDocument`), `CLAUDE.md` hard rule 1 (route groups
`(auth)` `(app)` `(dev)` `(public)`: "`(public)` = signed-in or not, no session reads: legal pages"; spec call 12);
Create `tests/e2e/legal-fit.spec.ts`

**Interfaces:**

- `export interface LegalDocument { key: 'privacy' | 'terms' | 'grievance'; title: string; updatedOn: string /* YYYY-MM-DD */; sections: LegalSection[] }`;
  `export interface LegalSection { heading: string; paragraphs: string[]; list?: string[] }`; `export const LEGAL_DOCUMENTS: Record<LegalDocument['key'], LegalDocument>`.
- Privacy sections (headings exact; draft text the owner replaces): "Who we are", "What we collect", "Why we use it",
  "Leads LeadKart sells", "Who we share it with", "Where it is stored" (India), "How long we keep it" (business records
  as GST law requires, 72 months at least; logs 180 days), "Your rights", "Security", "Grievance officer", "Changes".
  Terms: "The service", "Accounts and access", "Your data", "Buying leads" (the spec's D9 wording verbatim; purchases are
  final, D2), "Acceptable use", "Fees", "Liability", "Ending the service", "Governing law", "Contact". Grievance: the
  officer's name, designation, email, phone, address, response time "within 30 days", placeholders the owner fills
  (O-7) and a test refuses to ship while a placeholder remains in a production build (`legal documents carry no
placeholder`, run in the `built` project).
- `(public)/+layout.svelte`: a plain reading shell (brand mark linking `/`, the document, `LegalLinks`), no session
  reads, no `clearUserBrowserState`. The shell fills the viewport and the document sits in its own scroller under the
  same one-scroller rule as the app shell (`[data-shell=screen]` semantics, the fit chain of `theme/layouts.css`), so
  from 1280 × 768 up the page itself never scrolls; under `short` and on phones it lets go like every other page.
- `LegalLinks`: Privacy policy · Terms of service · Grievance officer. Task 8 creates it with exactly these three; Task 9
  owns and adds the "Contact support" entry (shown when configured). No other task edits it.

- [ ] **Step 1:** Tests: `LegalDocument renders headings as h2 and the title as h1`, `LegalLinks lists the three pages`, e2e `legal pages are reachable signed out`, `legal pages keep the signed-in session` (a cached query survives a round trip to /terms), a11y checks for `/privacy`, `/terms`, `/grievance`; `legal-fit.spec.ts`: `/terms` (the longest) at every `FIT_SCREENS` size with `expectScreenFits` (no document scroll; the document scrolls inside its own scroller and its end is reachable) and at `SHORT_SCREENS` with `expectScreenReachable`; `check-route-error-pages` passes with the new group.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run + `npm run verify` → PASS.
- [ ] **Step 5: Commit** `feat(legal): privacy policy, terms (with the consent wording for resold leads) and grievance officer pages, linked from sign-in and the footer`.

### Task 9: Support channel

**Depends on:** Task 3 (`RouteError` shows the reference) and Task 8 (`LegalLinks` exists).

**Files:** Create `src/lib/features/support/{index.ts,config.ts,links.ts}`, `components/{SupportSheet,ContactSupportLink}.svelte`;
Modify `src/env.ts` (`PUBLIC_SUPPORT_WHATSAPP`, `PUBLIC_SUPPORT_PHONE`, `PUBLIC_SUPPORT_HOURS`, each `public: true`
with a schema: WhatsApp digits 10–15 country code first, phone `+` and digits, hours ≤ 80 characters; unset or empty →
`''`), `src/lib/server/config.ts` (production requires all three), `src/lib/layouts/account-entries.ts` (entry
`contactSupport`, `LifeBuoy` icon via `#lib/icons`, `run` opens the sheet; visible when configured),
`src/lib/layouts/shell-context.svelte.ts` + `AppShell.svelte` (the sheet's open state lives in the shell's context, one
per request, never a module singleton), `src/lib/features/legal/components/LegalLinks.svelte` (the "Contact support" entry; this task owns it),
`src/lib/features/auth/components/SuspendedCard.svelte`, the `(auth)` sign-in refusal trays,
`src/lib/components/feedback/RouteError.svelte` (link under the reference), `en.json` (every "Contact support" /
"contact LeadKart" string becomes a sentence without the instruction plus the link), `README.md` (Deployment rows),
`src/routes/(dev)/styleguide/*`

**Interfaces:** `config.ts`: `export function supportChannel(): SupportChannel | null` (reads the three via
`$app/env/public`, the repo's one env mechanism; null when any is empty, which only happens outside production); `links.ts`: `whatsappLink(digits: string, text: string): string` (`https://wa.me/<digits>?text=…`),
`telLink(phone: string): string`; the WhatsApp text "Hello LeadKart support. Reference: <ref>" when a reference is known.
`ContactSupportLink` props `{ reference?: string }`; `SupportSheet` (side `bottom` on phones, `right` otherwise; WhatsApp,
Call, hours).

- [ ] **Step 1:** Tests: `config: production requires PUBLIC_SUPPORT_*`, `env: a malformed PUBLIC_SUPPORT_WHATSAPP refuses to start`, `LegalLinks shows Contact support only when configured`, `whatsappLink encodes the text`, `the account entry appears in both the user menu and the More sheet`, `the entry is hidden when no channel is configured`, `SuspendedCard links support`, `RouteError links support with the reference`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run + `npm run verify` → PASS.
- [ ] **Step 5: Commit** `feat(support): contact support on WhatsApp or phone from the account menu, sign-in refusals and error pages`.

---

### Task 10: The live contract suite in CI

**Files:** Create `.github/workflows/_live.yml`, `tests/live/compose.ci.yml`, `scripts/live/go-image-tag.mjs`,
`tests/unit/scripts/go-image-tag.test.ts`; Modify `ci.yml` (job `live` after `build`, `permissions: packages: read`;
`ci-pass` needs it), `playwright.live.config.ts` (header: "runs in CI"), `.github/workflows/_test.yml` comment

**Interfaces:**

- `go-image-tag.mjs`: prints `sha-<first 7 of SOURCE.json commit>`; exits 1 when SOURCE.json is missing. With
  `--check`, it also runs `docker manifest inspect ghcr.io/<owner>/leadkart-go-api:<tag>` (through an injectable
  runner, so the unit test stubs it) and exits 1 with exactly `no Go image for SOURCE.json commit <sha>: regenerate
against a pushed main head` when the tag is missing: only pushed `main` heads have images (Go plan Task 1; spec
  call 6), so a contract generated against a local or branch commit fails here, clearly, before any compose step.
- `compose.ci.yml`: postgres 17, redis 7, `leadkart-go-{migrate,bootstrap,api,worker}:${GO_TAG}` from
  `ghcr.io/<owner>`, generated secrets (`openssl rand` in the job, `LEADKART_IDENTITY__MFA_KEYS` included),
  `LEADKART_IDENTITY__STAFF_MFA=required` (as production; spec "Two-step sign-in": the live suite enrols its staff at
  first sign-in, Task 5), `LEADKART_HTTP__TRUSTED_PROXIES=none`, ports 8080 and 9090 on the runner.
- `_live.yml`: login to GHCR with `GITHUB_TOKEN`; `node scripts/live/go-image-tag.mjs --check` first; `docker compose up -d`; wait for `:9090/ready`; run bootstrap with a
  random Super Admin password exported as `LK_LIVE_EMAIL` / `LK_LIVE_PASSWORD`; download `build/`; `npm run test:live`;
  on failure upload `test-results/live` as a 3-day artifact; always `docker compose down -v`.

- [ ] **Step 1:** `go-image-tag.test.ts` (`prints the short commit of SOURCE.json`, `fails without SOURCE.json`, `--check fails with "no Go image for SOURCE.json commit <sha>: regenerate against a pushed main head" when the manifest is missing`, `--check passes when it exists`), and a YAML test `compose.ci.yml runs STAFF_MFA=required`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS; push and confirm `_live.yml` green against the pinned Go image.
- [ ] **Step 5: Commit** `ci(live): the live contract suite runs against the Go image at the pinned contract commit`.

## Self-review notes

- Spec coverage: P.2 → 1, 2; P.5 → 3, 4; P.7 → 5, 6, 7; P.11 → 8; P.12 → 9; P.13 → 10. P.1, P.3, P.4, P.6, P.8, P.10
  are Go-repo work (Go plan).
- Pinned files touched deliberately: `api/[...path]/+server.ts` (Task 3: correlation id upstream and the 5xx warning),
  `(auth)/signin/+page.server.ts` (Task 5), `api/operator/scope/+server.ts` (Task 6); new UNGUARDED: `api/client-errors`,
  `(auth)/signin/verify`, `(auth)/signin/setup`, `api/auth/step-up`.
- Pre-flight (`D:/tmp/product-audit/preflight-production-lane.md`, 2026-12-17) disposition, web side. Every ruling
  adopted; no counter-ruling.
  - F-B1 → Architecture and Task 3 (the pinned proxy change, callee and hash, reviewed). F-B2 → Task 6 (BFF skips on
    `required=false, enrolled=false`; tests). F-B3 → Tasks 5 and 10 (`required` in live CI; `enrolment.ts`,
    `totp.ts` step wait). F-B4 → Global Constraints, Task 5 (`EnrolmentConfirmed`, the BFF consumes the session) and
    Task 7 (strict `{recovery_codes}` schema). F-B5 → "Two-step sign-in is defined once" and Task 5 (codes always shown,
    then `next`).
  - F-S1 → Task 6 (sent-once test). F-S2 → Task 5 (`continueSignIn`, `setSigninNotice`, both MFA refusals set
    `lk_mfa`). F-S3 → Task 5 (same-factor load, `no-store`). F-S6 → Task 3. F-S7 → Task 9. F-S18 → Tasks 5, 6, 7
    (mock handlers) and Task 5 (two a11y checks). F-S19 → Task 6. F-S20 → Task 6 (context-change mutation,
    `query-client.ts`). F-S21 → Task 8 (own scroller, fit test). F-S22 → Tasks 5 and 10.
  - Notes: F-N2 → Task 5 (CLAUDE.md rule 2, `lk_mfa`) and Task 8 (rule 1, `(public)`). F-N7 → Task 1 (Node major
    check; Chainguard's free tier has only `latest`, so the digest is the pin). F-N9 → Task 5 (`normaliseCode` against
    the openapi patterns). F-N10 → "Merge order for shared files". F-N13 → Task 3. F-N15 → Task 4. F-N17 → Global
    Constraints and Task 5.
  - F-N1 is Go-side and deliberately left as is (see the Go plan's notes): the owner decides CLAUDE.md hard rule 9's
    wording.
- Pre-flight re-check (section 6), web side, all adopted: R-1 → the Go-side live step-up (`enrolment.ts#stepUp`, called
  by `signInToGo` and `enrolRoster`), `helpers.ts#signIn` and `auth.live.spec.ts` answering `/signin/verify` in Task 5;
  the browser-side step-up (`mint.ts` through `/api/auth/step-up`, `flows.ts#confirmItsYou` inside `impersonate` and
  `enterCompany`) in Task 6, which lists every live spec it touches. The browser half sits in Task 6, not Task 5,
  only because the endpoint and `StepUpField` it drives are built there. R-4 → `stepUpSignalOf(client)` /
  `useStepUpSignal()` beside `sessionGuardOf`, no context, the locked layout untouched; R-5 → `ADDRESS_HEADER` declared
  in `src/env.ts` by Task 3, the Global Constraint worded for new variables and adapter-node's own.

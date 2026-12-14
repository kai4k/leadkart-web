# ADR: BFF Cookie + CSRF Auth + Operator Scope Contract

**Date:** 2026-05-20 (revised 2026-05-21 to match shipped implementation)
**Status:** Accepted — implemented on `feat/bff-cookie-auth`
**Scope:** leadkart-web (SvelteKit BFF) ↔ leadkart-go (Go API)
**Related:** ADR 0036 (permission model), ADR 0038 (unified endpoint surface)

---

## Context

The original SPA model stored JWTs in `localStorage` and injected them as
`Authorization: Bearer` headers from client-side JavaScript. This is vulnerable
to XSS — any injected script can exfiltrate tokens and impersonate the user.

Additionally, the prior model routed operator tenant context through URL
segments (`/operator/tenants/{slug}/profile`). The slug leaked the customer
identity into browser history, server access logs, the Referer header to any
third-party asset loaded on the page, screen recordings, and shared links.

This ADR locks the implemented contract: an httpOnly cookie auth layer plus
a server-side operator-scope cookie, with the BFF as the authoritative writer
of every security-sensitive header on the upstream Go request.

---

## Decision

SvelteKit (adapter-node) becomes the **BFF (Backend-For-Frontend)**:

```
Browser  ↔  SvelteKit Node BFF  ↔  Go API
              ^                     ^
              ↑ httpOnly cookies    ↑ Bearer + X-Tenant-Id
                                       (server-to-server only)
```

- Browser **never** sees a JWT and **never** sees the active tenant identifier.
- SvelteKit extracts the JWT from the access cookie and the tenant id from the
  scope cookie, and injects both as upstream headers.
- The browser's CSRF token (`lk_csrf`) is the only cookie JavaScript can read,
  and only because it has to echo back in `X-CSRF-Token` on mutations.
- Any browser-supplied `X-Tenant-Id` header is silently dropped at the BFF —
  the cookie is authoritative.
- The same holds for `X-Tenant-Scope-Reason` (leadkart-go ADR 0076 P3): the
  reason an operator gave for entering a company is signed into the scope
  cookie and sent beside `X-Tenant-Id` on every scoped call; a browser-supplied
  value is dropped. The operator's own company needs no reason (Go asks none
  there), so none is stored or sent; the BFF decides "own" itself.

---

## Cookies the BFF Issues

| Cookie                                             | httpOnly | Secure                      | SameSite | Path            | MaxAge                | Contents                                                                      |
| -------------------------------------------------- | -------- | --------------------------- | -------- | --------------- | --------------------- | ----------------------------------------------------------------------------- |
| `__Host-lk_access` (prod) / `lk_access` (dev/test) | yes      | yes in prod, no in dev/test | Strict   | `/`             | 900 s (15 min)        | Access JWT                                                                    |
| `lk_refresh`                                       | yes      | yes in prod, no in dev/test | Strict   | `/auth/refresh` | 2 592 000 s (30 days) | Refresh token                                                                 |
| `lk_csrf`                                          | **no**   | yes in prod, no in dev/test | Strict   | `/`             | 900 s                 | CSRF double-submit token (32-byte base64url)                                  |
| `lk_op_tenant`                                     | yes      | yes in prod, no in dev/test | Strict   | `/`             | 28 800 s (8 h)        | `{ id, slug, display_name }` of operator's active tenant scope (JSON-encoded) |
| `__Host-lk_imp` (prod) / `lk_imp` (dev/test)       | yes      | yes in prod, no in dev/test | Strict   | `/`             | the session (≤ 4 h)   | Impersonation session's scoped access JWT (addendum 2026-12-11)               |

### Why the access-cookie name flips between prod and dev/test

The `__Host-` prefix (RFC 6265bis §4.1.3) is a browser-enforced hardening
that requires the `Secure` flag. Chrome silently rejects `__Host-*` cookies
served over plain HTTP, including localhost. Production is always HTTPS, so
the prefix attaches and the hardening is in force. Dev (`npm run dev`,
`npm run preview`) and Playwright e2e (`NODE_ENV=test`) are HTTP, so we drop
the prefix. Cookie name resolution lives in `src/lib/server/cookies.ts`
(`ACCESS_COOKIE()`).

### Why separate path for `lk_refresh`

Confining the refresh cookie to `Path=/auth/refresh` means the browser never
sends it on ordinary API calls. Even if the BFF proxy were exploited to
reflect an arbitrary response, the refresh token is not present in the
request context for non-refresh paths.

### Why `lk_csrf` is non-httpOnly

JavaScript must be able to read it so it can echo the value in the
`X-CSRF-Token` request header. The CSRF token is not a credential — its
value alone does nothing without the accompanying httpOnly auth cookie,
which JS cannot read.

### Why the operator-scope is a cookie, not a URL segment

The active-tenant identifier (UUID or slug) is customer-identifying data.
Putting it in the URL leaks it to browser history, server access logs,
Referer headers, screen recordings, and any third party who sees a shared
link. The cookie keeps the identifier server-side; the URL stays at the
slug-agnostic `/operator/scope/profile`, `/operator/scope/members`, etc.
Pattern reference: Stripe Test Mode, Linear workspace switcher, GitHub
Enterprise context switch — all use server-side state, not URL state, for
the acting-on context.

### Why `display_name` is in the scope cookie

The cookie is the single source of truth for the active-context pill the
header renders without an extra round-trip. The cookie is rewritten every
time the operator enters scope, so display-name staleness is bounded by
"how long since you last clicked Open" — practical caching, no Go round-trip
on every navigation.

---

## Auth Flow

### Login

```
Browser                   BFF (SvelteKit)               Go API
  │                             │                           │
  │  POST /auth/login           │                           │
  │  { email, password }        │                           │
  │ ──────────────────────────► │                           │
  │                             │  POST /api/v1/auth/login  │
  │                             │  { email, password }      │
  │                             │ ─────────────────────────►│
  │                             │  200 { access_token,      │
  │                             │        refresh_token, ... }│
  │                             │ ◄─────────────────────────│
  │                             │  set-cookie: lk_access    │
  │                             │  set-cookie: lk_refresh   │
  │                             │  set-cookie: lk_csrf      │
  │  200 { ok: true }           │                           │
  │ ◄──────────────────────────┤                           │
```

The browser receives only `{ ok: true }`. Tokens are in cookies; the client
never sees them in the response body.

### Authenticated API Call (read)

```
Browser                   BFF (SvelteKit)               Go API
  │  GET /api/v1/users          │                           │
  │  Cookie: lk_access, lk_op_tenant
  │ ──────────────────────────► │                           │
  │                             │  GET /api/v1/users        │
  │                             │  Authorization: Bearer <jwt>
  │                             │  X-Tenant-Id: <scope.id>  │
  │                             │ ─────────────────────────►│
  │                             │  200 { users: [...] }     │
  │  200 { users: [...] }       │                           │
  │ ◄──────────────────────────┤                           │
```

`X-Tenant-Id` is set by the BFF **only if** the operator-scope cookie is
present. If the browser sent its own `X-Tenant-Id` header, the BFF
deliberately ignores it.

### Mutating API Call (POST / PUT / PATCH / DELETE)

```
Browser                   BFF (SvelteKit)               Go API
  │  POST /api/v1/tenants/{id}/suspend
  │  X-CSRF-Token: <lk_csrf value>
  │ ──────────────────────────► │                           │
  │                             │  constant-time compare:   │
  │                             │  X-CSRF-Token header      │
  │                             │  vs lk_csrf cookie        │
  │                             │  → mismatch: 403          │
  │                             │  → match: forward         │
  │                             │ ─────────────────────────►│
```

CSRF check is `crypto.timingSafeEqual` on equal-length buffers
(`src/lib/server/csrf.ts`). Token entropy makes a timing attack
academic, but constant-time is the Stripe / Netflix house style.

### Token Refresh (automatic, single-flight)

Go returns 401 on an expired access token:

```
BFF detects 401 from Go
  → reads lk_refresh cookie
  → POST /api/v1/auth/refresh to Go
  → Go returns new { access_token, refresh_token }
  → BFF rotates all three auth cookies (access, refresh, csrf)
  → retries the original request (once, with attempt=2 to prevent loops)
```

If refresh also fails (expired, revoked): BFF clears all auth cookies and
the operator-scope cookie, returns 401 to the browser. The client-side error
handler redirects to `/signin`.

### Logout

```
Browser                   BFF (SvelteKit)               Go API
  │  POST /auth/logout          │                           │
  │  X-CSRF-Token: <csrf>       │                           │
  │ ──────────────────────────► │                           │
  │                             │  CSRF check (constant-time)
  │                             │  → mismatch: 403          │
  │                             │  → match: POST /api/v1/auth/logout
  │                             │              { refresh_token }
  │                             │ ─────────────────────────►│
  │                             │  204 (best-effort revoke) │
  │                             │ ◄─────────────────────────│
  │                             │  clears lk_access, lk_refresh,
  │                             │  lk_csrf, lk_op_tenant    │
  │  200 { ok: true }           │                           │
  │ ◄──────────────────────────┤                           │
```

CSRF enforcement on logout closes the trivial cross-site
`<img src=/auth/logout>` force-logout vector. Cookies are cleared
unconditionally on the success branch — even if Go's revoke endpoint is
unreachable, the local session ends.

---

## Operator Scope Flow

The operator clicking a tenant in the list never navigates to a slug-keyed
URL. Instead:

```
Browser                          BFF (SvelteKit)               Go API
  │  POST /api/operator/scope          │                           │
  │  X-CSRF-Token: <csrf>              │                           │
  │  body: { slug: "acme-pharma" }     │                           │
  │ ─────────────────────────────────► │                           │
  │                                    │  CSRF check               │
  │                                    │  GET /api/v1/tenants/by-slug/acme-pharma
  │                                    │  Authorization: Bearer ... │
  │                                    │ ─────────────────────────►│
  │                                    │  200 TenantDto            │
  │                                    │ ◄─────────────────────────│
  │                                    │  set-cookie: lk_op_tenant │
  │                                    │    = { id, slug, display_name }
  │  204 No Content                    │                           │
  │ ◄─────────────────────────────────┤                           │
  │                                                                │
  │  (client clears TanStack cache + invalidateAll + navigates)    │
  │  GET /operator/scope/profile                                   │
  │ ─────────────────────────────────► │                           │
  │                                    │  +layout.server.ts reads  │
  │                                    │  lk_op_tenant cookie      │
  │                                    │  GET /api/v1/tenants/{id} │
  │                                    │ ─────────────────────────►│
  │                                    │  200 TenantDto → page.data.tenant
  │  HTML with tenant.display_name     │                           │
  │  baked into first paint            │                           │
  │ ◄─────────────────────────────────┤                           │
```

### The entry reason (leadkart-go ADR 0076 P3)

Go refuses a foreign `X-Tenant-Id` without `X-Tenant-Scope-Reason` (400
`tenant_scope_reason_required`, 1 to 500 characters after trimming) and
stores the reason on the platform-access record of every request. The
browser asks for it before entering (`EnterScopeDialog`: a short pick-list
plus optional details) and sends `{ slug, reason }` in the POST body, never a
URL. The BFF checks it first (trimmed, 1 to 500, printable ASCII only:
it becomes a header value, so CR / LF / NUL and characters `fetch` cannot
send are refused, and Go stores the bytes undecoded), answers 400
`tenant_scope_reason_required` with `errors.reason: [required | too_long |
invalid_characters]` before any Go call, and signs the trimmed reason into
`lk_op_tenant` with the scope. The proxy and `goFetch` send it beside
`X-Tenant-Id` from the verified cookie only (the signed payload is now
`{ id, slug, display_name, exp, pid, reason }`); a cookie whose reason is not
exactly a checked value reads as invalid (fail closed). The BFF never logs
the reason.

Go asks for the reason only when `X-Tenant-Id` names a company other than the
caller's own (`sameID(id, claims.TenantID)`). The BFF applies the same rule
and decides "own" itself, never from the browser: after resolving the slug it
compares the tenant id with `tenant_id` from the caller's capabilities (Go's
answer about the verified token). The own company needs no reason and keeps
none (the dialog sends the slug alone): the payload's `reason` is `null`, no
`X-Tenant-Scope-Reason` is sent, and `setOperatorScope` refuses a `null`
reason for any company the access token does not name. On every read a
reasonless payload is valid only while the access token's tenant is that
company, otherwise it is invalid (fail closed). Any other company still needs
the reason, refused before the lookup when the slug is not the caller's own
slug and right after it otherwise.

Exit context is `DELETE /api/operator/scope` (CSRF-gated) → cookie cleared
→ client clears TanStack cache → `invalidateAll()` → navigate to
`/operator/tenants`.

### Why the client clears the TanStack cache on scope change

The same query key (e.g. `['users','list']`) returns different data
under different `X-Tenant-Id` scopes. Without `queryClient.clear()` on
scope entry/exit, a cached result from the prior scope would leak into
the new one until the staleTime expires.

---

## Server-to-Server Auth (BFF → Go)

The BFF extracts the JWT from the access cookie and forwards it verbatim
as `Authorization: Bearer <jwt>` on every upstream call. No additional
service-to-service credential is used in v0.5.

Go's existing auth middleware (`RequireAuth`) accepts this without
modification. The JWT's claims (tenant_id, membership_id, permissions) are
unchanged — Go's authorization logic is unaffected.

When the operator is in scope, the BFF additionally injects
`X-Tenant-Id: <scope.id>`. Go's JWT-bridge middleware reads the header,
validates against the JWT's `is_platform` claim, and sets the per-request
tenant GUC for RLS scoping per ADR 0038 §2. If the JWT is not
platform-tier, Go ignores the header (defense in depth — the BFF's
authoritative writer pattern doesn't excuse Go from validating).

**Future:** for strict zero-trust deployments, the BFF ↔ Go leg can be
upgraded to mTLS or a separate service credential so Go can reject calls
that didn't originate from the BFF. Out of scope for v0.5.

---

## Deployment Topology

Same-origin assumption (v0.5):

```
[Client Browser]
       │ HTTPS
       ▼
[Reverse proxy: nginx / Caddy]
  ├── / → SvelteKit Node BFF  (port 3000)
  └── /  (upstream)  ← BFF calls this internally
                         Go API (port 8080, not public)
```

Browser only ever talks to the SvelteKit BFF origin. Go is not reachable
from the browser — it is behind the reverse proxy or in the same K8s pod.
No cross-origin CORS concerns for the BFF ↔ Go leg.

**Environment variable:** `GO_API_URL=http://localhost:8080` (dev).
Production sets this via the deployment environment. Playwright e2e sets
`GO_API_URL=http://localhost:9999` to point at the mock Go server.

---

## Dev / Test Mode

`secure: true` on cookies requires HTTPS. In Vite dev (`npm run dev`) and
the Playwright preview (`npm run preview`), the server is HTTP. The cookie
helpers in `src/lib/server/cookies.ts` read `env.NODE_ENV` and set
`secure: false` when `NODE_ENV !== 'production'` so dev cookies work over
HTTP. The access-cookie name also flips off the `__Host-` prefix in that
mode, since Chrome rejects `__Host-*` without `Secure`.

This relaxation is **never** active in production builds — the only switch
is `NODE_ENV`, and production deploys with `NODE_ENV=production`.

---

## Failure Modes

| Scenario                                    | BFF Response                                               | Client Behaviour                                                     |
| ------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------- |
| Go is down / unreachable                    | 502 Bad Gateway                                            | API client throws `NetworkError`; toast "connection error"           |
| Access cookie missing on (app) route        | `+layout.server.ts` redirects to `/signin?next=<orig>`     | User lands at sign-in; post-login returns to original path           |
| CSRF token missing / mismatch               | 403 `csrf_mismatch`                                        | API client throws `AuthError`; component shows error                 |
| Access expired, refresh succeeds            | Transparent — BFF rotates cookies + retries                | User sees no interruption                                            |
| Access expired, refresh fails               | BFF clears auth + scope cookies + returns 401              | API client throws `AuthError`; session store calls `goto('/signin')` |
| Refresh expired (30-day TTL)                | Same as refresh-fails path                                 | Re-login required                                                    |
| Scope cookie missing on `/operator/scope/*` | `+layout.server.ts` redirects to `/operator/tenants`       | Operator picks a tenant from the list to re-enter scope              |
| Scope cookie present but tenant 404'd       | BFF clears scope cookie + redirects to `/operator/tenants` | Tenant gone (deleted, renamed); operator picks another               |
| SSR capabilities call 500                   | `+layout.server.ts` redirects to `/signin`                 | User must re-login                                                   |

---

## What Changed vs. Previous SPA Model

| Concern                | Before                                                            | After                                                               |
| ---------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| Token storage          | `localStorage` (`leadkart-session` key)                           | httpOnly cookies                                                    |
| Token exposure         | JS-readable (XSS risk)                                            | Opaque to JS                                                        |
| Auth header injection  | Client-side (`api/client.ts` hooks)                               | BFF server-side                                                     |
| 401 refresh            | Client-side refresh loop                                          | BFF proxy layer, single-flight                                      |
| Session bootstrap      | Client-side JWT decode + localStorage                             | SSR `+layout.server.ts` → `page.data.capabilities` baked into HTML  |
| Operator tenant scope  | URL segment: `/operator/tenants/{slug}/...`                       | httpOnly cookie `lk_op_tenant`, URL is `/operator/scope/...`        |
| Slug → UUID resolution | Browser fetched `GET /v1/tenants/by-slug/{slug}` after navigation | BFF resolves on `POST /api/operator/scope`, stores result in cookie |
| `X-Tenant-Id` writer   | Browser opt-in via `withTenant(id)` helper                        | BFF only (browser values ignored)                                   |
| CSRF compare           | n/a                                                               | `crypto.timingSafeEqual`                                            |
| Adapter                | `adapter-static` (CDN deploy)                                     | `adapter-node` (Node server)                                        |

---

## Files Involved

| File                                                              | Role                                                                             |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `src/lib/server/cookies.ts`                                       | `ACCESS_COOKIE()`, `setAuthCookies`, `clearAuthCookies`; HTTP/HTTPS switch       |
| `src/lib/server/scope.ts`                                         | `OP_TENANT_COOKIE`, `setOperatorScope`, `getOperatorScope`, `clearOperatorScope` |
| `src/lib/server/csrf.ts`                                          | `timingSafeEqualString` — constant-time CSRF compare                             |
| `src/lib/api/csrf.ts`                                             | `getCsrfToken()` — client-side reader for the non-httpOnly `lk_csrf`             |
| `src/routes/api/[...path]/+server.ts`                             | Transparent BFF proxy; CSRF gate; auto-refresh; Bearer + scope injection         |
| `src/routes/api/operator/scope/+server.ts`                        | `POST` enters scope (slug → UUID resolution + cookie set); `DELETE` exits        |
| `src/routes/auth/login/+server.ts`                                | Login → sets auth cookies                                                        |
| `src/routes/auth/logout/+server.ts`                               | CSRF-gated logout → clears all four cookies                                      |
| `src/routes/(app)/+layout.server.ts`                              | SSR auth guard + capabilities bootstrap                                          |
| `src/routes/(app)/operator/scope/+layout.server.ts`               | Reads `lk_op_tenant`, fetches canonical TenantDto, exposes `page.data.tenant`    |
| `src/lib/api/client.ts`                                           | CSRF header injection; `credentials: 'same-origin'`                              |
| `src/lib/features/auth/stores/session.svelte.ts`                  | Derived from `page.data.capabilities` — no localStorage                          |
| `src/lib/features/auth/queries.ts`                                | `myCapabilitiesQuery` seeded with SSR `initialData`                              |
| `src/lib/features/operator/tenants/components/TenantsList.svelte` | Scope-entry: POST `/api/operator/scope` → clear cache → navigate                 |

---

## Test Strategy

E2e tests run two web servers in parallel via `playwright.config.ts`:

1. **Mock Go server** (`tests/e2e/mock-server/server.mjs`) on port 9999 —
   tests push fixtures via `POST /_mock/register` before each scenario.
   This is what makes Playwright viable post-BFF: server-to-server BFF→Go
   fetches are invisible to `page.route()`, so the only way to stub Go is
   to run a real HTTP server the BFF actually hits.
2. **SvelteKit preview** on port 4173 with `GO_API_URL=http://localhost:9999`.

Reference spec: `tests/e2e/operator-tenant-management.spec.ts` — verifies the
scope entry/exit flow, the URL-invariant (no slug, no UUID anywhere in the
browser path or query), the BFF's X-Tenant-Id forwarding, and the CSRF
gate on `/api/operator/scope`.

---

## Addendum (2026-12-10): the first screen read during the server render

A page's universal load reads its first screen through the same `/api` proxy, in-process with Kit's `fetch`
(`src/lib/api/first-screen.ts`). It gains no authority:

- The proxy builds every Go header from the cookies. A browser `Authorization`, `X-Tenant-Id` or
  `X-Tenant-Scope-Reason` on the page request is never forwarded; the e2e proves each one (`first-screen-ssr.spec.ts`).
- Reads only: a load's transport refuses any other method.
- The scope fingerprint is the (app) layout's, so a read runs in the context the HTML is labelled with.

Two edges are accepted (security review 2026-12-10):

- **M1. A rotation can be lost when the 1.5 s budget aborts a read during a refresh.** The trigger is a proxy-level
  401 inside the read, where the refresh does not follow the read's signal. Go has rotated, but the page response
  keeps the old pair. The next call presents the old refresh token: within the 10 s grace on the same process it
  gets the same new pair (`auth-refresh.ts`). With several BFF instances this relies on Go tolerating that reuse. A
  cancelled browser fetch has the same exposure today. Name it in the multi-instance deployment notes.
- **M2. Capabilities can be stale after a renewal inside the read.** A load's read does not refresh the
  capabilities, because the layout read them for the same request. When the renewal happens inside the read
  itself, the page keeps the layout's slightly older permissions until the next renewal or navigation. This affects
  only what the person sees: Go enforces every call.

## Addendum (2026-12-11): the impersonation session's token (`lk_imp`)

Owner-approved 2026-12-11. Go's `POST /v1/platform/impersonation/sessions` answers the session's own scoped access
token (`aud leadkart-impersonation`, `sub` the operator, `act {sub, session_id, reason}`, `tenant.admin` in the
company, a synthetic membership). There is no refresh token: the token lives as long as the session (at most 240 min).
Before this the BFF scrubbed the token and kept acting with the operator's own, so an operator who "impersonated" a
company never acted as it. Now the BFF holds it.

**The cookie.** `__Host-lk_imp` (prod) / `lk_imp` (dev, test): httpOnly, `Secure` in prod, `SameSite=Strict`,
`Path=/`, `Max-Age` = the earlier of the session's and the token's expiry (capped at 240 min). The create answer is
held only when it parses, its token's `act.sub` is the signed-in operator and its `act.session_id` is the session's
(`holdImpersonation`, `src/lib/server/impersonation.ts`); otherwise nothing is held and the proxy answers `502
upstream_invalid`. The body the browser reads is scrubbed (`access_token`, `token_type`, ...) and carries
`scope_context`, the new fingerprint. A cookie whose `act.sub` is not the access cookie's person is ignored
(`readImpersonation`): a sign-in as someone else never inherits it.

**Which Bearer.** One pure function decides, `bearerFor(path)` (the same for every method), with an exhaustive
unit table (`tests/unit/server/impersonation.test.ts`). While a session is held, the proxy and the server-render
`goFetch` send the scoped token to:

- every tenant-plane route;
- the tenant plane under `/platform`, every method: `/v1/platform/marketplace/*` and
  `/v1/platform/lead-credits/balance` (the caller's own company's marketplace and credits). Go keeps the two reads
  open to a session and refuses the purchase (`403 impersonation_not_allowed`); with the operator's token the
  purchase would buy a lead read on the company's page into the operator's home company. The top-up credits a named
  company and stays the operator's.

They send the operator's own token to:

- every other `/v1/platform/*` route, ending the session included (Go refuses `/platform/*` to the scoped token);
- the operator's own account: `/v1/auth/change-password`, `/v1/auth/sessions[/{id}]`, `/v1/auth/me/activity`.

Everything else goes out with the scoped token and Go decides, including routes Go refuses to a session
(`/v1/auth/me/preferences`, permission-request and email-change decisions, search, tenant register and lifecycle).
Sending those as the operator would act in the operator's home company on ids read from the impersonated pages. The
browser cannot choose: no header or field picks the token. The scoped token never travels with `X-Tenant-Id` or
`X-Tenant-Scope-Reason`, and it is never refreshed. The impersonation session calls (`/v1/platform/impersonation/sessions[/{id}]`)
never carry the operator scope either (`sendsOperatorScope`): they are the operator's own, platform-wide, so a session
opens the same from inside a scope. The BFF's own checks about the operator (the scope entry's capabilities read and
slug lookup) send the operator's token even while a session is held (`goFetch` `asOperator`, reads only: `goFetch`
throws on any other method, so no write can go out as the operator on a route the session owns).

**Exclusive with operator scope.** Holding a session clears `lk_op_tenant`; entering a scope (`POST
/api/operator/scope`) ends the held session once the entry is made (a refused entry keeps it). The scope fingerprint gains `:impersonation:<session id>`
(`scopeFingerprint`), so a page loaded in another context is refused (`409 scope_changed`) and follows
(`changeScopeContext`; other tabs hard-reset over the BroadcastChannel).

**When it is cleared, and the session ended.** The BFF never drops a live session's token without ending the session
at Go: a dropped token would keep company-admin authority until its expiry (up to 4 h). Ending is one best-effort
`DELETE /v1/platform/impersonation/sessions/{id}` with the operator's token (Go's DELETE is idempotent;
`endHeldImpersonation` / `endImpersonationSession` in `src/lib/server/go.ts`).

- A 2xx `DELETE /v1/platform/impersonation/sessions/{held id}` through the proxy: the cookie goes and the answer is
  `200 {scope_context}` instead of Go's `204`, so the page follows the context change.
- Entering an operator scope and sign-out end the held session at Go, then drop the cookie (sign-out while the
  operator's access cookie is still there: Go's logout revokes the refresh family, not the session's token).
- A create answer the BFF cannot hold (`502`) ends the session it names. A create with no answer (a timeout, a lost
  connection) lists the operator's sessions and ends those this operator opened on that company since the call went
  out (a minute of clock skew allowed). A create while a session is held is refused before Go (`409
impersonation_active`): one session at a time.
- Any Go `401` to the scoped token, with the challenge (`stale_token`: the session ended elsewhere or expired) or
  without. With the challenge the session is already over at Go. Without it (an audience or actor mismatch) it may
  still be live, so the BFF also ends it (the same best-effort `DELETE`), in the proxy and in `goFetch`. Nothing is refreshed or replayed as the operator, in the proxy or in a
  server render: one render runs its loads in parallel, so a replay could put the operator's data under the
  company's banner (or the reverse), and a page that showed the session must never send as the operator. The proxy
  answers `409 scope_changed` (the tab resets and reloads as the operator). `goFetch` starts a read's render over
  (`303` to the same URL, now as the operator; inside a form action, to the page without the `?/action` key) and answers a write `409 scope_changed`. This departs from the
  brief's "replay safe reads as the operator", for that reason.
- Any new session (`establishSession`) and any end of the operator's session (`clearAuthCookies`).

**UI.** The banner reads the held session from `capabilities.impersonation` (Go answers it only to the scoped
token): server truth, tied to the Bearer actually sent. While one is held, it reads the operator's session list
(operator token) for the reason and expiry. End calls the DELETE, follows the new fingerprint and lands on Companies.

**Accepted edges.**

- A best-effort end that fails (Go down at that moment) leaves the session to its own expiry (at most 240 min); it
  is listed meanwhile.
- The cleanup after a create with no answer is a guess from Go's session list, with two limits. It misses a session
  Go commits after the list is read (most likely when the browser aborts, `499`: the call is cancelled at once and Go
  may still be minting); that session lives unheld until its expiry (at most 240 min) and is listed meanwhile. And it
  can end a session nobody meant to lose: the same operator's, on the same company, opened within about a minute in
  another browser, device or tab. That tab then gets `409 scope_changed` and resets to the operator: no authority is
  gained or moved.
- The `stale_token` reset uses the generic "context changed" reload notice.
- The company switch is not offered while a session is held (the account menu hides it); Go refuses it to the
  scoped token anyway.

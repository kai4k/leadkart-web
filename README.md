# leadkart-web

LeadKart SaaS web frontend — Svelte 5 + SvelteKit + Tailwind 4, served by an adapter-node BFF in front of the [`leadkart-go`](https://github.com/kai4k/leadkart-go) JSON API.

## Stack

| Concern    | Choice                                                                                    |
| ---------- | ----------------------------------------------------------------------------------------- |
| Framework  | SvelteKit (adapter-node BFF: SSR first paint, client-side routing after)                  |
| Components | Svelte 5 (runes — `$state`, `$props`, `$derived`)                                         |
| Styling    | Tailwind 4 (`@tailwindcss/vite` plugin, CSS-first `@theme`)                               |
| Build      | Vite 6                                                                                    |
| TypeScript | 5+                                                                                        |
| Icons      | lucide-svelte                                                                             |
| i18n       | svelte-i18n (en + hi seed)                                                                |
| Testing    | Vitest (unit) + Playwright (e2e) + @testing-library/svelte                                |
| Linting    | eslint v9 flat config + prettier 3 + prettier-plugin-svelte + prettier-plugin-tailwindcss |

## Project layout (industry-canonical, feature-first)

```
src/
├─ lib/
│  ├─ api/             # cross-cutting fetch wrapper + typed errors
│  ├─ components/      # primitives (no business knowledge): ui/, form/, feedback/, data/
│  ├─ features/        # vertical slices, one per business feature: auth/, tenant/, leads/...
│  ├─ layouts/         # AppShell, Topbar, Sidebar, Footer, AuthShell
│  ├─ stores/          # global runes — theme, toast queue
│  ├─ icons/           # lucide-svelte re-exports + custom SVGs
│  ├─ i18n/            # svelte-i18n setup + locales/{en,hi}.json
│  ├─ utils/           # cn, format, validation
│  ├─ types/           # cross-feature types
│  └─ server/          # server-only BFF code: config, cookies, Go calls, guards
├─ routes/
│  ├─ (auth)/          # signin, signup, forgot, reset, verify
│  └─ (app)/           # dashboard + signed-in shell, auth-guarded
├─ params/
├─ hooks.client.ts
├─ app.html
├─ app.css             # Tailwind base + design tokens (oklch)
└─ app.d.ts
```

Sources for the layout: SvelteKit "Project Structure" docs, Geoff Rich blog, shadcn-svelte canon, Tom Camp "Production SvelteKit", Brittney Postma / Rich Harris talks at Svelte Summit 2024.

## Local development

```bash
npm install
npm run dev          # http://localhost:5173 — the BFF calls Go at GO_API_URL (.env.local)
npm run check        # svelte-check + tsc
npm run lint         # prettier --check + eslint
npm run test         # vitest
npm run test:e2e     # playwright (requires `npm run build` first)
```

## API integration

The browser talks only to the SvelteKit server (BFF), never to Go. Browser calls go to `/api/*`, which `src/routes/api/[...path]/+server.ts` forwards to `GO_API_URL` with the Bearer token read from the httpOnly access cookie, the operator scope as `X-Tenant-Id`, the CSRF check and one silent refresh on an expired token. Server loads and form actions call Go the same way through `#lib/server/go-fetch.ts`. There is no Vite `/api` proxy, in dev either.

Auth state lives only in httpOnly cookies set by the BFF; the browser never sees a token. Full contract: `docs/superpowers/specs/2026-05-20-bff-cookie-auth-adr.md`.

## Deployment

`npm run build` produces an adapter-node build in `./build/`; run it with `node server.ts` (Node 22.18+ runs the TypeScript as is), never `node build/index.js`. `server.ts` puts the build's handler behind HTTP compression (brotli or gzip, from 1 KB; nothing in front of the BFF compresses): Home's HTML is about 200 KB raw and 25 KB compressed. It listens on `PORT` and `HOST` (default `0.0.0.0`), takes `KEEP_ALIVE_TIMEOUT` and `HEADERS_TIMEOUT` in seconds as adapter-node does (behind a load balancer, set the keep-alive above the balancer's idle timeout), and stops gracefully on SIGTERM / SIGINT within `SHUTDOWN_TIMEOUT` seconds (default 30). `SOCKET_PATH` and systemd socket activation are not supported. A streamed answer (server-sent events, a streamed load) must set `Cache-Control: no-transform`, or compression buffers it. A proxy that compresses may front it later; `compression` leaves an answer already encoded alone. BREACH needs a secret in a page an attacker's site can make the browser fetch: the session cookies are `SameSite=Strict`, so such a request renders the signed-out page, with no CSRF value in it. That holds against another site, not a same-site one: no sibling subdomain of the app's domain may serve content an attacker controls (if one must, mask the CSRF value per response first). The build needs no runtime environment. The environment below is validated once when the server starts (the `init` hook): a missing or invalid value stops the process with a message naming the key.

| Variable                          | Required                                | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GO_API_URL`                      | yes                                     | Internal URL of the Go API (server-to-server; Go is never internet-facing).                                                                                                                                                                                                                                                                                                                                                                                |
| `SCOPE_COOKIE_SECRET`             | yes                                     | HMAC key (32+ chars) signing `lk_op_tenant`. Generate with `openssl rand -base64 48`. Production rejects the published e2e (`e2e-only…`) and dev secrets.                                                                                                                                                                                                                                                                                                  |
| `NODE_ENV`                        | no (unset = `production`)               | `production` gives `Secure` cookies and the `__Host-` access cookie (HTTPS only). Fails closed.                                                                                                                                                                                                                                                                                                                                                            |
| `ORIGIN`                          | production: this **or** the two headers | Public https origin (no path), e.g. `https://app.example.com`. Without it or the headers below, SvelteKit's origin check rejects every form action, sign-in included, behind a TLS proxy.                                                                                                                                                                                                                                                                  |
| `PROTOCOL_HEADER` + `HOST_HEADER` | production: both, **or** `ORIGIN`       | e.g. `x-forwarded-proto` / `x-forwarded-host`. **Only when a trusted reverse proxy overwrites these headers on every request**; otherwise clients can spoof them and forge the origin.                                                                                                                                                                                                                                                                     |
| `ADDRESS_HEADER` / `XFF_DEPTH`    | production behind a proxy               | `ADDRESS_HEADER=x-forwarded-for` and `XFF_DEPTH=<number of proxies in front of the BFF>`; leave both unset when nothing sits in front. The BFF sends the resulting client address to Go as `X-Forwarded-For` (see Client address).                                                                                                                                                                                                                         |
| `PORT`                            | no (default 3000)                       | Listen port.                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `BODY_SIZE_LIMIT`                 | production: yes, at least `24M`         | adapter-node's maximum request body (its default 512K). It lets the largest upload through (a MARG export, 24 MiB); the real limit is per path (`src/lib/server/body-limits.ts`): 1 MiB for every route but an upload, whose cap is its own (411 without a length, 413 `file_too_large` above it). Checked at start-up: under `24M` (anywhere) or unset in production, the server refuses to start.                                                        |
| `UPSTREAM_TIMEOUT_MS`             | no (default 10000)                      | Time-to-first-byte timeout for every BFF to Go request (504 on expiry).                                                                                                                                                                                                                                                                                                                                                                                    |
| `WEB_RELEASE`                     | production: yes                         | The release every JSON log line names (`release`), e.g. `1.4.0` or `sha-0c48ffd`: the deploy passes the image tag. A plain tag (letters, digits, `. + - _`). `dev` when unset outside production.                                                                                                                                                                                                                                                          |
| `PUBLIC_SUPPORT_WHATSAPP`         | production: yes                         | The support WhatsApp number (Contact support): 10 to 15 digits, country code first, no `+`, e.g. `919876543210`. Unset outside production hides the entry.                                                                                                                                                                                                                                                                                                 |
| `PUBLIC_SUPPORT_PHONE`            | production: yes                         | The support phone line: `+` and 10 to 15 digits, e.g. `+919876543210`.                                                                                                                                                                                                                                                                                                                                                                                     |
| `PUBLIC_SUPPORT_HOURS`            | production: yes                         | The support hours as one line, at most 80 characters, e.g. `Mon to Sat, 10 am to 7 pm IST`.                                                                                                                                                                                                                                                                                                                                                                |
| `PUBLIC_SITE_URL`                 | production: yes                         | Public origin for the link-preview tags in `src/app.html` (`og:url`, `og:image`, `twitter:image`), e.g. `https://app.example.com`. Validated at start in EVERY environment: empty, or exactly a bare origin (`https`, or `http` outside production; no path, trailing slash, credentials, query or fragment); anything else stops the server and the message names the variable. Required in production; empty in development (URLs become root-relative). |

**`ORIGIN` is mandatory in production.** Besides the form-action origin check, it is the origin adapter-node trusts; when unset it derives it from the request `Host` header. Set `ORIGIN` to the public URL.

**`PUBLIC_SITE_URL` is mandatory in production, and the server refuses to start without it** (or with a value that is not a bare `https` origin, such as `https://app.example.com/`; outside production a malformed value stops the server too, an empty one is allowed). The link-preview tags are in `src/app.html` (the sign-in pages are client-rendered, so a layout cannot write them); SvelteKit fills them from this runtime variable, so the image URL is absolute and does not depend on the `Host` header.

`PORT` is read by `server.ts`; `BODY_SIZE_LIMIT`, `ADDRESS_HEADER` and `XFF_DEPTH` by adapter-node's handler. `.env.example` lists the same keys. The e2e suite starts the build itself, one server per Playwright worker (`tests/e2e/helpers/servers.ts`, with the published e2e secret and `NODE_ENV=test`); that env is for the test suite only.

### Client address

Go rate-limits login, refresh and password reset per client address (30 per minute per address on login). It takes that address from `X-Forwarded-For` **only when the direct peer is a trusted proxy**, so the BFF sends one on every call to Go (the proxy, server loads and form actions, the silent refresh): `event.getClientAddress()`, exactly one IP, never a header the browser sent. When the address cannot be read or is not a single IP the header is omitted (Go falls back to the BFF's own address) and a warning is logged (at most once per five minutes, with a count of the rest).

- Web: `ADDRESS_HEADER=x-forwarded-for` and `XFF_DEPTH=<number of proxies in front of the BFF>` (unset when nothing sits in front: the socket address is then used).
- Go: list the BFF's address in `LEADKART_HTTP__TRUSTED_PROXIES`, or Go ignores the header and every user shares the BFF's bucket.
- `XFF_DEPTH` must equal, never exceed, the number of proxies in front of the BFF that append to `X-Forwarded-For`. adapter-node reads `addresses[addresses.length - XFF_DEPTH]` (counted from the right, the end the proxies append to; `forwardedAddress` in `@sveltejs/adapter-server/runtime.js`, called from `adapter-node/src/handler.js` with `depth: XFF_DEPTH`). **Too small** reads a proxy's own hop: not spoofable, but every user shares one address, so one bucket of login attempts that anyone can fill to lock everyone out. **Too large** reads further left, into hops the client wrote itself: the address is client-spoofable, and the call fails only when the client sent fewer hops than the depth.
- The BFF warns (at most once per five minutes, with a count) when it sends no address to Go, and when a request carries `X-Forwarded-For` while `ADDRESS_HEADER` is unset (it is probably behind a proxy and reporting the proxy's address for every user).
- Correlation id: behind the edge (`ADDRESS_HEADER` set) the BFF keeps the edge's `X-Request-Id` as the request's correlation id, only in the edge's own format (a lower-case v4 UUID; anything else is replaced). The edge must overwrite whatever a client sent: Caddy `header_up X-Request-Id {http.request.uuid}` in the `reverse_proxy` block.

### Cookies

All set by the BFF with `SameSite=Strict` and `Path=/`, and `Secure` in production:

| Cookie                                              | httpOnly | Holds                                                                                  |
| --------------------------------------------------- | -------- | -------------------------------------------------------------------------------------- |
| `__Host-lk_access` (prod) / `lk_access` (dev, test) | yes      | Access JWT.                                                                            |
| `lk_refresh`                                        | yes      | Refresh token.                                                                         |
| `lk_csrf`                                           | no       | CSRF token, echoed as `X-CSRF-Token` on mutating requests (double-submit).             |
| `lk_op_tenant`                                      | yes      | Signed operator scope (the tenant a platform operator is acting on). Never in the URL. |
| `lk_mcp`                                            | yes      | "Must change password" marker (page redirects only).                                   |

### Reverse proxy headers

The `handle` hook adds the security headers, but SvelteKit answers some requests before `handle` runs (the trailing-slash 308, an unknown `/_app/*` 404, the static error page), and adapter-node serves the build assets (`/_app/immutable/*`) and the files in `static/` (served at the site root) before `handle` as well. None of those get the hook's headers, so the reverse proxy should add `X-Content-Type-Options: nosniff` and `X-Frame-Options: DENY` globally.

## License

UNLICENSED — proprietary, LeadKart team.

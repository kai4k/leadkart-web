# Size and performance policy

Owner decision, 2026-12-17: "Forget about all the caps. Remove these limits." Sizes are reported, never capped. The evidence behind the earlier caps: [2026-12-10-size-budget-research.md](2026-12-10-size-budget-research.md) (history).

Bytes are a leading indicator; user-centric timings are the outcome. So sizes are made visible, and the lab measures what the user waits for. Every size here is gzip, in kB = 1000 bytes.

## What is reported

| Report                   | What                                                                                                                                                                                                                               | Where                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| First load per key route | For `/signin`, `/home`, `/leads/all`: Kit's start entry and its client, the app entry, every layout on the route and the page node, each with its static imports, plus the render-blocking CSS. The largest is printed too         | `npm run size:critical` (`scripts/check-bundle-size.mjs`), build job |
| Size per area            | `npm run size:report` writes `size-report.json` and `.md`: `shared`, each dock app's own route chunks, the sign-in pages, the bulk import (wizard, then each kind), the import worker and the total CSS (`scripts/size/areas.mjs`) | `build` job                                                          |
| Size diff per PR         | Each area against the base branch (`main`): base, PR, Δ kB, Δ % in one sticky comment; an area above +5% or +10 kB (or a new one) is marked `grew`                                                                                 | `size` job (`.github/workflows/_size.yml`, `scripts/size-diff.mjs`)  |

None of these fails a build or a PR for size: `size:critical` exits non-zero only when the build is missing or a key route no longer matches its route, and the size diff fails nothing. main's CI saves each commit's report in the Actions cache; a PR restores its base commit's report, and builds the base itself on a miss. The key routes are one list, `scripts/size/key-routes.mjs`, which `size:critical` and the Lighthouse test both read.

## What is gated

Lighthouse (`lighthouse` job, `npm run test:lighthouse`, limits in `scripts/size/lighthouse-budgets.mjs`, `tests/lighthouse/`) is the user-facing performance gate, unchanged: the same key routes, mobile and desktop presets, median of 3 runs. LCP above 2500 ms or CLS above 0.1 fails on both presets; TBT above 200 ms warns (the lab proxy for INP).

The measure must not lose a piece of the path. `criticalPath` throws when an entry or any node of a key route is missing from the manifest. `tests/unit/scripts/size-areas.test.ts` holds that moving an import from the root layout into a group layout does not lower the measure, and that lazy chunks stay out.

## The server-rendered first screen

A page's first screen is read by its universal load on the server (`src/lib/api/first-screen.ts`) and is in the
HTML, so the largest paint is in the first response.

- **Budget.** The load waits at most 1.5 s for its reads, then renders without them. A read that is missing for any
  reason leaves the page to its own query, as before.
- **Logs.** The server logs each read it left out (`[first-screen] read left out`). Each entry gives:
  - the route id and the query's name;
  - the outcome: `timeout`, `status` with the problem code, `parse` or `transport`;
  - the trace id when there is one.

  It never logs a body, a header or a query string. A plan that throws is logged (`[first-screen] plan failed`) and
  seeds nothing; it never fails the page.

- **Breaker** (`src/lib/api/seed-breaker.ts`, per process). After 3 loads in a row run out of time, the server reads
  nothing for 30 s; then one load tries, and its result decides:
  - in time: the reads are back on;
  - out of time: another 30 s off.

  A slow Go therefore costs each page at most the budget a few times, not on every page, and the browser's own
  reads are not doubled by aborted server reads. The breaker holds only counters and a time.

- **Clock.** The browser replays the load and dates the answers by its own clock. A browser clock ahead of the
  server's never makes them stale on arrival.
- **Accepted edges.** See the BFF cookie-auth ADR, addendum 2026-12-10 (M1 lost rotation on abort, M2 stale
  capabilities after a renewal inside the read).

## Compressed HTML and JSON

The size reports count JavaScript and CSS only. The document itself matters as much on a mobile link: Home's HTML is
about 200 KB raw (the world scene's SVG and the rendered first screen; the inlined data is about 7 KB). adapter-node
compresses only its precompressed assets and nothing in front of the BFF compresses, so the production entry
`server.ts` puts the build's handler behind `compression` (brotli or gzip from 1 KB; an answer already encoded or
marked `no-transform` passes as it was). The Lighthouse test and every browser suite run `server.ts`, so the lab measures
what production sends. Final review I-5 (lhci, median of 3, mobile): /home LCP 2310 → 1410 ms, its document 202,942 →
24,015 B; /leads/all 1860 → 1410 ms (130,855 → 16,644 B); /signin 1560 → 1260 ms. `first-screen-ssr.spec.ts` holds
that Home goes out as brotli and as gzip.

## Next step after launch: field data

Pre-launch there is no field data. After launch, collect Core Web Vitals per route with `web-vitals` (RUM), and check them against the CWV thresholds at p75: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1. Alert on a regression from a ratcheting baseline with hysteresis: LinkedIn escalates at +30% and resolves at +5%. The field is the outcome the lab and byte gates stand in for.

# Size and performance budget policy

Owner decision, 2026-12-10. The evidence behind it: [2026-12-10-size-budget-research.md](2026-12-10-size-budget-research.md).

Bytes are a leading indicator; user-centric timings are the outcome. So one byte cap guards the first load of the key routes, every other area is made visible on each PR, and the lab measures what the user waits for. Every size here is gzip, in kB = 1000 bytes.

## What is gated

| Gate                  | What                                                                                                                                                                                                                                                                                                                                        | Threshold                                                                                                                                                                                                          | Where                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| First-load cap (hard) | For each key route (`/signin`, `/home`, `/leads/all`): everything needed to show its first page. That is Kit's start entry and the client it loads at once, the app entry, every layout on the route (root and group layouts) and the page node, each with its static imports (the list Kit modulepreloads), plus their render-blocking CSS | The largest route ≤ 408 kB, the measured size with no headroom (owner 2026-12-10; lowered from 443 kB by the first-load performance task)                                                                          | `npm run size:critical` (`scripts/check-bundle-size.mjs`), build job      |
| Size diff (per PR)    | Each area against the base branch (`main`)                                                                                                                                                                                                                                                                                                  | Warn above +5%. Fail above +10% or +10 kB, unless the owner approves (below). Noise floor: an area under 20 kB does not fail +10% on a change under 1 kB (it warns)                                                | `size` job (`.github/workflows/_size.yml`, `scripts/size-diff.mjs`)       |
| Lighthouse CI         | The same key routes; mobile and desktop presets; median of 3 runs                                                                                                                                                                                                                                                                           | LCP above 2500 ms or CLS above 0.1 fails, on both presets (mobile LCP warned until the first-load performance task landed: owner 2026-12-10, "warn now, fix next"). TBT above 200 ms warns (the lab proxy for INP) | `lighthouse` job (`npm run test:lhci`, `lighthouserc.cjs`, `tests/lhci/`) |

All three are part of `CI pass`. The key routes are one list, `scripts/size/key-routes.mjs`, which both the cap and Lighthouse CI read. `size:critical` fails when a key route's URL no longer matches its route.

Measured on 2026-12-10 (NODE_ENV=production):

| Route        |     JS |   CSS |  Total |
| ------------ | -----: | ----: | -----: |
| `/signin`    | 288.20 | 35.77 | 323.96 |
| `/home`      | 395.68 | 36.34 | 432.02 |
| `/leads/all` | 406.28 | 35.08 | 441.36 |

## What is reported

`npm run size:report` (after `npm run build`) writes `size-report.json` and `size-report.md`: the gzip size of each area. Areas come from Vite's manifest (`scripts/size/areas.mjs`):

- `shared`: the chunks two or more apps reach (the shell, the design system, the contract, the libraries)
- each dock app's own route chunks (the route folder decides the app, the longest prefix wins), and the sign-in pages
- the bulk import: the wizard and what its kinds share (`imports`), then each kind's page (`imports/<feature>`)
- the import file reader's worker, and the total CSS

On a pull request, the `size` job compares the PR's report with its base commit's. It posts one sticky comment, updated in place, with base, PR, Δ kB and Δ % per area. main's CI saves each commit's report in the Actions cache; a PR restores its base commit's report, and builds the base itself on a miss.

The noise floor (owner 2026-12-10): a small area moves by whole percents on a few hundred bytes. So an area under 20 kB fails the +10% rule only on a change of 1 kB or more; below that it warns. The +10 kB rule and the approval apply as everywhere.

No area other than the key routes' first load has an absolute cap. No limit is rounded to the next 5 kB, and nothing ratchets down automatically.

## The approval label

`size-approved` lets a PR pass the size diff above +10% or +10 kB. The owner applies it after reading the PR's size comment and the reason for the growth (put the reason in the PR description). The size job checks two things and ignores the label otherwise:

- **Who:** the account that last applied the label has admin permission on the repo.
- **When:** the label was applied after the event that started the CI run: the push of the head commit, or the PR's opening or reopening. Every later push is judged again, with no approval, until the owner applies the label again. The job compares times instead of removing the label on push, so it needs no write scope.

Adding the label re-runs the failed jobs of the PR's CI run (`.github/workflows/size-approved.yml`); the size job reads the label live. On a fork PR the token is read-only, so the owner re-runs the jobs by hand.

**At the first push**, the owner creates the `size-approved` label in the repo; nothing in the repo creates it.

## Moving the first-load cap

The cap moves only by an owner-reviewed edit of `MAX_CRITICAL_KB` in `scripts/check-bundle-size.mjs`; the comment names the owner and the date. Re-measure with `NODE_ENV=production npm run build && npm run size:critical`.

**First CI run:** the cap was measured on Windows and has less than 1 kB of slack. CI builds on Linux (`.nvmrc`'s node, its zlib). Re-measure on the first CI run before merging, and take CI's number.

The cap is the measured size with no headroom. The first-load performance task (owner 2026-12-10: "cut waste, drop 170 KB") lowered it from 443 to 408 kB: /leads/all 442.62 → 407.64, /home 433.31 → 328.55, /signin 324.01 → 323.25. What remains is the libraries every page needs (Svelte, Kit, bits-ui, zod, TanStack Query, svelte-i18n) and each page's own code. A later change that makes a route smaller lowers the cap in the same PR; it is never auto-ratcheted.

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

The byte cap counts JavaScript and CSS only. The document itself matters as much on a mobile link: Home's HTML is
about 200 KB raw (the world scene's SVG and the rendered first screen; the inlined data is about 7 KB). adapter-node
compresses only its precompressed assets and nothing in front of the BFF compresses, so the production entry
`server.ts` puts the build's handler behind `compression` (brotli or gzip from 1 KB; an answer already encoded or
marked `no-transform` passes as it was). Lighthouse CI and every browser suite run `server.ts`, so the lab measures
what production sends. Final review I-5 (lhci, median of 3, mobile): /home LCP 2310 → 1410 ms, its document 202,942 →
24,015 B; /leads/all 1860 → 1410 ms (130,855 → 16,644 B); /signin 1560 → 1260 ms. `first-screen-ssr.spec.ts` holds
that Home goes out as brotli and as gzip.

## Next step after launch: field data

Pre-launch there is no field data. After launch, collect Core Web Vitals per route with `web-vitals` (RUM), and check them against the CWV thresholds at p75: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1. Alert on a regression from a ratcheting baseline with hysteresis: LinkedIn escalates at +30% and resolves at +5%. The field is the outcome the lab and byte gates stand in for.

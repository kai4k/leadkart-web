# Size and performance budget policy

Owner decision, 2026-12-10. The evidence behind it: [2026-12-10-size-budget-research.md](2026-12-10-size-budget-research.md).

Bytes are a leading indicator; user-centric timings are the outcome. So one byte cap guards the first load of the key routes, every other area is made visible on each PR, and the lab measures what the user waits for. Every size here is gzip, in kB = 1000 bytes.

## What is gated

| Gate                  | What                                                                                                                                                                                                                                                                                                                                        | Threshold                                                                                                                                                                                                                                                    | Where                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| First-load cap (hard) | For each key route (`/signin`, `/home`, `/leads/all`): everything needed to show its first page. That is Kit's start entry and the client it loads at once, the app entry, every layout on the route (root and group layouts) and the page node, each with its static imports (the list Kit modulepreloads), plus their render-blocking CSS | The largest route ≤ 443 kB, capped at today with no headroom (owner 2026-12-10). The first-load performance task targets JS ≤ 170 kB (web.dev) and lowers the cap                                                                                            | `npm run size:critical` (`scripts/check-bundle-size.mjs`), build job      |
| Size diff (per PR)    | Each area against the base branch (`main`)                                                                                                                                                                                                                                                                                                  | Warn above +5%. Fail above +10% or +10 kB, unless the owner approves (below). Noise floor: an area under 20 kB does not fail +10% on a change under 1 kB (it warns)                                                                                          | `size` job (`.github/workflows/_size.yml`, `scripts/size-diff.mjs`)       |
| Lighthouse CI         | The same key routes; mobile and desktop presets; median of 3 runs                                                                                                                                                                                                                                                                           | LCP above 2500 ms (desktop) or CLS above 0.1 (both) fails. Mobile LCP warns against the same 2500 ms budget until the first-load performance task lands, then fails (owner 2026-12-10: "warn now, fix next"). TBT above 200 ms warns (the lab proxy for INP) | `lighthouse` job (`npm run test:lhci`, `lighthouserc.cjs`, `tests/lhci/`) |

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

Today the cap is the measured size with no headroom: the largest route's JS (406 kB) is far above web.dev's 170 kB. The first-load performance task works it down (target: JS ≤ 170 kB) and lowers the cap to each new measurement as it lands. It is never auto-ratcheted.

The measure must not lose a piece of the path. `criticalPath` throws when an entry or any node of a key route is missing from the manifest. `tests/unit/scripts/size-areas.test.ts` holds that moving an import from the root layout into a group layout does not lower the measure, and that lazy chunks stay out.

## Next step after launch: field data

Pre-launch there is no field data. After launch, collect Core Web Vitals per route with `web-vitals` (RUM), and check them against the CWV thresholds at p75: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1. Alert on a regression from a ratcheting baseline with hysteresis: LinkedIn escalates at +30% and resolves at +5%. The field is the outcome the lab and byte gates stand in for.

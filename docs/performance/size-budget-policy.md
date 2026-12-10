# Size and performance budget policy

Owner decision, 2026-12-10. The evidence behind it: [2026-12-10-size-budget-research.md](2026-12-10-size-budget-research.md).

Bytes are a leading indicator; user-centric timings are the outcome. So one byte cap guards the path every page pays, every other area is made visible on each PR, and the lab measures what the user waits for.

## What is gated

| Gate                     | What                                                                                                                                                          | Threshold                                                                                                                                                                                                                                                    | Where                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Critical path (hard cap) | Every JS the first page needs before hydration (the entry and the root layout, each with its static imports) + the render-blocking CSS every page links, gzip | 235 KB (KiB): 200.61 JS + 33.95 CSS = 234.56 measured on 2026-12-10, capped at today (owner 2026-12-10). The first-load performance task targets JS ≤ 170 KB (web.dev) and lowers the cap                                                                    | `npm run size:critical` (`scripts/check-bundle-size.mjs`), build job      |
| Size diff (per PR)       | Each area against the base branch (`main`)                                                                                                                    | Warn above +5%. Fail above +10% or +10 kB, unless the PR carries `size-approved`. Noise floor: an area under 20 kB does not fail +10% on a change under 1 kB (it warns)                                                                                      | `size` job (`.github/workflows/_size.yml`, `scripts/size-diff.mjs`)       |
| Lighthouse CI            | `/signin`, `/home` (owner), `/leads/all`; mobile and desktop presets; median of 3 runs                                                                        | LCP above 2500 ms (desktop) or CLS above 0.1 (both) fails; mobile LCP warns against the same 2500 ms budget until the first-load performance task lands, then fails (owner 2026-12-10: "warn now, fix next"); TBT above 200 ms warns (the lab proxy for INP) | `lighthouse` job (`npm run test:lhci`, `lighthouserc.cjs`, `tests/lhci/`) |

All three are part of `CI pass`.

## What is reported

`npm run size:report` (after `npm run build`) writes `size-report.json` and `size-report.md`: the gzip size of each area (kB = 1000 bytes). Areas come from Vite's manifest (`scripts/size/areas.mjs`):

- `shared`: the chunks two or more apps reach (the shell, the design system, the contract, the libraries)
- each dock app's own route chunks (the route folder decides the app, the longest prefix wins), and the sign-in pages
- the bulk import: the wizard and what its kinds share (`imports`), then each kind's page (`imports/<feature>`)
- the import file reader's worker, and the total CSS

On a pull request the `size` job compares the PR's report with its base commit's and posts one sticky comment (updated in place) with base, PR, Δ kB and Δ % per area. main's CI saves each commit's report in the Actions cache. A PR restores its base commit's report; on a miss it builds the base itself.

The noise floor (owner 2026-12-10): a small area moves by whole percents on a few hundred bytes, so an area under 20 kB fails the +10% rule only on a change of 1 kB or more; below that it warns. The +10 kB rule and the label apply as everywhere.

No area other than the critical path has an absolute cap. No limit is rounded to the next 5 kB, and nothing ratchets down automatically.

## The approval label

`size-approved` lets a PR pass the size diff above +10% or +10 kB. **Only the owner applies it**, after reading the PR's size comment and the reason for the growth (put it in the PR description). Adding the label re-runs the failed jobs of the PR's CI run (`.github/workflows/size-approved.yml`); the size job reads labels live. A later push is judged again, with the label still on.

## Raising the critical cap

The cap moves only by an owner-reviewed edit of `MAX_CRITICAL_KB` in `scripts/check-bundle-size.mjs`; the comment names the owner and the date. Re-measure with `NODE_ENV=production npm run build && npm run size:critical`.

Today the cap is the measured size with no headroom: the true critical path (234.56 KB, 200.61 KB of it JS) is already above web.dev's 170 KB. The first-load performance task works it down (target: JS ≤ 170 KB) and lowers the cap to each new measurement as it lands. It is never auto-ratcheted.

The measure must not lose a piece of the path: `criticalPath` throws when the manifest has no root layout, and `tests/unit/scripts/size-areas.test.ts` holds that the root layout's static chunks are in it and its lazy ones are not.

## Next step after launch: field data

Pre-launch there is no field data. After launch, collect Core Web Vitals with `web-vitals` (RUM) per route. Check them against the CWV thresholds at p75 (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1), and alert on a regression from a ratcheting baseline with hysteresis: LinkedIn escalates at +30% and resolves at +5%. The field is the outcome the lab and byte gates stand in for.

# Size and performance budget policy

Owner decision, 2026-12-10. The evidence behind it: [2026-12-10-size-budget-research.md](2026-12-10-size-budget-research.md).

Bytes are a leading indicator; user-centric timings are the outcome. So one byte cap guards the path every page pays, every other area is made visible on each PR, and the lab measures what the user waits for.

## What is gated

| Gate                     | What                                                                                                 | Threshold                                                                                 | Where                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Critical path (hard cap) | Entry + its static imports (JS) + the render-blocking CSS every page links (the root layout's), gzip | 94 KB (KiB): 74.83 measured on 2026-12-10 + 25%, rounded up; never above web.dev's 170 KB | `npm run size:critical` (`scripts/check-bundle-size.mjs`), build job      |
| Size diff (per PR)       | Each area against the base branch (`main`)                                                           | Warn above +5%. Fail above +10% or +10 kB, unless the PR carries `size-approved`          | `size` job (`.github/workflows/_size.yml`, `scripts/size-diff.mjs`)       |
| Lighthouse CI            | `/signin`, `/home` (owner), `/leads/all`; mobile and desktop presets; median of 3 runs               | LCP above 2500 ms or CLS above 0.1 fails; TBT above 200 ms warns (the lab proxy for INP)  | `lighthouse` job (`npm run test:lhci`, `lighthouserc.cjs`, `tests/lhci/`) |

All three are part of `CI pass`.

## What is reported

`npm run size:report` (after `npm run build`) writes `size-report.json` and `size-report.md`: the gzip size of each area (kB = 1000 bytes). Areas come from Vite's manifest (`scripts/size/areas.mjs`):

- `shared`: the chunks two or more apps reach (the shell, the design system, the contract, the libraries)
- each dock app's own route chunks (the route folder decides the app, the longest prefix wins), and the sign-in pages
- the bulk import: the wizard and what its kinds share (`imports`), then each kind's page (`imports/<feature>`)
- the import file reader's worker, and the total CSS

On a pull request the `size` job compares the PR's report with its base commit's and posts one sticky comment (updated in place) with base, PR, Δ kB and Δ % per area. main's CI saves each commit's report in the Actions cache. A PR restores its base commit's report; on a miss it builds the base itself.

No area other than the critical path has an absolute cap. No limit is rounded to the next 5 kB, and nothing ratchets down automatically.

## The approval label

`size-approved` lets a PR pass the size diff above +10% or +10 kB. **Only the owner applies it**, after reading the PR's size comment and the reason for the growth (put it in the PR description). Adding the label re-runs the failed jobs of the PR's CI run (`.github/workflows/size-approved.yml`); the size job reads labels live. A later push is judged again, with the label still on.

## Raising the critical cap

The cap moves only by an owner-reviewed edit of `MAX_CRITICAL_KB` in `scripts/check-bundle-size.mjs`. The comment names the owner and the date. Re-measure with `NODE_ENV=production npm run build && npm run size:critical`, and set the cap to the new measurement + 25%, rounded up, never above 170 KB. Lower it the same way when a deliberate cut lands; it is never auto-ratcheted.

## Next step after launch: field data

Pre-launch there is no field data. After launch, collect Core Web Vitals with `web-vitals` (RUM) per route. Check them against the CWV thresholds at p75 (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1), and alert on a regression from a ratcheting baseline with hysteresis: LinkedIn escalates at +30% and resolves at +5%. The field is the outcome the lab and byte gates stand in for.

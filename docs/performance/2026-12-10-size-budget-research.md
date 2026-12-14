# Performance budgets at top web orgs: evidence (researched 2026-12-10)

## 1. What gets budgeted

- **Outcome = user-centric field metrics at p75.** Core Web Vitals: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at the 75th percentile of page views (web.dev, "How the CWV thresholds were defined", https://web.dev/articles/defining-core-web-vitals-thresholds).
- **Bytes are a proxy.** Byte limits "don't reveal much about user experience"; combine them with user-centric metrics. Example: < 170 KB of critical-path resources (min+gz) for TTI < 5 s on a Moto G4 over slow 3G (Mihajlija, web.dev "Performance budgets 101", https://web.dev/articles/performance-budgets-101).
- **Budgets ≠ goals.** A budget guards against regression; a goal is aspirational (Everts, SpeedCurve, 2021-02-16, https://speedcurve.com/blog/performance-budgets-guide/).
- **Vercel dropped byte metrics.** Next.js removed "First Load JS"/"Size" from `next build`: "misleading … the web has shifted to Core Web Vitals" (PR #83815, merged 2025-09-19, https://github.com/vercel/next.js/pull/83815).
- **Airbnb** tracks a 0–100 Page Performance Score built from field metrics, used for goals and regression detection (Airbnb Tech Blog. The original Medium post returned 403, so this is _verified only via mirrors_).
- **LinkedIn** tracks RUM p90 page-load time per page, with one owner per page (2017, https://engineering.linkedin.com/blog/2017/10/fixing-the-plumbing--how-we-identify-and-stop-slow-latency-leaks).

## 2. How it is enforced

- **Meta (Facebook.com rebuild, Watkins & Hagigi, 2020-05-08, https://engineering.fb.com/2020/05/08/web/facebook-redesign/):** "Size monitoring on merge requests displays size regressions/improvements and triggers customizable alerts". Dashboards compare sizes to budgets. _Whether the budgets hard-block merges is not stated._ BrowserLab (2016, https://engineering.fb.com/web/browserlab-automated-regression-detection-for-the-web/) runs lab tests on every change, catches regressions "as small as 20 ms", alerts the author and blocks further pushes. That is a **timing** gate.
- **Pinterest** posts a PR comment on notable bundle deltas. Growth on critical pages pings the owning team and adds it as a reviewer. More than a quarter of past regressions came from JS growth, usually an import that should be lazy (Part 3, https://medium.com/pinterest-engineering/web-performance-regression-detection-part-3-of-3-4251b0fffc3d; _summary only, 403; threshold not verified_).
- **LinkedIn** ratchets the RUM baseline: it falls as the page improves and never rises. It escalates above +30% and resolves below +5% (same 2017 post).
- **Microsoft Fluent UI, monosize** (https://github.com/microsoft/monosize): compares the PR against the base branch and fails only when the **delta exceeds a threshold, default 10%** (also accepts kB).
- **Codecov bundle analysis** (https://docs.codecov.io/docs/javascript-bundle-analysis): the default is an **informational status that never fails**, with a warning above `warning_threshold: "5%"`. Blocking is opt-in.
- **Lighthouse CI** (https://github.com/GoogleChrome/lighthouse-ci/blob/main/docs/configuration.md): assertions are `warn` or `error`, aggregated across runs (`median`, `pessimistic`, …). `resource-summary` sizes are in bytes.
- **Threshold setting:** set the budget at the worst value of the last 2–4 weeks and revisit every 2–4 weeks (Everts, crediting Harry Roberts). size-limit advises "add 25%" to the current size for apps (https://github.com/ai/size-limit).
- **Overrides:** no source documents a formal approval flow. Meta uses "customizable alerts"; Pinterest adds the owning team as reviewer; Wikimedia has an open question on whether extension owners can raise their own budgets (Phabricator T360590, _snippet only_).

## 3. Per-feature / lazy-chunk caps

- **They exist at Meta scale:** "per-product JavaScript budgets … page-level budgets … subdivided by product and team boundaries … shared infra … its own budget … budgets for code that's deferred, conditionally loaded, or loaded on interaction" (Meta 2020). These are paired with alerts and dashboards; hard CI failure is not stated.
- **Wikimedia** runs per-extension `bundlesize` tests in Vector/Popups. Its own task notes the manual per-module list is a maintenance problem and proposes a single number (Phabricator, _snippets only_).
- **Most canon budgets the critical path only:** web.dev's 170 KB, Wikimedia's 28 KB startup manifest (Tijhof, 2019-09-18, https://phabricator.wikimedia.org/phame/post/view/175/), Uber m.uber's 50 kB core ride flow (https://www.uber.com/blog/m-uber/). Lazy code gets a diff report, not a cap (Pinterest, Codecov, monosize).
- **Not found:** any source that calls per-route caps an anti-pattern, or that endorses a tight "next 5 kB, ratchet-down only" cap. LinkedIn ratchets a _field_ baseline with hysteresis, not bytes.

## 4. Published numbers

- web.dev: < 170 KB critical-path (min+gz), TTI < 5 s; Lighthouse score > 80 (budgets 101). webpack hints default to 250 KB **uncompressed**. bundlesize example: 170 kB (https://web.dev/articles/incorporate-performance-budgets-into-your-build-tools).
- Alex Russell, 2024-01-31 (https://infrequently.org/2024/01/performance-inequality-gap-2024/): P75 device (Galaxy A51) on 7.2 Mbps / 94 ms RTT, compressed first-load budgets:

  | Target | Stack    | Total   | JS      |
  | ------ | -------- | ------- | ------- |
  | 3 s    | JS-heavy | 730 KiB | 365 KiB |
  | 5 s    | JS-heavy | 1.3 MiB | 650 KiB |

  The 3 s JS figure drops to about 230 KiB over 5 connections.

- Vite `chunkSizeWarningLimit`: 500 kB uncompressed, **warning only** (https://vite.dev/config/build-options).
- Tinder: 170 KB main bundle, 20 KB CSS, bundlesize on each PR (Osmani, 2018-10-02, https://addyosmani.com/blog/performance-budgets/).
- Shopify checkout extensions: hard 64 KB compressed, with an exception request form (https://shopify.dev/docs/apps/build/app-extensions/optimize-bundle-size).

## 5. Tools

- **Hard caps:** size-limit, bundlewatch (compares each file with the target branch and reports a GitHub status: https://github.com/bundlewatch/bundlewatch), bundlesize.
- **Delta reports:** monosize, Codecov, RelativeCI (_docs 404; unverified_).
- **Lab:** Lighthouse CI.
- **Field and monitoring:** SpeedCurve, Calibre (Osmani 2018).

**Not verified:** Amazon, GitHub, Netflix, Google-internal and Shopify-internal budget processes. Nothing primary was found. Netflix's 2018 case study reports results, not process.

## What the canon converges on

1. Optimise user-centric timings: CWV at field p75, with lab TBT/LCP in CI. Bytes are a leading indicator.
2. Put the one **absolute** byte cap on the **critical path**, set with headroom (+25%, or the worst of recent weeks) and revisited on a schedule, not auto-ratcheted.
3. Everything else: **per-PR delta visibility** with a % threshold that warns or alerts. Escalation goes to an owner or reviewer, not an unconditional red build.
4. Per-area budgets appear only with dashboards and ownership (Meta), and even there they are alert-driven.

## Recommended replacement policy

- **Hard gate: critical path** (entry + synchronous JS + render-blocking CSS, gzip). Absolute cap = today + ~25% (size-limit), ≤ 170 KB (web.dev). Raise it only by an owner-reviewed edit; no ratchet.
- **Hard gate: Lighthouse CI** on 3–5 key routes, `median` of ≥ 3 runs, `error` on LCP ≤ 2.5 s and CLS ≤ 0.1 (CWV thresholds) under mobile throttling. Add TBT as a `warn` (_TBT number not sourced; pick from baseline_).
- **PR diff, non-blocking:** per-app lazy chunks, shared chunks and total CSS are posted as a PR comment against `main`. Warn above +5% (Codecov default). Fail only above +10% or +10 kB (monosize default), and allow a `size-approved` label by the owner (Pinterest/Meta escalate to an owner).
- **Remove** the per-app hard caps, the 5 kB rounding and the ratchet-down rule. No source supports them, and Meta's per-product budgets are alert-driven.
- **Keep** Vite's 500 kB uncompressed per-chunk warning as a sanity check (Vite).
- **Field, post-launch:** `web-vitals` RUM per route at p75 against the CWV thresholds. Alert on a regression from a ratcheting baseline with hysteresis (LinkedIn: +30% escalate, +5% resolve). Pre-launch, there is no field data yet.

## What was adopted

The owner adopted this policy on 2026-12-10, with three changes recorded in [size-budget-policy.md](size-budget-policy.md):

- **The cap covers the whole first load of the key routes** (`/signin`, `/home`, `/leads/all`, the routes Lighthouse CI loads). That is Kit's start entry and its client, the app entry, every layout on the route and the page, each with its static imports, plus their render-blocking CSS. The largest route came to 441.36 kB on 2026-12-10 (`/leads/all`: 406.28 kB JS), far above web.dev's 170 kB. The cap is set at today's size, with no headroom. The first-load performance task targets JS ≤ 170 kB and lowers the cap as it lands.
- **Mobile LCP warns** against its 2500 ms budget until that task lands (it measured about 6 s on Home and Leads). Desktop LCP and CLS fail.
- **The size diff has a noise floor:** an area under 20 kB fails the +10% rule only on a change of 1 kB or more.

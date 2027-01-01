import { defineConfig, devices } from '@playwright/test';
import { FLOOR_VIEWPORT } from './tests/e2e/helpers/screen-sizes.ts';
import {
	BFF_SPECS,
	JOURNEY_SPECS,
	PERF_SPEC_PATTERN,
	RENDER_SPECS,
	laneMatch
} from './tests/e2e/lanes.ts';
import type { FixedClock } from './tests/e2e/helpers/servers.ts';

// The browser viewport of every behaviour project: the screen-fit floor (owner rule, 2026-12-10), the smallest desktop
// with no document scroll. A device's own 1280 x 720 is below it (the short, scrolling view), so a spec that does not
// size its screen gets the desktop layout; a spec about a short screen or a phone sets its size (FIT_SCREENS'
// SHORT_SCREENS beside it).

/**
 * Playwright config — multi-browser e2e + chromium-only visual regression.
 *
 * Three suites share one process:
 *   1. e2e (tests/e2e/) — the JOURNEY lane: real multi-step user paths against the
 *      production build, cross-browser matrix in CI (chromium / firefox / webkit) so
 *      the auth + CRUD surfaces are verified on every JS engine. The RENDER and BFF
 *      lanes live in the same directory and the same build (tests/e2e/lanes.ts says
 *      which spec is which); they are chromium-only projects below.
 *   2. visual (tests/visual/) — pixel-diff snapshots, chromium only.
 *      Visual diffs across browsers are noise (different font hinting,
 *      sub-pixel rounding); the canonical industry pattern is to pin
 *      one rendering engine and assume the others render visually
 *      similar (Playwright docs, Vercel Argos-CI, Chromatic all do this).
 *   3. a11y (tests/a11y/) — axe-core scans, chromium only, for the same reason.
 *
 * Every WORKER runs its own two backend servers (tests/e2e/helpers/servers.ts, a worker-scoped
 * auto fixture; no `webServer` here):
 *   1. Mock Go API (:E2E_MOCK_PORT_BASE + worker index, default 19000+) — programmatic fixtures via
 *      the /_mock/* control plane. That worker's BFF calls it for every server-to-server fetch.
 *   2. SvelteKit adapter-node build (:E2E_APP_PORT_BASE + worker index, default 14000+) — the e2e
 *      env of helpers/servers.ts (`e2eServerEnv`), GO_API_URL pointing at the worker's mock; `baseURL` is it.
 * A test's fixtures and recorded calls are therefore its worker's alone, so the suite is fully
 * parallel (Playwright's pattern for a stateful backend: one isolated backend per worker). Both
 * servers die with their worker, even one Playwright had to kill (helpers/parent-watchdog.mjs).
 * `npm run build` first: the servers run server.ts over build/.
 */
export default defineConfig<{ fixedClock: FixedClock }>({
	// A local run never writes a baseline (it would be a win32/darwin PNG next to the spec): a missing one fails.
	// New baselines come from the Linux CI image (`CI` set) or an explicit `--update-snapshots`.
	updateSnapshots: process.env.CI ? 'missing' : 'none',
	timeout: 30_000,
	expect: {
		// Default per-snapshot strictness. Individual specs can tighten
		// further via the SNAPSHOT_OPTIONS constant in tests/visual/fixtures. A shot that
		// flakes on glass blur may take a higher ratio (<= 0.02) with a comment naming why.
		toHaveScreenshot: {
			maxDiffPixelRatio: 0.001,
			threshold: 0.1,
			animations: 'disabled',
			caret: 'hide'
		}
	},
	fullyParallel: true,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	// CI keeps its shards (_e2e.yml, _e2e-cross-browser.yml) and runs 2 workers in each: four on the 4-vCPU runner
	// doubled every test's time (2026-12-26), each worker being a browser plus two node servers;
	// a local run takes half the logical CPUs (each worker is a browser plus two node servers). `--workers` overrides.
	workers: process.env.CI ? 2 : '50%',
	reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'list',
	use: {
		// baseURL is each worker's own BFF, set by the fixture in tests/e2e/helpers/servers.ts
		trace: 'on-first-retry',
		screenshot: 'only-on-failure',
		// CI records only the retry: recording every test to discard the video on a pass costs runner CPU
		video: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
		// The production service worker sits between a page and the network: with it, a `page.route` misses the requests
		// of a controlled page in WebKit and, about 1 % of the time under load, a routed request is aborted in Chromium
		// (web-ci-linux-report "Visual flake"; web-ci-e2e-report). Blocked for every project by default (e2e, a11y, perf
		// and visual all inherit it; visual may also say so itself); the specs about the worker itself
		// (private-caches.spec.ts) allow it again with `test.use({ serviceWorkers: 'allow' })`.
		serviceWorkers: 'block'
	},
	projects: [
		// ── e2e journey lane (multi-step user paths, cross-browser) ───
		// The specs in tests/e2e/lanes.ts JOURNEY_SPECS: each drives a real user through the wired app
		// (sign in, act, see the result). Cross-browser because these are the paths that must work on
		// every engine. The render and bff lanes (below) are chromium-only and run in CI's `e2e` job beside them.
		{
			name: 'chromium',
			testDir: './tests/e2e',
			testMatch: laneMatch(JOURNEY_SPECS),
			use: { ...devices['Desktop Chrome'], viewport: FLOOR_VIEWPORT }
		},
		// ── perf (CPU-throttled timing benches, chromium only, on demand: `npm run test:perf`) ──
		// Numbers go to test annotations; nothing here asserts on a timing comparison, so it cannot fail CI on noise.
		{
			name: 'perf',
			testDir: './tests/e2e',
			testMatch: PERF_SPEC_PATTERN,
			// frame timings under CPU throttling: a second browser on the same CPUs would be in every sample
			fullyParallel: false,
			workers: 1,
			use: { ...devices['Desktop Chrome'], viewport: FLOOR_VIEWPORT }
		},
		// ── lighthouse (the key routes, chromium: `npm run test:lighthouse`, CI's `lighthouse` job) ──
		// Lighthouse launches its own Chromium (Playwright's) per run and times it: one at a time, nothing beside it.
		// LCP and CLS fail it; the size policy: docs/performance/size-budget-policy.md.
		{
			name: 'lighthouse',
			testDir: './tests/lighthouse',
			fullyParallel: false,
			workers: 1,
			retries: 0,
			use: { ...devices['Desktop Chrome'] }
		},
		// Gecko and WebKit cost about twice Chromium's CPU per worker: at half the cores the axe scans and the heavy pages
		// ran past their timeout (a 10 s scan took over 30 s), so locally these two take a quarter. CI runs 2 per shard,
		// WebKit too since the runners have 4 vCPUs (2026-12-26: 97 tests per shard, none flaky, about 18 % less
		// job time than one worker).
		{
			name: 'firefox',
			testDir: './tests/e2e',
			testMatch: laneMatch(JOURNEY_SPECS),
			workers: process.env.CI ? undefined : '25%',
			use: { ...devices['Desktop Firefox'], viewport: FLOOR_VIEWPORT }
		},
		{
			name: 'webkit',
			testDir: './tests/e2e',
			testMatch: laneMatch(JOURNEY_SPECS),
			workers: process.env.CI ? 2 : '25%',
			use: { ...devices['Desktop Safari'], viewport: FLOOR_VIEWPORT }
		},
		// ── render lane (what a page or component draws, chromium only) ──
		// tests/e2e/lanes.ts RENDER_SPECS: layout, computed style, focus order, scroll reach, screen fit,
		// announced state. One engine is enough — these assert this app's own CSS and DOM, not engine
		// behaviour (the cross-engine lane is the journey one above).
		{
			name: 'render',
			testDir: './tests/e2e',
			testMatch: laneMatch(RENDER_SPECS),
			use: { ...devices['Desktop Chrome'], viewport: FLOOR_VIEWPORT }
		},
		// ── bff lane (the server side of the app, chromium only) ──────
		// tests/e2e/lanes.ts BFF_SPECS: status codes, headers, cookies, redirects, SSR HTML, rate limits,
		// body caps, capability guards, proxy rules, request counts. The browser is only the HTTP client.
		{
			name: 'bff',
			testDir: './tests/e2e',
			testMatch: laneMatch(BFF_SPECS),
			use: { ...devices['Desktop Chrome'], viewport: FLOOR_VIEWPORT }
		},
		// ── a11y deep (axe-core on every route, chromium only) ───────
		// Separate project so `npx playwright test --project=a11y` runs
		// the WCAG 2.2 AA suite independently. Chromium only — axe is
		// rendering-engine-independent and re-running across browsers
		// adds runtime without adding signal.
		{
			name: 'a11y',
			testDir: './tests/a11y',
			use: { ...devices['Desktop Chrome'], viewport: FLOOR_VIEWPORT }
		},
		// ── visual (pixel-diff, chromium only) ────────────────────────
		// Same browser engine as `chromium` above, but the testDir is
		// `./tests/visual` so it's invokable independently via:
		//   `npx playwright test --project=visual`
		// Snapshots sit beside each spec in `<spec>.ts-snapshots/` (Playwright's default, keyed by
		// project and OS). Only the Linux set is committed: CI (visual-refresh.yml) writes it — see
		// `tests/visual/fixtures/stability.ts` for the canonical
		// stability primitives every visual test consumes.
		{
			name: 'visual',
			testDir: './tests/visual',
			// pixel baselines of glass blur and font rasterising: one browser at a time, as the baselines were recorded
			// (they are Linux CI-only, so a parallel run cannot be proven stable locally first)
			fullyParallel: false,
			workers: 1,
			use: {
				...devices['Desktop Chrome'],
				// Override the viewport set by devices so each spec can
				// pin per-test viewport via test.use({ viewport }). The
				// device default would otherwise leak into the first
				// snapshot before the per-test override applies.
				viewport: { width: 1280, height: 800 },
				// the `auto` mode shots emulate dark explicitly; everything else starts light
				colorScheme: 'light',
				// the freeze stylesheet is a page.route, and routes and service workers do not mix (Playwright docs): with the
				// app's worker in control, a routed request was now and then aborted before any response (`addStyleTag:
				// Event`). No shot depends on the worker; its behaviour is the e2e suite's (tests/visual/fixtures/stability.spec.ts)
				serviceWorkers: 'block',
				// the greeting, today's date and what is overdue read the browser's clock: pinned for good, so a baseline
				// recorded on one day matches the next
				fixedClock: 'frozen'
			}
		}
	]
});

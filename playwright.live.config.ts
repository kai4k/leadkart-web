import { defineConfig, devices } from '@playwright/test';
import { FLOOR_VIEWPORT } from './tests/e2e/helpers/screen-sizes.ts';

/**
 * Live suite: the real SvelteKit build against a REAL, RUNNING leadkart-go. No mock, no route interception.
 *
 * In CI it runs against the Go images of the contract commit (.github/workflows/_live.yml). It is not part of
 * `npm run test:e2e`. To run it on a machine where Go is up:
 *
 *   (in leadkart-go)   task docker:up:full            # API :8080, admin probes :9090
 *   (here)             npm run build                  # NODE_ENV=production
 *                      LK_LIVE_EMAIL=... LK_LIVE_PASSWORD=... npm run test:live
 *
 * Credentials come ONLY from the environment (the bootstrap Super Admin; `task docker:env` in the Go repo prints
 * the dev values). Nothing is defaulted here. Optional: LIVE_GO_API_URL (default http://localhost:8080) and
 * LIVE_GO_ADMIN_URL (default http://localhost:9090, where Go serves /health).
 *
 * The database is shared and real: one worker, and every record the suite creates is named
 * `live-<yyyymmddHHMMss>-<what>` and is only ever deactivated, never deleted.
 *
 * Each spec file signs in as its own person (tests/live/people.ts): global setup signs the Super Admin in at Go and
 * enrols one LeadKart staff member per spec file for the run (`live-<run>-staff-<file>@leadkart.local`, a random
 * password held in the environment, never in a file the suite writes or a log line), each holding one least-privilege
 * platform role (`live-staff-<profile>`, kept across runs: a held role is never deactivated). Global teardown
 * deactivates them; the next run's setup deactivates any an earlier run (two hours old or more) left active.
 *
 * A local run's trace (below) keeps every typed value and network body of a failed test. So a spec file's session is minted
 * outside Playwright (tests/live/mint.ts), never typed into a page: the Super Admin's password never reaches a trace.
 * The one file person's password a trace can hold is auth.live.spec.ts's staff person's (it tests the sign-in form
 * itself; per-run, deactivated at teardown). Delete `test-results/live` after reading it; never share it.
 * CI records no trace and uploads each failed test's page snapshot (`error-context.md`) alone (_live.yml).
 */
// No check of LK_LIVE_* here: this file is imported by tools that only list or type-check the suite (knip,
// `playwright test --list`). `global-setup.ts` reads the credentials and fails fast, with the message, before any test.
const PORT = 4175;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
	testDir: 'tests/live',
	globalSetup: './tests/live/global-setup.ts',
	globalTeardown: './tests/live/global-teardown.ts',
	timeout: 60_000,
	expect: { timeout: 10_000 },
	fullyParallel: false,
	forbidOnly: Boolean(process.env.CI),
	retries: 0,
	workers: 1,
	reporter: 'list',
	outputDir: 'test-results/live',
	use: {
		baseURL: BASE_URL,
		// Every wait ends well inside a test's 60 s. With no bound of its own a wait (a click, a URL change) runs into
		// the test or hook timeout, and Playwright answers that by closing the worker's browser: the failure then
		// spreads to every file after it ("browser.newContext: Target page, context or browser has been closed").
		actionTimeout: 15_000,
		navigationTimeout: 30_000,
		// No screencast in the trace: the screencast was the strongest trigger of the browser crash described at
		// `projects` below. It stays off beside full Chromium as a second guard; the DOM snapshots of every step and the
		// failure screenshot stay.
		trace: process.env.CI
			? 'off'
			: { mode: 'retain-on-failure', screenshots: false, snapshots: true },
		screenshot: 'only-on-failure'
	},
	// Full Chromium in its new headless mode, not chrome-headless-shell (Playwright's default headless Chromium). The
	// shell crashed on Windows (exit 0xC0000005) closing a hook's context and opening the next, with or without the
	// trace's screencast, and the next file then died in `browser.newContext`. Measured on the live hook pattern
	// against the built app and mock Go: shell 2 of 28 runs crashed (4 of 7 with the screencast), full Chromium 0 of 56
	// (28 of them with the screencast). `npx playwright install chromium` installs both.
	// At the screen-fit floor (1280 x 768, owner rule 2026-12-10) like the e2e suite, not the device's 1280 x 720 (the
	// short, scrolling view): the live suite proves the layout the e2e suite proves.
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'], channel: 'chromium', viewport: FLOOR_VIEWPORT }
		}
	],
	webServer: {
		command: 'node server.ts',
		port: PORT,
		// never reuse: a server left on this port may be an old build, or point at another Go or another secret
		reuseExistingServer: false,
		stdout: 'pipe',
		stderr: 'pipe',
		timeout: 60_000,
		env: {
			GO_API_URL: process.env.LIVE_GO_API_URL ?? 'http://localhost:8080',
			NODE_ENV: 'test',
			SCOPE_COOKIE_SECRET: 'live-only-scope-cookie-secret-0123456789abcdef',
			BODY_SIZE_LIMIT: '24M',
			ORIGIN: BASE_URL,
			PUBLIC_SITE_URL: BASE_URL,
			PORT: String(PORT),
			// The server runs as it does behind a proxy: the client address is the one `X-Forwarded-For` the test's
			// browser sends (one hop, tests/live/live-spec-actions.ts `ownClient`). Go rate-limits per address, and without this
			// every test shares the BFF's own address, one bucket (10/s, burst 60) the suite empties by itself.
			ADDRESS_HEADER: 'x-forwarded-for',
			XFF_DEPTH: '1'
		}
	}
});

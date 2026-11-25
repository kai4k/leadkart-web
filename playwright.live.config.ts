import { defineConfig, devices } from '@playwright/test';

/**
 * Live suite: the real SvelteKit build against a REAL, RUNNING leadkart-go. No mock, no route interception.
 *
 * NOT part of CI (CI has no Go stack) and not part of `npm run test:e2e`. Run it on a machine where Go is up:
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
 */
const required = (name: string): string => {
	const value = process.env[name];
	if (!value) {
		throw new Error(
			`${name} is not set. The live suite signs in as the bootstrap Super Admin: set LK_LIVE_EMAIL and LK_LIVE_PASSWORD ` +
				'(the dev values are what `task docker:env` prints in the leadkart-go repo).'
		);
	}
	return value;
};
required('LK_LIVE_EMAIL');
required('LK_LIVE_PASSWORD');

const PORT = 4175;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
	testDir: 'tests/live',
	globalSetup: './tests/live/global-setup.ts',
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
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure'
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: {
		command: 'node build/index.js',
		port: PORT,
		reuseExistingServer: !process.env.CI,
		stdout: 'pipe',
		stderr: 'pipe',
		timeout: 60_000,
		env: {
			GO_API_URL: process.env.LIVE_GO_API_URL ?? 'http://localhost:8080',
			NODE_ENV: 'test',
			SCOPE_COOKIE_SECRET: 'live-only-scope-cookie-secret-0123456789abcdef',
			ORIGIN: BASE_URL,
			PUBLIC_SITE_URL: BASE_URL,
			PORT: String(PORT)
		}
	}
});

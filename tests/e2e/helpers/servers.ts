/**
 * The base `test` of every browser suite (e2e, a11y, visual, perf): each Playwright worker gets its OWN mock Go API
 * and its OWN BFF (`server.ts` over the build, NODE_ENV=test, GO_API_URL at that mock), started when the worker starts and
 * killed when it ends, and `baseURL` points at that BFF. A test's fixtures and recorded calls therefore live in its
 * worker's mock alone, so the suite runs fully parallel (Playwright's pattern for a stateful backend: isolate it per
 * worker). The ports come from worker-ports.ts; the helpers that talk to the mock (mock.ts) read the same ones.
 *
 * helpers/test.ts adds the e2e suite's own checks on top; a11y, visual and the few e2e specs that opt out of those
 * import `test` from here. Nothing imports `test` from '@playwright/test' directly (a unit test holds that).
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test as base } from '@playwright/test';
import {
	BUILT_HANDLER,
	BUILT_SERVER,
	spawnNodeServer,
	stopServer,
	waitForFreePort,
	waitUntilUp,
	type ChildServer
} from './child-process.ts';
import { FAKE_NOW } from '../../support/fake/clock.ts';
import { E2E_SCOPE_COOKIE_SECRET } from './scope-fingerprint.ts';
import { appOrigin, mockOrigin, workerPorts } from './worker-ports.ts';

const MOCK_SERVER = fileURLToPath(new URL('../mock-server/server.mjs', import.meta.url));

export type WorkerServers = {
	mockOrigin: string;
	appOrigin: string;
	/** how often the BFF has turned its server-rendered first-screen reads off (`seed-breaker.ts`) since last asked */
	newFirstScreenOffs: () => number;
};

/** The BFF's line when its seed breaker opens (`src/lib/api/seed-breaker.ts`). */
const FIRST_SCREEN_OFF = /^\[first-screen\] .* are off\b/;

/** Counts the lines of a child server's output that match `line`, across chunk boundaries. */
function countLines(run: ChildServer, line: RegExp): () => number {
	let count = 0;
	let partial = '';
	const read = (d: Buffer) => {
		const lines = (partial + d.toString()).split('\n');
		partial = lines.pop() ?? '';
		count += lines.filter((l) => line.test(l.trim())).length;
	};
	run.child.stdout?.on('data', read);
	run.child.stderr?.on('data', read);
	return () => count;
}

/** The environment of the e2e BFF (the published e2e secret, NODE_ENV=test), for a server at `origin` talking to `goApi`. */
export function e2eServerEnv(origin: string, goApi: string): Record<string, string> {
	return {
		GO_API_URL: goApi,
		NODE_ENV: 'test',
		SCOPE_COOKIE_SECRET: E2E_SCOPE_COOKIE_SECRET,
		// as production: adapter-node lets the largest upload through (24 MiB); the BFF holds every other route to 1 MiB
		BODY_SIZE_LIMIT: '24M',
		ORIGIN: origin,
		PUBLIC_SITE_URL: origin
	};
}

/**
 * The browser's clock for a test:
 *   `running` (default) starts at `FAKE_NOW` and keeps ticking: the dates the fakes carry mean in the page what they
 *             mean in the data. The clock is Playwright's `install`, which also replaces `requestAnimationFrame`,
 *             `performance` and `Event.timeStamp` with timers, so a "wait two frames" is a timer, not a paint.
 *   `frozen`  `FAKE_NOW` fixed for good (the visual suite: a greeting, a date or an overdue badge must not change
 *             with the day a baseline is recorded).
 *   `off`     the browser's own clock and real frames. A spec about frames, animation, motion or hover timing opts
 *             out with `test.use({ fixedClock: 'off' })`, with its reason next to it.
 * The server's clock is always the real one: anything the BFF renders from its own time a spec pins itself.
 */
export type FixedClock = 'running' | 'frozen' | 'off';

/**
 * Firefox 159 (Playwright 1.65.2's build) kills a page's content process (SIGSEGV; the test sees "Page crashed") when
 * the page's own world reads an element's `ariaLabelledByElements` after Playwright's utility world has read it.
 * Playwright reads it to name an element (a `getByRole` with a name, `toHaveAccessibleName`, `ariaSnapshot`); axe 4.14
 * reads it in the page's world on every scan, so a scan after a named locator crashed every time (form-surfaces' and
 * operator-scope-reason's axe checks; a page script reading the property after a named locator crashes the same way,
 * with no axe). Neither tool alone does it, nor Chromium or WebKit. So in Firefox the page's world has no such
 * property, as in a browser without element reflection, and axe resolves the `aria-labelledby` attribute itself, the
 * only way the app links a label (it never sets the property). Playwright names elements as before.
 */
function withoutLabelledByReflection(): void {
	delete (Element.prototype as { ariaLabelledByElements?: unknown }).ariaLabelledByElements;
}

/** A line that arrives late (the server writes on a pipe) is counted by the next ask, never lost between two. */
function sinceLastAsked(count: () => number): () => number {
	let asked = 0;
	return () => {
		const before = asked;
		asked = count();
		return asked - before;
	};
}

export const test = base.extend<
	{ fixedClock: FixedClock; firstScreenStaysOn: void },
	{ workerServers: WorkerServers }
>({
	fixedClock: ['running', { option: true }],
	context: async ({ context, fixedClock, browserName }, use) => {
		if (browserName === 'firefox') await context.addInitScript(withoutLabelledByReflection);
		if (fixedClock !== 'off') {
			await context.clock.install({ time: FAKE_NOW });
			if (fixedClock === 'frozen') await context.clock.setFixedTime(FAKE_NOW);
		}
		await use(context);
	},
	workerServers: [
		// eslint-disable-next-line no-empty-pattern -- Playwright reads the fixture dependencies from the first parameter
		async ({}, use) => {
			if (!existsSync(BUILT_HANDLER))
				throw new Error(
					'build/handler.js is missing: run `npm run build` before the browser suites'
				);
			const ports = workerPorts();
			const origins = { mockOrigin: mockOrigin(), appOrigin: appOrigin() };
			await Promise.all([waitForFreePort(ports.mock), waitForFreePort(ports.app)]);
			const started: ChildServer[] = [];
			const servers = { ...origins, newFirstScreenOffs: () => 0 };
			try {
				const mock = spawnNodeServer(MOCK_SERVER, ports.mock, { MOCK_PORT: String(ports.mock) });
				started.push(mock);
				const app = spawnNodeServer(
					BUILT_SERVER,
					ports.app,
					e2eServerEnv(servers.appOrigin, servers.mockOrigin)
				);
				started.push(app);
				servers.newFirstScreenOffs = sinceLastAsked(countLines(app, FIRST_SCREEN_OFF));
				await Promise.all([
					waitUntilUp(mock, `${servers.mockOrigin}/_mock/calls`),
					waitUntilUp(app, `${servers.appOrigin}/signin`)
				]);
				await use(servers);
			} finally {
				await Promise.all(started.map(stopServer));
			}
		},
		{ scope: 'worker', auto: true, timeout: 60_000 }
	],
	/**
	 * The BFF's seed breaker (`seed-breaker.ts`) is per process, and every test of a worker shares its BFF: a test whose
	 * loads ran out of time three times in a row turns the server-rendered reads off for the next 30 s, so the next tests
	 * would render without them. That hidden dependency fails the test that caused it instead (final review M-12).
	 */
	firstScreenStaysOn: [
		async ({ workerServers }, use, testInfo) => {
			await use();
			if (workerServers.newFirstScreenOffs() > 0)
				throw new Error(
					`the BFF turned its server-rendered first-screen reads off during "${testInfo.title}" or just after an earlier test on this worker ([first-screen] … are off): ` +
						'its loads ran out of time three times in a row, and the next tests on this worker would render without them'
				);
		},
		{ auto: true }
	],
	baseURL: async ({ workerServers }, use) => {
		await use(workerServers.appOrigin);
	}
});

export { expect } from '@playwright/test';

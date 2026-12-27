/**
 * The e2e `test` every spec imports (instead of `@playwright/test`).
 *
 * Adds one automatic check: a call the BFF made to the mock Go API that no fixture answered
 * (the mock replies 404 `mock_not_registered`) FAILS the test that triggered it. Before, that was a
 * silent 404 the app could shrug off, so a spec could pass while the app asked Go for something the
 * test never described.
 *
 * A spec that deliberately leaves calls unanswered names each one, for the whole file or a describe block; any other
 * unanswered call still fails, and so does a name a test under it never called (name it only where it is made):
 *   test.use({ unanswered: ['GET /api/v1/orders/orders'] });   // say why next to it
 */
import type { Page } from '@playwright/test';
import { withFreshMock } from './isolation.ts';
import { endTraffic, expect, test as base } from './servers.ts';
import { listUnregisteredCalls } from './mock.ts';
import { currentFingerprint } from './scope-fingerprint.ts';

export async function assertNoUnregisteredCalls(
	testTitle?: string,
	unanswered: string[] = []
): Promise<void> {
	const calls = (await listUnregisteredCalls()).map((c) => `${c.method} ${c.path}`);
	expect(
		calls.filter((call) => !unanswered.includes(call)),
		`calls the mock Go API had no fixture for${testTitle ? ` while "${testTitle}" ran` : ''} (register one, or name it in test.use({ unanswered: [...] }) with a reason)`
	).toEqual([]);
	expect(
		unanswered.filter((call) => !calls.includes(call)),
		`names in test.use({ unanswered }) that were never called${testTitle ? ` while "${testTitle}" ran` : ''} (remove them, or narrow the block to the tests that call them)`
	).toEqual([]);
}

/**
 * The app's own calls carry the tenant-context fingerprint of their page (`x-lk-scope-context`, read
 * from the page data by the one API client) and the BFF refuses a call without it. Nothing here
 * patches the app's fetches: they are the thing under test. A spec that speaks to the proxy itself
 * calls `window.specFetch(...)` inside `page.evaluate` (declared below): a plain `fetch` that adds
 * the fingerprint THE PAGE SHOWS (what its own calls last carried) unless the spec set the header itself. `page.request` calls set
 * the header from `currentFingerprint(context)`.
 */
declare global {
	interface Window {
		specFetch: typeof fetch;
		__e2eContextFingerprint: () => Promise<string>;
	}
}

const SPEC_FETCH = () => {
	window.specFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
		const headers = new Headers(init?.headers);
		headers.set('x-e2e-spec-call', '1'); // so the harness does not mistake it for the page's own call
		if (!headers.has('x-lk-scope-context')) {
			headers.set('x-lk-scope-context', await window.__e2eContextFingerprint());
		}
		return window.fetch(input, { ...init, headers });
	};
};

/**
 * The suite's convention: nothing is clicked or filled before the app has hydrated (`html[data-hydrated="true"]`,
 * set by the root layout once the whole tree is mounted). A server-rendered control answers a click that nothing
 * handles yet, and a lost click shows up only as a later timeout (the `permission-requests` failures). So
 * `page.goto` of an HTML page of the app returns once the marker is there: a spec cannot forget. Opt out with
 * `test.use({ waitForHydration: false })` for a spec about the page BEFORE its JavaScript runs, or a goto with
 * `waitUntil: 'commit'`.
 */
function waitsForHydration(page: Page): void {
	const goto = page.goto.bind(page);
	page.goto = (async (url: string, options?: Parameters<Page['goto']>[1]) => {
		const response = await goto(url, options);
		if (
			response &&
			options?.waitUntil !== 'commit' &&
			(response.headers()['content-type'] ?? '').includes('text/html')
		)
			await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
		return response;
	}) as Page['goto'];
}

// Each worker has its own mock Go API and BFF (`base` from servers.ts), so the fixtures and call list a test
// resets and fills are its worker's alone: the suite runs fully parallel.
export const test = base.extend<{
	unanswered: string[];
	waitForHydration: boolean;
	hydrationAwareGoto: void;
	specFetch: void;
	noUnregisteredCalls: void;
	freshMock: void;
}>({
	unanswered: [[], { option: true }],
	waitForHydration: [true, { option: true }],
	hydrationAwareGoto: [
		async ({ context, waitForHydration }, use) => {
			if (waitForHydration) {
				context.pages().forEach(waitsForHydration);
				context.on('page', waitsForHydration);
			}
			await use();
		},
		{ auto: true }
	],
	specFetch: [
		async ({ context }, use) => {
			// What each page shows = the fingerprint its own (app) calls last carried (the app reads it from
			// its committed page data); at a document load or client-side navigation, the cookies' context then; failing both, the cookies' now.
			const shown = new WeakMap<Page, string>();
			context.on('request', (req) => {
				const fp = req.headers()['x-lk-scope-context'];
				if (!fp || req.headers()['x-e2e-spec-call'] || !req.url().includes('/api/')) return;
				try {
					shown.set(req.frame().page(), fp);
				} catch {
					// a request with no page (service worker, prefetch): nothing to remember
				}
			});
			// A document load or a client-side navigation shows the context its server data was rendered from:
			// the cookies' at that moment.
			const remember = (p: Page) => {
				void currentFingerprint(context).then((fp) => {
					// No session yet (the sign-in page) shows no context: keep what was known.
					if (fp !== 'invalid') shown.set(p, fp);
				});
			};
			const onLoad = (p: Page) => {
				p.on('load', () => remember(p));
				p.on('framenavigated', (frame) => {
					if (frame === p.mainFrame()) remember(p);
				});
			};
			context.pages().forEach(onLoad);
			context.on('page', onLoad);
			await context.exposeBinding(
				'__e2eContextFingerprint',
				({ page }) => (page && shown.get(page)) || currentFingerprint(context)
			);
			await context.addInitScript(SPEC_FETCH);
			await use();
		},
		{ auto: true }
	],
	// Every test starts and ends on an empty mock: no fixture (a 403 look, a role list) leaks into the next spec.
	// `noUnregisteredCalls` depends on it, so the check below still sees the test's own fixtures and calls
	// and the final reset runs after it.
	freshMock: [
		// eslint-disable-next-line no-empty-pattern -- Playwright reads the fixture dependencies from the first parameter
		async ({}, use) => {
			await withFreshMock(use);
		},
		{ auto: true }
	],
	// The test's traffic ends first (`endTraffic`: its browser contexts closed, the BFF quiet), then the mock's record of
	// it is judged, and only then does `freshMock` reset the mock for the next test. Suites without this check end
	// their traffic the same way (`firstScreenStaysOn` in servers.ts, set up before this and torn down after).
	noUnregisteredCalls: [
		async ({ unanswered, browser, workerServers, freshMock: _fresh }, use, testInfo) => {
			await use();
			await endTraffic(browser, workerServers);
			await assertNoUnregisteredCalls(testInfo.titlePath.join(' > '), unanswered);
		},
		{ auto: true }
	]
});

export { expect };
export type { BrowserContext, Page, Route } from '@playwright/test';

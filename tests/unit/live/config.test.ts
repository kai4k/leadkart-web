import { describe, expect, it, vi } from 'vitest';
import config from '../../../playwright.live.config.ts';
import { FLOOR_VIEWPORT } from '../../e2e/helpers/screen-sizes.ts';

/**
 * A browser that goes away takes the rest of the worker with it: the next file dies in `browser.newContext` ("Target
 * page, context or browser has been closed") and its tests never run. Two things took it: a wait with no bound of its
 * own running into a timeout (Playwright then closes the browser), and the trace's screencast (the browser crashes).
 * Every action and navigation is bounded well inside the test timeout, the trace has no screencast, and a failure
 * never gets a second try that could reuse a rotated session.
 */
describe('the live suite config', () => {
	const use = config.use ?? {};
	const testTimeout = config.timeout ?? 30_000;

	it('bounds actions and navigations below the test timeout', () => {
		expect(use.actionTimeout).toBeGreaterThan(0);
		expect(use.navigationTimeout).toBeGreaterThan(0);
		expect(use.actionTimeout!).toBeLessThan(testTimeout);
		expect(use.navigationTimeout!).toBeLessThan(testTimeout);
	});

	// chrome-headless-shell (Playwright 1.60, Windows) crashes with an access violation (exit 0xC0000005) when a hook's
	// context is closed and the next one is opened right after, most often while a trace screencasts it: the next file
	// died in `browser.newContext` with no timeout. A trace without screencast keeps the DOM snapshots of every step
	// (what the viewer shows) and the failure screenshot.
	// a local run keeps a trace of a failed test; CI records none (it uploads the page snapshot alone, _live.yml)
	it.each([
		['', { mode: 'retain-on-failure', screenshots: false, snapshots: true }],
		['true', 'off']
	])('never screencasts a trace (CI=%j)', async (ci, trace) => {
		vi.stubEnv('CI', ci);
		vi.resetModules();
		const fresh = (await import('../../../playwright.live.config.ts')).default;
		expect(fresh.use?.trace).toEqual(trace);
		expect(fresh.use?.screenshot).toBe('only-on-failure');
		vi.unstubAllEnvs();
	});

	// The screencast was the strongest trigger, not the only one: live still crashed without it. Full Chromium (new
	// headless, `channel: 'chromium'`) never crashed on the same pattern, screencast included (0 of 56 runs against 4 of
	// 7 for the shell with it, 2 of 28 without).
	it('runs full Chromium, never chrome-headless-shell', () => {
		expect(config.projects).toHaveLength(1);
		expect(config.projects![0]!.use?.channel).toBe('chromium');
	});

	it('runs one worker, without retries', () => {
		expect(config.workers).toBe(1);
		expect(config.retries).toBe(0);
	});

	// the e2e suite's viewport (owner rule, 2026-12-10): the live suite proves the layout the e2e suite proves
	it('runs at the screen-fit floor, 1280 x 768, not the device default below it', () => {
		expect(config.projects?.map((p) => p.use?.viewport)).toEqual([FLOOR_VIEWPORT]);
	});
});

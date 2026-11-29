import { describe, expect, it } from 'vitest';
import config from '../../../playwright.live.config.ts';

/**
 * A wait with no bound of its own runs into the test or hook timeout, and Playwright answers a timeout by closing the
 * worker's browser: the next file then dies in `browser.newContext` ("Target page, context or browser has been
 * closed") and its tests never run. Every action and navigation is bounded well inside the test timeout, and a
 * failure never gets a second try that could reuse a rotated session.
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

	it('runs one worker, without retries', () => {
		expect(config.workers).toBe(1);
		expect(config.retries).toBe(0);
	});
});

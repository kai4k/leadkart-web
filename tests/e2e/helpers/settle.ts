import type { Page } from '@playwright/test';

/**
 * Every finite animation has ended (a popover or a sheet fading in, a card rising): what a test reads as painted, and
 * what a fixed pause only guessed at. A loop (a world scene's drift) never ends and is not waited for.
 */
export async function animationsEnded(page: Page): Promise<void> {
	await page.waitForFunction(() =>
		document
			.getAnimations()
			.every(
				(a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity
			)
	);
}

/**
 * Bring a page to the state a person reads before an axe scan looks at it.
 *
 * The pages are interactive only once hydrated: a scan that starts at the load event can see a page whose
 * client-side state (the Home's greeting, a countdown) has not run yet. And axe reads colours
 * as painted: a card still fading in is measured half transparent. So: wait for hydration, then settle
 * every finite animation (reduced motion removes them) before the scan.
 */
export async function settleForScan(page: Page): Promise<void> {
	await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await animationsEnded(page);
}

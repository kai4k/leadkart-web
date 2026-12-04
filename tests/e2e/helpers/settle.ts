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
 * A scroller has stopped moving (a focus brings its control into view, smoothly where the page asks for it): its
 * scroll position is the same across three frames in a row. The shell's screen unless another is named.
 */
export async function scrollSettled(page: Page, scroller = '[data-shell="screen"]'): Promise<void> {
	await page.waitForFunction(
		(selector) =>
			new Promise<boolean>((done) => {
				const sc = document.querySelector(selector);
				const at = () => `${sc?.scrollTop},${sc?.scrollLeft}`;
				const first = at();
				requestAnimationFrame(() =>
					requestAnimationFrame(() => requestAnimationFrame(() => done(at() === first)))
				);
			}),
		scroller
	);
}

/**
 * The pointer rests at (x, y), off the dock: no part of the dock is hovered any more (a hovered pebble lifts), and the
 * transitions leaving the hover set off have ended.
 */
export async function pointerOffDock(page: Page, x: number, y: number): Promise<void> {
	await page.mouse.move(x, y);
	await page.waitForFunction(() => !document.querySelector('[data-shell="dock"] :hover'));
	await animationsEnded(page);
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

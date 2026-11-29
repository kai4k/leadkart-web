import { expect, type Page } from '@playwright/test';

/**
 * Under `prefers-reduced-motion: reduce` nothing on the page moves: no animation is running, scheduled or held, anywhere.
 * (base.css caps every animation and transition at 0.01 ms, one iteration, so after the browser has painted two frames
 * the document's timeline is empty.)
 *
 * The two frames must be real ones: a spec that calls this opts out of the fixed browser clock
 * (`test.use({ fixedClock: 'off' })`, helpers/servers.ts), whose fake `requestAnimationFrame` is a timer, not a paint.
 */
export async function expectNoMotion(page: Page): Promise<void> {
	await page.evaluate(
		() =>
			new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
	);
	const running = await page.evaluate(() =>
		document
			.getAnimations()
			.map((a) =>
				a instanceof CSSAnimation
					? a.animationName
					: a instanceof CSSTransition
						? a.transitionProperty
						: a.id || 'script'
			)
	);
	expect(running, 'animations left on the page under reduced motion').toEqual([]);
}

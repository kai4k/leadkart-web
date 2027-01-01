import { expect, type BrowserContext, type Page, type Request } from '@playwright/test';

/** The fetches of a context that have not been answered yet (`trackRequests`). */
const unanswered = new WeakMap<BrowserContext, Set<Request>>();

/** Watch a context from before its first request, so `requestsAnswered` knows what is still open (helpers/test.ts). */
export function trackRequests(context: BrowserContext): void {
	const open = new Set<Request>();
	unanswered.set(context, open);
	context.on('request', (r) => {
		if (r.resourceType() === 'fetch' || r.resourceType() === 'xhr') open.add(r);
	});
	context.on('requestfinished', (r) => open.delete(r));
	context.on('requestfailed', (r) => open.delete(r));
}

/** Two frames painted: what a change just made has rendered. */
export async function framesPainted(page: Page): Promise<void> {
	await page.evaluate(
		() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
	);
}

/** Every fetch the page made has been answered, and two painted frames later it has made no further one. */
export async function requestsAnswered(page: Page): Promise<void> {
	const open = unanswered.get(page.context());
	if (!open)
		throw new Error(
			'requestsAnswered: the context is not tracked (use helpers/servers or helpers/test)'
		);
	do {
		await expect.poll(() => [...open].map((r) => r.url())).toEqual([]);
		await framesPainted(page);
	} while (open.size > 0);
}

/**
 * The page is loaded (its images and stylesheets) and hydrated, its fonts are in and every fetch it made has been
 * answered: what its first screen shows has landed.
 */
export async function pageSettled(page: Page): Promise<void> {
	await page.waitForLoadState('load');
	await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
	await requestsAnswered(page);
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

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
 *
 * One promise that watches frame by frame until then (the test's timeout bounds it). Not `waitForFunction`: it takes
 * the promise a predicate returns as truthy at once and never polls again, so a "same three frames later?" asked
 * there was asked once and its `false` ignored (a smooth scroll still closing its last pixel passed as settled).
 */
export async function scrollSettled(page: Page, scroller = '[data-shell="screen"]'): Promise<void> {
	await page.evaluate(
		(selector) =>
			new Promise<void>((done) => {
				const sc = document.querySelector(selector);
				const at = () => `${sc?.scrollTop},${sc?.scrollLeft}`;
				let last = at();
				let still = 0;
				const frame = () => {
					const now = at();
					still = now === last ? still + 1 : 0;
					last = now;
					if (still >= 3) done();
					else requestAnimationFrame(frame);
				};
				requestAnimationFrame(frame);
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
 * as painted: a card still fading in is measured half transparent. So: wait for hydration and for every
 * fetch to be answered, then settle every finite animation (reduced motion removes them) before the scan.
 */
export async function settleForScan(page: Page): Promise<void> {
	await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await requestsAnswered(page);
	await animationsEnded(page);
}

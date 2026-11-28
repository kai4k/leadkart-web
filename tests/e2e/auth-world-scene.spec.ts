import { expect, test, type Page } from './helpers/test';
import { resetMock } from './helpers/mock';
import { FIT_SCREENS } from './helpers/screens';

/**
 * The sign-in panel's world scene (owner ruling 2026-11-28): a small living LeadKart world. Its places are named in
 * words a person can read (12 px or more at every fit size, each inside its tag, no two tags on top of each other;
 * that no tag lies over a building is proved in scene units by tests/unit/components/auth-scene.test.ts);
 * its vans and the rep's bike move by transform alone; under reduced motion nothing moves at all; while the page is
 * hidden the motion is paused. The scene is decoration (`aria-hidden`): the panel's text keeps the meaning.
 */

const SCENE = 'aside svg[data-auth-art]';
const PLACES = ['Plant', 'Godown & packing', 'Dispatch', 'Distributor', 'Chemist'];
const RIDER = 'Field rep';

async function open(page: Page, reducedMotion: 'reduce' | 'no-preference') {
	await page.emulateMedia({ reducedMotion });
	await page.goto('/signin');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await expect(page.locator(SCENE)).toBeVisible();
}

/** The scene's running or paused CSS animations, with the properties their keyframes animate. */
function sceneAnimations(page: Page) {
	return page.evaluate((scene) => {
		const svg = document.querySelector(scene)!;
		return document
			.getAnimations()
			.filter((a) => svg.contains((a.effect as KeyframeEffect).target))
			.map((a) => ({
				state: a.playState,
				props: [
					...new Set(
						(a.effect as KeyframeEffect)
							.getKeyframes()
							.flatMap((k) => Object.keys(k))
							.filter((p) => !['offset', 'computedOffset', 'easing', 'composite'].includes(p))
					)
				]
			}));
	}, SCENE);
}

test.beforeEach(async () => {
	await resetMock();
});

test('names its places in words, and stays decoration', async ({ page }) => {
	await page.setViewportSize({ width: 1920, height: 945 });
	await open(page, 'no-preference');
	const scene = page.locator(SCENE);
	await expect(scene).toHaveAttribute('aria-hidden', 'true');
	const words = await scene.locator('text').allTextContents();
	expect([...words].sort()).toEqual([...PLACES, RIDER].sort());
});

test('the vans and the bike move, and only by transform', async ({ page }) => {
	await page.setViewportSize({ width: 1920, height: 945 });
	await open(page, 'no-preference');
	const animations = await sceneAnimations(page);
	expect(animations.length, 'the vehicles are moving').toBeGreaterThan(0);
	for (const a of animations) {
		expect(a.state).toBe('running');
		expect(a.props).toEqual(['transform']);
	}
});

test('reduced motion: no animation at all (the vehicles stand at their places)', async ({
	page
}) => {
	await page.setViewportSize({ width: 1920, height: 945 });
	await open(page, 'reduce');
	// two frames: an idle engine finishes any 0.01 ms leftover before the count; a real animation outlives them
	await page.evaluate(
		() =>
			new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
	);
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
	// and the vehicles are still drawn, parked
	await expect(page.locator(`${SCENE} .world-vehicle`).first()).toBeVisible();
});

test('a hidden page pauses the motion, and it runs again when the page is back', async ({
	page
}) => {
	await page.setViewportSize({ width: 1920, height: 945 });
	await open(page, 'no-preference');
	const setHidden = (hidden: boolean) =>
		page.evaluate((h) => {
			Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
			document.dispatchEvent(new Event('visibilitychange'));
		}, hidden);

	await setHidden(true);
	await expect(page.locator(SCENE)).toHaveAttribute('data-world-paused', '');
	await expect
		.poll(async () => (await sceneAnimations(page)).every((a) => a.state === 'paused'))
		.toBe(true);

	await setHidden(false);
	await expect(page.locator(SCENE)).not.toHaveAttribute('data-world-paused');
	await expect
		.poll(async () => (await sceneAnimations(page)).every((a) => a.state === 'running'))
		.toBe(true);
});

for (const screen of FIT_SCREENS) {
	test(`${screen.name}: every word is 12 px or more, inside its tag, and no two place tags overlap`, async ({
		page
	}) => {
		await page.setViewportSize({ width: screen.width, height: screen.height });
		await open(page, 'reduce');
		const m = await page.evaluate((scene) => {
			const labels = [...document.querySelectorAll(`${scene} .world-label`)];
			return labels.map((g) => {
				const text = g.querySelector('text')!;
				const tag = g.querySelector('rect')!.getBoundingClientRect();
				const words = text.getBoundingClientRect();
				return {
					word: text.textContent,
					px: parseFloat(getComputedStyle(text).fontSize) * text.getScreenCTM()!.a,
					inside: words.left >= tag.left && words.right <= tag.right && words.top >= tag.top - 1,
					riding: Boolean(g.closest('.world-vehicle')),
					tag: { left: tag.left, right: tag.right, top: tag.top, bottom: tag.bottom }
				};
			});
		}, SCENE);
		expect(m.length).toBe(PLACES.length + 1);
		for (const l of m) {
			expect(l.px, `${l.word} on screen`).toBeGreaterThanOrEqual(12);
			expect(l.inside, `${l.word} fits its tag`).toBe(true);
		}
		const places = m.filter((l) => !l.riding);
		for (const [i, p] of places.entries()) {
			for (const q of places.slice(i + 1)) {
				const apart =
					p.tag.right <= q.tag.left ||
					q.tag.right <= p.tag.left ||
					p.tag.bottom <= q.tag.top ||
					q.tag.bottom <= p.tag.top;
				expect(apart, `${p.word} and ${q.word} tags`).toBe(true);
			}
		}
	});
}

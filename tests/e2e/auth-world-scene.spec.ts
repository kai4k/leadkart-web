import { expect, test, type Page } from './helpers/test';
import { expectNoMotion } from './helpers/motion';
import { FIT_SCREENS, SHORT_SCREENS } from './helpers/screens';
import { useWidestFace } from './helpers/fonts';

// The reduced-motion count waits for two painted frames; the fixed clock's `requestAnimationFrame` is a timer, so this file runs on real frames.
test.use({ fixedClock: 'off' });

/**
 * The sign-in panel's world scene (owner ruling 2026-11-28): a small living LeadKart world. Its places are named in
 * words a person can read: HTML tags at a fixed text size (final review FA-I2), so at every screen from 1024 x 768
 * up each name is 12 px or more, inside the art's box and clear of every other name (that no tag lies over a
 * building, at the smallest scale that shows names, is proved in scene units by
 * tests/unit/components/auth-scene.test.ts); its vans and the rep's bike move by transform alone; under reduced
 * motion nothing moves at all; while the page is hidden the motion is paused. The scene is decoration
 * (`aria-hidden`): the panel's text keeps the meaning.
 */

const SCENE = 'aside svg[data-auth-art]';
const NAMES = 'aside [data-world-name]';
const PLACES = ['Plant', 'Godown & packing', 'Dispatch', 'Distributor', 'Chemist'];
const RIDER = 'Field rep';

async function open(page: Page, reducedMotion: 'reduce' | 'no-preference') {
	await page.emulateMedia({ reducedMotion });
	await page.goto('/signin');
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

test('names its places in words, and stays decoration', async ({ page }) => {
	await page.setViewportSize({ width: 1920, height: 945 });
	await open(page, 'no-preference');
	const scene = page.locator(SCENE);
	await expect(scene).toHaveAttribute('aria-hidden', 'true');
	const words = await page.locator(NAMES).allTextContents();
	expect([...words].sort()).toEqual([...PLACES, RIDER].sort());
	// the names are HTML beside the drawing: they are decoration with it, not loose words a screen reader reads (RR-M2)
	const hidden = await page
		.locator(NAMES)
		.evaluateAll((tags) => tags.map((t) => t.closest('[aria-hidden="true"]') !== null));
	expect(hidden).toEqual(words.map(() => true));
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
	await expectNoMotion(page);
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
		.poll(async () => {
			const all = await sceneAnimations(page);
			return all.length > 0 && all.every((a) => a.state === 'paused');
		})
		.toBe(true);

	await setHidden(false);
	await expect(page.locator(SCENE)).not.toHaveAttribute('data-world-paused');
	await expect
		.poll(async () => {
			const all = await sceneAnimations(page);
			return all.length > 0 && all.every((a) => a.state === 'running');
		})
		.toBe(true);
});

/** The fit screens and the short ones, plus the small panels the names must still hold at: 1024 x 768 and 1366 x 768
 * at 125 % (1093 x 525). */
const NAME_SCREENS = [
	...FIT_SCREENS,
	...SHORT_SCREENS,
	{ name: '1024x768', width: 1024, height: 768 },
	{ name: '1093x525', width: 1093, height: 525 }
];

// in the system face, and in Arial's metrics, the widest face the CI image has (its headline wraps more and leaves
// the drawing less room: at 1093 x 525 a 22ch headline took five lines and the names were left out, 2026-12-04)
for (const screen of NAME_SCREENS)
	for (const face of ['system', 'widest'] as const) {
		test(`${screen.name}${face === 'widest' ? ", Arial's metrics" : ''}: every name is 12 px or more, inside the art's box, and no two names overlap`, async ({
			page
		}) => {
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page, 'reduce');
			if (face === 'widest') {
				await useWidestFace(page);
				await expect(page.locator('aside p').first()).toHaveCSS('font-family', /^Arial/);
			}
			const m = await page.evaluate((scene) => {
				const art = document.querySelector(scene)!.closest('.stage')!.getBoundingClientRect();
				return [...document.querySelectorAll('aside [data-world-name]')].map((el) => {
					const r = el.getBoundingClientRect();
					const range = document.createRange();
					range.selectNodeContents(el);
					const w = range.getBoundingClientRect();
					return {
						word: el.textContent,
						// the words lie inside their tag on every edge, the bottom too
						wordsInTag:
							w.left >= r.left - 1 &&
							w.right <= r.right + 1 &&
							w.top >= r.top - 1 &&
							w.bottom <= r.bottom + 1,
						px: parseFloat(getComputedStyle(el).fontSize),
						shown: r.width > 0,
						inside:
							r.left >= art.left - 0.5 &&
							r.right <= art.right + 0.5 &&
							r.top >= art.top - 0.5 &&
							r.bottom <= art.bottom + 0.5,
						rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
					};
				});
			}, SCENE);
			expect(m.length).toBe(PLACES.length + 1);
			for (const l of m) {
				expect(l.shown, `${l.word} is shown`).toBe(true);
				expect(l.wordsInTag, `${l.word} lies inside its tag`).toBe(true);
				expect(l.px, `${l.word} on screen`).toBeGreaterThanOrEqual(12);
				expect(l.inside, `${l.word} is inside the art box`).toBe(true);
			}
			for (const [i, p] of m.entries()) {
				for (const q of m.slice(i + 1)) {
					const apart =
						p.rect.right <= q.rect.left ||
						q.rect.right <= p.rect.left ||
						p.rect.bottom <= q.rect.top ||
						q.rect.bottom <= p.rect.top;
					expect(apart, `${p.word} and ${q.word}`).toBe(true);
				}
			}
		});
	}

test("the rep's name rides with the bike: the same offset to it while the bike drives", async ({
	page
}) => {
	await page.setViewportSize({ width: 1920, height: 945 });
	await open(page, 'no-preference');
	const gap = () =>
		page.evaluate((scene) => {
			const bike = document.querySelectorAll(`${scene} .world-vehicle`)[3]!.getBoundingClientRect();
			const name = [...document.querySelectorAll('aside [data-world-name]')]
				.find((el) => el.textContent === 'Field rep')!
				.getBoundingClientRect();
			return {
				bikeX: bike.left,
				x: name.left + name.width / 2 - (bike.left + bike.width / 2),
				y: name.bottom - bike.top
			};
		}, SCENE);
	const first = await gap();
	// the bike has driven (it stands at its stop at the start): until it has, not for a guessed while (a fixed 4 s saw it
	// move 3 px in Firefox under load, heavy run 2026-12-12)
	await expect
		.poll(async () => Math.abs((await gap()).bikeX - first.bikeX), { timeout: 15_000 })
		.toBeGreaterThan(5);
	const later = await gap();
	// and the name is where it was to the bike
	expect(Math.abs(later.x - first.x)).toBeLessThan(3);
	expect(Math.abs(later.y - first.y)).toBeLessThan(3);
});

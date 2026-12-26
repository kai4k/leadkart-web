import type { Locator } from '@playwright/test';
import type { ButtonVariant } from '../../src/lib/components/ui/button';
import { expect, test, type Page } from './helpers/test';

/**
 * The hover lift (a clay Button, an `interactive` surface) moves the element up by `--lift`. The element's hit area moves
 * with it, so a pointer resting in the strip the lift leaves behind is over the element while it is down and off it once
 * it is up: without a bridge the hover flips every frame and the element shakes in place (a confirm button in a dialog
 * opened under the pointer: Playwright read it as "not stable" until the test timed out, purchase.spec.ts under load).
 * The lifted element keeps the strip it left (`lift-bridge` in utilities.css): hovered, it rises once and holds still.
 *
 * On the catalogue (`/styleguide`): every lifting Button variant and the interactive Card, as they ship.
 */

// real frames: the fixed clock's requestAnimationFrame is a timer, not a paint
test.use({ fixedClock: 'off' });

/** The element's box on six painted frames in a row, rounded to 1/100 px. */
const framesOf = (el: Locator) =>
	el.evaluate(async (node) => {
		const boxes: string[] = [];
		for (let i = 0; i < 6; i++) {
			const r = node.getBoundingClientRect();
			boxes.push(
				`${r.x.toFixed(2)},${r.y.toFixed(2)},${r.width.toFixed(2)},${r.height.toFixed(2)}`
			);
			await new Promise((done) => requestAnimationFrame(done));
		}
		return boxes;
	});

/** Rest the pointer half a pixel above the element's bottom edge: inside the strip its lift vacates. */
async function restOnLowerEdge(page: Page, el: Locator): Promise<number> {
	await page.mouse.move(0, 0);
	await expect(el).toBeVisible();
	const box = (await el.boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height - 0.5);
	return box.y;
}

/** Hovered, it has risen and holds still: the same box on consecutive frames, above where it stood. */
async function expectRisenAndStill(el: Locator, restingY: number): Promise<void> {
	await expect
		.poll(async () => {
			const boxes = await framesOf(el);
			return new Set(boxes).size === 1 && Number(boxes[0]!.split(',')[1]) < restingY;
		})
		.toBe(true);
	expect(await el.evaluate((node) => node.matches(':hover'))).toBe(true);
}

/** Which variants are lifting materials: a new Button variant does not compile until it says. */
const RISES: Record<ButtonVariant, boolean> = {
	primary: true,
	tonal: true,
	secondary: true,
	destructive: true,
	ghost: false,
	link: false
};

test.describe('hover lift', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/styleguide');
	});

	for (const [variant] of Object.entries(RISES).filter(([, rises]) => rises)) {
		test(`a ${variant} Button under a pointer resting at its lower edge rises once and holds still`, async ({
			page
		}) => {
			const button = page.getByRole('button', { name: `${variant} md default`, exact: true });
			await button.scrollIntoViewIfNeeded();
			const restingY = await restOnLowerEdge(page, button);
			await expectRisenAndStill(button, restingY);
		});
	}

	test('an interactive Card under a pointer resting at its lower edge rises once and holds still', async ({
		page
	}) => {
		const card = page.locator('[data-slot="card"]', {
			has: page.getByText('Spring lift on hover', { exact: false })
		});
		await card.scrollIntoViewIfNeeded();
		const restingY = await restOnLowerEdge(page, card);
		await expectRisenAndStill(card, restingY);
	});
});

import { expect, test } from './helpers/test';
import { expectScreenReachable } from './helpers/screens';

/**
 * The reachability helper itself (review I-1): a control taller than a box that SCROLLS is in reach when it fills
 * that box, but one cut by a box that only clips (overflow hidden or clip) can never be reached, so it must fail.
 */
// marked hydrated like an app page: the helper waits for that before it measures
const screenWith = (box: string) => `
	<html data-hydrated="true">
	<div data-shell="screen" style="block-size: 300px; overflow: auto">
		<p id="content">Content</p>
		<div style="block-size: 40px; overflow: ${box}">
			<button style="block-size: 200px; inline-size: 100px">Tall</button>
		</div>
	</div>
	</html>`;

test.describe('expectScreenReachable', () => {
	test('a control taller than a scrolling box is reachable when it fills that box', async ({
		page
	}) => {
		await page.setContent(screenWith('auto'));
		await expectScreenReachable(page, page.locator('#content'));
	});

	for (const box of ['hidden', 'clip'])
		test(`a control cut by an overflow ${box} box fails: its hidden part is never reachable`, async ({
			page
		}) => {
			await page.setContent(screenWith(box));
			await expect(expectScreenReachable(page, page.locator('#content'))).rejects.toThrow(
				/the last control is in sight/
			);
		});
});

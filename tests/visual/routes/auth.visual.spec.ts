import { test } from '../../e2e/helpers/servers';
import { expectShots, stabilise } from '../fixtures/stability';
import { VIEWPORTS } from '../fixtures/viewports';

/**
 * Visual regression — auth surface (unauthenticated).
 *
 * Covers the one public route the unauthenticated visitor can reach: /signin (accounts are admin-managed, so there
 * are no email-link pages). No backend mocking needed: the route renders the form shell without server-side data.
 *
 * Each viewport snapshots `fullPage: true` so footer / mobile-stacked
 * layouts are verified end-to-end.
 */

for (const vp of VIEWPORTS) {
	test.describe(`@visual auth — ${vp.name}`, () => {
		test.use({ viewport: { width: vp.width, height: vp.height } });

		test('signin', async ({ page }) => {
			await page.goto('/signin');
			await stabilise(page);
			await expectShots(page, `signin`, vp.name);
		});
	});
}

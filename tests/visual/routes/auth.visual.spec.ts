import { test } from '../../e2e/helpers/servers';
import { expectShots, stabilise } from '../fixtures/stability';
import { VIEWPORTS } from '../fixtures/viewports';

/**
 * Visual regression — auth surface (unauthenticated).
 *
 * Covers every public route the unauthenticated visitor can reach:
 *   - /signin
 *   - /verify-email (with mock token in query)
 *
 * No backend mocking needed — these routes render the form shells
 * without server-side data. `/verify-email` accepts any token at
 * render-time; the API call only fires on submit.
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

		test('verify-email — with token', async ({ page }) => {
			await page.goto('/verify-email?token=mock-verify-token');
			await stabilise(page);
			await expectShots(page, `verify-email-with-token`, vp.name);
		});
	});
}

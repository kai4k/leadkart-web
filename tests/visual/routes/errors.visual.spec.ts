import { expect, test } from '../../e2e/helpers/servers';
import { signInForVisual } from '../fixtures/auth';
import { expectShots, stabilise } from '../fixtures/stability';
import { VIEWPORTS } from '../fixtures/viewports';

/**
 * Visual regression — error surfaces.
 *
 * Each route group ships its own +error.svelte (CLAUDE.md rule 8 + arch
 * test #11). This spec snapshots the three reachable error pages:
 *   - root +error.svelte                 — only an error thrown above the groups
 *   - (auth)/+error.svelte                — only reachable via dev hooks
 *   - (app)/+error.svelte                 — an unknown path, signed in (`(app)/[...missing]`)
 *
 * The (app) variant is covered; the other two get snapshots once we can force
 * an error from a known starting point.
 */

for (const vp of VIEWPORTS) {
	test.describe(`@visual errors — ${vp.name}`, () => {
		test.use({ viewport: { width: vp.width, height: vp.height } });

		test('404 — unknown route', async ({ page }) => {
			// An unknown path belongs to `(app)/[...missing]`: signed out it goes to /signin like every (app) path, signed
			// in it answers 404 and `(app)/+error.svelte` renders the not-found page inside the shell.
			await signInForVisual(page, { tier: 'tenant-admin' });
			const response = await page.goto('/this-route-does-not-exist');
			expect(response?.status()).toBe(404);
			await stabilise(page);
			await expectShots(page, `404`, vp.name);
		});
	});
}

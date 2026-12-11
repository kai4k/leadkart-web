import { expect, test } from './helpers/test';
import { registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';

/**
 * A lazy page whose chunk fails to arrive, in a real browser (final review fix m-4): the unit tests prove `LazyPage`'s
 * retry against mocked modules, which re-run after a throw; a browser may instead keep a failed `import()` of the same
 * URL. Here the suppliers import page's own chunk (the dynamic entry that exports `WorkbookImport`) is cut once; the
 * page says so in place, and Try again brings the page without a reload.
 */

const LAZY_ENTRY = /export\s*\{[^}]*\bWorkbookImport\b[^}]*\}/;

test('an import page whose chunk failed once opens on Try again', async ({ page }) => {
	await signInAsTier(page, {
		tier: 'tenant-admin',
		permissions: ['tenant.admin', 'purchase.suppliers.read', 'purchase.suppliers.import']
	});
	await registerMocks([
		{ method: 'GET', path: '/api/v1/imports', status: 200, body: { imports: [], has_more: false } }
	]);

	let cut = 0;
	await page.route('**/_app/immutable/**/*.js', async (route) => {
		const response = await route.fetch();
		if (cut === 0 && LAZY_ENTRY.test(await response.text())) {
			cut++;
			await route.abort('internetdisconnected');
			return;
		}
		await route.fulfill({ response });
	});

	await page.goto('/purchase/import/suppliers');
	const failure = page.getByRole('alert').filter({ hasText: "Couldn't load the import" });
	await expect(failure).toBeVisible();
	expect(cut).toBe(1);
	await expect(page.getByRole('heading', { level: 1, name: 'Import suppliers' })).toHaveCount(0);

	await failure.getByRole('button', { name: 'Try again' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Import suppliers' })).toBeVisible();
	await expect(failure).toHaveCount(0);
});

import {
	cleanup,
	expect,
	expectClean,
	liveApi,
	liveName,
	signedInAsOwnPerson,
	test
} from './live-spec-actions.ts';
import { restoreTenantProfile } from './restore.ts';
import { hydrated } from './flows.ts';

/**
 * C5-1 against the real Go (RW4-M9): two admins save the same company section from the version they opened. Go
 * refuses the second save (409 `tenant_version_conflict` with `current_version`); the form shows the first admin's
 * field, keeps the second admin's edit, and the second save writes both: nothing the first admin saved is reverted.
 * The two tabs are the own company of the file's person (LeadKart's platform company; a staff member who may read and
 * save it and nothing else, people.ts): one session, two pages, two admins as far as the version goes.
 * The section is restored at the end through the API (restore.ts), not the pages: a test that failed on a rate limit
 * would fail its own cleanup on the same pages and leave the company with a `live-*` name.
 */
signedInAsOwnPerson(import.meta.filename);

const PROFILE = '/settings/tenant/profile';

test('two saves from the same version: the second is refused, merged, and saved without reverting the first', async ({
	page,
	diag
}) => {
	const legal = () => page.getByLabel(/legal name/i);
	const display = () => page.getByLabel(/display name/i);
	await page.goto(PROFILE);
	await hydrated(page);
	const original = { legal: await legal().inputValue(), display: await display().inputValue() };
	// the context fingerprint the healthy page shows: the BFF refuses a call that does not carry it
	const fingerprint = await page.locator('input[name="scope_context"]').first().inputValue();

	// the second admin opens the same section, at the same version
	const other = await page.context().newPage();
	await other.goto(PROFILE);
	await hydrated(other);

	const theirLegal = liveName('legal');
	const myDisplay = liveName('display');
	try {
		// admin A saves a new legal name
		await legal().fill(theirLegal);
		await page.getByRole('button', { name: 'Save changes' }).click();
		await expect(page.getByText('Profile saved.')).toBeVisible();

		// admin B, still at the old version, changes only the display name
		await other.getByLabel(/display name/i).fill(myDisplay);
		await other.getByRole('button', { name: 'Save changes' }).click();
		await expect(other.getByText(/Someone else saved these company settings/i)).toBeVisible();
		await expect(other.getByLabel(/legal name/i)).toHaveValue(theirLegal);
		await expect(other.getByLabel(/display name/i)).toHaveValue(myDisplay);

		// the second save is against the company as re-read
		await other.getByRole('button', { name: 'Save changes' }).click();
		await expect(other.getByText('Profile saved.')).toBeVisible();

		// what Go kept: both changes, A's legal name not reverted
		await page.reload();
		await hydrated(page);
		await expect(legal()).toHaveValue(theirLegal);
		await expect(display()).toHaveValue(myDisplay);
		expectClean(diag);
	} finally {
		await cleanup("the platform company's profile", () =>
			restoreTenantProfile(liveApi(page, fingerprint), {
				legal_name: original.legal,
				display_name: original.display
			})
		);
		await other.close();
	}
});

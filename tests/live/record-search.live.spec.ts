import { answered, asRecord, retryOptions } from './api.ts';
import { expect, liveApi, liveName, signedInAsOwnPerson, test } from './live-spec-actions.ts';
import { endImpersonation, impersonate, scopeFingerprint } from './flows.ts';

/**
 * Cmd+K record search against the real Go: a lead the file makes is found by its name in the palette and opens. Records
 * are never deleted: the lead stays, named for the run.
 */
signedInAsOwnPerson(import.meta.filename);

// a mobile number no other run holds: the digits come from the clock
const phoneOf = () => `+919${String(Date.now() % 1_000_000_000).padStart(9, '0')}`;

test('the palette finds a lead by name and opens it', async ({ page }) => {
	test.setTimeout(120_000);
	await impersonate(page);
	try {
		const api = liveApi(page, await scopeFingerprint(page, '/settings/users'));
		const name = liveName('record-search-lead');
		const lead = asRecord(
			(
				await answered(
					api,
					'POST',
					'/api/v1/crm/leads',
					{ contact_name: name, phone_e164: phoneOf(), pincode: '452001', city: 'Indore' },
					retryOptions()
				)
			).body
		);

		await page.goto('/home');
		const dialog = page.getByRole('dialog');
		await expect(async () => {
			await page.keyboard.press('ControlOrMeta+k');
			await expect(dialog).toBeVisible({ timeout: 1000 });
		}).toPass();
		await dialog.getByRole('combobox', { name: 'Search' }).fill(name);
		await dialog.getByRole('option', { name: new RegExp(name) }).click();
		await expect(page).toHaveURL(new RegExp(`/leads/all/${String(lead.id)}$`));
	} finally {
		await endImpersonation(page);
	}
});

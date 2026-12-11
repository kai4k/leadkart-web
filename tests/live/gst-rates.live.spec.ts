import { cleanup, expect, expectClean, liveApi, signedInAsOwnPerson, test } from './helpers.ts';
import { answered, asRecord, retryOptions } from './api.ts';
import { hydrated } from './flows.ts';

/**
 * Company settings, GST rates, against the real Go: the section lists what `GET /company/gst-rates` answers (the
 * contract the mock only stands for), and a rate is switched off with a reason and on again (PATCH `active`, Go's
 * `company_settings.tax.manage`), never deleted. The file's person is a staff member of LeadKart's own company who may
 * read its settings and manage its tax rates and nothing else (people.ts). The switch is put back through the API at the
 * end (as restore.ts does for the profile): a failed test must not leave the company's rate off.
 *
 * Nothing is added: a rate is never deleted, so an add would leave a rate behind on every run.
 */
signedInAsOwnPerson(import.meta.filename);

const PAGE = '/settings/tenant/gst-rates';
const RATES = '/api/v1/company/gst-rates';

interface Rate {
	id: string;
	label: string;
	rate_bps: number;
	active: boolean;
}

test("the section lists the company's rates as Go answers them, and switches one off and on with a reason", async ({
	page,
	diag
}) => {
	// the context fingerprint the API calls carry: the profile section's form shows it (the rates section has no form open)
	await page.goto('/settings/tenant/profile');
	await hydrated(page);
	const fingerprint = await page.locator('input[name="scope_context"]').first().inputValue();
	const api = liveApi(page, fingerprint);
	await page.goto(PAGE);
	await hydrated(page);
	const opts = retryOptions();
	const list = asRecord((await answered(api, 'GET', RATES, undefined, opts)).body);
	const items = (list.items ?? []) as Rate[];
	const section = page.getByTestId('gst-rates');

	if (items.length === 0) {
		await expect(section.getByText('No GST rate yet')).toBeVisible();
		expectClean(diag);
		return;
	}
	for (const rate of items) await expect(section.getByText(rate.label).first()).toBeVisible();
	await expect(section.getByRole('button', { name: /delete|remove/i })).toHaveCount(0);

	const target = items.find((r) => r.active) ?? items[0]!;
	const [first, back] = target.active
		? (['Deactivate', 'Reactivate'] as const)
		: (['Reactivate', 'Deactivate'] as const);
	try {
		await section.getByRole('button', { name: `${first} ${target.label}` }).click();
		const confirm = page.getByRole('alertdialog');
		await confirm.getByLabel('Reason').fill('Live suite: switch check');
		await confirm.getByRole('button', { name: first }).click();
		await expect(section.getByRole('button', { name: `${back} ${target.label}` })).toBeVisible();

		const after = asRecord((await answered(api, 'GET', RATES, undefined, opts)).body);
		const kept = ((after.items ?? []) as Rate[]).find((r) => r.id === target.id);
		expect(kept?.active).toBe(!target.active);
		expect(after.policy_version).toBeGreaterThan(Number(list.policy_version));
		expectClean(diag);
	} finally {
		await cleanup("the company's GST rate", async () => {
			await answered(
				api,
				'PATCH',
				`${RATES}/${target.id}`,
				{ active: target.active, reason: 'Live suite: put back' },
				opts
			);
		});
	}
});

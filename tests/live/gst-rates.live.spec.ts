import {
	cleanup,
	expect,
	expectClean,
	liveApi,
	signedInAsOwnPerson,
	test
} from './live-spec-actions.ts';
import { answered, asRecord, retryOptions } from './api.ts';
import { hydrated } from './flows.ts';

/**
 * Company settings, GST rates, against the real Go: the section lists what `GET /company/gst-rates` answers (the
 * contract the mock only stands for), and a rate is switched off with a reason and on again (PATCH `active`, Go's
 * `company_settings.tax.manage`), never deleted. The file's person is a staff member of LeadKart's own company who may
 * read its settings and manage its tax rates and nothing else (people.ts).
 *
 * Idempotent, even after an aborted run: the run always switches the same rate (the lowest slab, then the lowest id),
 * first puts it on through the API (a run killed mid-switch left it off: this heals it; on already, the PATCH changes
 * nothing and leaves the version), then switches it off and on again through the page, both legs checked against Go,
 * so the rate ends as it began without relying on the clean-up. The API put-back in `finally` stays as the last guard.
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

const SETTLE_MS = 60_000;
const POLL = [500, 1000, 2000];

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
	// Go seeds a new company's rates after it is activated: wait for them, a run with none would test nothing
	let list: Record<string, unknown> = {};
	await expect
		.poll(
			async () => {
				list = asRecord((await answered(api, 'GET', RATES, undefined, opts)).body);
				return ((list.items ?? []) as Rate[]).length;
				// the seed is Go's worker's: seconds, unless the worker is down
			},
			{ timeout: SETTLE_MS, intervals: POLL }
		)
		.toBeGreaterThan(0);
	const items = list.items as Rate[];
	// the page was loaded before the seed may have landed
	await page.reload();
	await hydrated(page);
	const section = page.getByTestId('gst-rates');
	// each rate as Go answers it: its name and state, through its switch (the row leads with the percent)
	for (const rate of items)
		await expect(
			section.getByRole('button', {
				name: `${rate.active ? 'Deactivate' : 'Reactivate'} ${rate.label}`,
				exact: true
			})
		).toBeVisible();
	await expect(section.getByRole('button', { name: /delete|remove/i })).toHaveCount(0);

	// the one rate every run switches, whatever its state now
	const target = [...items].sort((x, y) => x.rate_bps - y.rate_bps || x.id.localeCompare(y.id))[0]!;
	const putBack = () =>
		answered(
			api,
			'PATCH',
			`${RATES}/${target.id}`,
			{ active: true, reason: 'Live suite: put back' },
			opts
		);
	const readTarget = async () => {
		const now = asRecord((await answered(api, 'GET', RATES, undefined, opts)).body);
		const rate = ((now.items ?? []) as Rate[]).find((r) => r.id === target.id);
		return { version: Number(now.policy_version), active: rate?.active };
	};
	/** One switch through the page: the row's button, a reason, and the row offering the way back. */
	const flip = async (from: 'Deactivate' | 'Reactivate', to: 'Deactivate' | 'Reactivate') => {
		await section.getByRole('button', { name: `${from} ${target.label}`, exact: true }).click();
		const confirm = page.getByRole('alertdialog');
		await confirm.getByLabel('Reason').fill('Live suite: switch check');
		await confirm.getByRole('button', { name: from }).click();
		await expect(
			section.getByRole('button', { name: `${to} ${target.label}`, exact: true })
		).toBeVisible();
	};

	try {
		await putBack();
		await page.reload();
		await hydrated(page);
		const start = await readTarget();
		expect(start.active).toBe(true);

		await flip('Deactivate', 'Reactivate');
		const off = await readTarget();
		expect(off.active).toBe(false);
		expect(off.version).toBeGreaterThan(start.version);

		await flip('Reactivate', 'Deactivate');
		const on = await readTarget();
		expect(on.active).toBe(true);
		expect(on.version).toBeGreaterThan(off.version);
		expectClean(diag);
	} finally {
		await cleanup("the company's GST rate", async () => {
			await putBack();
		});
	}
});

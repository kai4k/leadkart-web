import type { Locator, Page } from '@playwright/test';
import { answered, asRecord, retryOptions, type Api } from './api.ts';
import {
	expect,
	liveApi,
	liveName,
	runId,
	signedInAsOwnPerson,
	test
} from './live-spec-actions.ts';
import { endImpersonation, hydrated, impersonate, scopeFingerprint } from './flows.ts';
import { filtersCompany } from './live-company.ts';
import { landSheet, type Caller } from './import-flows.ts';

/**
 * Every filter of the lead list against the real Go: a company of the spec's own holds six leads that differ, each
 * filter is set on the screen and the rows shown must be exactly the expected ones. Then the list is walked past its
 * first page. The marketplace source has no lead here (buying needs a published catalogue), so it must show none.
 */
signedInAsOwnPerson(import.meta.filename);

type Key = 'a' | 'b' | 'c' | 'd' | 'e' | 'f';
const ALL: Key[] = ['a', 'b', 'c', 'd', 'e', 'f'];
/** More than Go's page of 50, so the list and a filtered list both take a second page. */
const BULK = 60;

const nameOf = (key: string) => liveName(`flt-${key}`);
const digits = () => `9${String(Date.now() % 1_000_000_000).padStart(9, '0')}`;

/** A day of the business calendar (India), `days` from today, as YYYY-MM-DD. */
const day = (days = 0) =>
	new Date(Date.now() + days * 86_400_000).toLocaleDateString('en-CA', {
		timeZone: 'Asia/Kolkata'
	});

const titles = (page: Page) => page.getByTestId('leads-list').locator('[data-part="title"]');

/** The rows on the screen are these leads and no other. */
async function shows(page: Page, keys: readonly string[], what: string) {
	await expect
		.poll(async () => (await titles(page).allTextContents()).map((t) => t.trim()).sort(), {
			message: what,
			timeout: 15_000
		})
		.toEqual(keys.map(nameOf).sort());
}

async function reset(page: Page) {
	await page.getByRole('button', { name: 'Reset filters' }).first().click();
	await shows(page, ALL, 'after Reset filters');
}

/** Tick values of a multi-choice filter. */
async function choose(page: Page, field: string, values: readonly string[]) {
	await page.getByRole('button', { name: field }).first().click();
	for (const value of values) await page.getByRole('option', { name: value, exact: true }).click();
	await page.keyboard.press('Escape');
}

/** Type values into a free-entry filter. */
async function enter(page: Page, field: string, values: readonly string[]) {
	const box = page.getByRole('combobox', { name: field, exact: true });
	for (const value of values) {
		await box.fill(value);
		await box.press('Enter');
	}
}

const select = (page: Page, field: string, option: string) =>
	page.getByLabel(field, { exact: true }).selectOption({ label: option });

async function period(page: Page, field: string, preset: 'Today' | 'Yesterday') {
	await page.getByRole('button', { name: `Open calendar, ${field}` }).click();
	await page.getByRole('button', { name: preset, exact: true }).click();
}

async function typeDate(group: Locator, iso: string) {
	const [year, month, date] = iso.split('-');
	for (const [part, value] of [
		['day', date],
		['month', month],
		['year', year]
	] as const) {
		await group.locator(`[data-segment="${part}"]`).click();
		await group.page().keyboard.type(value!);
	}
	await group.page().keyboard.press('Tab');
}

async function member(page: Page, field: string, name: string) {
	await page.getByRole('combobox', { name: field }).click();
	await page.getByRole('combobox', { name: /filter/i }).pressSequentially(name);
	await page.getByRole('option', { name }).click();
	await page.keyboard.press('Escape');
}

/** Scroll and press Load more until the list says it ended. */
async function loadAll(page: Page) {
	const end = page.getByText('End of list');
	await expect(async () => {
		const more = page.getByRole('button', { name: 'Load more' });
		if (await more.isVisible()) await more.click({ timeout: 2_000 }).catch(() => undefined);
		else await titles(page).last().scrollIntoViewIfNeeded();
		await expect(end).toBeVisible({ timeout: 1_000 });
	}).toPass({ timeout: 60_000 });
}

/** The six leads, and the manager and the representative who reports to them. */
async function seed(api: Api, caller: Caller) {
	const opts = retryOptions();
	const call = async (method: 'GET' | 'POST', path: string, body?: unknown) =>
		asRecord((await answered(api, method, path, body, opts)).body);

	const person = async (last: string, managerId?: string) => {
		const email = `${liveName(last)}@leadkart.local`.toLowerCase();
		const made = await call('POST', '/api/v1/users', {
			email,
			password: `Aa1!${crypto.randomUUID()}`,
			first_name: 'Flt',
			last_name: `${runId()}${last}`,
			...(managerId ? { manager_id: managerId, manager_reason: 'filter test' } : {})
		});
		return {
			email,
			id: String(made.membership_id),
			name: `Flt ${runId()}${last}`
		};
	};
	const manager = await person('Manager');
	// a manager must be more senior than who reports to them
	const roles = (await call('GET', '/api/v1/roles')).roles as Array<Record<string, unknown>>;
	await call('POST', `/api/v1/users/${manager.id}/roles`, {
		role_id: roles.find((r) => r.name === 'Sales Manager')?.id
	});
	const rep = await person('Rep', manager.id);

	const lead = async (key: Key, body: Record<string, unknown>) =>
		String((await call('POST', '/api/v1/crm/leads', { contact_name: nameOf(key), ...body })).id);

	const phoneA = digits();
	const a = await lead('a', {
		phone_e164: `+91${phoneA}`,
		gstin: '27AAPFU0939F1ZV',
		address_line1: '1 Filter Road',
		city: 'Pune',
		district: 'Pune',
		pincode: '411001',
		business_type: 'PCD',
		medicine_system: 'Allopathic',
		drug_licence_numbers: 'MH-20B-1',
		assignee_membership_id: rep.id
	});
	const b = await lead('b', {
		phone_e164: `+91${String(Number(phoneA) - 7)}`,
		state_code: '23',
		city: 'Bhopal',
		district: 'Bhopal',
		pincode: '462001',
		business_type: 'ThirdParty',
		medicine_system: 'Ayurvedic',
		assignee_membership_id: manager.id
	});
	await call('POST', `/api/v1/crm/leads/${b}/stage`, { new_stage: 'contacted', reason: 'test' });
	await call('POST', `/api/v1/crm/leads/${b}/temperature`, { new_temperature: 'hot' });
	await call('POST', `/api/v1/crm/leads/${b}/calls`, { outcome: 'connected', notes: 'test' });

	const remind = (leadId: string, assignee: string, dueAt: string) =>
		call('POST', `/api/v1/crm/leads/${leadId}/reminders`, {
			assigned_to_membership_id: assignee,
			due_at: dueAt,
			notes: 'filter test'
		});
	// the last minutes of today, so it neither falls due nor leaves Today while the test runs
	await remind(a, rep.id, new Date(`${day()}T23:55:00+05:30`).toISOString());
	await remind(b, manager.id, new Date(`${day(3)}T12:00:00+05:30`).toISOString());

	const row = (key: Key, fields: Record<string, string>) => ({
		source_key: nameOf(key),
		name: nameOf(key),
		...fields
	});
	const landed = await landSheet(caller, 'leads', {
		file: 'filters.xlsx',
		rows: [
			row('c', {
				email: `${liveName('c')}@leadkart.local`,
				state: 'Gujarat',
				city: 'Ahmedabad',
				district: 'Ahmedabad',
				pincode: '380001',
				product_ranges: 'Cardiac; Derma',
				dosage_forms: 'Tablet; Syrup',
				stage: 'interested',
				temperature: 'cold',
				next_follow_up: day(-1),
				// staff import under no member: a follow-up is written only for a lead with an owner
				owner_email: rep.email
			}),
			row('d', {
				phone: String(Number(phoneA) - 14),
				state: 'Gujarat',
				city: 'Surat',
				district: 'Surat',
				pincode: '395001',
				product_ranges: 'Cardiac',
				dosage_forms: 'Tablet',
				stage: 'lost'
			}),
			row('e', {
				phone: String(Number(phoneA) - 21),
				address_line1: '5 Filter Road',
				state: 'Rajasthan',
				city: 'Jaipur',
				district: 'Jaipur',
				pincode: '302001',
				has_gst: 'Yes',
				has_drug_licence: 'Yes',
				stage: 'converted',
				owner_email: rep.email
			}),
			row('f', {
				email: `${liveName('f')}@leadkart.local`,
				city: 'Nagpur',
				stage: 'converted'
			})
		]
	});
	expect(
		landed.results.filter((r) => r.state === 'to_fix'),
		'every imported lead landed'
	).toEqual([]);

	return { manager, rep, phoneA };
}

test('every lead list filter shows exactly its leads, past the first page too', async ({
	page
}) => {
	test.setTimeout(600_000);
	const company = filtersCompany();
	await page.goto('/home');
	await hydrated(page);
	await impersonate(page, company);
	try {
		const fingerprint = await scopeFingerprint(page, '/settings/users');
		const api = liveApi(page, fingerprint);
		const { manager, rep, phoneA } = await seed(api, { page, fingerprint });

		// the follow-ups of the imported rows are made by the worker after the commit
		await expect(async () => {
			// a fresh address each time: a filtered one would reopen the bar already shown
			await page.goto('/leads/all');
			await hydrated(page);
			await page.getByRole('button', { name: 'Filters', exact: true }).click();
			await select(page, 'Follow-up', 'Overdue');
			await shows(page, ['c'], 'overdue follow-up');
		}).toPass({ timeout: 60_000 });
		await reset(page);

		const cases: [string, () => Promise<unknown>, Key[]][] = [
			['stage', () => choose(page, 'Stage', ['Contacted', 'Interested']), ['b', 'c']],
			['stage converted', () => choose(page, 'Stage', ['Converted']), ['e', 'f']],
			['temperature', () => choose(page, 'Temperature', ['Hot', 'Cold']), ['b', 'c']],
			['source added by us', () => choose(page, 'Source', ['Added by us']), ['a', 'b']],
			[
				'source imported',
				() => choose(page, 'Source', ['Imported from a workbook']),
				['c', 'd', 'e', 'f']
			],
			['source marketplace', () => choose(page, 'Source', ['Bought from the marketplace']), []],
			['follow-up today', () => select(page, 'Follow-up', 'Today'), ['a']],
			['follow-up this week', () => select(page, 'Follow-up', 'This week'), ['a', 'b']],
			['follow-up none', () => select(page, 'Follow-up', 'None'), ['d', 'e', 'f']],
			['state', () => choose(page, 'State', ['Maharashtra', 'Gujarat']), ['a', 'c', 'd']],
			['city', () => enter(page, 'City', ['Bhopal', 'Surat']), ['b', 'd']],
			['district', () => enter(page, 'District', ['Jaipur']), ['e']],
			['pincode', () => enter(page, 'Pincode', ['411001', '380001']), ['a', 'c']],
			['one product range', () => enter(page, 'Product range', ['Cardiac']), ['c', 'd']],
			['both product ranges', () => enter(page, 'Product range', ['Cardiac', 'Derma']), ['c']],
			['one dosage form', () => enter(page, 'Dosage form', ['Tablet']), ['c', 'd']],
			['both dosage forms', () => enter(page, 'Dosage form', ['Tablet', 'Syrup']), ['c']],
			['business type', () => choose(page, 'Business type', ['PCD']), ['a']],
			['medicine system', () => choose(page, 'Medicine system', ['Ayurvedic']), ['b']],
			['created today', () => period(page, 'Created', 'Today'), ALL],
			['created yesterday', () => period(page, 'Created', 'Yesterday'), []],
			['converted today', () => period(page, 'Converted', 'Today'), ['e', 'f']],
			['converted yesterday', () => period(page, 'Converted', 'Yesterday'), []],
			['last contacted today', () => period(page, 'Last contacted', 'Today'), ['b']],
			['last contacted yesterday', () => period(page, 'Last contacted', 'Yesterday'), []],
			[
				'not contacted since today',
				() => typeDate(page.getByRole('group', { name: 'Not contacted since' }), day()),
				['a', 'c', 'd', 'e', 'f']
			],
			[
				'not contacted since tomorrow',
				() => typeDate(page.getByRole('group', { name: 'Not contacted since' }), day(1)),
				ALL
			],
			[
				'has a phone',
				() => page.getByRole('checkbox', { name: 'Has a phone' }).click(),
				['a', 'b', 'd', 'e']
			],
			[
				'has a GSTIN',
				() => page.getByRole('checkbox', { name: 'Has a GSTIN' }).click(),
				['a', 'e']
			],
			[
				'has a drug licence',
				() => page.getByRole('checkbox', { name: 'Has a drug licence' }).click(),
				['a', 'e']
			],
			...['No mobile', 'No PIN code', 'No address', 'No state', 'No owner'].map(
				(gap): [string, () => Promise<unknown>, Key[]] => [
					`missing: ${gap}`,
					() => select(page, 'Missing', gap),
					['f']
				]
			),
			['owner', () => member(page, 'Owner', rep.name), ['a', 'c', 'e']],
			['team', () => member(page, 'Team', manager.name), ['a', 'b', 'c', 'e']],
			[
				'search by name',
				() => page.getByLabel('Search leads by name or phone').fill(nameOf('d')),
				['d']
			],
			[
				'search by phone',
				() => page.getByLabel('Search leads by name or phone').fill(phoneA),
				['a']
			]
		];
		for (const [what, apply, expected] of cases) {
			await test.step(what, async () => {
				await apply();
				await shows(page, expected, what);
				if (what.startsWith('search')) {
					await page.getByLabel('Search leads by name or phone').fill('');
					await shows(page, ALL, 'after clearing the search');
				} else await reset(page);
			});
		}

		await test.step('past the first page', async () => {
			const more = Array.from({ length: BULK }, (_, i) => `p${String(i).padStart(2, '0')}`);
			await landSheet({ page, fingerprint }, 'leads', {
				file: 'pages.xlsx',
				rows: more.map((key, i) => ({
					source_key: nameOf(key),
					name: nameOf(key),
					phone: String(Number(phoneA) - 100 - i),
					state: 'Kerala'
				}))
			});
			await page.goto('/leads/all');
			await hydrated(page);
			await loadAll(page);
			await shows(page, [...ALL, ...more], 'every lead after loading all pages');

			await page.getByRole('button', { name: 'Filters', exact: true }).click();
			await choose(page, 'State', ['Kerala']);
			await loadAll(page);
			await shows(page, more, 'every filtered lead after loading all pages');
		});
	} finally {
		await endImpersonation(page);
	}
});

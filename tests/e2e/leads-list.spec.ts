import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import { fakeLead, fakePage } from '../support/fake/playwright.ts';

/**
 * The Leads list on the list framework (W3 lists 4, Task 1): every filter is in the URL and on Go's request under
 * Go's own name (a repeatable one repeated), the sort is `sort=key:dir`, the owner and team are page state, and Back
 * brings the list back as it was. What the web asks Go for is read back from the mock's call log.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;
const lead = (n: number, over: Record<string, unknown> = {}) =>
	fakeLead({
		id: U(n),
		tenant_id: TEST_TENANT_ID,
		stage: 'contacted',
		contact_name: `Lead number ${n}`,
		assignee_membership_id: TEST_MEMBERSHIP_ID,
		...over
	});
const leadsPage = (n: number) => fakePage((i) => lead(i + 1), n, { sort: 'created:desc' });
const names = {
	method: 'GET' as const,
	path: '/api/v1/users/names',
	status: 200,
	body: { names: [{ id: TEST_MEMBERSHIP_ID, display_name: 'Neha Verma', status: 'active' }] }
};
const MANAGE = ['crm.leads.read', 'crm.leads.manage', 'crm.leads.assign'];

async function open(page: Page, path: string, permissions = MANAGE) {
	await registerMocks([
		{ method: 'GET', path: '/api/v1/crm/leads', status: 200, body: leadsPage(3) },
		{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}`, status: 200, body: lead(1) },
		{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}/calls`, status: 200, body: leadsPage(0) },
		names
	]);
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}
const leadReads = async () =>
	(await listMockCalls())
		.filter((c) => c.method === 'GET' && c.path === '/api/v1/crm/leads')
		.map((c) => new URLSearchParams(c.query));

test.describe('Leads: filters and sort', () => {
	test('every filter reaches Go under its own name, a multi-select repeated', async ({ page }) => {
		await open(
			page,
			'/leads/all?stage=new&stage=contacted&city=Indore&state=23&follow_up=overdue&has_phone=true&created_from=2026-12-01&not_contacted_since=2026-11-15'
		);
		await expect(page.getByTestId('leads-list')).toBeVisible();
		await expect.poll(async () => (await leadReads()).length).toBeGreaterThan(0);
		const q = (await leadReads()).at(-1)!;
		expect(q.getAll('stage')).toEqual(['new', 'contacted']);
		expect(q.getAll('city')).toEqual(['Indore']);
		expect(q.getAll('state')).toEqual(['23']);
		expect(q.get('follow_up')).toBe('overdue');
		expect(q.get('has_phone')).toBe('true');
		expect(q.get('created_from')).toBe('2026-12-01');
		expect(q.get('not_contacted_since')).toBe('2026-11-15');
		expect(q.has('assignee')).toBe(false);
	});

	test('a sort is sort= in the URL and on the request, and Back brings the list back as it was', async ({
		page
	}) => {
		await open(page, '/leads/all?stage=new&stage=contacted');
		await page.getByTestId('sort-menu').click();
		await page.getByRole('menuitemradio', { name: 'Next follow-up (soonest first)' }).click();
		await expect(page).toHaveURL(/[?&]sort=next_follow_up%3Aasc/);
		await expect
			.poll(async () => (await leadReads()).at(-1)?.get('sort'))
			.toBe('next_follow_up:asc');
		await expect(page.getByTestId('sort-menu')).toContainText('Next follow-up (soonest first)');

		await page.getByRole('link', { name: /^Lead number 1/ }).click();
		await expect(page).toHaveURL(new RegExp(`/leads/all/${U(1)}`));
		await page.goBack();
		await expect(page).toHaveURL(/sort=next_follow_up%3Aasc/);
		await expect(page).toHaveURL(/stage=new&stage=contacted/);
		await expect(page.getByTestId('sort-menu')).toContainText('Next follow-up (soonest first)');
	});

	test('a row says when the lead was last contacted and when its follow-up is due', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: fakePage(
					(i) =>
						lead(i + 1, {
							last_contacted_at: i === 0 ? undefined : '2026-11-22T10:00:00Z',
							next_follow_up_at: undefined
						}),
					2,
					{ sort: 'created:desc' }
				)
			},
			names
		]);
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		await page.goto('/leads/all');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByText('Never contacted')).toHaveCount(1);
		await expect(page.getByText(/Contacted 2 days ago/)).toHaveCount(1);
	});

	test('the pool, the handover queue and a missing-field view offer only Newest first', async ({
		page
	}) => {
		await open(page, '/leads/unassigned', [...MANAGE, 'crm.leads.read_unassigned']);
		await page.getByTestId('sort-menu').click();
		await expect(page.getByRole('menuitemradio')).toHaveCount(1);
		await expect(page.getByRole('menuitemradio', { name: 'Newest first' })).toBeVisible();
		await page.keyboard.press('Escape');
		expect((await leadReads()).at(-1)!.getAll('owner')).toEqual(['none']);
		await page.goto('/leads/all?missing=phone');
		await page.waitForSelector('html[data-hydrated="true"]');
		await page.getByTestId('sort-menu').click();
		await expect(page.getByRole('menuitemradio')).toHaveCount(1);
	});

	test('on a phone the sort and the filters stay in their menus and nothing scrolls sideways', async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page, '/leads/all');
		await expect(page.getByTestId('sort-menu')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Filters' })).toBeVisible();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
	});

	// Go 5bb: a name search is a filter of the sort's walk (or of the name index), never refused as too broad; under
	// any sort but the name sorts the walk may answer pages with no match yet and more to come
	test('a name search under the newest-first sort searches past short pages to the match', async ({
		page
	}) => {
		const ASHA = { name: 'asha' };
		const empty = (next: string) => ({
			items: [],
			has_more: true,
			next_cursor: next,
			sort: 'created:desc'
		});
		await registerMocks([
			{ method: 'GET', path: '/api/v1/crm/leads', status: 200, body: leadsPage(3) },
			{ method: 'GET', path: '/api/v1/users/names', status: 200, body: names.body },
			{ method: 'GET', path: '/api/v1/crm/leads', query: ASHA, status: 200, body: empty('c1') },
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				query: { ...ASHA, cursor: 'c1' },
				status: 200,
				body: empty('c2')
			},
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				query: { ...ASHA, cursor: 'c2' },
				status: 200,
				body: {
					items: [lead(9, { contact_name: 'Asha Medicals' })],
					has_more: false,
					sort: 'created:desc'
				}
			}
		]);
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		await page.goto('/leads/all');
		await page.waitForSelector('html[data-hydrated="true"]');
		await page.getByRole('searchbox').fill('asha');
		await expect(page.getByTestId('leads-list')).toContainText('Asha Medicals');
		await expect(page.getByText('No lead matches')).toHaveCount(0);
		const reads = (await leadReads()).filter((q) => q.get('name') === 'asha');
		expect(reads.map((q) => q.get('cursor'))).toEqual([null, 'c1', 'c2']);
		// the name sort was never swapped in for the typed sort
		expect(reads.every((q) => q.get('sort') !== 'name:asc')).toBe(true);
	});

	test('an empty page that has more is searched past, and "No lead matches" waits for the real end', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/crm/leads', status: 200, body: leadsPage(3) },
			{ method: 'GET', path: '/api/v1/users/names', status: 200, body: names.body },
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				query: { name: 'zzz' },
				status: 200,
				body: { items: [], has_more: true, next_cursor: 'z1', sort: 'created:desc' }
			},
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				query: { name: 'zzz', cursor: 'z1' },
				status: 200,
				body: { items: [], has_more: false, sort: 'created:desc' }
			}
		]);
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		await page.goto('/leads/all');
		await page.waitForSelector('html[data-hydrated="true"]');
		await page.getByRole('searchbox').fill('zzz');
		await expect(page.getByText('No lead matches')).toBeVisible();
		expect((await leadReads()).filter((q) => q.get('name') === 'zzz')).toHaveLength(2);
	});

	test('a cursor Go no longer takes (another sort or filter set) restarts the list without an error', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: { ...leadsPage(25), has_more: true, next_cursor: 'old1' }
			},
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				query: { cursor: 'old1' },
				status: 400,
				body: { error: 'invalid_cursor', message: 'raw' },
				// Go refuses it once; the restarted list is never refused twice
				times: 1
			},
			{ method: 'GET', path: '/api/v1/users/names', status: 200, body: names.body }
		]);
		await signInAsTier(page, { tier: 'tenant-user', permissions: MANAGE });
		await page.goto('/leads/all');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByTestId('leads-list')).toContainText('Lead number 1');
		// The next page loads by itself once the list's end comes near; a click on "Load more" races it (the
		// restart takes the button away mid-click), so scroll to the end and let the list ask.
		await page
			.getByTestId('leads-list')
			.getByRole('button', { name: 'Load more' })
			.evaluate((el) => el.scrollIntoView({ block: 'end' }));
		await expect
			.poll(async () => (await leadReads()).filter((q) => q.get('cursor') === 'old1').length)
			.toBeGreaterThan(0);
		await expect
			.poll(async () => (await leadReads()).filter((q) => !q.has('cursor')).length)
			.toBeGreaterThan(1);
		await expect(page.getByTestId('leads-list')).toContainText('Lead number 1');
		await expect(page.getByText("Couldn't load leads")).toHaveCount(0);
	});
});

test.describe('Leads: the trail and the title do not repeat', () => {
	for (const [path, title] of [
		['/leads/all', 'All leads'],
		['/leads/followups', 'Follow-ups'],
		['/leads/import-inbox', 'Import inbox']
	] as const) {
		test(`${path}: Leads › ${title}, and the h1 is the last crumb`, async ({ page }) => {
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/imports/inbox',
					status: 200,
					body: { items: [], has_more: false }
				}
			]);
			await open(page, path, [...MANAGE, 'crm.leads.import']);
			const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('listitem');
			await expect(crumbs).toHaveText(['Leads', title]);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
		});
	}
});

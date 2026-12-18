import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, type MockFixture } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import {
	FAKE_NOW,
	fakeLead,
	fakeMemberHit,
	fakePage,
	fakeReminder
} from '../support/fake/playwright.ts';

/**
 * The follow-ups worklist (W3 lists 4, Task 4): Overdue, Today and Upcoming are Go's buckets (`due`), Done removes the
 * row, Reschedule moves it, a row has a Call link, and a page of no rows that has more is not the end of the list.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;
const DAY = 86_400_000;
const reminder = (n: number, dueInDays: number, over: Record<string, unknown> = {}) =>
	fakeReminder({
		id: U(n),
		tenant_id: TEST_TENANT_ID,
		lead_id: U(40 + n),
		assigned_to_membership_id: TEST_MEMBERSHIP_ID,
		state: 'pending',
		type: 'callback',
		// the browser's clock is pinned at FAKE_NOW: what is overdue is overdue by that clock
		due_at: new Date(FAKE_NOW + dueInDays * DAY).toISOString(),
		lead_name: `Lead ${n}`,
		lead_phone_e164: `+91981234560${n}`,
		lead_city: 'Indore',
		notes: undefined,
		...over
	});
const overdue = () => reminder(1, -2);
const today = () => reminder(2, 0.2);
const upcoming = () => reminder(3, 3);
const rows = (items: unknown[]) => ({ items, has_more: false, sort: 'due:asc' });
const leadOf = (n: number) =>
	fakeLead({
		id: U(40 + n),
		tenant_id: TEST_TENANT_ID,
		stage: 'contacted',
		contact_name: `Lead ${n}`,
		assignee_membership_id: TEST_MEMBERSHIP_ID
	});
const REMINDERS = '/api/v1/crm/reminders';
/** a rep reads the reminders that remind them: the sign-in's own fixture is for this query, so are these */
const ME = { responsible: 'me' };

async function open(page: Page, path = '/leads/followups', after: MockFixture[] = []) {
	await signInAsTier(page, {
		tier: 'tenant-user',
		permissions: ['crm.leads.read', 'crm.leads.manage']
	});
	await registerMocks([
		{
			method: 'GET',
			path: REMINDERS,
			query: ME,
			status: 200,
			body: rows([overdue(), today(), upcoming()])
		},
		{
			method: 'GET',
			path: REMINDERS,
			query: { ...ME, due: 'overdue' },
			status: 200,
			body: rows([overdue()])
		},
		{
			method: 'GET',
			path: REMINDERS,
			query: { ...ME, due: 'today' },
			status: 200,
			body: rows([today()])
		},
		{
			method: 'GET',
			path: REMINDERS,
			query: { ...ME, due: 'upcoming' },
			status: 200,
			body: rows([upcoming()])
		},
		{ method: 'GET', path: `/api/v1/crm/leads/${U(41)}`, status: 200, body: leadOf(1) },
		{
			method: 'GET',
			path: `/api/v1/crm/leads/${U(41)}/calls`,
			status: 200,
			body: fakePage(() => leadOf(1), 0)
		},
		{
			method: 'GET',
			path: '/api/v1/users/names',
			status: 200,
			body: { names: [{ id: TEST_MEMBERSHIP_ID, display_name: 'Neha Verma', status: 'active' }] }
		}
	]);
	await registerMocks(after);
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}
const row = (page: Page, name: string) =>
	page.getByTestId('follow-ups-list').getByRole('listitem').filter({ hasText: name });
const reads = async () =>
	(await listMockCalls())
		.filter((c) => c.method === 'GET' && c.path === REMINDERS)
		.map((c) => new URLSearchParams(c.query));

test.describe('Follow-ups', () => {
	test('lists what is due and asks Go for the reminders that remind me', async ({ page }) => {
		await open(page);
		const list = page.getByTestId('follow-ups-list');
		for (const n of [1, 2, 3]) await expect(list).toContainText(`Lead ${n}`);
		await expect.poll(async () => (await reads()).at(-1)?.get('responsible')).toBe('me');
		// only what is past its time is red, and only the first row is
		await expect(row(page, 'Lead 1').locator('[class*="destructive"]').first()).toBeVisible();
		await expect(row(page, 'Lead 3').locator('[class*="destructive"]')).toHaveCount(0);
	});

	test('Overdue, Today and Upcoming are one filter each, in the URL', async ({ page }) => {
		for (const [bucket, name, other] of [
			['overdue', 'Lead 1', 'Lead 2'],
			['today', 'Lead 2', 'Lead 3'],
			['upcoming', 'Lead 3', 'Lead 1']
		] as const) {
			await open(page, `/leads/followups?due=${bucket}`);
			const list = page.getByTestId('follow-ups-list');
			await expect(list).toContainText(name);
			await expect(list).not.toContainText(other);
			expect((await reads()).some((q) => q.get('due') === bucket)).toBe(true);
		}
	});

	test('a row has a Call link and no chat', async ({ page }) => {
		await open(page);
		const r = row(page, 'Lead 1');
		await expect(r.locator('[data-contact="call"]')).toHaveAttribute('href', 'tel:+919812345601');
		await expect(r.locator('[data-contact="whatsapp"]')).toHaveCount(0);
	});

	test('Done removes the row', async ({ page }) => {
		await open(page);
		await registerMocks([
			{ method: 'POST', path: `${REMINDERS}/${U(1)}/sent`, status: 204 },
			{ method: 'GET', path: REMINDERS, query: ME, status: 200, body: rows([today(), upcoming()]) }
		]);
		await row(page, 'Lead 1').getByRole('button', { name: 'Done: Lead 1' }).click();
		await expect(page.getByTestId('follow-ups-list')).not.toContainText('Lead 1');
		await expect(page.getByTestId('follow-ups-list')).toContainText('Lead 2');
	});

	test('Reschedule moves the row to Upcoming', async ({ page }) => {
		await open(page, '/leads/followups?due=overdue');
		const moved = reminder(1, 3);
		await registerMocks([
			{ method: 'POST', path: `${REMINDERS}/${U(1)}/reschedule`, status: 200, body: moved },
			{
				method: 'GET',
				path: REMINDERS,
				query: { ...ME, due: 'overdue' },
				status: 200,
				body: rows([])
			}
		]);
		await row(page, 'Lead 1').getByRole('button', { name: 'Reschedule: Lead 1' }).click();
		const dialog = page.getByRole('dialog', { name: 'Reschedule' });
		await dialog.getByRole('button', { name: 'Tomorrow 10:00' }).click();
		await dialog.getByRole('button', { name: 'Reschedule', exact: true }).click();
		await expect(dialog).toBeHidden();
		const sent = (await listMockCalls()).find((c) => c.path === `${REMINDERS}/${U(1)}/reschedule`);
		expect(JSON.parse(sent!.body as string).due_at).toMatch(/T04:30:00/);
		await expect(page.getByTestId('follow-ups-list')).not.toContainText('Lead 1');
	});

	test('a short page that has more is not the end: it keeps loading', async ({ page }) => {
		await open(page, '/leads/followups', [
			{
				method: 'GET',
				path: REMINDERS,
				query: ME,
				status: 200,
				body: { items: [], has_more: true, next_cursor: 'c2', sort: 'due:asc' }
			},
			{
				method: 'GET',
				path: REMINDERS,
				query: { ...ME, cursor: 'c2' },
				status: 200,
				body: rows([upcoming()])
			}
		]);
		await expect(page.getByTestId('follow-ups-list')).toContainText('Lead 3');
		await expect(page.getByText('Nothing to follow up')).toHaveCount(0);
	});
});

test.describe('Follow-ups: searching (Go 5bb)', () => {
	// the search for a phone or a name names leads first: a text that names more than Go may seek is still refused, and its copy stays
	test('a search that names too many leads says to type more', async ({ page }) => {
		await open(page, '/leads/followups', [
			{
				method: 'GET',
				path: REMINDERS,
				query: { ...ME, name: 'asha' },
				status: 400,
				body: { error: 'search_too_broad', message: 'raw' }
			}
		]);
		await page.getByRole('searchbox').fill('asha');
		await expect(page.getByText('Type more to narrow it', { exact: false })).toBeVisible();
	});

	test('a search searches past an empty page that has more, and says nothing matches only at the end', async ({
		page
	}) => {
		await open(page, '/leads/followups', [
			{
				method: 'GET',
				path: REMINDERS,
				query: { ...ME, name: 'zzz' },
				status: 200,
				body: { items: [], has_more: true, next_cursor: 'z1', sort: 'due:asc' }
			},
			{
				method: 'GET',
				path: REMINDERS,
				query: { ...ME, name: 'zzz', cursor: 'z1' },
				status: 200,
				body: { items: [], has_more: false, sort: 'due:asc' }
			}
		]);
		await page.getByRole('searchbox').fill('zzz');
		await expect(page.getByText('No follow-up matches')).toBeVisible();
		expect(
			(await reads()).filter((q) => q.get('name') === 'zzz').map((q) => q.get('cursor'))
		).toEqual([null, 'z1']);
	});
});

test.describe('Follow-ups: the default view is a visible filter', () => {
	test("a rep's list says it is the reminders that remind them, and the chip can be removed", async ({
		page
	}) => {
		await open(page);
		await expect(page.getByTestId('follow-ups-list')).toContainText('Lead 1');
		await registerMocks([{ method: 'GET', path: REMINDERS, status: 200, body: rows([today()]) }]);
		const chip = page.getByRole('button', { name: /Remove Responsible filter: me/ });
		await expect(chip).toBeVisible();
		await chip.click();
		await expect(chip).toHaveCount(0);
		await expect.poll(async () => (await reads()).at(-1)?.has('responsible')).toBe(false);
	});
});

test.describe('Follow-ups: an empty list under a filter', () => {
	const EMPTY_ME = [
		{ method: 'GET' as const, path: REMINDERS, query: ME, status: 200, body: rows([]) }
	];

	test("a rep's default view is not a filter: nothing due reads Nothing to follow up, with no Clear filters", async ({
		page
	}) => {
		await open(page, '/leads/followups', EMPTY_ME);
		await expect(page.getByText('Nothing to follow up')).toBeVisible();
		await expect(page.getByText('No follow-up matches')).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0);
	});

	test('a filter the person set says no follow-up matches and clears it, the default view staying', async ({
		page
	}) => {
		await open(page, '/leads/followups?due=upcoming', EMPTY_ME);
		await expect(page.getByText('No follow-up matches')).toBeVisible();
		await page.getByRole('button', { name: 'Clear filters' }).click();
		await expect(page).not.toHaveURL(/due=/);
		await expect(page.getByText('Nothing to follow up')).toBeVisible();
		expect((await reads()).at(-1)?.get('responsible')).toBe('me');
	});
});

test.describe('Follow-ups: from Home', () => {
	test("View all on a manager's My reminders opens the caller's own, as page state: the URL has no member id", async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['crm.leads.read', 'crm.leads.read_team', 'crm.leads.manage', 'crm.leads.assign']
		});
		await registerMocks([
			{ method: 'GET', path: REMINDERS, status: 200, body: rows([today()]) },
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: { names: [{ id: TEST_MEMBERSHIP_ID, display_name: 'Neha Verma', status: 'active' }] }
			}
		]);
		await page.goto('/home');
		await page.waitForSelector('html[data-hydrated="true"]');
		await page
			.locator('[data-widget="my_reminders"]')
			.getByRole('link', { name: /^View all/ })
			.click();
		await expect(page.getByTestId('follow-ups-list')).toBeVisible();
		// the card is responsible=me (a leaver's reminders the caller holds included), so View all opens that same set
		await expect.poll(async () => (await reads()).at(-1)?.get('responsible')).toBe('me');
		expect((await reads()).at(-1)?.getAll('owner')).toEqual([]);
		// an active filter shows: the chip names it, and removing it lifts the mode
		const chip = page.getByRole('button', { name: /Remove Responsible filter: me/ });
		await expect(chip).toBeVisible();
		await chip.click();
		await expect(chip).toHaveCount(0);
		await expect.poll(async () => (await reads()).at(-1)?.has('responsible')).toBe(false);
		// the removal is remembered by the history entry: Back and Forward, or a refresh, do not bring the chip back
		await page.goBack();
		await expect(page.locator('[data-widget="my_reminders"]')).toBeVisible();
		await page.goForward();
		await expect(page.getByTestId('follow-ups-list')).toBeVisible();
		await expect(chip).toHaveCount(0);
		await page.reload();
		await expect(page.getByTestId('follow-ups-list')).toBeVisible();
		await expect(chip).toHaveCount(0);
		const url = new URL(page.url());
		expect(url.pathname).toBe('/leads/followups');
		expect(url.search).toBe('?due=today');
		expect(url.href).not.toContain(TEST_MEMBERSHIP_ID);
	});

	test('choosing an owner replaces the Responsible chip; clearing the owner brings it back', async ({
		page
	}) => {
		const OTHER = U(61);
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['crm.leads.read', 'crm.leads.read_team', 'crm.leads.manage', 'crm.leads.assign']
		});
		await registerMocks([
			{ method: 'GET', path: REMINDERS, status: 200, body: rows([today()]) },
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: { names: [{ id: TEST_MEMBERSHIP_ID, display_name: 'Neha Verma', status: 'active' }] }
			},
			{
				method: 'GET',
				path: '/api/v1/users/search',
				status: 200,
				body: { members: [fakeMemberHit({ membership_id: OTHER, display_name: 'Asha Rao' })] }
			}
		]);
		await page.goto('/home');
		await page.waitForSelector('html[data-hydrated="true"]');
		await page
			.locator('[data-widget="my_reminders"]')
			.getByRole('link', { name: /^View all/ })
			.click();
		const chip = page.getByRole('button', { name: /Remove Responsible filter: me/ });
		await expect(chip).toBeVisible();
		await page.getByRole('button', { name: 'Filters' }).click();
		await page.getByRole('combobox', { name: 'Owner' }).click();
		await page.getByRole('combobox', { name: /filter/i }).pressSequentially('Asha', { delay: 30 });
		await page.getByRole('option', { name: /Asha Rao/ }).click();
		// whose reminders were chosen: the list says so, and the chip does not claim otherwise
		await expect(page.getByRole('button', { name: /Remove Owner filter/ })).toBeVisible();
		await expect(chip).toHaveCount(0);
		await expect.poll(async () => (await reads()).at(-1)?.getAll('owner')).toEqual([OTHER]);
		expect((await reads()).at(-1)?.has('responsible')).toBe(false);
		await page.getByRole('button', { name: /Remove Owner filter/ }).click();
		await expect(chip).toBeVisible();
	});
});

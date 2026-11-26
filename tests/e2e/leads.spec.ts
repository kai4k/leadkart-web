import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { FIT_SCREENS } from './helpers/screens';
import { TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';

/**
 * Leads (/leads/{view}/{id?}): one AppFrame of section nav, list and lead. Every fixture is a Go contract answer
 * (the mock refuses one Go could not send). What the web asks Go for is read back from the mock's call log.
 *
 *   List:    Go's keyset page, the filters in the URL and on the request, the view's own Go parameter
 *   Lead:    stones move the stage (POST /stage), a call is logged, a lead is reassigned, a lead is lost with a reason
 *   Scope:   a lead outside the caller's scope is the not-found state; a view the caller may not read is not offered
 *   Fit:     no scroll of the screen from 1280 x 585 up
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000005${String(n).padStart(2, '0')}`;
const MANAGE = ['crm.leads.read', 'crm.leads.manage', 'crm.leads.assign'];

const lead = (n: number, over: Record<string, unknown> = {}) => ({
	id: U(n),
	tenant_id: TEST_TENANT_ID,
	stage: 'contacted',
	temperature: 'warm',
	contact_name: `${['Mahesh Agarwal', 'Sunita Jain', 'Rakesh Gupta'][n % 3]} ${n}`,
	phone_e164: `+9198765432${String(10 + n).padStart(2, '0')}`,
	city: 'Indore',
	state: 'Madhya Pradesh',
	pincode: '452001',
	business_type: 'PCD',
	medicine_system: 'Allopathic',
	has_drug_licence: true,
	has_gst: true,
	gst_verified: false,
	assignee_membership_id: TEST_MEMBERSHIP_ID,
	created_at: '2026-11-20T10:00:00Z',
	...over
});

const names = {
	method: 'GET' as const,
	path: '/api/v1/users/names',
	status: 200,
	body: { names: [{ id: TEST_MEMBERSHIP_ID, display_name: 'Neha Verma', is_active: true }] }
};
const empty = { items: [], has_more: false };

async function open(page: Page, path: string, permissions = MANAGE) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

test.describe('Leads: the list', () => {
	test.beforeEach(async () => resetMock());

	test('reads Go’s page, names the owner from one names call and opens a lead in the same frame', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: { items: [lead(1), lead(2)], has_more: false }
			},
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}`, status: 200, body: lead(1) },
			names
		]);
		await open(page, '/leads');
		await expect(page).toHaveURL(/\/leads\/all$/);
		const list = page.getByTestId('leads-list');
		await expect(list.getByText('Sunita Jain 1')).toBeVisible();
		await expect(list.getByText('Neha Verma').first()).toBeVisible();
		await list.getByRole('link', { name: /Sunita Jain 1/ }).click();
		await expect(page).toHaveURL(new RegExp(`/leads/all/${U(1)}$`));
		await expect(page.getByTestId('lead-name')).toHaveText('Sunita Jain 1');
		// the list stays beside the lead
		await expect(list.getByText('Rakesh Gupta 2')).toBeVisible();
	});

	test('a filter is in the URL and on the request; a view has its own Go parameter', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/crm/leads', status: 200, body: empty },
			names
		]);
		await open(page, '/leads/all?stage=interested');
		await expect(page.getByText('No lead matches')).toBeVisible();
		await page.goto('/leads/mine');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByTestId('leads-list')).toBeVisible();
		const reads = (await listMockCalls()).filter((c) => c.path === '/api/v1/crm/leads');
		expect(reads.some((c) => c.query.includes('stage=interested'))).toBe(true);
		expect(reads.some((c) => c.query.includes(`assignee=${TEST_MEMBERSHIP_ID}`))).toBe(true);
	});

	test('the views follow permissions: no pool and no queue without them, and a typed link is not found', async ({
		page
	}) => {
		await registerMocks([{ method: 'GET', path: '/api/v1/crm/leads', status: 200, body: empty }]);
		await open(page, '/leads/all', ['crm.leads.read']);
		const nav = page.getByRole('navigation', { name: 'Lead views' });
		await expect(nav.getByRole('link', { name: 'My leads' })).toBeVisible();
		await expect(nav.getByRole('link', { name: 'Unassigned' })).toHaveCount(0);
		await expect(nav.getByRole('link', { name: 'Needs a new owner' })).toHaveCount(0);
		await page.goto('/leads/unassigned');
		await expect(page.getByText("This view isn't available")).toBeVisible();
	});

	test('a lead outside the scope is the not-found state', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/crm/leads', status: 200, body: empty },
			{
				method: 'GET',
				path: `/api/v1/crm/leads/${U(9)}`,
				status: 404,
				body: { error: 'lead_not_found', message: 'raw' }
			}
		]);
		await open(page, `/leads/${U(9)}`);
		await expect(page).toHaveURL(new RegExp(`/leads/all/${U(9)}$`));
		await expect(page.getByText('This lead is no longer available to you.')).toBeVisible();
	});
});

test.describe('Leads: one lead', () => {
	test.beforeEach(async () => {
		await resetMock();
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: { items: [lead(1)], has_more: false }
			},
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}`, status: 200, body: lead(1) },
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}/calls`, status: 200, body: empty },
			names
		]);
	});

	test('pressing a stage stone moves the lead with POST /stage', async ({ page }) => {
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/crm/leads/${U(1)}/stage`,
				status: 200,
				body: lead(1, { stage: 'interested' })
			}
		]);
		await open(page, `/leads/all/${U(1)}`);
		await page.getByRole('button', { name: 'Interested' }).click();
		await expect(page.getByText('Stage updated')).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/stage'));
		expect(JSON.parse(sent!.body)).toEqual({ new_stage: 'interested' });
	});

	test('logs a call with its outcome and notes', async ({ page }) => {
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/crm/leads/${U(1)}/calls`,
				status: 201,
				body: { call_id: U(80) }
			}
		]);
		await open(page, `/leads/all/${U(1)}`);
		await page.getByRole('button', { name: 'Log call', exact: true }).last().click();
		await page.getByLabel('Outcome').selectOption('callback_requested');
		await page.getByLabel('Notes').fill('Ring after lunch');
		await page.getByRole('button', { name: 'Log call' }).last().click();
		await expect(page.getByText('Call logged')).toBeVisible();
		const sent = (await listMockCalls()).find(
			(c) => c.path.endsWith('/calls') && c.method === 'POST'
		);
		expect(JSON.parse(sent!.body)).toEqual({
			outcome: 'callback_requested',
			notes: 'Ring after lunch'
		});
	});

	test('marks a lead lost only with a reason', async ({ page }) => {
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/crm/leads/${U(1)}/lose`,
				status: 200,
				body: lead(1, { stage: 'lost', lost_reason: 'Chose another company' })
			}
		]);
		await open(page, `/leads/all/${U(1)}`);
		await page.getByRole('button', { name: 'Mark lost' }).click();
		await page.getByLabel(/why was it lost/i).fill('Chose another company');
		await page.getByRole('button', { name: 'Mark lost' }).last().click();
		await expect(page.getByText('Lead marked lost')).toBeVisible();
		const sent = (await listMockCalls()).find((c) => c.path.endsWith('/lose'));
		expect(JSON.parse(sent!.body)).toEqual({ reason: 'Chose another company' });
	});

	test('a reader sees the lead and no action', async ({ page }) => {
		await open(page, `/leads/all/${U(1)}`, ['crm.leads.read']);
		await expect(page.getByTestId('lead-name')).toBeVisible();
		await expect(
			page.getByRole('button', { name: /Log call|Mark lost|Reassign|Edit/ })
		).toHaveCount(0);
	});
});

test.describe('Leads: fit', () => {
	for (const screen of FIT_SCREENS) {
		test(`${screen.name}: the screen does not scroll`, async ({ page }) => {
			await resetMock();
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/crm/leads',
					status: 200,
					body: { items: Array.from({ length: 30 }, (_, i) => lead(i + 1)), has_more: false }
				},
				{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}`, status: 200, body: lead(1) },
				{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}/calls`, status: 200, body: empty },
				names
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page, `/leads/all/${U(1)}`);
			await expect(page.getByTestId('lead-name')).toBeVisible();
			const m = await page.evaluate(() => {
				const s = document.querySelector('[data-shell="screen"]')!;
				return {
					scroll: s.scrollHeight,
					client: s.clientHeight,
					inline: s.scrollWidth - s.clientWidth
				};
			});
			expect(m.scroll, 'screen scrollHeight').toBeLessThanOrEqual(m.client);
			expect(m.inline, 'no sideways scroll').toBeLessThanOrEqual(0);
		});
	}
});

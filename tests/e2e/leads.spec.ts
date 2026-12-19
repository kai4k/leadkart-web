import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { expectOpenRecordStays, SCREEN_SAMPLES, SHORT_SCREENS } from './helpers/screens';
import { TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import {
	fakeCustomerAccount,
	fakeMemberHit,
	fakeLead,
	fakePage,
	fakeReminder,
	fakeWorkItem,
	type Overrides
} from '../support/fake/playwright.ts';
import type { CrmLeadDto, ReminderDto } from '../../src/lib/api/generated/openapi-zod.ts';

/**
 * Leads (/leads/{view}/{id?}): one AppFrame of section nav, list and lead. Every fixture is a Go contract answer
 * (the mock refuses one Go could not send). What the web asks Go for is read back from the mock's call log.
 *
 *   List:    Go's keyset page, the filters in the URL and on the request, the view's own Go parameter
 *   Lead:    stones move the stage (POST /stage), a call is logged, a lead is lost with a reason
 *   Writes:  add (and its 409 duplicate_phone), edit, reassign, temperature, convert; reminders set, marked sent,
 *            cancelled, and the closed ones from their own read; the Tasks tab; the owner filter kept out of the URL
 *   Scope:   a lead outside the caller's scope is the not-found state; a view the caller may not read is not offered
 *   Fit:     no scroll of the screen from 1280 x 768 up; below, every control reachable
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000005${String(n).padStart(2, '0')}`;
const MANAGE = ['crm.leads.read', 'crm.leads.manage', 'crm.leads.assign'];

/**
 * Lead `n` of the signed-in company, held by the signed-in member (named "Neha Verma" by `names`): the stage the
 * stones start from and the name the list shows are set here; the rest of the lead is generated from Go's contract.
 */
const lead = (n: number, over: Overrides<typeof CrmLeadDto> = {}) =>
	fakeLead({
		id: U(n),
		tenant_id: TEST_TENANT_ID,
		stage: 'contacted',
		contact_name: `${['Mahesh Agarwal', 'Sunita Jain', 'Rakesh Gupta'][n % 3]} ${n}`,
		assignee_membership_id: TEST_MEMBERSHIP_ID,
		...over
	});
/** A page of leads 1..n, as Go's keyset list answers it. */
const leads = (n: number) => fakePage((i) => lead(i + 1), n, { sort: 'created:desc' });

const names = {
	method: 'GET' as const,
	path: '/api/v1/users/names',
	status: 200,
	body: { names: [{ id: TEST_MEMBERSHIP_ID, display_name: 'Neha Verma', status: 'active' }] }
};
const empty = { items: [], has_more: false, sort: 'created:desc' };

async function open(page: Page, path: string, permissions = MANAGE) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

test.describe('Leads: the list', () => {
	test('reads Go’s page, names the owner from one names call and opens a lead in the same frame', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: leads(2)
			},
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}`, status: 200, body: lead(1) },
			// the open lead's first tab, its calls
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}/calls`, status: 200, body: empty },
			names
		]);
		await open(page, '/leads');
		await expect(page).toHaveURL(/\/leads\/all$/);
		const list = page.getByTestId('leads-list');
		await expect(list.getByText('Sunita Jain 1')).toBeVisible();
		await expect(list.getByText('Neha Verma').first()).toBeVisible();
		await list.getByRole('link', { name: /^Sunita Jain 1/ }).click();
		await expect(page).toHaveURL(new RegExp(`/leads/all/${U(1)}$`));
		await expect(page.getByTestId('lead-name')).toHaveText('Sunita Jain 1');
		// the list stays beside the lead
		await expect(list.getByText('Rakesh Gupta 2')).toBeVisible();
	});

	test("an open lead shows the customer's credit account to a caller who may read payments, and no request without it (RCV-I12)", async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/crm/leads', status: 200, body: leads(2) },
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}`, status: 200, body: lead(1) },
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}/calls`, status: 200, body: empty },
			names,
			{
				method: 'GET',
				path: `/api/v1/orders/customer-accounts/${U(1)}`,
				status: 200,
				body: fakeCustomerAccount({
					customer_lead_id: U(1),
					customer_name: 'Sunita Jain 1',
					terms_days: null,
					effective_terms_days: 45,
					state: 'ok',
					exposure_paise: 0,
					overdue_paise: 0
				})
			}
		]);
		await open(page, `/leads/all/${U(1)}`, [...MANAGE, 'orders.payments.read']);
		const tray = page.getByTestId('customer-account');
		await expect(tray).toContainText('In good standing');
		await expect(tray).toContainText('45-day terms');
	});

	test('without the payments permission the lead shows no credit tray and asks Go nothing about it (RCV-I12)', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/crm/leads', status: 200, body: leads(2) },
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}`, status: 200, body: lead(1) },
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}/calls`, status: 200, body: empty },
			names
		]);
		await open(page, `/leads/all/${U(1)}`, MANAGE);
		await expect(page.getByTestId('lead-name')).toHaveText('Sunita Jain 1');
		await expect(page.getByTestId('customer-account')).toHaveCount(0);
		expect(
			(await listMockCalls()).filter((c) => c.path.includes('/customer-accounts/'))
		).toHaveLength(0);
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
		// the empty state offers to clear what narrowed it
		await page.getByRole('button', { name: 'Clear filters' }).click();
		await expect(page).not.toHaveURL(/stage=/);
		await page.goto('/leads/mine');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByTestId('leads-list')).toBeVisible();
		const reads = (await listMockCalls()).filter((c) => c.path === '/api/v1/crm/leads');
		expect(reads.some((c) => c.query.includes('stage=interested'))).toBe(true);
		expect(reads.some((c) => c.query.includes(`owner=${TEST_MEMBERSHIP_ID}`))).toBe(true);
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
		// Go's code has its own line (code-copy wins over the pane's generic 404 line)
		await expect(page.getByText(/This lead isn't in your view any more/)).toBeVisible();
	});
});

test.describe('Leads: one lead', () => {
	test.beforeEach(async () => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: leads(1)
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

/**
 * A manual reminder on lead 1 for the signed-in member, named by its notes. Due in 2099: the app reads the real
 * clock, the generator a fixed one, so a reminder that must not be overdue says so itself.
 */
const reminder = (n: number, over: Overrides<typeof ReminderDto> = {}) =>
	fakeReminder({
		id: U(n),
		tenant_id: TEST_TENANT_ID,
		lead_id: U(1),
		assigned_to_membership_id: TEST_MEMBERSHIP_ID,
		type: 'manual',
		state: 'pending',
		due_at: '2099-01-10T04:30:00Z',
		notes: `Reminder ${n}`,
		...over
	});
const OTHER = U(61);
const search = {
	method: 'GET' as const,
	path: '/api/v1/users/search',
	status: 200,
	body: { members: [fakeMemberHit({ membership_id: OTHER, display_name: 'Asha Rao' })] }
};
/** Picks a member in a member typeahead (the Combobox: open it, type in its filter, choose the option). */
async function pickMember(page: Page, label: string, name: string) {
	await page.getByRole('combobox', { name: label }).click();
	await page.getByRole('combobox', { name: /filter/i }).pressSequentially(name.slice(0, 4), {
		delay: 30
	});
	await page.getByRole('option', { name: new RegExp(name) }).click();
}
const sentTo = async (method: string, suffix: string) =>
	(await listMockCalls()).find((c) => c.method === method && c.path.endsWith(suffix));

test.describe('Leads: the writes (RW2-M24)', () => {
	test.beforeEach(async () => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: leads(1)
			},
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}`, status: 200, body: lead(1) },
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}/calls`, status: 200, body: empty },
			names
		]);
	});

	test('adds a lead (POST /crm/leads, 201 { id }) and opens it', async ({ page }) => {
		await registerMocks([
			{ method: 'POST', path: '/api/v1/crm/leads', status: 201, body: { id: U(5) } },
			{ method: 'GET', path: `/api/v1/crm/leads/${U(5)}`, status: 200, body: lead(5) },
			{ method: 'GET', path: `/api/v1/crm/leads/${U(5)}/calls`, status: 200, body: empty }
		]);
		await open(page, '/leads/all');
		await page.getByRole('button', { name: 'Add lead' }).click();
		await expect(page.getByText('It starts in New, held by you.')).toBeVisible();
		await page.getByLabel('Contact name').fill('Kavita Rathore');
		await page.getByLabel('Mobile').fill('+919876543299');
		await page.getByLabel('PIN code').fill('452001');
		await page.getByRole('button', { name: 'Add lead' }).last().click();
		await expect(page.getByText('Lead added')).toBeVisible();
		await expect(page).toHaveURL(new RegExp(`/leads/all/${U(5)}`));
		const sent = await sentTo('POST', '/api/v1/crm/leads');
		expect(JSON.parse(sent!.body)).toMatchObject({
			contact_name: 'Kavita Rathore',
			phone_e164: '+919876543299',
			pincode: '452001'
		});
	});

	test('a mobile another lead holds is said, with a link to that lead (409 duplicate_phone)', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/crm/leads',
				status: 409,
				body: { error: 'duplicate_phone', message: 'raw', existing_lead_id: U(2) }
			}
		]);
		await open(page, '/leads/all');
		await page.getByRole('button', { name: 'Add lead' }).click();
		// the sheet is open before it is typed into: a form is reset as it opens, and a field filled before that is wiped
		// (WebKit on a loaded runner), which left the submit refused for the empty name instead of answered by Go
		await expect(page.getByText('It starts in New, held by you.')).toBeVisible();
		await page.getByLabel('Contact name').fill('Kavita Rathore');
		await page.getByLabel('Mobile').fill('+919876543212');
		await page.getByLabel('PIN code').fill('452001');
		await page.getByRole('button', { name: 'Add lead' }).last().click();
		await expect(page.getByText('Another lead already has this mobile number.')).toBeVisible();
		await expect(
			page.getByRole('link', { name: 'Open the lead with this number' })
		).toHaveAttribute('href', `/leads/${U(2)}`);
	});

	test('a GSTIN typed on a new lead fills its state and PAN, and a refusal lands on its field', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/crm/leads',
				status: 422,
				body: { error: 'validation_failed', errors: { state_code: ['gstin_state_mismatch'] } }
			}
		]);
		await open(page, '/leads/all');
		await page.getByRole('button', { name: 'Add lead' }).click();
		await expect(page.getByText('It starts in New, held by you.')).toBeVisible();
		await page.getByLabel('Contact name').fill('Kavita Rathore');
		await page.getByLabel('Mobile').fill('+919876543299');
		await page.getByLabel('PIN code').fill('452001');
		await page.getByLabel('GSTIN').fill('27abcpe1234f1z5');
		await expect(page.getByLabel('State')).toHaveValue('27');
		await expect(page.getByLabel('PAN')).toHaveValue('ABCPE1234F');
		await page.getByRole('button', { name: 'Add lead' }).last().click();
		await expect(page.getByText('The GSTIN belongs to another state.').first()).toBeVisible();
		await expect(page.getByLabel('State')).toHaveAttribute('aria-invalid', 'true');
		const sent = await sentTo('POST', '/api/v1/crm/leads');
		expect(JSON.parse(sent!.body)).toMatchObject({
			gstin: '27ABCPE1234F1Z5',
			pan_number: 'ABCPE1234F',
			state_code: '27'
		});
	});

	test("a lead's state is picked from Go's one list and sent as its GST code; a lead without one says so (GOR-I1)", async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/crm/leads/${U(1)}`,
				status: 200,
				body: lead(1, { state_code: undefined, state: undefined })
			},
			{
				method: 'PATCH',
				path: `/api/v1/crm/leads/${U(1)}`,
				status: 200,
				body: lead(1, { state_code: '27', state: 'Maharashtra' })
			}
		]);
		await open(page, `/leads/all/${U(1)}`);
		await expect(page.getByTestId('lead-detail')).toContainText('State not set');
		await page.getByRole('button', { name: 'Edit', exact: true }).click();
		await page.getByLabel('State').selectOption({ label: 'Maharashtra' });
		await page.getByRole('button', { name: 'Save changes' }).click();
		await expect(page.getByText('Lead updated')).toBeVisible();
		await expect(page.getByTestId('lead-detail')).toContainText('Maharashtra (27)');
		const sent = await sentTo('PATCH', `/crm/leads/${U(1)}`);
		expect(JSON.parse(sent!.body)).toMatchObject({ state_code: '27' });
	});

	test('a state Go does not take is said on the state field (422 state_code_invalid)', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/crm/leads',
				status: 422,
				body: { error: 'state_code_invalid', message: 'raw' }
			}
		]);
		await open(page, '/leads/all');
		await page.getByRole('button', { name: 'Add lead' }).click();
		await expect(page.getByText('It starts in New, held by you.')).toBeVisible();
		await page.getByLabel('Contact name').fill('Kavita Rathore');
		await page.getByLabel('Mobile').fill('+919876543299');
		await page.getByLabel('PIN code').fill('452001');
		await page.getByLabel('State').selectOption({ label: 'Gujarat' });
		await page.getByRole('button', { name: 'Add lead' }).last().click();
		await expect(page.getByLabel('State')).toHaveAttribute('aria-invalid', 'true');
		await expect(page.getByText('Pick the state from the list.').first()).toBeVisible();
		const sent = await sentTo('POST', '/api/v1/crm/leads');
		expect(JSON.parse(sent!.body)).toMatchObject({ state_code: '24' });
	});

	test('edits a lead with PATCH and shows the answer', async ({ page }) => {
		await registerMocks([
			{
				method: 'PATCH',
				path: `/api/v1/crm/leads/${U(1)}`,
				status: 200,
				body: lead(1, { contact_name: 'Sunita Jain-Rao' })
			}
		]);
		await open(page, `/leads/all/${U(1)}`);
		await page.getByRole('button', { name: 'Edit', exact: true }).click();
		await page.getByLabel('Contact name').fill('Sunita Jain-Rao');
		await page.getByRole('button', { name: 'Save changes' }).click();
		await expect(page.getByText('Lead updated')).toBeVisible();
		await expect(page.getByTestId('lead-name')).toHaveText('Sunita Jain-Rao');
		const sent = await sentTo('PATCH', `/crm/leads/${U(1)}`);
		expect(JSON.parse(sent!.body)).toMatchObject({ contact_name: 'Sunita Jain-Rao' });
	});

	test('reassigns a lead to a member Go lists (POST /assign)', async ({ page }) => {
		await registerMocks([
			search,
			{
				method: 'POST',
				path: `/api/v1/crm/leads/${U(1)}/assign`,
				status: 200,
				body: { assignment_id: U(60), assignee_membership_id: OTHER }
			}
		]);
		await open(page, `/leads/all/${U(1)}`);
		await page.getByRole('button', { name: 'Reassign' }).click();
		await pickMember(page, 'New owner', 'Asha Rao');
		await page.getByLabel(/reason/i).fill('Closer to Indore');
		await page.getByRole('button', { name: 'Reassign', exact: true }).last().click();
		await expect(page.getByText('Lead reassigned')).toBeVisible();
		const sent = await sentTo('POST', '/assign');
		expect(JSON.parse(sent!.body)).toEqual({
			assignee_membership_id: OTHER,
			reason: 'Closer to Indore'
		});
	});

	test('changes the temperature (POST /temperature)', async ({ page }) => {
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/crm/leads/${U(1)}/temperature`,
				status: 200,
				body: lead(1, { temperature: 'hot' })
			}
		]);
		await open(page, `/leads/all/${U(1)}`);
		await page.getByLabel('Temperature').selectOption('hot');
		await expect(page.getByText('Temperature updated')).toBeVisible();
		const sent = await sentTo('POST', '/temperature');
		expect(JSON.parse(sent!.body)).toEqual({ new_temperature: 'hot' });
	});

	test('converts a lead after a confirmation (POST /convert)', async ({ page }) => {
		await registerMocks([
			{
				method: 'POST',
				path: `/api/v1/crm/leads/${U(1)}/convert`,
				status: 200,
				body: lead(1, { stage: 'converted' })
			}
		]);
		await open(page, `/leads/all/${U(1)}`);
		await page.getByRole('button', { name: 'Converted' }).click();
		await page.getByRole('button', { name: 'Convert', exact: true }).click();
		await expect(page.getByText('Lead converted')).toBeVisible();
		expect(await sentTo('POST', '/convert')).toBeDefined();
	});

	test.describe('reminders', () => {
		test.beforeEach(async () => {
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/crm/reminders',
					status: 200,
					body: fakePage(() => reminder(40), 1, { sort: 'due:asc' })
				},
				{
					method: 'GET',
					path: `/api/v1/crm/leads/${U(1)}/closed-reminders`,
					status: 200,
					body: fakePage(() => reminder(41, { state: 'sent' }), 1, { sort: 'due:asc' })
				},
				{
					method: 'GET',
					path: `/api/v1/crm/leads/${U(1)}/reminder-assignments`,
					status: 200,
					body: empty
				}
			]);
		});

		test('lists the pending ones and the closed ones from their own Go read', async ({ page }) => {
			await open(page, `/leads/all/${U(1)}?tab=reminders`);
			await expect(page.getByTestId('pending-reminders').getByText('Reminder 40')).toBeVisible();
			const closed = page.getByTestId('closed-reminders');
			await expect(closed.getByText('Reminder 41')).toBeVisible();
			await expect(closed.getByText('Sent')).toBeVisible();
			// a closed reminder takes no more action
			await expect(closed.getByRole('button', { name: /Mark sent|Cancel/ })).toHaveCount(0);
			expect(await sentTo('GET', `/crm/leads/${U(1)}/closed-reminders`)).toBeDefined();
		});

		test("a tab changed in the open lead is the lead's: closing goes Back to the list, which carries no tab (RR-I1)", async ({
			page
		}) => {
			// one pane: the lead is the milk sheet over the list, and the sheet closes with Escape
			await page.setViewportSize({ width: 500, height: 800 });
			await open(page, '/leads/all?stage=new');
			await page
				.getByTestId('leads-list')
				.getByRole('link', { name: /^Sunita Jain 1/ })
				.click();
			const sheet = page.getByRole('dialog', { name: 'Lead' });
			await expect(sheet.getByTestId('lead-name')).toHaveText('Sunita Jain 1');
			await sheet.getByRole('tab', { name: 'Reminders' }).click();
			await expect(page).toHaveURL(/[?&]tab=reminders/);
			await expect(sheet.getByTestId('pending-reminders')).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(sheet).toHaveCount(0);
			expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(
				'/leads/all?stage=new'
			);
			// the close went Back (the lead is the Forward entry), it did not rewrite the list entry in place
			await page.goForward();
			await expect(page.getByRole('dialog', { name: 'Lead' }).getByTestId('lead-name')).toHaveText(
				'Sunita Jain 1'
			);
		});

		test('a failed closed read says so and offers a retry', async ({ page }) => {
			await registerMocks([
				{
					method: 'GET',
					path: `/api/v1/crm/leads/${U(1)}/closed-reminders`,
					status: 500,
					body: { error: 'internal_error' }
				}
			]);
			await open(page, `/leads/all/${U(1)}?tab=reminders`);
			const closed = page.getByTestId('closed-reminders');
			await expect(closed.getByRole('alert')).toBeVisible();
			await expect(closed.getByRole('button', { name: /try again/i })).toBeVisible();
		});

		test('sets a reminder at the picked time in India (POST /reminders)', async ({ page }) => {
			await registerMocks([
				{
					method: 'POST',
					path: `/api/v1/crm/leads/${U(1)}/reminders`,
					status: 201,
					body: { reminder_id: U(42) }
				}
			]);
			await open(page, `/leads/all/${U(1)}?tab=reminders`);
			await page.getByRole('button', { name: 'Set reminder' }).click();
			// the Day field is typed day / month / year into its segments
			const dialog = page.getByRole('dialog');
			await dialog.locator('[data-segment]:not([data-segment="literal"])').first().click();
			// (a day the field offers: its years run to ten years ahead, so 2099 is no date it takes)
			await page.keyboard.type('10012030');
			await page.getByLabel('Time').selectOption('10:00');
			await page.getByRole('button', { name: 'Set reminder' }).last().click();
			await expect(page.getByText('Reminder set')).toBeVisible();
			const sent = await sentTo('POST', '/reminders');
			expect(JSON.parse(sent!.body)).toMatchObject({
				assigned_to_membership_id: TEST_MEMBERSHIP_ID,
				due_at: '2030-01-10T04:30:00.000Z'
			});
		});

		test('marks a reminder sent (204) and cancels one with a reason (204)', async ({ page }) => {
			await registerMocks([
				{ method: 'POST', path: `/api/v1/crm/reminders/${U(40)}/sent`, status: 204 },
				{ method: 'POST', path: `/api/v1/crm/reminders/${U(40)}/cancel`, status: 204 }
			]);
			await open(page, `/leads/all/${U(1)}?tab=reminders`);
			const pending = page.getByTestId('pending-reminders');
			await pending.getByRole('button', { name: 'Mark sent' }).click();
			await expect(page.getByText('Reminder marked sent')).toBeVisible();
			await pending.getByRole('button', { name: 'Cancel' }).click();
			await page.getByLabel('Reason').fill('Spoke today');
			await page.getByRole('button', { name: 'Cancel reminder' }).click();
			await expect(page.getByText('Reminder cancelled')).toBeVisible();
			expect(await sentTo('POST', `/reminders/${U(40)}/sent`)).toBeDefined();
			const cancel = await sentTo('POST', `/reminders/${U(40)}/cancel`);
			expect(JSON.parse(cancel!.body)).toEqual({ reason: 'Spoke today' });
		});
	});

	test('the Tasks tab lists the open tasks about the lead, only with task read', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/tasks/work-items',
				status: 200,
				body: fakePage(
					() =>
						fakeWorkItem({
							id: U(70),
							tenant_id: TEST_TENANT_ID,
							state: 'in_progress',
							title: 'Send the price list',
							assigned_to_membership_id: TEST_MEMBERSHIP_ID,
							// the app reads the real clock: an open task due in 2099 is never overdue
							due_at: '2099-01-10T04:30:00Z',
							lead_id: U(1)
						}),
					1,
					{ sort: 'due:asc' }
				)
			}
		]);
		await open(page, `/leads/all/${U(1)}`, [...MANAGE, 'tasks.work_items.read']);
		await page.getByRole('tab', { name: 'Tasks' }).click();
		const tasks = page.getByTestId('lead-tasks');
		await expect(tasks.getByText('Send the price list')).toBeVisible();
		await expect(tasks.getByText('In progress')).toBeVisible();
		const read = await sentTo('GET', '/api/v1/tasks/work-items');
		expect(new URLSearchParams(read!.query).get('lead_id')).toBe(U(1));

		await open(page, `/leads/all/${U(1)}`);
		await expect(page.getByRole('tab', { name: 'Tasks' })).toHaveCount(0);
	});

	test('the owner filter is page state: the list asks Go for the owner, the URL never names them', async ({
		page
	}) => {
		await registerMocks([
			search,
			{
				...names,
				body: {
					names: [...names.body.names, { id: OTHER, display_name: 'Asha Rao', status: 'active' }]
				}
			}
		]);
		await open(page, '/leads/all');
		await page.getByRole('button', { name: 'Filters' }).click();
		await pickMember(page, 'Owner', 'Asha Rao');
		await expect(page.getByText('Owner:')).toBeVisible();
		await expect
			.poll(async () =>
				(await listMockCalls()).some(
					(c) => c.path === '/api/v1/crm/leads' && c.query.includes(`owner=${OTHER}`)
				)
			)
			.toBe(true);
		expect(page.url()).not.toContain(OTHER);
	});
});

test.describe('Leads: fit', () => {
	/** 30 leads with the first one open, on a screen of the given size */
	async function openLead(page: Page, screen: { width: number; height: number }) {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: leads(30)
			},
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}`, status: 200, body: lead(1) },
			{ method: 'GET', path: `/api/v1/crm/leads/${U(1)}/calls`, status: 200, body: empty },
			names
		]);
		await page.setViewportSize({ width: screen.width, height: screen.height });
		await open(page, `/leads/all/${U(1)}`);
	}

	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: ${screen.promise}`, async ({ page }) => {
			await openLead(page, screen);
			await screen.expectScreen(page, page.getByTestId('lead-name'));
		});
	}

	test(`${SHORT_SCREENS[0].name}: the open lead stays in sight while the list scrolls to its end`, async ({
		page
	}) => {
		await openLead(page, SHORT_SCREENS[0]);
		await expectOpenRecordStays(page, page.getByTestId('lead-name'));
	});
});

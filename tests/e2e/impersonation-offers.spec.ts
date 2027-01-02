import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeUserDto, TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import { memberReads, NO_LEAVER_REPORTS } from './helpers/member-reads';
import {
	fake,
	fakeApproval,
	fakeEmailChangeRequest,
	fakeInvoice,
	fakeOrder,
	fakeOrderLine,
	fakePage,
	fakePermissionRequest,
	fakeQuotation
} from '../support/fake/playwright.ts';
import { EmployeeDocument } from '../../src/lib/api/generated/contract/users';
import {
	MarketplaceLeadDetailDto,
	LeadWalletResponse,
	MarketplaceLeadDto
} from '../../src/lib/api/generated/openapi-zod';
import { SavedViewDto } from '../../src/lib/api/generated/contract/saved-views';
import { RecordSearchResponse } from '../../src/lib/api/generated/contract/search';

/**
 * Under an impersonation session Go refuses every operation its spec flags `x-impersonation-refused`: the web
 * offers none of them (PBI-100). Each test reaches the screen that holds the action and finds the screen, not it.
 */

const U = (n: number) => `00000000-0000-4000-8000-000000000a${String(n).padStart(2, '0')}`;
const OTHER = U(99);

async function open(page: Page, path: string, permissions: string[] = []) {
	await signInAsTier(page, {
		tier: 'tenant-admin',
		permissions,
		impersonation: { session_id: U(90), tenant_display_name: 'Sunrise Pharma' }
	});
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });

const item = fakeOrderLine(
	{
		product_id: U(50),
		quantity: 10,
		unit_sale_paise: 12_500,
		list_rate_paise: 12_500,
		discount_bps: 0,
		gst_rate_bps: 1800
	},
	{ seed: 'impersonation-offers: the one line' }
);
const listOf = <T>(...rows: T[]) =>
	fakePage((i) => rows[i] as T, rows.length, { sort: 'created:desc' });

test('saved views: a list offers to open a view, not to write one', async ({ page }) => {
	await registerMocks([
		{ method: 'GET', path: '/api/v1/orders/orders', status: 200, body: listOf() },
		{
			method: 'GET',
			path: '/api/v1/saved-views',
			status: 200,
			body: {
				has_more: false,
				items: [
					fake(SavedViewDto, {
						id: U(1),
						list_key: 'orders.orders',
						name: 'Mine this week',
						payload: { v: 1, layout: 'list' },
						visibility: 'private',
						mine: true,
						is_default: false
					})
				]
			}
		}
	]);
	await open(page, '/orders/orders', ['orders.orders.read']);
	await page.getByTestId('saved-views-menu').click();
	await expect(page.getByRole('menuitemradio', { name: 'Mine this week' })).toBeVisible();
	await expect(page.getByRole('menuitem')).toHaveCount(0);
});

test('search: the palette asks only for records, which Go allows', async ({ page }) => {
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/search/records',
			status: 200,
			body: fake(RecordSearchResponse, { groups: [], has_partial: false })
		}
	]);
	await open(page, '/home');
	await page.keyboard.press('Control+k');
	await page.getByRole('dialog').getByRole('combobox').fill('gupta');
	await expect
		.poll(async () => (await listMockCalls()).map((c) => c.path))
		.toContain('/api/v1/search/records');
	expect((await listMockCalls()).map((c) => c.path)).not.toContain('/api/v1/search');
});

const NAMES = {
	method: 'GET',
	path: '/api/v1/users/names',
	status: 200,
	body: { names: [{ id: OTHER, display_name: 'Ravi Kumar', status: 'active' }] }
} as const;

const permissionRequest = (over: Record<string, unknown>) =>
	fakePermissionRequest({
		id: U(2),
		tenant_id: TEST_TENANT_ID,
		permission: 'identity.users.create',
		state: 'pending',
		...over
	});

for (const [name, box, requester, hidden] of [
	['my own', 'mine', TEST_MEMBERSHIP_ID, [/cancel request/i]],
	['one to decide', 'queue', OTHER, [/^approve$/i, /^deny$/i]]
] as const) {
	test(`permission requests: ${name} is read-only, and none is raised`, async ({ page }) => {
		const req = permissionRequest({ requester_membership_id: requester });
		await registerMocks([
			NAMES,
			{
				method: 'GET',
				path: `/api/v1/permission-requests/${req.id}`,
				status: 200,
				body: { ...req, can_approve: box === 'queue' }
			},
			{
				method: 'GET',
				path: '/api/v1/permission-requests',
				status: 200,
				body: {
					requests: [{ ...req, can_approve: box === 'queue' }],
					has_more: false,
					sort: 'created:asc'
				}
			}
		]);
		await open(page, `/approvals/${box}/permissions/${req.id}`);
		await expect(page.getByTestId('permission-request-detail')).toBeVisible();
		await expect(page.getByTestId('permission-requests-list').getByRole('link')).toHaveCount(1);
		for (const action of hidden) await expect(button(page, action)).toHaveCount(0);
		await expect(button(page, /request permission|new request/i)).toHaveCount(0);
	});
}

for (const [name, requester, hidden] of [
	['my own', TEST_MEMBERSHIP_ID, ['Withdraw']],
	['one to decide', OTHER, ['Approve', 'Deny']]
] as const) {
	test(`email change: ${name} is read-only`, async ({ page }) => {
		const req = fakeEmailChangeRequest({
			id: U(3),
			tenant_id: TEST_TENANT_ID,
			requester_membership_id: requester,
			new_email: 'asha.rao@sunrisepharma.in',
			approver: 'company',
			state: 'pending'
		});
		await registerMocks([
			NAMES,
			{
				method: 'GET',
				path: '/api/v1/email-change-requests',
				status: 200,
				body: { requests: [req], has_more: false }
			},
			{ method: 'GET', path: `/api/v1/email-change-requests/${U(3)}`, status: 200, body: req }
		]);
		const box = requester === OTHER ? 'queue' : 'mine';
		await open(page, `/approvals/${box}/email-changes/${U(3)}`, [
			'identity.users.view',
			'identity.users.update'
		]);
		await expect(page.getByTestId('email-change-detail')).toContainText('asha.rao@');
		for (const action of hidden) await expect(button(page, action)).toHaveCount(0);
	});
}

async function openMember(page: Page, status: 'active' | 'left') {
	const member = fakeUserDto({
		membership_id: U(10),
		person_id: U(60),
		tenant_id: TEST_TENANT_ID,
		email: 'meera@sunrisepharma.in',
		first_name: 'Meera',
		last_name: 'Iyer',
		status
	});
	await registerMocks([
		{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
		NO_LEAVER_REPORTS,
		{
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: {
				users: [member],
				has_more: false,
				status_counts: { active: 1, inactive: 0, left: 1 }
			}
		},
		{ method: 'GET', path: `/api/v1/users/${U(10)}`, status: 200, body: member },
		...memberReads(U(10)),
		{
			method: 'GET',
			path: '/api/v1/users',
			query: { reports_to: U(10) },
			status: 200,
			body: { users: [], has_more: false }
		}
	]);
	await open(page, status === 'left' ? '/settings/users?status=left' : '/settings/users', [
		'identity.users.view',
		'identity.users.update',
		'identity.users.reactivate',
		'identity.roles.view'
	]);
	await page.getByRole('button', { name: /Meera Iyer/ }).click();
	await expect(page.getByTestId('member-detail')).toContainText('meera@sunrisepharma.in');
}

test('team: no password reset or email change for a member', async ({ page }) => {
	await openMember(page, 'active');
	await expect(button(page, 'Reset password')).toHaveCount(0);
	await expect(button(page, 'Change email')).toHaveCount(0);
});

test('team: no reactivation of a leaver', async ({ page }) => {
	await openMember(page, 'left');
	await expect(button(page, 'Reactivate')).toHaveCount(0);
});

test('employee documents: listed, not downloadable', async ({ page }) => {
	await registerMocks([
		{
			method: 'GET',
			path: `/api/v1/users/${TEST_MEMBERSHIP_ID}/documents`,
			status: 200,
			body: {
				items: [fake(EmployeeDocument, { id: U(4), title: 'Offer 2026', kind: 'offer_letter' })],
				has_more: false
			}
		}
	]);
	await open(page, '/settings/account/profile');
	await expect(page.getByText('Offer 2026')).toBeVisible();
	await expect(button(page, 'Download Offer 2026')).toHaveCount(0);
});

test('quotation above the limit: no approval is asked for', async ({ page }) => {
	const draft = fakeQuotation({
		id: U(20),
		tenant_id: TEST_TENANT_ID,
		state: 'draft',
		items: [{ ...item, discount_bps: 800 }],
		discount: { bps: 800, limit_bps: 500 }
	});
	await registerMocks([
		{ method: 'GET', path: '/api/v1/orders/quotations', status: 200, body: listOf(draft) },
		{ method: 'GET', path: `/api/v1/orders/quotations/${U(20)}`, status: 200, body: draft }
	]);
	await open(page, `/orders/quotations/${U(20)}`, [
		'orders.orders.read',
		'orders.quotations.read',
		'orders.quotations.manage'
	]);
	await expect(page.getByTestId('discount-tray')).toContainText('above your 5% limit');
	await expect(button(page, 'Ask for approval')).toHaveCount(0);
});

test('order: no balance is written off', async ({ page }) => {
	const order = fakeOrder({
		id: U(30),
		tenant_id: TEST_TENANT_ID,
		state: 'delivered',
		items: [item],
		receivable: {
			billed_paise: 140_000,
			received_paise: 25_000,
			applied_in_paise: 0,
			applied_out_paise: 0,
			credited_paise: 0,
			written_off_paise: 0,
			charges_paise: 0,
			outstanding_paise: 115_000
		}
	});
	const orderPath = `/api/v1/orders/orders/${U(30)}`;
	await registerMocks([
		{ method: 'GET', path: '/api/v1/orders/orders', status: 200, body: listOf(order) },
		{ method: 'GET', path: orderPath, status: 200, body: order },
		{
			method: 'GET',
			path: `${orderPath}/payments`,
			status: 200,
			body: { has_more: false, payments: [] }
		},
		{
			method: 'GET',
			path: `${orderPath}/invoice`,
			status: 200,
			body: fakeInvoice({ id: U(31), order_id: U(30), items: [item] })
		},
		{
			method: 'GET',
			path: `${orderPath}/credit-notes`,
			status: 200,
			body: { has_more: false, credit_notes: [] }
		},
		{
			method: 'GET',
			path: '/api/v1/orders/receipts',
			status: 200,
			body: { items: [], has_more: false, sort: 'date:desc' }
		},
		{
			method: 'GET',
			path: `${orderPath}/write-offs`,
			status: 200,
			body: { items: [], has_more: false }
		}
	]);
	await open(page, `/orders/orders/${U(30)}`, [
		'orders.orders.read',
		'orders.payments.read',
		'orders.invoices.read',
		'orders.write_offs.manage'
	]);
	await expect(page.getByTestId('order-detail')).toContainText('INV-');
	await expect(button(page, 'Write off balance…')).toHaveCount(0);
});

for (const [name, can, hidden] of [
	['to decide', { can_decide: true, can_withdraw: false }, ['Approve', 'Reject']],
	['my own', { can_decide: false, can_withdraw: true }, ['Withdraw']]
] as const) {
	test(`order approval ${name}: read-only`, async ({ page }) => {
		const approval = fakeApproval({
			id: U(5),
			kind: 'discount',
			state: 'pending',
			ref: 'QT-0935',
			quotation_id: U(20),
			revision_number: 2,
			value: 800,
			limit: 500,
			reason: 'Matching the distributor rate',
			...can
		});
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/orders/approvals',
				status: 200,
				body: { ...listOf(approval), sort: 'created:asc' }
			},
			{ method: 'GET', path: `/api/v1/orders/approvals/${U(5)}`, status: 200, body: approval }
		]);
		const box = can.can_decide ? 'queue' : 'mine';
		await open(page, `/approvals/${box}/discounts/${U(5)}`, ['orders.discounts.approve']);
		await expect(page.getByTestId('approval-detail')).toContainText('distributor rate');
		for (const action of hidden) await expect(button(page, action)).toHaveCount(0);
		// no bulk approve either: its rows cannot be ticked
		await expect(page.getByRole('checkbox', { name: /^Select/ })).toHaveCount(0);
	});
}

test('marketplace: a lead is read, not bought', async ({ page }) => {
	const lead = fake(MarketplaceLeadDto, { id: U(6) });
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/lead-wallet',
			status: 200,
			body: fake(LeadWalletResponse, {
				mode: 'complimentary',
				allowance_total: 50,
				allowance_used: 12,
				allowance_left: 38,
				ends_on: '2027-03-31',
				daily_cap: null,
				block: null
			})
		},
		{
			method: 'GET',
			path: '/api/v1/marketplace/leads',
			status: 200,
			body: { items: [lead], has_more: false, sort: 'last_verified_at:desc', account_block: null }
		},
		{
			method: 'GET',
			path: `/api/v1/marketplace/leads/${U(6)}`,
			status: 200,
			body: fake(MarketplaceLeadDetailDto, {
				...lead,
				owned: false,
				purchase: null,
				verification_calls: []
			})
		}
	]);
	await open(page, `/marketplace/browse/${U(6)}`, [
		'marketplace.leads.browse',
		'marketplace.leads.purchase'
	]);
	await expect(page.getByTestId('lead-title')).toBeVisible();
	await expect(button(page, /^buy/i)).toHaveCount(0);
});

test('list exports: not offered', async ({ page }) => {
	await registerMocks([
		{ method: 'GET', path: '/api/v1/orders/orders', status: 200, body: listOf() }
	]);
	await open(page, '/orders/orders', ['orders.orders.read', 'orders.orders.export']);
	await expect(page.getByRole('searchbox').first()).toBeVisible();
	await expect(button(page, /export/i)).toHaveCount(0);
});

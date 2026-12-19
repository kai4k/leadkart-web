import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { listMockCalls, registerMocks } from './helpers/mock';
import { TEST_TENANT_ID, TEST_TENANT_SLUG } from './helpers/fake-jwt';
import { fake, fakePage } from '../support/fake/playwright.ts';
import {
	CatalogueLeadDetailDto,
	ContactDetailDto,
	TierDto,
	UnverifiedContactDto
} from '#lib/api/generated/contract/platform.ts';

/**
 * Staff Supply app (marketplace spec 2.4): a queue of contacts, one record with its calls, and the refusals that
 * name another record. Go's contract is proven in `tests/live`; these cover the pages only.
 */

const ID = '00000000-0000-4000-8000-0000000000c1';
const AT = '2026-12-18T09:00:00Z';

const ROW = fake(UnverifiedContactDto, {
	id: ID,
	contact_name: 'Ramesh Kumar',
	mobile_e164: '+919876543210',
	state: 'new',
	city: 'Ambala',
	state_geo: 'Haryana',
	created_at: AT,
	do_not_contact: false,
	callback_at: null,
	callback_end_at: null
});
const CONTACT = fake(ContactDetailDto, {
	...ROW,
	publishing: false,
	platform_lead_id: null,
	verified_at: null,
	rejected_at: null,
	rejection_reason: '',
	rejection_reason_code: '',
	do_not_contact_mark: { on: false, reason: '', set_at: null, set_by_membership_id: null },
	duplicates: [],
	duplicates_more: false,
	calls_count: 0
});

async function staff(page: Page) {
	await signInAsTier(page, {
		tier: 'platform-super',
		permissions: ['platform.unverified_contacts.manage'],
		is_super_user: true,
		tenant_id: TEST_TENANT_ID,
		tenant_slug: TEST_TENANT_SLUG
	});
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/platform/unverified-contacts',
			status: 200,
			body: { ...fakePage(() => ROW, 1, { sort: 'created_at:desc' }), view: 'browse' }
		},
		{
			method: 'GET',
			path: `/api/v1/platform/unverified-contacts/${ID}`,
			status: 200,
			body: CONTACT
		},
		{
			method: 'GET',
			path: `/api/v1/platform/unverified-contacts/${ID}/calls`,
			status: 200,
			body: fakePage(() => null, 0, { sort: 'logged_at:desc' })
		},
		// Verify names the tier defaults, so a verifier reads them too
		{ method: 'GET', path: '/api/v1/platform/catalogue/tiers', status: 200, body: TIERS },
		{
			method: 'POST',
			path: `/api/v1/platform/unverified-contacts/${ID}/do-not-contact`,
			status: 200,
			body: { ...CONTACT, do_not_contact: true }
		}
	]);
}

test('the queue opens a contact', async ({ page }) => {
	await staff(page);
	await page.goto('/supply/queue');
	await page.getByText('Ramesh Kumar').first().click();
	await expect(page).toHaveURL(new RegExp(`/supply/queue/${ID}$`));
	await expect(page.getByRole('button', { name: 'Log call' })).toBeVisible();
});

test('do not contact needs a reason', async ({ page }) => {
	await staff(page);
	await page.goto(`/supply/queue/${ID}`);
	await page.getByRole('button', { name: 'Do not contact' }).click();
	const dialog = page.getByRole('alertdialog');
	await dialog.getByRole('textbox').fill('Asked us to stop calling');
	await dialog.getByRole('button', { name: 'Do not contact' }).click();
	await expect
		.poll(async () =>
			(await listMockCalls()).some(
				(call) => call.method === 'POST' && call.path.endsWith('/do-not-contact')
			)
		)
		.toBe(true);
});

const LEAD_ID = '00000000-0000-4000-8000-0000000000e1';
const LEAD = fake(CatalogueLeadDetailDto, {
	id: LEAD_ID,
	source_contact_id: ID,
	contact_name: 'Ramesh Kumar',
	mobile_e164: '+919876543210',
	email: '',
	pincode: '133001',
	city: 'Ambala',
	district: 'Ambala',
	state: 'Haryana',
	street: '',
	business_type: '',
	medicine_system: '',
	product_ranges: [],
	dosage_forms: [],
	order_value: '',
	buy_timeline: '',
	has_drug_licence: true,
	has_gst: false,
	gst_verified: false,
	tier: 'standard',
	sale_limit: 6,
	purchase_count: 2,
	slots_left: 4,
	base_price_paisa: 50000,
	price_override_paisa: null,
	current_price_paisa: 50000,
	listing_state: 'listed',
	unlisted_reason: null,
	last_verified_at: AT,
	verified_via: 'call',
	consent_recorded: true,
	public_note: '',
	do_not_contact: false,
	buyers: []
});
const TIERS = [
	fake(
		TierDto,
		{
			code: 'standard',
			default_sale_limit: 6,
			base_price_paisa: 50000,
			updated_at: AT,
			updated_by: null
		},
		{ seed: 1 }
	)
];

async function catalogueStaff(page: Page) {
	await signInAsTier(page, {
		tier: 'platform-super',
		permissions: ['platform.marketplace_catalogue.manage'],
		is_super_user: true,
		tenant_id: TEST_TENANT_ID,
		tenant_slug: TEST_TENANT_SLUG
	});
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/platform/catalogue/leads',
			status: 200,
			body: fakePage(() => LEAD, 1, { sort: 'last_verified_at:desc' })
		},
		{ method: 'GET', path: `/api/v1/platform/catalogue/leads/${LEAD_ID}`, status: 200, body: LEAD },
		{ method: 'GET', path: '/api/v1/platform/catalogue/tiers', status: 200, body: TIERS },
		{
			method: 'POST',
			path: `/api/v1/platform/catalogue/leads/${LEAD_ID}/unlist`,
			status: 200,
			body: { ...LEAD, listing_state: 'unlisted', unlisted_reason: 'Wrong city' }
		}
	]);
}

test('unlisting a lead asks why', async ({ page }) => {
	await catalogueStaff(page);
	await page.goto(`/supply/catalogue/${LEAD_ID}`);
	await page.getByRole('button', { name: 'Unlist', exact: true }).click();
	const dialog = page.getByRole('alertdialog');
	await dialog.getByRole('textbox').fill('Wrong city');
	await dialog.getByRole('button', { name: 'Unlist', exact: true }).click();
	await expect
		.poll(async () =>
			(await listMockCalls()).some(
				(call) => call.method === 'POST' && call.path.endsWith('/unlist')
			)
		)
		.toBe(true);
});

test('tiers say who a change applies to', async ({ page }) => {
	await catalogueStaff(page);
	await page.goto('/supply/tiers');
	await expect(page.getByText('Applies to leads published from now on.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Edit Standard' })).toBeVisible();
});

const lastQuery = async (path: string) => {
	const calls = await listMockCalls();
	const call = calls.filter((c) => c.method === 'GET' && c.path === path).at(-1);
	return new URLSearchParams(call?.query);
};

test('the queue search is sent to Go', async ({ page }) => {
	await staff(page);
	await page.goto('/supply/queue');
	await page.getByRole('searchbox', { name: 'Search contacts by name or number' }).fill('Ramesh');
	await expect
		.poll(async () => (await lastQuery('/api/v1/platform/unverified-contacts')).get('q'))
		.toBe('Ramesh');
});

test('the pilots search and filters are sent to Go', async ({ page }) => {
	await signInAsTier(page, {
		tier: 'platform-super',
		permissions: ['platform.lead_entitlements.manage', 'platform.tenants.view'],
		is_super_user: true,
		tenant_id: TEST_TENANT_ID,
		tenant_slug: TEST_TENANT_SLUG
	});
	const path = '/api/v1/platform/lead-entitlements';
	await registerMocks([
		{
			method: 'GET',
			path,
			status: 200,
			body: fakePage(() => null, 0, { sort: 'company_name:asc' })
		}
	]);
	await page.goto('/supply/pilots');
	await page.getByRole('searchbox', { name: 'Search companies by name' }).fill('Acme');
	await expect.poll(async () => (await lastQuery(path)).get('q')).toBe('Acme');
	await page.getByRole('button', { name: 'Filters' }).click();
	await page.getByRole('checkbox', { name: 'End date passed' }).click();
	await expect.poll(async () => (await lastQuery(path)).get('ended')).toBe('true');
	await expect(page).toHaveURL(/[?&]ended=true/);
});

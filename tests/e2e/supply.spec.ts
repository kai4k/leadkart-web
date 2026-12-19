import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { listMockCalls, registerMocks } from './helpers/mock';
import { TEST_TENANT_ID, TEST_TENANT_SLUG } from './helpers/fake-jwt';

/**
 * Staff Supply app (marketplace spec 2.4): a queue of contacts, one record with its calls, and the refusals that
 * name another record. Go's contract is proven in `tests/live`; these cover the pages only.
 */

const ID = '00000000-0000-4000-8000-0000000000c1';
const AT = '2026-12-18T09:00:00Z';

const CONTACT = {
	id: ID,
	contact_name: 'Ramesh Kumar',
	business_name: 'Kumar Medicals',
	mobile_e164: '+919876543210',
	state: 'new',
	city: 'Ambala',
	state_code: '06',
	source: 'manual',
	created_at: AT,
	call_count: 0,
	do_not_contact: false,
	publishing: false,
	platform_lead_id: null,
	duplicates: []
};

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
			body: { items: [CONTACT], has_more: false }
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
			body: { items: [], has_more: false }
		},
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
	await page.getByText('Kumar Medicals').first().click();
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

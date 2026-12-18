import { expect, test } from './helpers/test';
import { registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import { fakeLead, fakePage } from '../support/fake/playwright.ts';

/**
 * Call and WhatsApp in one tap (W3 lists 4, Task 3): a lead's row and record carry a `tel:` link and a WhatsApp link;
 * coming back to the page after the call offers "Log this call", which opens the call dialog.
 */

const ID = '00000000-0000-4000-8000-000000000901';
const lead = fakeLead({
	id: ID,
	tenant_id: TEST_TENANT_ID,
	stage: 'contacted',
	contact_name: 'Sharma Medicals',
	phone_e164: '+919876543210',
	assignee_membership_id: TEST_MEMBERSHIP_ID
});

test('a lead is one tap from a call and a chat; coming back offers to log the call', async ({
	page
}) => {
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/crm/leads',
			status: 200,
			body: fakePage(() => lead, 1, { sort: 'created:desc' })
		},
		{ method: 'GET', path: `/api/v1/crm/leads/${ID}`, status: 200, body: lead },
		{
			method: 'GET',
			path: `/api/v1/crm/leads/${ID}/calls`,
			status: 200,
			body: fakePage(() => lead, 0, { sort: 'created:desc' })
		},
		{
			method: 'GET',
			path: '/api/v1/users/names',
			status: 200,
			body: { names: [{ id: TEST_MEMBERSHIP_ID, display_name: 'Neha Verma', status: 'active' }] }
		}
	]);
	await signInAsTier(page, {
		tier: 'tenant-user',
		permissions: ['crm.leads.read', 'crm.leads.manage']
	});
	await page.goto(`/leads/all/${ID}`);
	await page.waitForSelector('html[data-hydrated="true"]');
	// the phone app is not part of the test: the tap stays on the page
	await page.evaluate(() =>
		window.addEventListener(
			'click',
			(e) => {
				if ((e.target as Element).closest('a[href^="tel:"], a[href*="wa.me"]')) e.preventDefault();
			},
			true
		)
	);

	const detail = page.getByTestId('lead-detail');
	const call = detail.locator('[data-contact="call"]');
	await expect(call).toHaveAttribute('href', 'tel:+919876543210');
	await expect(detail.locator('[data-contact="whatsapp"]')).toHaveAttribute(
		'href',
		/^https:\/\/wa\.me\/919876543210/
	);
	await expect(page.getByTestId('log-call-offer')).toHaveCount(0);

	await call.click();
	// the page goes to the background and comes back
	await page.evaluate(() => {
		Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
		document.dispatchEvent(new Event('visibilitychange'));
		Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
		document.dispatchEvent(new Event('visibilitychange'));
	});
	const offer = page.getByTestId('log-call-offer');
	await expect(offer).toBeVisible();
	// one primary per view: the pane's footer has Log call, so the offer is secondary
	await expect(offer.getByRole('button', { name: 'Log this call' })).not.toHaveClass(
		/(^|\s)bg-primary(\s|$)/
	);
	await offer.getByRole('button', { name: 'Log this call' }).click();
	await expect(page.getByRole('dialog', { name: 'Log call' })).toBeVisible();
});

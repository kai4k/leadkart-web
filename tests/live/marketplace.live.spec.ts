import type { Browser, BrowserContext, Page } from '@playwright/test';
import { answered, asRecord, retryOptions, type Api } from './api.ts';
import { liveCalls } from './consignment-flow.ts';
import {
	LIVE_USER_CHOSEN_PASSWORD,
	LIVE_USER_PASSWORD,
	cleanup,
	expect,
	expectClean,
	liveApi,
	liveEmail,
	liveName,
	livePhone,
	signedInAsOwnPerson,
	test,
	watchPage
} from './live-spec-actions.ts';
import {
	addMember,
	asOwnPersonInCompany,
	changeMemberRole,
	createRole,
	retireRole,
	firstSignIn,
	hydrated,
	scopeFingerprint,
	setRolePermissions,
	signedOut,
	switchOffMember
} from './flows.ts';

/**
 * The lead marketplace on the real Go (platform module; leadkart-go BFF_API_CHANGES 5au-5bi): staff add a contact, log
 * its call, verify it with the buyer's consent and set the company's free allowance; a member of the company browses,
 * buys free and finds the lead in My purchases and in Leads. A second buy of a number the company's CRM already holds
 * succeeds like any other and attaches to that lead: Go gives no hint before the buy (5be).
 *
 * The buyer is a real member (Go refuses a purchase from an impersonation session) with a role of this run's own, which
 * holds the marketplace and CRM permissions and nothing that could assign leads. Everything is named for the run. No
 * record is deleted: the member is switched off, the role deactivated, and a lead nobody bought is unlisted.
 */
signedInAsOwnPerson(import.meta.filename);

/** The verify publishes and the purchase settles through Go's worker: seconds, unless the worker is down. */
const SETTLE_MS = 60_000;
const POLL = [1000, 2000, 3000];

const member = {
	email: liveEmail('mkt-buyer'),
	first: 'Live',
	last: 'Buyer',
	password: LIVE_USER_PASSWORD
};
const role = liveName('mkt-buyer');
const BUYER_PERMISSIONS = [
	'marketplace.leads.browse',
	'marketplace.leads.purchase',
	'marketplace.purchases.read',
	'marketplace.wallet.read',
	'crm.leads.read',
	'crm.leads.read_all',
	'crm.leads.manage'
];

interface Contact {
	name: string;
	mobile: string;
	city: string;
}
const contactFor = (what: string): Contact => ({
	name: liveName(`mkt-${what}`),
	mobile: livePhone(`mkt-${what}`),
	city: liveName(`mkt-city-${what}`)
});

/** The company's side of the setup, as staff inside it: the allowance, the buyer's role and the buyer. */
async function openTheCompany(page: Page): Promise<void> {
	await page.goto('/operator/scope/marketplace');
	await hydrated(page);
	await page.getByRole('button', { name: 'Set allowance' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('radio', { name: 'Free, under this allowance' }).check();
	// unlimited, so a rerun never meets an allowance an earlier run used up
	await dialog.getByRole('radio', { name: 'Unlimited' }).check();
	await dialog.getByRole('textbox', { name: /^Reason/ }).fill('live suite');
	await dialog.getByRole('button', { name: 'Set allowance' }).click();
	await expect(dialog).toBeHidden();

	await createRole(page, role, 50);
	await setRolePermissions(page, BUYER_PERMISSIONS);
	await addMember(page, member);
	const sheet = await changeMemberRole(page, member.email, role, 'Assign');
	await expect(page.getByText('Role assigned')).toBeVisible();
	await sheet.getByRole('button', { name: 'Done' }).click();
}

async function closeTheCompany(browser: Browser, baseURL: string): Promise<void> {
	await asOwnPersonInCompany(browser, baseURL, async (page) => {
		await cleanup(`role ${role}`, async () => {
			const sheet = await changeMemberRole(page, member.email, role, 'Revoke');
			await expect(page.getByText('Role revoked')).toBeVisible();
			await sheet.getByRole('button', { name: 'Done' }).click();
			await retireRole(page, role);
		});
		await cleanup(`member ${member.email}`, () => switchOffMember(page, member.email));
	});
}

/** Staff: add the contact, log the call where the buyer says yes, verify with consent. The new lead's marketplace id. */
async function publish(page: Page, api: Api, contact: Contact): Promise<string> {
	await page.goto('/supply/queue');
	await hydrated(page);
	await page.getByRole('button', { name: 'Add contact' }).first().click();
	const sheet = page.getByRole('dialog');
	await sheet.getByLabel(/^Contact name/).fill(contact.name);
	await sheet.getByLabel(/^Mobile/).fill(contact.mobile);
	await sheet.getByLabel(/^City/).fill(contact.city);
	await sheet.getByLabel(/^District/).fill(contact.city);
	await sheet.getByLabel(/^State/).selectOption({ label: 'Punjab' });
	await sheet.getByLabel(/^PIN code/).fill('160017');
	await sheet.getByLabel(/^Business/).selectOption({ label: 'PCD' });
	await sheet.getByLabel(/^Medicine system/).selectOption({ label: 'Allopathic' });
	await sheet.getByLabel(/^Expected order/).selectOption({ label: 'Up to ₹25,000' });
	await sheet.getByLabel(/^Wants to buy/).selectOption({ label: 'Within a month' });
	await sheet.getByRole('button', { name: 'Add contact' }).click();
	await page.waitForURL(/\/supply\/queue\/[0-9a-f-]{36}$/);
	const contactId = new URL(page.url()).pathname.split('/').pop()!;

	await page.getByRole('button', { name: 'Log call' }).click();
	const call = page.getByRole('dialog');
	await call.getByLabel(/^Outcome/).selectOption({ label: 'Verified' });
	await call.getByLabel(/^May we share your number/).selectOption({ label: 'Said yes' });
	await call.getByRole('button', { name: 'Log call' }).click();
	await expect(call).toBeHidden();

	await page.getByRole('button', { name: 'Verify', exact: true }).click();
	const verify = page.getByRole('dialog');
	await verify.getByRole('switch', { name: /^May we share your number/ }).click();
	await verify.getByRole('button', { name: 'Verify', exact: true }).click();
	await expect(verify).toBeHidden();

	// the lead is written by a worker step after the verify (5bc)
	const read = async () =>
		asRecord(
			(
				await answered(
					api,
					'GET',
					`/api/v1/platform/unverified-contacts/${contactId}`,
					undefined,
					retryOptions()
				)
			).body
		);
	await expect
		.poll(async () => (await read()).publishing, { timeout: SETTLE_MS, intervals: POLL })
		.toBe(false);
	return String((await read()).platform_lead_id);
}

interface Bought {
	purchaseId: string;
	crmLeadId: string;
	attached: boolean;
}

/** The buyer: find the lead by its place, buy it free, and wait until the CRM says which lead it landed on. */
async function buy(page: Page, api: Api, contact: Contact, leadId: string): Promise<Bought> {
	const list = page.getByTestId('marketplace-list');
	// the browse list is a projection: the lead may show a moment after it is published
	await expect(async () => {
		await page.goto('/marketplace/browse');
		await hydrated(page);
		await page.getByLabel('Search leads by place').fill(contact.city);
		await expect(list.getByRole('link')).toHaveCount(1, { timeout: 3000 });
	}).toPass({ timeout: SETTLE_MS });
	await list.getByRole('link').click();
	await expect(page).toHaveURL(new RegExp(`/marketplace/browse/${leadId}`));

	await page.getByTestId('buy-button').click();
	await expect(page.getByTestId('buy-dialog')).toContainText('A purchase is final');
	const posted = page.waitForResponse(
		(r) => r.request().method() === 'POST' && r.url().endsWith('/api/v1/marketplace/purchases')
	);
	await page.getByRole('button', { name: 'Buy for free' }).click();
	const answer = await posted;
	expect(answer.ok(), `buy answered ${answer.status()}`).toBe(true);
	const purchaseId = String(asRecord(await answer.json()).id);
	await expect(page.getByTestId('purchase-status')).toContainText('Bought', { timeout: SETTLE_MS });

	// crm_lead_id is filled once the CRM reports, a moment after `confirmed` (5bf)
	const read = async () =>
		asRecord(
			(
				await answered(
					api,
					'GET',
					`/api/v1/marketplace/purchases/${purchaseId}`,
					undefined,
					retryOptions()
				)
			).body
		);
	await expect
		.poll(async () => typeof (await read()).crm_lead_id, { timeout: SETTLE_MS, intervals: POLL })
		.toBe('string');
	const purchase = await read();
	return {
		purchaseId,
		crmLeadId: String(purchase.crm_lead_id),
		attached: purchase.crm_linked_existing === true
	};
}

/** My purchases shows who bought and leads to the CRM lead, which names the buyer's contact. */
async function seeInLeads(page: Page, bought: Bought, note: string, name: string): Promise<void> {
	await page.goto(`/marketplace/purchases/${bought.purchaseId}`);
	await hydrated(page);
	await expect(page.getByText('Bought by')).toBeVisible();
	await expect(page.getByText(note)).toBeVisible();
	await page.getByRole('link', { name: 'Open in Leads' }).click();
	await page.waitForURL(new RegExp(`/leads/all/${bought.crmLeadId}`));
	await expect(page.getByText(name).first()).toBeVisible();
}

test('a verified contact is bought free and lands in Leads; a number already held attaches to its lead', async ({
	browser,
	baseURL,
	page,
	diag
}) => {
	test.setTimeout(300_000);
	const fresh = contactFor('new');
	const held = contactFor('held');
	const unsold: string[] = [];
	let api: Api | undefined;
	let buyer: BrowserContext | undefined;
	try {
		await asOwnPersonInCompany(browser, baseURL!, openTheCompany);

		api = liveApi(page, await scopeFingerprint(page, '/supply/queue'));
		const freshLead = await publish(page, api, fresh);
		unsold.push(freshLead);
		const heldLead = await publish(page, api, held);
		unsold.push(heldLead);

		buyer = await signedOut(browser, baseURL!);
		const shop = await buyer.newPage();
		await firstSignIn(shop, member.email, LIVE_USER_PASSWORD, LIVE_USER_CHOSEN_PASSWORD);
		const d = watchPage(shop);
		const shopApi = liveApi(shop, await scopeFingerprint(shop, '/leads/all'));

		const first = await buy(shop, shopApi, fresh, freshLead);
		unsold.splice(unsold.indexOf(freshLead), 1);
		expect(first.attached).toBe(false);
		await seeInLeads(shop, first, 'In your Leads.', fresh.name);

		// the company already holds the second number, under a lead a member typed in
		const manual = asRecord(
			(
				await answered(
					shopApi,
					'POST',
					'/api/v1/crm/leads',
					{
						contact_name: liveName('mkt-manual'),
						phone_e164: held.mobile,
						pincode: '160017',
						city: held.city
					},
					retryOptions()
				)
			).body
		);
		const second = await buy(shop, shopApi, held, heldLead);
		unsold.splice(unsold.indexOf(heldLead), 1);
		expect(second.attached).toBe(true);
		expect(second.crmLeadId).toBe(String(manual.id));
		await seeInLeads(shop, second, 'Added to an existing lead.', liveName('mkt-manual'));

		expectClean(d);
		expectClean(diag);
	} finally {
		for (const leadId of unsold) {
			await cleanup(`the unsold lead ${leadId}`, async () => {
				await liveCalls(api!).call('POST', `/api/v1/platform/catalogue/leads/${leadId}/unlist`, {
					reason: 'live suite cleanup'
				});
			});
		}
		await buyer?.close();
		await closeTheCompany(browser, baseURL!);
	}
});

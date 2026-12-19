import { expect, test } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { exact, fake, fakePurchaseOrder } from '../support/fake/playwright';
import { CreatedShareLinkDto, ShareLinkDto } from '../../src/lib/api/generated/openapi-zod';

/**
 * Print, Download and Share of an archived PDF, on a purchase order: the two links are opened by the browser from the
 * click itself and are answered by the BFF's `/open` route with Go's bytes; a share link is made only on the press.
 */

const ORDER_ID = '00000000-0000-4000-8000-0000000000a1';
const LINK_ID = '00000000-0000-4000-8000-0000000000f1';
const ORDERS = '/api/v1/purchase/orders';
const DOCUMENT = `/api/v1/documents/purchase-order/${ORDER_ID}`;
const order = fakePurchaseOrder({ id: ORDER_ID, number: 'PO-0001', state: 'placed' });

test.beforeEach(async ({ page }) => {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: ['purchase.orders.read'] });
	await registerMocks([
		{ method: 'GET', path: ORDERS, status: 200, body: { items: [order], has_more: false } },
		{ method: 'GET', path: `${ORDERS}/${ORDER_ID}`, status: 200, body: order },
		{
			method: 'GET',
			path: DOCUMENT,
			status: 200,
			bodyBase64: Buffer.from('%PDF-1.4\n%%EOF\n').toString('base64'),
			headers: {
				'content-type': 'application/pdf',
				'content-disposition': 'attachment; filename="PO-0001.pdf"'
			}
		},
		{
			method: 'GET',
			path: `${DOCUMENT}/share-links`,
			status: 200,
			body: { items: [], has_more: false }
		},
		{
			method: 'POST',
			path: `${DOCUMENT}/share-links`,
			status: 201,
			body: fake(
				CreatedShareLinkDto,
				exact({
					id: LINK_ID,
					token: 'a'.repeat(43),
					path: `/d/${'a'.repeat(43)}`,
					expires_at: '2026-12-27T00:00:00Z'
				})
			)
		}
	]);
	await page.goto(`/purchase/orders/${ORDER_ID}`);
});

test('Print opens the PDF in a new tab from the click itself', async ({ page, context }) => {
	const answered = context.waitForEvent('response', (r) => r.url().includes('/open/documents/'));
	const tab = context.waitForEvent('page');
	await page.getByTestId('document-actions').getByRole('link', { name: 'Print' }).click();
	await tab;
	const response = await answered;
	expect(response.status()).toBe(200);
	expect(response.headers()['content-type']).toBe('application/pdf');
	expect(response.headers()['cache-control']).toBe('private, no-store');
});

test('Download saves the PDF under the name Go gave it', async ({ page }) => {
	const download = page.waitForEvent('download');
	await page.getByTestId('document-actions').getByRole('link', { name: 'Download' }).click();
	expect((await download).suggestedFilename()).toBe('PO-0001.pdf');
});

test('opening Share makes nothing; a link is made on the press and can be copied', async ({
	page
}) => {
	await page.getByTestId('document-actions').getByRole('button', { name: 'Share' }).click();
	const sheet = page.getByRole('dialog', { name: 'Share Purchase order PO-0001' });
	await expect(sheet.getByText('No link has been made for this document.')).toBeVisible();
	const posts = async () =>
		(await listMockCalls()).filter((c) => c.method === 'POST' && c.path.endsWith('/share-links'));
	expect(await posts()).toHaveLength(0);
	await sheet.getByRole('button', { name: 'Create link' }).click();
	const made = sheet.getByTestId('new-share-link');
	await expect(made.getByRole('button', { name: 'Copy link' })).toBeVisible();
	await expect(made.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', /wa\.me/);
	expect((await posts()).map((c) => JSON.parse(c.body))).toEqual([{ expires_in_days: 7 }]);
});

const LINK = fake(
	ShareLinkDto,
	exact({
		id: LINK_ID,
		variant: 'share' as const,
		created_at: '2026-12-19T00:00:00Z',
		created_by_name: 'Asha Verma',
		expires_at: '2099-01-01T00:00:00Z'
	})
);

test('revoking a link asks for a reason and sends it', async ({ page }) => {
	await registerMocks([
		{
			method: 'GET',
			path: `${DOCUMENT}/share-links`,
			status: 200,
			body: {
				items: [LINK],
				has_more: false
			}
		},
		{
			method: 'POST',
			path: `${DOCUMENT}/share-links/${LINK_ID}/revocations`,
			status: 200,
			body: fake(
				ShareLinkDto,
				exact({
					...LINK,
					revoked_at: '2026-12-20T00:00:00Z',
					revoked_by_name: 'Asha Verma',
					revoke_reason: 'Sent to the wrong number'
				})
			)
		}
	]);
	await page.getByTestId('document-actions').getByRole('button', { name: 'Share' }).click();
	await page.getByRole('button', { name: 'Revoke' }).click();
	const confirm = page.getByRole('alertdialog', { name: 'Revoke this link?' });
	await confirm.getByRole('textbox', { name: 'Reason' }).fill('Sent to the wrong number');
	await confirm.getByRole('button', { name: 'Revoke link' }).click();
	await expect(confirm).toBeHidden();
	const sent = (await listMockCalls()).filter((c) => c.path.endsWith('/revocations'));
	expect(sent.map((c) => JSON.parse(c.body))).toEqual([{ reason: 'Sent to the wrong number' }]);
});

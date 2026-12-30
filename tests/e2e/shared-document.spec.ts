import { expect, test } from './helpers/test';
import { registerMocks } from './helpers/mock';
import { printOrder } from '../support/print-order';

/**
 * The public share link `/d/<token>`, signed out: the document is drawn from Go's print data with no session, and a
 * link Go no longer knows is one plain page.
 */

const LIVE = 'a'.repeat(43);
const WITHDRAWN = 'b'.repeat(43);
const GO = '/api/v1/shared-documents';

test.beforeEach(async () => {
	await registerMocks([
		{
			method: 'GET',
			path: `${GO}/${LIVE}`,
			status: 200,
			body: printOrder
		},
		{
			method: 'GET',
			path: `${GO}/${WITHDRAWN}`,
			status: 404,
			body: { error: 'shared_document_not_found' }
		}
	]);
});

test('a signed-out person reads and prints the document from the link', async ({ page }) => {
	const res = await page.goto(`/d/${LIVE}`);
	expect(res?.status()).toBe(200);
	expect(res?.headers()['cache-control']).toBe('private, no-store');
	expect(res?.headers()['referrer-policy']).toBe('no-referrer');
	expect(res?.headers()['x-robots-tag']).toBe('noindex');
	expect(res?.headers()['set-cookie']).toBeUndefined();
	await expect(page.getByText('Syrup 100 ml')).toBeVisible();
	// a share link gives the first copy only
	await expect(page.getByRole('article')).toHaveCount(1);
	await expect(page.getByRole('button', { name: 'Print / Save as PDF' })).toBeVisible();
});

test('a withdrawn link shows a plain page', async ({ page }) => {
	// not an app page: nothing hydrates
	const res = await page.goto(`/d/${WITHDRAWN}`, { waitUntil: 'commit' });
	expect(res?.status()).toBe(404);
	await expect(page.getByText('This link has expired or was withdrawn.')).toBeVisible();
});

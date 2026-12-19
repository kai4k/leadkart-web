import { expect, test } from './helpers/test';
import { registerMocks } from './helpers/mock';

/**
 * The public share link `/d/<token>`, signed out: the BFF streams Go's PDF with no session, and a link Go no longer
 * knows is one plain page.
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
			bodyBase64: Buffer.from('%PDF-1.4\n%%EOF\n').toString('base64'),
			headers: {
				'content-type': 'application/pdf',
				'content-disposition': 'inline; filename="PO-0001.pdf"'
			}
		},
		{
			method: 'GET',
			path: `${GO}/${WITHDRAWN}`,
			status: 404,
			body: { error: 'shared_document_not_found' }
		}
	]);
});

test('a signed-out person opens the PDF from the link', async ({ page }) => {
	const res = await page.request.get(`/d/${LIVE}`, { maxRedirects: 0 });
	expect(res.status()).toBe(200);
	expect(res.headers()['content-type']).toBe('application/pdf');
	expect(res.headers()['cache-control']).toBe('private, no-store');
	expect(res.headers()['referrer-policy']).toBe('no-referrer');
	expect(res.headers()['x-robots-tag']).toBe('noindex');
	expect(res.headers()['set-cookie']).toBeUndefined();
});

test('a withdrawn link shows a plain page', async ({ page }) => {
	// not an app page: nothing hydrates
	const res = await page.goto(`/d/${WITHDRAWN}`, { waitUntil: 'commit' });
	expect(res?.status()).toBe(404);
	await expect(page.getByText('This link has expired or was withdrawn.')).toBeVisible();
});

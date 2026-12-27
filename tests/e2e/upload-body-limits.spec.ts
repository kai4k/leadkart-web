import http from 'node:http';
import { currentFingerprint } from './helpers/scope-fingerprint';
import { expect, test, type BrowserContext } from './helpers/test';
import { listMockCalls } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { appOrigin } from './helpers/worker-ports';

/**
 * The body caps on the real server (program task X1, `src/lib/server/body-limits.ts`): adapter-node's own limit is
 * the largest upload's (BODY_SIZE_LIMIT=24M), and the BFF holds each path to its own cap. An upload path takes a body
 * above the 1 MiB default up to its cap and streams it to Go (the mock counts the bytes), refuses a body without a
 * length (411) and one above its cap (413 file_too_large); every other path, proxied or not, still refuses above
 * 1 MiB. Go has no upload route yet: the mock answers the forwarded upload `mock_not_registered`, and what is proven
 * is that the whole body reached it.
 */

const KiB = 1024;
const MiB = 1024 * KiB;

async function apiHeaders(context: BrowserContext): Promise<Record<string, string>> {
	const csrf = (await context.cookies()).find((c) => c.name === 'lk_csrf')?.value ?? '';
	return {
		'x-csrf-token': csrf,
		'x-lk-scope-context': await currentFingerprint(context),
		'content-type': 'application/octet-stream'
	};
}

test.describe('upload body caps', () => {
	test.beforeEach(async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin' });
	});

	test.describe('an upload Go receives', () => {
		// Go has no upload route yet (above): the forwarded upload is the one call with no fixture.
		test.use({ unanswered: ['POST /api/v1/files'] });

		test('an upload within its cap streams to Go whole, above the 1 MiB default', async ({
			page
		}) => {
			const size = MiB + 32 * KiB;
			const resp = await page.request.post('/api/v1/files', {
				data: Buffer.alloc(size, 97),
				headers: await apiHeaders(page.context())
			});
			// the mock has no upload route: its 404 is passed through, after the body reached it
			expect(resp.status()).toBe(404);
			const upload = (await listMockCalls()).filter(
				(c) => c.method === 'POST' && c.path === '/api/v1/files'
			);
			expect(upload).toHaveLength(1);
			expect(upload[0]!.body.length).toBe(size);
		});
	});

	test('an upload above its cap is 413 file_too_large with max_bytes; Go never sees it', async ({
		page
	}) => {
		const resp = await page.request.post('/api/v1/files', {
			data: Buffer.alloc(2 * MiB, 97),
			headers: await apiHeaders(page.context())
		});
		expect(resp.status()).toBe(413);
		expect(await resp.json()).toMatchObject({
			code: 'file_too_large',
			error: 'file_too_large',
			max_bytes: MiB + 64 * KiB
		});
		expect((await listMockCalls()).some((c) => c.path === '/api/v1/files')).toBe(false);
	});

	test('an upload without a length is 411', async ({ page }) => {
		const headers = await apiHeaders(page.context());
		const cookie = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
		const status = await new Promise<number>((resolve, reject) => {
			const req = http.request(`${appOrigin()}/api/v1/files`, {
				method: 'POST',
				headers: { ...headers, cookie, 'transfer-encoding': 'chunked' }
			});
			req.on('response', (res) => {
				res.resume();
				resolve(res.statusCode ?? 0);
			});
			req.on('error', reject);
			req.write(Buffer.alloc(64 * KiB, 97));
			req.end();
		});
		expect(status).toBe(411);
		expect((await listMockCalls()).some((c) => c.path === '/api/v1/files')).toBe(false);
	});

	test('every other path still refuses a body above 1 MiB, proxied or not', async ({ page }) => {
		const headers = await apiHeaders(page.context());
		const proxied = await page.request.post('/api/v1/leads', {
			data: Buffer.alloc(MiB + 1, 97),
			headers
		});
		expect(proxied.status()).toBe(413);
		expect(await proxied.json()).toMatchObject({ code: 'body_too_large', max_bytes: MiB });
		expect((await listMockCalls()).some((c) => c.path === '/api/v1/leads')).toBe(false);

		// a route the proxy does not hold (a form action's page): the handle refuses it before the route runs
		const page2 = await page.request.post('/signin', {
			data: Buffer.alloc(MiB + 1, 97),
			headers: { 'content-type': 'application/octet-stream' }
		});
		expect(page2.status()).toBe(413);
	});
});

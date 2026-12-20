import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/config.ts', () => ({
	config: { GO_API_URL: 'http://go.test', UPSTREAM_TIMEOUT_MS: 5000 }
}));
const forwarded = vi.hoisted(() => ({ set: vi.fn() }));
vi.mock('#lib/server/client-address.ts', () => ({ setClientAddress: forwarded.set }));

import { GET } from '../../../src/routes/d/[token]/+server.ts';

const token = `${'Ab1_-'.repeat(8)}xyz`;
const go = vi.fn<typeof fetch>();

const cookies = { get: vi.fn(), set: vi.fn(), delete: vi.fn() };

function call(value = token) {
	const url = new URL(`https://app.test/d/${value}`);
	const headers = { cookie: 'lk_at=secret', authorization: 'Bearer secret' };
	return GET({
		params: { token: value },
		url,
		request: new Request(url, { headers }),
		cookies,
		getClientAddress: () => '203.0.113.7'
	} as unknown as Parameters<typeof GET>[0]) as Promise<Response>;
}

const pdf = () =>
	new Response('%PDF', {
		headers: {
			'content-type': 'application/pdf',
			'content-disposition': 'inline; filename="PO-1.pdf"',
			'set-cookie': 'x=1'
		}
	});

describe('GET /d/[token]', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal('fetch', go);
		go.mockImplementation(() => Promise.resolve(pdf()));
		forwarded.set.mockImplementation((headers: Headers, read: () => string) =>
			headers.set('x-forwarded-for', read())
		);
	});

	it.each(['short', `${token}x`, `${token.slice(1)}.`, `${token.slice(3)}%2F`])(
		'refuses a malformed token (%s) without calling Go',
		async (value) => {
			expect((await call(value)).status).toBe(404);
			expect(go).not.toHaveBeenCalled();
		}
	);

	it('streams the PDF, never stored, never indexed, with no referrer', async () => {
		const res = await call();
		expect(res.status).toBe(200);
		expect(await res.text()).toBe('%PDF');
		expect(res.headers.get('content-type')).toBe('application/pdf');
		expect(res.headers.get('content-disposition')).toContain('PO-1.pdf');
		expect(res.headers.get('cache-control')).toBe('private, no-store');
		expect(res.headers.get('x-robots-tag')).toBe('noindex');
		expect(res.headers.get('referrer-policy')).toBe('no-referrer');
		expect(go.mock.calls[0]?.[0]).toBe(`http://go.test/api/v1/shared-documents/${token}`);
	});

	it.each(['text/html', 'image/svg+xml'])('answers 502 for %s, never the bytes', async (type) => {
		go.mockResolvedValue(new Response('<script>x</script>', { headers: { 'content-type': type } }));
		const res = await call();
		expect(res.status).toBe(502);
		expect(await res.text()).not.toContain('<script>');
		expect(res.headers.get('referrer-policy')).toBe('no-referrer');
	});

	it('gives the PDF no sandbox, which blanks the viewer', async () => {
		const res = await call();
		expect(res.headers.get('content-security-policy')).toBe("default-src 'none'");
	});

	it('sends the client address, never a cookie or Authorization, and sets no cookie', async () => {
		const res = await call();
		const sent = new Headers(go.mock.calls[0]?.[1]?.headers);
		expect(Object.fromEntries(sent)).toEqual({ 'x-forwarded-for': '203.0.113.7' });
		expect(res.headers.get('set-cookie')).toBeNull();
		expect(cookies.get).not.toHaveBeenCalled();
		expect(cookies.set).not.toHaveBeenCalled();
	});

	it('answers Go’s 404 with one plain page that names nothing', async () => {
		go.mockResolvedValue(
			Response.json({ error: 'shared_document_not_found', detail: 'Acme' }, { status: 404 })
		);
		const res = await call();
		expect(res.status).toBe(404);
		const body = await res.text();
		expect(body).toContain('This link has expired or was withdrawn.');
		expect(body).not.toContain('Acme');
		expect(res.headers.get('cache-control')).toBe('private, no-store');
	});

	it('passes 429 and Retry-After', async () => {
		go.mockResolvedValue(new Response(null, { status: 429, headers: { 'retry-after': '30' } }));
		const res = await call();
		expect(res.status).toBe(429);
		expect(res.headers.get('retry-after')).toBe('30');
		expect(await res.text()).toContain('Too many requests. Try again in a minute.');
	});

	it.each([
		['a 5xx', () => Promise.resolve(new Response('boom', { status: 500 }))],
		['an unreachable Go', () => Promise.reject(new TypeError('fetch failed'))]
	])('answers 503 for %s', async (_, answer) => {
		go.mockImplementation(answer);
		const res = await call();
		expect(res.status).toBe(503);
		const body = await res.text();
		expect(body).toContain('The document is not available right now. Try again in a moment.');
		expect(body).not.toContain('boom');
	});
});

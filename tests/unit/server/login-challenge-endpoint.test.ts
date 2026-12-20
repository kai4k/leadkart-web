/**
 * GET /api/auth/login-challenge: the sign-in captcha challenge, before a session. Go's answer passes through
 * unchanged (Go checks its own signature over every field) and Go is told whose address asked (it limits by address).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/server', () => ({
	getRequestEvent: () => ({
		getClientAddress: () => '203.0.113.7',
		request: new Request('http://x/api/auth/login-challenge'),
		locals: {},
		route: { id: null }
	})
}));

import { GET } from '../../../src/routes/api/auth/login-challenge/+server.ts';

const go = vi.fn<typeof fetch>();
const ask = (headers: Record<string, string> = {}) =>
	GET({
		request: new Request('http://x/api/auth/login-challenge', { headers })
	} as Parameters<typeof GET>[0]);
beforeEach(() => {
	vi.clearAllMocks();
	vi.stubGlobal('fetch', go);
});
afterEach(() => vi.unstubAllGlobals());

describe('GET /api/auth/login-challenge', () => {
	it("passes Go's challenge through byte for byte, fields it does not know included", async () => {
		const body =
			'{"parameters":{"algorithm":"PBKDF2/SHA-256","keySignature":"ab","later":1},"signature":"cd"}';
		go.mockResolvedValue(new Response(body, { headers: { 'content-type': 'application/json' } }));
		const res = await ask();
		expect(res.status).toBe(200);
		expect(await res.text()).toBe(body);
		expect(res.headers.get('cache-control')).toBe('no-store');
		expect(res.headers.get('content-type')).toBe('application/json');
	});

	it('asks Go with a GET and the address of the person', async () => {
		go.mockResolvedValue(Response.json({}));
		await ask();
		const [url, init] = go.mock.calls[0]!;
		expect(String(url)).toMatch(/\/api\/v1\/auth\/login\/challenges$/);
		expect(init?.method).toBe('GET');
		expect(init?.body).toBeUndefined();
		expect(new Headers(init?.headers).get('x-forwarded-for')).toBe('203.0.113.7');
	});

	it.each([404, 429])("answers Go's %i as it is", async (status) => {
		go.mockResolvedValue(Response.json({ error: 'x' }, { status }));
		const res = await ask();
		expect(res.status).toBe(status);
		expect(await res.json()).toEqual({ error: 'x' });
	});

	it.each(['cross-site', 'same-site'])('refuses a %s page without asking Go', async (site) => {
		const res = await ask({ 'sec-fetch-site': site });
		expect(res.status).toBe(403);
		expect(await res.json()).toMatchObject({ error: 'cross_origin' });
		expect(go).not.toHaveBeenCalled();
	});

	it.each(['same-origin', 'none'])('answers a %s request', async (site) => {
		go.mockResolvedValue(Response.json({}));
		expect((await ask({ 'sec-fetch-site': site })).status).toBe(200);
	});

	it("keeps Go's Retry-After on a 429", async () => {
		go.mockResolvedValue(
			Response.json({ error: 'rate_limited' }, { status: 429, headers: { 'retry-after': '7' } })
		);
		const res = await ask();
		expect(res.status).toBe(429);
		expect(res.headers.get('retry-after')).toBe('7');
	});

	it.each([
		['a 500', new Response('boom', { status: 500 })],
		['a 503', Response.json({ error: 'x' }, { status: 503 })],
		[
			'a page that is not JSON',
			new Response('<html>', { headers: { 'content-type': 'text/html' } })
		]
	])('answers 502 for %s from upstream', async (_name, upstream) => {
		go.mockResolvedValue(upstream);
		const res = await ask();
		expect(res.status).toBe(502);
		expect(await res.json()).toMatchObject({ error: 'upstream_unavailable' });
	});

	it('answers 502 when Go is unreachable', async () => {
		go.mockRejectedValue(new TypeError('fetch failed'));
		const res = await ask();
		expect(res.status).toBe(502);
		expect(await res.json()).toMatchObject({ error: 'upstream_unavailable' });
	});
});

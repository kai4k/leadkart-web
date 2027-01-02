import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/config.ts', () => ({
	config: { GO_API_URL: 'http://go.test', UPSTREAM_TIMEOUT_MS: 5000 }
}));
const forwarded = vi.hoisted(() => ({ set: vi.fn() }));
vi.mock('#lib/server/client-address.ts', () => ({ setClientAddress: forwarded.set }));

import { load } from '../../../src/routes/d/[token]/+page.server.ts';
import { printOrder } from '../../support/print-order.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

const token = `${'Ab1_-'.repeat(8)}xyz`;
const go = vi.fn<typeof fetch>();

const cookies = cookiesFrom({ get: vi.fn(), set: vi.fn(), delete: vi.fn() });
const setHeaders = vi.fn();

function call(value = token) {
	const url = new URL(`https://app.test/d/${value}`);
	const headers = { cookie: 'lk_at=secret', authorization: 'Bearer secret' };
	return load(
		eventFrom<Parameters<typeof load>[0]>({
			params: { token: value },
			url,
			request: new Request(url, { headers }),
			cookies,
			setHeaders,
			getClientAddress: () => '203.0.113.7'
		})
	) as Promise<unknown>;
}

describe('load /d/[token]', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal('fetch', go);
		go.mockImplementation(() => Promise.resolve(Response.json(printOrder)));
		forwarded.set.mockImplementation((headers: Headers, read: () => string) =>
			headers.set('x-forwarded-for', read())
		);
	});

	it.each(['short', `${token}x`, `${token.slice(1)}.`, `${token.slice(3)}%2F`])(
		'refuses a malformed token (%s) without calling Go',
		async (value) => {
			await expect(call(value)).rejects.toMatchObject({ status: 404 });
			expect(go).not.toHaveBeenCalled();
		}
	);

	it('gives the print data, never stored, never indexed, with no referrer', async () => {
		await expect(call()).resolves.toMatchObject({ document: { meta: { number: 'PO-0001' } } });
		expect(setHeaders).toHaveBeenCalledWith({
			'x-robots-tag': 'noindex',
			'referrer-policy': 'no-referrer',
			'cache-control': 'private, no-store'
		});
		expect(go.mock.calls[0]?.[0]).toBe(`http://go.test/api/v1/shared-documents/${token}`);
	});

	it('answers 502 for an answer that is not print data', async () => {
		go.mockResolvedValue(new Response('<script>x</script>'));
		await expect(call()).rejects.toMatchObject({ status: 502 });
	});

	it('sends the client address, never a cookie or Authorization', async () => {
		await call();
		const sent = new Headers(go.mock.calls[0]?.[1]?.headers);
		expect(Object.fromEntries(sent)).toEqual({ 'x-forwarded-for': '203.0.113.7' });
		expect(cookies.get).not.toHaveBeenCalled();
		expect(cookies.set).not.toHaveBeenCalled();
	});

	it('answers Go’s 404 with words that name nothing', async () => {
		go.mockResolvedValue(Response.json({ detail: 'Acme' }, { status: 404 }));
		await expect(call()).rejects.toMatchObject({
			status: 404,
			body: { message: 'This link has expired or was withdrawn.' }
		});
	});

	it('passes 429 and its wait', async () => {
		go.mockResolvedValue(new Response(null, { status: 429, headers: { 'retry-after': '30' } }));
		await expect(call()).rejects.toMatchObject({
			status: 429,
			body: { retryAfterSeconds: 30 }
		});
	});

	it.each([
		['a 5xx', () => Promise.resolve(new Response('boom', { status: 500 }))],
		['an unreachable Go', () => Promise.reject(new TypeError('fetch failed'))]
	])('answers 503 for %s', async (_, answer) => {
		go.mockImplementation(answer);
		await expect(call()).rejects.toMatchObject({ status: 503 });
	});
});

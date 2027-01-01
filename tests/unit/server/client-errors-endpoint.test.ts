import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../../../src/routes/api/client-errors/+server.ts';
import {
	CLIENT_REPORTS_PER_MINUTE,
	createReportLimiter,
	rateKey
} from '../../../src/lib/server/client-errors.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

const REFERENCE = '0b6f4c1e-8d2a-4c57-9a43-2f7e1d5b9c10';
const CORRELATION = '6a1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d';

let address = 0;
/** Each test its own client address: the limiter is the module's one, shared across the suite. */
const nextAddress = () => `203.0.113.${++address}`;

/**
 * A report as the browser's reporter sends it: same-origin (`Sec-Fetch-Site`), JSON, and signed out by default (no
 * `lk_csrf` cookie: the sign-in page, the legal pages and a session that ended report too).
 */
function post(
	body: unknown,
	opts: {
		site?: string | null;
		origin?: string | null;
		contentType?: string | null;
		address?: string;
		raw?: string;
	} = {}
): Promise<Response> {
	const headers: Record<string, string> = {};
	if (opts.contentType !== null) headers['content-type'] = opts.contentType ?? 'application/json';
	if (opts.site !== null) headers['sec-fetch-site'] = opts.site ?? 'same-origin';
	if (opts.origin != null) headers.origin = opts.origin;
	const at = opts.address ?? nextAddress();
	return Promise.resolve(
		POST(
			eventFrom({
				request: new Request('http://x/api/client-errors', {
					method: 'POST',
					headers,
					body: opts.raw ?? JSON.stringify(body)
				}),
				url: new URL('http://x/api/client-errors'),
				cookies: cookiesFrom({ get: () => undefined }),
				getClientAddress: () => at,
				locals: { correlationId: CORRELATION },
				route: { id: '/api/client-errors' }
			})
		)
	);
}

const valid = {
	message: 'Cannot read properties of undefined',
	stack: 'TypeError: Cannot read properties of undefined\n    at render (app.js:1:2)',
	route: '/(app)/leads/[[id]]',
	reference: REFERENCE,
	kind: 'error'
};

let lines: Array<Record<string, unknown>>;
beforeEach(() => {
	lines = [];
	vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
		lines.push(JSON.parse(String(chunk)) as Record<string, unknown>);
		return true;
	});
});
afterEach(() => vi.restoreAllMocks());

describe('POST /api/client-errors', () => {
	it('accepts a valid report and logs it once', async () => {
		const res = await post(valid);
		expect(res.status).toBe(204);
		expect(lines).toHaveLength(1);
		expect(lines[0]).toMatchObject({
			level: 'error',
			msg: 'client error',
			kind: 'client',
			client_kind: 'error',
			reference: REFERENCE,
			correlation_id: CORRELATION,
			route: '/(app)/leads/[[id]]',
			error_message: 'Cannot read properties of undefined'
		});
		expect(lines[0].stack).toContain('at render');
	});

	it('accepts a signed-out same-origin report: no lk_csrf cookie needed (review I4)', async () => {
		expect((await post(valid)).status).toBe(204);
		// a browser without Sec-Fetch-Site: its Origin is the app's own
		expect((await post(valid, { site: null, origin: 'http://x' })).status).toBe(204);
		expect(lines).toHaveLength(2);
	});

	it('refuses a cross-site report (403)', async () => {
		for (const site of ['cross-site', 'same-site', 'none']) {
			expect((await post(valid, { site })).status, site).toBe(403);
		}
		expect((await post(valid, { site: null, origin: 'https://evil.test' })).status).toBe(403);
		expect(lines).toHaveLength(0);
	});

	it('refuses a report with neither Sec-Fetch-Site nor Origin (403)', async () => {
		const res = await post(valid, { site: null, origin: null });
		expect(res.status).toBe(403);
		expect(await res.json()).toMatchObject({ error: 'cross_origin' });
		expect(lines).toHaveLength(0);
	});

	it('refuses a body that is not JSON by its content type (415): a simple cross-site form cannot send one', async () => {
		for (const contentType of ['text/plain', 'application/x-www-form-urlencoded', null]) {
			expect((await post(valid, { contentType })).status, String(contentType)).toBe(415);
		}
		expect((await post(valid, { contentType: 'application/json; charset=utf-8' })).status).toBe(
			204
		);
		expect(lines).toHaveLength(1);
	});

	it('refuses a body over the caps (400)', async () => {
		for (const body of [
			{ ...valid, message: 'x'.repeat(501) },
			{ ...valid, stack: 'x'.repeat(4001) },
			{ ...valid, route: `/${'x'.repeat(200)}` },
			{ ...valid, reference: 'not-a-uuid' },
			{ ...valid, kind: 'other' },
			{ ...valid, extra: 1 }
		]) {
			expect((await post(body)).status).toBe(400);
		}
		expect((await post(undefined, { raw: '{not json' })).status).toBe(400);
		expect((await post(undefined, { raw: 'x'.repeat(64 * 1024) })).status).toBe(400);
		expect(lines).toHaveLength(0);
	});

	it('refuses a route with a query string, a fragment or a full URL (400)', async () => {
		for (const route of ['/leads?q=a@b.com', '/leads#x', 'https://evil.test/leads', 'leads']) {
			expect((await post({ ...valid, route })).status).toBe(400);
		}
	});

	it('logs a path route with every id replaced, never the id', async () => {
		await post({
			...valid,
			route: `/leads/${REFERENCE}/items/42`
		});
		expect(lines[0].route).toBe('/leads/:id/items/:id');
	});

	it('scrubs an email in the message', async () => {
		await post({ ...valid, message: 'no user a.b@example.com' });
		expect(lines[0].error_message).toBe('no user [email]');
	});

	it('answers 429 after 30 a minute', async () => {
		const at = nextAddress();
		for (let i = 0; i < CLIENT_REPORTS_PER_MINUTE; i++) {
			expect((await post(valid, { address: at })).status).toBe(204);
		}
		const refused = await post(valid, { address: at });
		expect(refused.status).toBe(429);
		expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
		expect(lines).toHaveLength(CLIENT_REPORTS_PER_MINUTE);
		// another address is not held back
		expect((await post(valid)).status).toBe(204);
	});
});

describe('the rate key (review M1)', () => {
	it('an IPv6 client is one /64, an IPv4 one address', () => {
		expect(rateKey('2001:db8:1:2:aaaa::1')).toBe(rateKey('2001:db8:1:2:ffff:1:2:3'));
		expect(rateKey('2001:db8:1:2::1')).not.toBe(rateKey('2001:db8:1:3::1'));
		expect(rateKey('2001:0DB8:0001:0002::9')).toBe(rateKey('2001:db8:1:2::1'));
		expect(rateKey('::ffff:203.0.113.9')).toBe('203.0.113.9');
		expect(rateKey('203.0.113.9')).toBe('203.0.113.9');
	});

	it('a client rotating through its /64 shares one bucket', async () => {
		for (let i = 0; i < CLIENT_REPORTS_PER_MINUTE; i++) {
			expect((await post(valid, { address: `2001:db8:9:9::${(i + 1).toString(16)}` })).status).toBe(
				204
			);
		}
		expect((await post(valid, { address: '2001:db8:9:9:ffff::1' })).status).toBe(429);
	});
});

describe('createReportLimiter', () => {
	it('a global ceiling holds every address together, and one line says how many it suppressed', () => {
		const suppressed: number[] = [];
		const limiter = createReportLimiter({
			perMinute: 5,
			globalPerMinute: 3,
			onSuppressed: (n) => suppressed.push(n)
		});
		expect(['a', 'b', 'c'].map((k) => limiter.take(k, 0))).toEqual([0, 0, 0]);
		expect(limiter.take('d', 0)).toBeGreaterThan(0);
		expect(limiter.take('e', 0)).toBeGreaterThan(0);
		expect(suppressed).toEqual([]);
		// a minute later the ceiling is back, and the suppressed reports are told once
		expect(limiter.take('f', 60_000)).toBe(0);
		expect(suppressed).toEqual([2]);
	});

	it('evicts the least recently used address first, without sweeping the table', () => {
		const limiter = createReportLimiter({ perMinute: 2, maxAddresses: 2 });
		limiter.take('a', 0);
		limiter.take('b', 0);
		limiter.take('a', 1);
		// a third address evicts b (a was used since)
		limiter.take('c', 2);
		expect(limiter.size()).toBe(2);
		expect(limiter.take('a', 3)).toBeGreaterThan(0);
	});

	it('refills over a minute and forgets idle addresses', () => {
		const limiter = createReportLimiter({ perMinute: 2, maxAddresses: 2 });
		expect(limiter.take('a', 0)).toBe(0);
		expect(limiter.take('a', 0)).toBe(0);
		expect(limiter.take('a', 0)).toBeGreaterThan(0);
		// half a minute later one report is back
		expect(limiter.take('a', 30_000)).toBe(0);
		expect(limiter.take('b', 30_000)).toBe(0);
		// a third address sweeps the full ones; the table stays bounded
		expect(limiter.take('c', 200_000)).toBe(0);
		expect(limiter.size()).toBeLessThanOrEqual(2);
	});
});

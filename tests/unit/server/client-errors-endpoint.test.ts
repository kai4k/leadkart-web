import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../../../src/routes/api/client-errors/+server.ts';
import {
	CLIENT_REPORTS_PER_MINUTE,
	createReportLimiter
} from '../../../src/lib/server/client-errors.ts';

const REFERENCE = '0b6f4c1e-8d2a-4c57-9a43-2f7e1d5b9c10';
const CORRELATION = '6a1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d';

let address = 0;
/** Each test its own client address: the limiter is the module's one, shared across the suite. */
const nextAddress = () => `203.0.113.${++address}`;

function post(
	body: unknown,
	opts: { csrf?: string | null; address?: string; raw?: string } = {}
): Promise<Response> {
	const headers: Record<string, string> = { 'content-type': 'application/json' };
	if (opts.csrf !== null) headers['x-csrf-token'] = opts.csrf ?? 'tok';
	const at = opts.address ?? nextAddress();
	return Promise.resolve(
		POST({
			request: new Request('http://x/api/client-errors', {
				method: 'POST',
				headers,
				body: opts.raw ?? JSON.stringify(body)
			}),
			cookies: { get: (n: string) => (n === 'lk_csrf' ? 'tok' : undefined) },
			getClientAddress: () => at,
			locals: { correlationId: CORRELATION },
			route: { id: '/api/client-errors' }
		} as never)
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

	it('refuses without CSRF', async () => {
		const res = await post(valid, { csrf: null });
		expect(res.status).toBe(403);
		expect(lines).toHaveLength(0);
		expect((await post(valid, { csrf: 'other' })).status).toBe(403);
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

describe('createReportLimiter', () => {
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

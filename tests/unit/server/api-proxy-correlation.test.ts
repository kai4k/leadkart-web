/**
 * The proxy (`api/[...path]/+server.ts`, hash-pinned) builds its own upstream headers and calls `fetch` itself, so the
 * correlation id is set there (spec call 3): every proxied read and mutation carries the request's id to Go, and an
 * upstream answer of 500 or more is one warn line with the id, the method, the status and the duration, never the
 * path (it may carry a business record's id) or a body.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '../../../src/routes/api/[...path]/+server.ts';
import { readOperatorScope, scopeFingerprint } from '#lib/server/scope.ts';
import { SCOPE_CONTEXT_HEADER } from '#lib/api/scope-header.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

const ID = '9b2c6f0e-3a4d-4e5f-8a6b-7c8d9e0f1a2b';
const seg = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const ACCESS = `${seg({ alg: 'none' })}.${seg({ sub: '00000000-0000-4000-8000-00000000a001', tenant_id: 't-home', membership_id: 'm1', exp: 4_000_000_000 })}.sig`;
const jar = () => {
	const store = new Map([
		['lk_access', ACCESS],
		['lk_refresh', 'refresh-1'],
		['lk_csrf', 'csrf-1']
	]);
	return cookiesFrom({
		get: (n: string) => store.get(n),
		set: (n: string, v: string) => void store.set(n, v),
		delete: (n: string) => void store.delete(n)
	});
};

let upstream: ReturnType<typeof vi.fn>;
let write: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
	upstream = vi.fn(() => Promise.resolve(Response.json({ ok: true })));
	vi.stubGlobal('fetch', upstream);
	write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function call(method: 'GET' | 'POST', path: string) {
	const cookies = jar();
	const headers = new Headers({
		[SCOPE_CONTEXT_HEADER]: scopeFingerprint(readOperatorScope(cookies), cookies)
	});
	if (method === 'POST') {
		headers.set('x-csrf-token', 'csrf-1');
		headers.set('content-type', 'application/json');
	}
	const handler = method === 'GET' ? GET : POST;
	return handler(
		eventFrom({
			request: new Request(`http://app/api/${path}?q=asha`, {
				method,
				headers,
				body: method === 'POST' ? '{"name":"Asha"}' : undefined
			}),
			params: { path },
			cookies,
			locals: { correlationId: ID },
			getClientAddress: () => '203.0.113.9'
		})
	);
}

const sent = () => (upstream.mock.calls[0]![1] as RequestInit).headers as Headers;
const logged = () =>
	write.mock.calls.map((c: unknown[]) => JSON.parse(String(c[0])) as Record<string, unknown>);

describe('the proxy and the correlation id', () => {
	it("proxy sends the request's correlation id upstream", async () => {
		await call('GET', 'v1/leads');
		expect(sent().get('x-correlation-id')).toBe(ID);
		upstream.mockClear();
		await call('POST', 'v1/leads');
		expect(sent().get('x-correlation-id')).toBe(ID);
	});

	it('a browser x-correlation-id is never forwarded (the headers are built from scratch)', async () => {
		const cookies = jar();
		await GET(
			eventFrom({
				request: new Request('http://app/api/v1/leads', {
					headers: {
						[SCOPE_CONTEXT_HEADER]: scopeFingerprint(readOperatorScope(cookies), cookies),
						'x-correlation-id': 'browser-chosen'
					}
				}),
				params: { path: 'v1/leads' },
				cookies,
				locals: { correlationId: ID },
				getClientAddress: () => '203.0.113.9'
			})
		);
		expect(sent().get('x-correlation-id')).toBe(ID);
	});

	it('proxy logs an upstream 5xx once with the id and no path', async () => {
		upstream.mockResolvedValueOnce(
			new Response('{"error":"boom","detail":"lead 7f8e"}', { status: 502 })
		);
		const res = await call('POST', 'v1/leads/7f8e-lead/notes');
		expect(res.status).toBe(502);
		const lines = logged();
		expect(lines).toHaveLength(1);
		expect(lines[0]).toMatchObject({
			level: 'warn',
			msg: 'upstream 5xx',
			correlation_id: ID,
			route: 'api/[...path]',
			method: 'POST',
			upstream_status: 502
		});
		expect(typeof lines[0]!.duration_ms).toBe('number');
		const raw = String(write.mock.calls[0]![0]);
		expect(raw).not.toContain('7f8e');
		expect(raw).not.toContain('asha');
		expect(raw).not.toContain('Asha');
	});

	it('a 2xx or 4xx answer logs nothing', async () => {
		await call('GET', 'v1/leads');
		upstream.mockResolvedValueOnce(new Response('{}', { status: 404 }));
		await call('GET', 'v1/leads/x');
		expect(write).not.toHaveBeenCalled();
	});
});

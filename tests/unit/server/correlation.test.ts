/**
 * One correlation id per request (`#lib/server/correlation.ts`): kept from the edge's `x-request-id` only when it is
 * a UUID and the deployment sits behind the edge (ADDRESS_HEADER set), else minted here. The handle puts it on
 * `event.locals` and the response; `goFetch` and `goAuthFetch` send it to Go as `X-Correlation-ID`, and a Go answer
 * of 500 or more is one warn line with the same id.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const requestEvent = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('$app/server', () => ({
	getRequestEvent: () => {
		if (!requestEvent.current) throw new Error('not inside a request');
		return requestEvent.current;
	}
}));

import { correlationHandle, correlationIdFor } from '#lib/server/correlation.ts';
import { goFetch } from '#lib/server/go-fetch.ts';
import { goAuthFetch } from '#lib/server/proxy.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

const EDGE_ID = '0f8fad5b-d9cb-469f-a165-70867728950e';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const req = (headers: Record<string, string> = {}) => new Request('http://app/home', { headers });

describe('correlationIdFor', () => {
	it("correlation id: a trusted x-request-id in the edge's strict format is kept, anything else replaced", () => {
		expect(correlationIdFor(req({ 'x-request-id': EDGE_ID }), true)).toBe(EDGE_ID);
		// the edge mints a lower-case v4 UUID ({http.request.uuid}); any other shape a client could have chosen
		for (const loose of [
			EDGE_ID.toUpperCase(),
			'0f8fad5b-d9cb-169f-a165-70867728950e',
			'0f8fad5b-d9cb-469f-7165-70867728950e',
			'00000000-0000-0000-0000-000000000000'
		]) {
			expect(correlationIdFor(req({ 'x-request-id': loose }), true), loose).not.toBe(
				loose.toLowerCase()
			);
		}
		// not behind the edge: a browser could choose the id
		const untrusted = correlationIdFor(req({ 'x-request-id': EDGE_ID }), false);
		expect(untrusted).not.toBe(EDGE_ID);
		expect(untrusted).toMatch(UUID);
		for (const bad of ['abc', `${EDGE_ID} x`, `${EDGE_ID},${EDGE_ID}`, '']) {
			const id = correlationIdFor(req({ 'x-request-id': bad }), true);
			expect(id).toMatch(UUID);
			expect(id).not.toBe(EDGE_ID);
		}
		expect(correlationIdFor(req(), true)).toMatch(UUID);
	});
});

describe('correlationHandle', () => {
	it('sets locals.correlationId and the x-correlation-id response header', async () => {
		const event = { request: req(), locals: {} as Record<string, unknown> };
		const response = await correlationHandle({
			event: eventFrom(event),
			resolve: () => Promise.resolve(new Response('ok'))
		});
		expect(event.locals.correlationId).toMatch(UUID);
		expect(response.headers.get('x-correlation-id')).toBe(event.locals.correlationId);
	});

	it('stamps an immutable response too (a redirect)', async () => {
		const event = { request: req(), locals: {} as Record<string, unknown> };
		const response = await correlationHandle({
			event: eventFrom(event),
			resolve: () => Promise.resolve(Response.redirect('http://app/signin', 303))
		});
		expect(response.status).toBe(303);
		expect(response.headers.get('location')).toBe('http://app/signin');
		expect(response.headers.get('x-correlation-id')).toBe(event.locals.correlationId);
	});
});

describe('Go calls carry the id', () => {
	let upstream: ReturnType<typeof vi.fn>;
	let write: ReturnType<typeof vi.spyOn>;
	const ID = '5d0c2f8e-8c55-4f9e-9a2a-6f5e6a1b2c3d';
	beforeEach(() => {
		upstream = vi.fn(() => Promise.resolve(Response.json({ ok: true })));
		vi.stubGlobal('fetch', upstream);
		write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
		requestEvent.current = {
			locals: { correlationId: ID },
			route: { id: '/(app)/home' },
			request: req(),
			getClientAddress: () => '203.0.113.9',
			url: new URL('http://app/home')
		};
	});
	afterEach(() => {
		requestEvent.current = null;
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});
	const jar = cookiesFrom({
		get: (n: string) => (n === 'lk_access' ? 'token' : undefined),
		set: () => {},
		delete: () => {}
	});
	const sentHeaders = () =>
		new Headers((upstream.mock.calls[0]![1] as RequestInit).headers as HeadersInit);

	it('goFetch sends X-Correlation-ID', async () => {
		await goFetch(jar, '/v1/auth/me/capabilities', { scoped: false });
		expect(sentHeaders().get('x-correlation-id')).toBe(ID);
	});

	it('goAuthFetch sends X-Correlation-ID', async () => {
		await goAuthFetch('/v1/auth/login', { body: {} });
		expect(sentHeaders().get('x-correlation-id')).toBe(ID);
	});

	it('a Go answer of 500 or more is one warn line with the id, the route and the status, never the path', async () => {
		upstream.mockResolvedValueOnce(new Response('{}', { status: 503 }));
		const resp = await goFetch(jar, '/v1/leads/7f8e', { scoped: false });
		expect(resp.status).toBe(503);
		const logged = write.mock.calls.map(
			(c: unknown[]) => JSON.parse(String(c[0])) as Record<string, unknown>
		);
		expect(logged).toHaveLength(1);
		expect(logged[0]).toMatchObject({
			level: 'warn',
			correlation_id: ID,
			route: '/(app)/home',
			method: 'GET',
			upstream_status: 503
		});
		expect(JSON.stringify(logged[0])).not.toContain('7f8e');
	});

	it('Go unreachable: goFetch writes one warn line with the id and rethrows (review I3)', async () => {
		upstream.mockRejectedValueOnce(
			new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } })
		);
		await expect(goFetch(jar, '/v1/leads/7f8e', { scoped: false })).rejects.toThrow('fetch failed');
		const logged = write.mock.calls.map(
			(c: unknown[]) => JSON.parse(String(c[0])) as Record<string, unknown>
		);
		expect(logged).toHaveLength(1);
		expect(logged[0]).toMatchObject({
			level: 'warn',
			msg: 'upstream unreachable',
			correlation_id: ID,
			route: '/(app)/home',
			method: 'GET',
			status: 502
		});
		expect(typeof logged[0]!.duration_ms).toBe('number');
		expect(JSON.stringify(logged[0])).not.toContain('7f8e');
	});

	it('Go too slow: the line says 504', async () => {
		upstream.mockRejectedValueOnce(new DOMException('Request timed out', 'TimeoutError'));
		await expect(goFetch(jar, '/v1/leads', { scoped: false })).rejects.toThrow();
		const line = JSON.parse(String(write.mock.calls[0]![0])) as Record<string, unknown>;
		expect(line).toMatchObject({ msg: 'upstream unreachable', status: 504 });
	});

	it("the caller's own abort (the browser left) is not an outage: no line", async () => {
		const gone = new AbortController();
		gone.abort();
		upstream.mockRejectedValueOnce(new DOMException('aborted', 'AbortError'));
		await expect(
			goFetch(jar, '/v1/leads', { scoped: false, signal: gone.signal })
		).rejects.toThrow();
		expect(write).not.toHaveBeenCalled();
	});

	it('a 4xx is not logged', async () => {
		upstream.mockResolvedValueOnce(new Response('{}', { status: 404 }));
		await goFetch(jar, '/v1/leads/7f8e', { scoped: false });
		expect(write).not.toHaveBeenCalled();
	});

	it('outside a request no id is sent', async () => {
		requestEvent.current = null;
		await goAuthFetch('/v1/auth/login', { body: {} });
		expect(sentHeaders().has('x-correlation-id')).toBe(false);
	});
});

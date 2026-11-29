import { describe, expect, it, vi } from 'vitest';
import { goApi } from '../../live/api.ts';

/**
 * The live setup's client for Go's own API: JSON in and out, the person's Bearer when there is one, Go's
 * `Retry-After` read for the retry rule, and any status an answer (a 4xx is data, never a throw).
 */
const answer = (status: number, body: string, headers: Record<string, string> = {}) =>
	vi.fn(() => Promise.resolve(new Response(body === '' ? null : body, { status, headers })));

describe('goApi', () => {
	it('sends JSON with the Bearer of the person it was made for', async () => {
		const send = answer(201, '{"id":"r1"}');
		const api = goApi('http://go:8080', 'tok', send as unknown as typeof fetch);
		expect(await api('POST', '/api/v1/roles', { name: 'x' })).toEqual({
			status: 201,
			body: { id: 'r1' }
		});
		const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe('http://go:8080/api/v1/roles');
		expect(init.method).toBe('POST');
		expect(init.body).toBe('{"name":"x"}');
		expect(init.headers).toMatchObject({
			authorization: 'Bearer tok',
			'content-type': 'application/json'
		});
	});

	it('anonymous (the sign-in): no authorization header; no body, no content type', async () => {
		const send = answer(200, '{}');
		await goApi('http://go', undefined, send as unknown as typeof fetch)('GET', '/api/v1/x');
		const init = (send.mock.calls[0] as unknown as [string, RequestInit])[1];
		expect(init.headers).not.toHaveProperty('authorization');
		expect(init.headers).not.toHaveProperty('content-type');
		expect(init).not.toHaveProperty('body');
	});

	it("reads Go's Retry-After, and only when Go sent one", async () => {
		const limited = goApi('http://go', 't', answer(429, '{}', { 'retry-after': '3' }) as never);
		expect(await limited('GET', '/x')).toEqual({ status: 429, retryAfterSeconds: 3, body: {} });
		const plain = goApi('http://go', 't', answer(403, '{"error":"forbidden"}') as never);
		expect(await plain('GET', '/x')).toEqual({ status: 403, body: { error: 'forbidden' } });
	});

	it('an empty or non-JSON body is null', async () => {
		expect(await goApi('http://go', 't', answer(204, '') as never)('POST', '/x', {})).toEqual({
			status: 204,
			body: null
		});
		expect(await goApi('http://go', 't', answer(502, '<html>') as never)('GET', '/x')).toEqual({
			status: 502,
			body: null
		});
	});
});

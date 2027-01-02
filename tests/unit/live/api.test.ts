import { describe, expect, it, vi } from 'vitest';
import {
	answered,
	commandPerCall,
	goApi,
	retryAfterOf,
	retryOptions,
	scopeContextIn,
	type Api
} from '../../live/api.ts';

/**
 * The context fingerprint a page holds, read from the layout data SvelteKit inlines in the server's HTML: the page's
 * first screen is read on the server (first-screen.ts), so no browser request carries it to be read off.
 */
describe('scopeContextIn', () => {
	const page = (data: string) =>
		`<html><body><script>kit.start(app, element, { node_ids: [0, 2], data: [{type:"data",data:${data},uses:{}},null] });</script></body></html>`;

	it("the (app) layout's scopeContext", () => {
		expect(scopeContextIn(page('{user:{id:"u1"},scopeContext:"f9a1-b2"}'))).toBe('f9a1-b2');
		expect(scopeContextIn(page('{"scopeContext":"none"}'))).toBe('none');
	});

	it("a fetched answer's JSON-escaped copy inside the HTML is not the layout's value", () => {
		const fetched =
			'<script type="application/json" data-sveltekit-fetched>{"body":"{\\"scopeContext\\":\\"x\\"}"}</script>';
		expect(scopeContextIn(page('{scopeContext:"f9a1"}') + fetched)).toBe('f9a1');
	});

	it("the BFF's fail-closed `invalid` is a throw, not a value to send", () => {
		expect(() => scopeContextIn(page('{scopeContext:"invalid"}'))).toThrow(/invalid scopeContext/);
	});

	it('none, or two that differ, is a throw naming what the page lacked', () => {
		expect(() => scopeContextIn(page('{user:{id:"u1"}}'))).toThrow(/scopeContext/);
		expect(() => scopeContextIn(page('{scopeContext:"a"}') + page('{scopeContext:"b"}'))).toThrow(
			/scopeContext/
		);
	});
});

/** The suite's one Retry-After reader: delta-seconds or an HTTP-date, capped; anything else is no wait. */
describe('retryAfterOf', () => {
	it('delta-seconds, capped at a day', () => {
		expect(retryAfterOf('3')).toBe(3);
		expect(retryAfterOf(' 12 ')).toBe(12);
		expect(retryAfterOf('999999')).toBe(86_400);
	});

	it('an HTTP-date is the seconds until it, never below zero', () => {
		const now = Date.UTC(2026, 10, 29, 10, 0, 0);
		expect(retryAfterOf('Sun, 29 Nov 2026 10:00:07 GMT', now)).toBe(7);
		expect(retryAfterOf('Sun, 29 Nov 2026 09:00:00 GMT', now)).toBe(0);
	});

	it('nothing usable is undefined', () => {
		for (const v of [null, undefined, '', 'soon', '-1', '1.5', 'tomorrow at noon'])
			expect(retryAfterOf(v)).toBeUndefined();
	});
});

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

	it('an operator client sends its reason for entering a company on every call (ADR 0076 P3)', async () => {
		const send = answer(200, '{}');
		const api = goApi('http://go', 'tok', send as unknown as typeof fetch, 'Live suite setup');
		await api('GET', '/api/v1/tenants/t1');
		await api('PUT', '/api/v1/tenants/t1/statutory', {});
		for (const call of send.mock.calls as unknown as [string, RequestInit][])
			expect(call[1].headers).toMatchObject({ 'x-tenant-scope-reason': 'Live suite setup' });
	});

	it('no reason given: no reason header', async () => {
		const send = answer(200, '{}');
		await goApi('http://go', 'tok', send as unknown as typeof fetch)('GET', '/api/v1/x');
		const init = (send.mock.calls[0] as unknown as [string, RequestInit])[1];
		expect(init.headers).not.toHaveProperty('x-tenant-scope-reason');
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
		const limited = goApi('http://go', 't', answer(429, '{}', { 'retry-after': '3' }));
		expect(await limited('GET', '/x')).toEqual({ status: 429, retryAfterSeconds: 3, body: {} });
		const plain = goApi('http://go', 't', answer(403, '{"error":"forbidden"}'));
		expect(await plain('GET', '/x')).toEqual({ status: 403, body: { error: 'forbidden' } });
	});

	it("reads Go's Retry-After in either form (the browser's twin, liveApi, uses the same reader)", async () => {
		const at = new Date(Date.now() + 5_000).toUTCString();
		const dated = goApi('http://go', 't', answer(429, '{}', { 'retry-after': at }));
		expect((await dated('GET', '/x')).retryAfterSeconds).toBeGreaterThanOrEqual(4);
	});

	it('an empty or non-JSON body is null', async () => {
		expect(await goApi('http://go', 't', answer(204, ''))('POST', '/x', {})).toEqual({
			status: 204,
			body: null
		});
		expect(await goApi('http://go', 't', answer(502, '<html>'))('GET', '/x')).toEqual({
			status: 502,
			body: null
		});
	});
});

describe('commandPerCall', () => {
	it('gives every call its own X-Command-Id, which Go requires on a repeatable write', async () => {
		const sent: string[] = [];
		const api = commandPerCall((headers) => () => {
			sent.push(headers['x-command-id']);
			return Promise.resolve({ status: 201, body: null });
		});
		await api('POST', '/a', {});
		await api('POST', '/a', {});
		expect(sent).toHaveLength(2);
		expect(sent[0]).toMatch(/^[0-9a-f-]{36}$/);
		expect(sent[1]).not.toBe(sent[0]);
	});
});

describe('answered refusals', () => {
	it('carry the status and code, so no caller reads them back from the message', async () => {
		const api: Api = () => Promise.resolve({ status: 404, body: { error: 'user_not_found' } });
		await expect(
			answered(api, 'POST', '/x', {}, retryOptions({ sleep: () => Promise.resolve() }))
		).rejects.toMatchObject({ status: 404, code: 'user_not_found' });
	});
});

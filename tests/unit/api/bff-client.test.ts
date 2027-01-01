import { existsSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

const pageData = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
vi.mock('$app/state', () => ({ page: pageData }));

import { z } from 'zod';
import { CreatedNumberResponse } from '../../../src/lib/api/generated/openapi-zod.ts';
import { fakeCreatedNumber } from '../../support/fake/vitest.ts';
import {
	api,
	buildQueryString,
	MAYBE_SAVED_COPY,
	type RequestOptions
} from '#lib/api/bff-client.ts';
import { commandHeader } from '#lib/api/command-header.ts';
import {
	ConflictError,
	ScopeChangedError,
	SchemaError,
	TimeoutError
} from '#lib/api/api-errors.ts';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);
afterEach(() => {
	fetchMock.mockReset();
	vi.unstubAllGlobals();
	vi.stubGlobal('fetch', fetchMock);
});
const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const sentHeaders = (): Headers => (fetchMock.mock.calls[0][1] as RequestInit).headers as Headers;

describe('api client v2', () => {
	it('get parses with the schema and sends the query', async () => {
		fetchMock.mockResolvedValue(json(200, { n: 1 }));
		const out = await api.get('/v1/x', z.object({ n: z.number() }), {
			query: { a: 'b', c: undefined, s: ['p', 'q'] }
		});
		expect(out).toEqual({ n: 1 });
		expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/x?a=b&s=p&s=q');
	});
	it('get throws SchemaError when the body does not match', async () => {
		fetchMock.mockResolvedValue(json(200, { n: 'one' }));
		await expect(api.get('/v1/x', z.object({ n: z.number() }))).rejects.toBeInstanceOf(SchemaError);
	});
	it('post resolves on 204 and on 201 with an id body', async () => {
		fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
		await expect(api.post('/v1/x', { a: 1 })).resolves.toBeUndefined();
		fetchMock.mockResolvedValueOnce(json(201, { call_id: 'c' }));
		await expect(api.post('/v1/x')).resolves.toBeUndefined();
	});
	it('postJson parses the body', async () => {
		fetchMock.mockResolvedValue(json(201, { id: 'q1' }));
		await expect(api.postJson('/v1/x', {}, z.object({ id: z.string() }))).resolves.toEqual({
			id: 'q1'
		});
	});
	// Go answers a mutation with the GET-identical DTO only when the caller can read it, else 204
	describe.each(['post', 'put', 'patch', 'delete'] as const)('%sResource', (verb) => {
		const call = api[`${verb}Resource` as const];
		const schema = z.object({ id: z.string() });
		const sentMethod = () => (fetchMock.mock.calls[0][1] as RequestInit).method;

		it('200 with a body: the parsed DTO', async () => {
			fetchMock.mockResolvedValue(json(200, { id: 'a' }));
			await expect(call('/v1/x', {}, schema)).resolves.toEqual({ id: 'a' });
			expect(sentMethod()).toBe(verb.toUpperCase());
		});
		it('201 with a body: the parsed DTO', async () => {
			fetchMock.mockResolvedValue(json(201, { id: 'a' }));
			await expect(call('/v1/x', {}, schema)).resolves.toEqual({ id: 'a' });
		});
		it('204 (the caller cannot read it): null, not a SchemaError', async () => {
			fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
			await expect(call('/v1/x', {}, schema)).resolves.toBeNull();
		});
		it('a 2xx with a non-empty body that is not JSON is a SchemaError, not null', async () => {
			fetchMock.mockResolvedValue(new Response('<html>proxy</html>', { status: 200 }));
			await expect(call('/v1/x', {}, schema)).rejects.toBeInstanceOf(SchemaError);
		});
		it('a body that does not match the schema is still a SchemaError', async () => {
			fetchMock.mockResolvedValue(json(200, { id: 5 }));
			await expect(call('/v1/x', {}, schema)).rejects.toBeInstanceOf(SchemaError);
		});
		it('a refusal is still its typed error', async () => {
			fetchMock.mockResolvedValue(json(409, { error: 'role_in_use' }));
			await expect(call('/v1/x', {}, schema)).rejects.toBeInstanceOf(ConflictError);
		});
	});
	// A create answers the DTO, `201 {"id"}` (the caller cannot read it) or 204 (ADR 0074)
	describe('createResource', () => {
		const ID = '8b0f5f64-7a52-4c1c-9d3a-0d0c9f2f6a11';
		const dto = CreatedNumberResponse;
		it('201 with the DTO: the parsed DTO', async () => {
			fetchMock.mockResolvedValue(json(201, fakeCreatedNumber({ id: ID, number: 'DS-1' })));
			await expect(api.createResource('/v1/x', {}, dto)).resolves.toEqual({
				id: ID,
				number: 'DS-1'
			});
			expect((fetchMock.mock.calls[0][1] as RequestInit).method).toBe('POST');
		});
		it('201 {id}: the created id, never a parse error that makes the person press again', async () => {
			fetchMock.mockResolvedValue(json(201, { id: ID }));
			await expect(api.createResource('/v1/x', {}, dto)).resolves.toEqual({ id: ID });
		});
		it('204: null', async () => {
			fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
			await expect(api.createResource('/v1/x', {}, dto)).resolves.toBeNull();
		});
		it('a DTO that does not match is still a SchemaError', async () => {
			fetchMock.mockResolvedValue(json(201, { ...fakeCreatedNumber({ id: ID }), number: 7 }));
			await expect(api.createResource('/v1/x', {}, dto)).rejects.toBeInstanceOf(SchemaError);
		});
		it('an id that is not a uuid is a SchemaError', async () => {
			fetchMock.mockResolvedValue(json(201, { id: 'nope' }));
			await expect(api.createResource('/v1/x', {}, dto)).rejects.toBeInstanceOf(SchemaError);
		});
	});
	it('throws the typed error on non-2xx', async () => {
		fetchMock.mockResolvedValue(json(409, { error: 'lead_terminal' }));
		await expect(api.post('/v1/x')).rejects.toBeInstanceOf(ConflictError);
	});
	it('maps its own timeout to TimeoutError', async () => {
		fetchMock.mockRejectedValue(new DOMException('t', 'TimeoutError'));
		await expect(api.get('/v1/x', z.unknown())).rejects.toBeInstanceOf(TimeoutError);
	});
	it('rethrows a caller abort unchanged (TanStack cancellation)', async () => {
		const ctrl = new AbortController();
		ctrl.abort(new DOMException('cancelled', 'AbortError'));
		fetchMock.mockRejectedValue(new DOMException('cancelled', 'AbortError'));
		await expect(api.get('/v1/x', z.unknown(), { signal: ctrl.signal })).rejects.toMatchObject({
			name: 'AbortError'
		});
	});
	it('buildQueryString drops empty values', () => {
		expect(buildQueryString({ a: '', b: null, c: 0, d: false })).toBe('?c=0&d=false');
	});
	it('sends the CSRF header on mutations only', async () => {
		vi.stubGlobal('document', { cookie: 'lk_csrf=tok123' });
		fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
		await api.post('/v1/x');
		expect(sentHeaders().get('X-CSRF-Token')).toBe('tok123');
		fetchMock.mockReset();
		fetchMock.mockResolvedValue(json(200, {}));
		await api.get('/v1/x', z.unknown());
		expect(sentHeaders().get('X-CSRF-Token')).toBeNull();
	});
	it('sends the context the page shows on every call, reads and writes alike', async () => {
		pageData.data = { scopeContext: 'fp-tenant-a' };
		fetchMock.mockImplementation(() => Promise.resolve(json(200, {})));
		await api.get('/v1/x', z.unknown());
		expect(sentHeaders().get('x-lk-scope-context')).toBe('fp-tenant-a');
		fetchMock.mockClear();
		await api.post('/v1/x', {});
		expect(sentHeaders().get('x-lk-scope-context')).toBe('fp-tenant-a');
	});
	it('reads the fingerprint of the COMMITTED page data at send time: a new commit is followed, nothing else moves it', async () => {
		fetchMock.mockImplementation(() => Promise.resolve(json(200, {})));
		pageData.data = { scopeContext: 'fp-committed-1' };
		await api.get('/v1/x', z.unknown());
		expect(sentHeaders().get('x-lk-scope-context')).toBe('fp-committed-1');
		// A preload runs the layout load and holds ITS data elsewhere: the page's data is untouched.
		fetchMock.mockClear();
		await api.get('/v1/x', z.unknown());
		expect(sentHeaders().get('x-lk-scope-context')).toBe('fp-committed-1');
		pageData.data = { scopeContext: 'fp-committed-2' }; // a navigation committed
		fetchMock.mockClear();
		await api.get('/v1/x', z.unknown());
		expect(sentHeaders().get('x-lk-scope-context')).toBe('fp-committed-2');
	});
	it('no load sets the fingerprint: the (app) layout has no universal load and no holder exists', () => {
		expect(existsSync('src/routes/(app)/+layout.ts')).toBe(false);
		expect(existsSync('src/lib/api/scope-context.ts')).toBe(false);
	});
	it('sends none of its own when the page has no context yet (the proxy then refuses)', async () => {
		pageData.data = {};
		fetchMock.mockResolvedValue(json(200, {}));
		await api.get('/v1/x', z.unknown());
		expect(sentHeaders().has('x-lk-scope-context')).toBe(false);
	});
	it('a browser-set X-Tenant-Id or context header is replaced, never trusted', async () => {
		pageData.data = { scopeContext: 'fp-real' };
		fetchMock.mockResolvedValue(json(200, {}));
		await api.get('/v1/x', z.unknown(), { headers: { 'x-lk-scope-context': 'forged' } });
		expect(sentHeaders().get('x-lk-scope-context')).toBe('fp-real');
	});
});

describe('multipart and downloads go through the same transport', () => {
	it('postForm sends the form untouched (no JSON content type), with CSRF and the page context, and parses the answer', async () => {
		vi.stubGlobal('document', { cookie: 'lk_csrf=tok9' });
		pageData.data = { scopeContext: 'fp-form' };
		fetchMock.mockResolvedValue(json(200, { rows: 3 }));
		const form = new FormData();
		form.append('file', new Blob(['a,b']), 'x.csv');
		const out = await api.postForm(
			'/v1/crm/leads/bulk-upload/preview',
			form,
			z.object({ rows: z.number() })
		);
		expect(out).toEqual({ rows: 3 });
		const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(url).toBe('/api/v1/crm/leads/bulk-upload/preview');
		expect(init.method).toBe('POST');
		expect(init.body).toBe(form);
		const h = init.headers as Headers;
		expect(h.has('Content-Type')).toBe(false); // the browser adds the multipart boundary
		expect(h.get('X-CSRF-Token')).toBe('tok9');
		expect(h.get('x-lk-scope-context')).toBe('fp-form');
	});
	it('postForm maps an error answer to the typed error, like every other call', async () => {
		fetchMock.mockResolvedValue(json(409, { error: 'conflict' }));
		await expect(api.postForm('/v1/x', new FormData(), z.unknown())).rejects.toBeInstanceOf(
			ConflictError
		);
	});
	it('getFile returns the body as a Blob and carries the page context', async () => {
		pageData.data = { scopeContext: 'fp-dl' };
		fetchMock.mockResolvedValue(
			new Response('a,b\n1,2', { status: 200, headers: { 'content-type': 'text/csv' } })
		);
		const { blob } = await api.getFile('/v1/crm/leads/export', 'text/csv', { query: { q: 'x' } });
		expect(blob).toBeInstanceOf(Blob);
		expect(await blob.text()).toBe('a,b\n1,2');
		expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/crm/leads/export?q=x');
		expect((fetchMock.mock.calls[0][1] as RequestInit).headers as Headers).toSatisfy(
			(h: Headers) => h.get('x-lk-scope-context') === 'fp-dl' && h.get('X-CSRF-Token') === null
		);
	});
	it('getFile maps a failed download to the typed error (a 409 scope_changed included)', async () => {
		fetchMock.mockResolvedValue(json(409, { error: 'scope_changed', message: 'x' }));
		await expect(api.getFile('/v1/crm/leads/export', 'text/csv')).rejects.toBeInstanceOf(
			ScopeChangedError
		);
	});
});

describe('an anonymous read', () => {
	it('sends no cookie, so the BFF neither reads nor renews a session for it', async () => {
		fetchMock.mockResolvedValueOnce(json(200, {})).mockResolvedValueOnce(json(200, {}));
		await api.get('/auth/login-challenge', z.object({}), { anonymous: true });
		await api.get('/v1/x', z.object({}));
		expect(fetchMock.mock.calls.map((c) => (c[1] as RequestInit).credentials)).toEqual([
			'omit',
			'same-origin'
		]);
	});
});

describe('a write that carries a command id', () => {
	// A route that takes the id but does not require it, so the same call compiles with and without one.
	const PATH = '/v1/saved-views';
	const header = () =>
		((fetchMock.mock.calls[0]![1] as RequestInit).headers as Headers).get('X-Command-Id');
	const failure = (opts: RequestOptions) =>
		api.post(PATH, { amount: 1 }, opts).then(
			() => expect.unreachable(),
			(e: unknown) => (e as Error).message
		);
	const headers = commandHeader('c1');

	it('sends the id it was given and none of its own', async () => {
		fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
		await api.post(PATH, {});
		expect(header()).toBeNull();
		fetchMock.mockClear();
		await api.post(PATH, {}, { headers });
		expect(header()).toBe('c1');
	});

	const answered = (status: number, error?: string) => () =>
		Promise.resolve(error ? Response.json({ error }, { status }) : new Response(null, { status }));

	it.each([
		['no reply', () => Promise.reject(new TypeError('offline'))],
		['502', answered(502, 'upstream_unavailable')],
		['503 with no code', answered(503)],
		['504', answered(504, 'upstream_timeout')],
		['500', answered(500, 'internal_error')],
		['500 second write', answered(500, 'idempotency.second_write')]
	])('%s: says it may already be saved, unless sending again is safe', async (_n, answer) => {
		fetchMock.mockImplementation(answer);
		expect(await failure({ headers })).toBe(MAYBE_SAVED_COPY);
		expect(await failure({ headers, resendSafe: true })).not.toBe(MAYBE_SAVED_COPY);
		expect(await failure({})).not.toBe(MAYBE_SAVED_COPY);
	});

	it.each(['refresh_unavailable', 'upload_not_replayed', 'service_busy'])(
		'503 %s: nothing was written, so it does not say saved',
		async (code) => {
			fetchMock.mockImplementation(answered(503, code));
			expect(await failure({ headers })).not.toBe(MAYBE_SAVED_COPY);
		}
	);

	it.each([
		['not JSON', () => Promise.resolve(new Response('<html>'))],
		['off the contract', () => Promise.resolve(Response.json({ nope: 1 }))]
	])('a 2xx that is %s says it may already be saved', async (_n, answer) => {
		fetchMock.mockImplementation(answer);
		const schema = z.object({ id: z.string() });
		for (const send of [api.postJson, api.postResource, api.createResource]) {
			await expect(send(PATH, {}, schema, { headers })).rejects.toThrow(MAYBE_SAVED_COPY);
			await expect(send(PATH, {}, schema)).rejects.not.toThrow(MAYBE_SAVED_COPY);
		}
	});
});

describe('the context a request was sent with', () => {
	it('a scope_changed refusal carries it, whatever the page holds by then', async () => {
		pageData.data = { scopeContext: 'fp-sent' };
		fetchMock.mockImplementation(() => {
			pageData.data = { scopeContext: 'fp-later' };
			return Promise.resolve(json(409, { error: 'scope_changed' }));
		});
		await expect(api.get('/v1/x', z.unknown())).rejects.toMatchObject({ sentAs: 'fp-sent' });
	});

	it('ending the scope is no proof that a reload helped: that answer does not count', async () => {
		const accept = vi.spyOn(await import('#lib/api/hard-reset.ts'), 'contextAccepted');
		pageData.data = { scopeContext: 'fp-a' };
		fetchMock.mockResolvedValue(json(200, {}));
		await api.deleteJson('/operator/scope', undefined, z.unknown());
		expect(accept).not.toHaveBeenCalled();
	});

	it('an answer the BFF passed is the sign the reload loop stop waits for', async () => {
		const accept = vi.spyOn(await import('#lib/api/hard-reset.ts'), 'contextAccepted');
		pageData.data = { scopeContext: 'fp-a' };
		fetchMock.mockResolvedValue(json(409, { error: 'scope_changed' }));
		await expect(api.get('/v1/x', z.unknown())).rejects.toBeInstanceOf(ScopeChangedError);
		expect(accept).not.toHaveBeenCalled();
		fetchMock.mockResolvedValue(json(200, {}));
		await api.get('/v1/x', z.unknown());
		expect(accept).toHaveBeenCalledTimes(1);
	});
});

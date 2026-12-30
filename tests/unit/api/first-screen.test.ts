import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { z } from 'zod';

// The server side of the first screen: a page's load reads through Kit's fetch, within the budget, and never throws.
vi.mock('$app/env', () => ({ browser: false, building: false, dev: false }));
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast: { error: vi.fn() } }));

import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import {
	FIRST_SCREEN_BUDGET_MS,
	loadFirstScreen,
	seedList,
	seedQuery
} from '#lib/api/first-screen.ts';
import { seedBreaker } from '#lib/api/seed-breaker.ts';

const schema = z.object({ n: z.number() });
const read = (via: LoadTransport) => ({
	queryKey: ['thing'] as const,
	queryFn: ({ signal }: { signal: AbortSignal }) => api.get('/v1/thing', schema, { signal, via })
});
const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function event(fetch: typeof globalThis.fetch) {
	return {
		fetch,
		parent: () => Promise.resolve({ scopeContext: 'fp-1', capabilities: null }),
		url: new URL('http://localhost/thing?x=1&q=secret'),
		params: { view: 'all' },
		route: { id: '/(app)/thing' }
	};
}

/** A read that answers only when the budget aborts it. */
const hanging = () =>
	vi
		.fn()
		.mockImplementation(
			(_url: string, init: RequestInit) =>
				new Promise((_resolve, reject) =>
					init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
				)
		);

const globalFetch = vi.fn();
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
	vi.stubGlobal('fetch', globalFetch);
	warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	seedBreaker.reset();
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
	warn.mockRestore();
});

describe('loadFirstScreen on the server', () => {
	it("reads through the load's fetch with the context fingerprint, and hands the answer over dehydrated", async () => {
		const fetch = vi.fn().mockResolvedValue(json(200, { n: 1 }));
		const out = await loadFirstScreen(event(fetch), ({ via }) => [seedQuery(read(via))]);

		expect(globalFetch).not.toHaveBeenCalled();
		const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
		expect(url).toBe('/api/v1/thing');
		expect(init.method).toBe('GET');
		const headers = init.headers as Headers;
		expect(headers.get('x-lk-scope-context')).toBe('fp-1');
		expect(headers.get('x-csrf-token')).toBeNull();
		expect(out.firstScreen?.queries).toHaveLength(1);
		expect(out.firstScreen?.queries[0]?.queryKey).toEqual(['thing']);
		expect(out.firstScreen?.queries[0]?.state.data).toEqual({ n: 1 });
	});

	it("gives the plan the layouts' data, the URL and the route params", async () => {
		const plan = vi.fn().mockReturnValue([]);
		await loadFirstScreen(event(vi.fn()), plan);
		const ctx = plan.mock.calls[0]![0];
		expect(ctx.data.scopeContext).toBe('fp-1');
		expect(ctx.url.searchParams.get('x')).toBe('1');
		expect(ctx.params).toEqual({ view: 'all' });
	});

	it.each([
		['a refused read (409 scope)', () => Promise.resolve(json(409, { code: 'scope_changed' }))],
		['an expired session (401)', () => Promise.resolve(json(401, { code: 'session_expired' }))],
		['Go down (502)', () => Promise.resolve(json(502, { code: 'upstream_unavailable' }))],
		['no answer at all', () => Promise.reject(new TypeError('fetch failed'))]
	])('leaves %s out of the first screen, and still resolves', async (_name, answer) => {
		const fetch = vi.fn().mockImplementation(answer);
		const out = await loadFirstScreen(event(fetch), ({ via }) => [seedQuery(read(via))]);
		expect(out.firstScreen?.queries).toEqual([]);
	});

	it('keeps the reads that answered when another fails', async () => {
		const fetch = vi
			.fn()
			.mockImplementation((url: string) =>
				Promise.resolve(url.includes('other') ? json(500, {}) : json(200, { n: 2 }))
			);
		const other = (via: LoadTransport) => ({
			queryKey: ['other'] as const,
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				api.get('/v1/other', schema, { signal, via })
		});
		const out = await loadFirstScreen(event(fetch), ({ via }) => [
			seedQuery(read(via)),
			seedQuery(other(via))
		]);
		expect(out.firstScreen?.queries.map((q) => q.queryKey)).toEqual([['thing']]);
	});

	it('renders without a read that outlasts the budget', async () => {
		vi.useFakeTimers();
		const fetch = hanging();
		const pending = loadFirstScreen(event(fetch), ({ via }) => [seedQuery(read(via))]);
		await vi.advanceTimersByTimeAsync(FIRST_SCREEN_BUDGET_MS);
		const out = await pending;
		expect(out.firstScreen?.queries).toEqual([]);
	});

	it('seeds a paged list as its first page, the shape createInfiniteList reads', async () => {
		const page = { items: [{ id: 'a' }], has_more: true, next_cursor: 'abc' };
		const out = await loadFirstScreen(event(vi.fn()), () => [
			seedList({
				queryKey: ['list'],
				queryFn: ({ cursor }) => Promise.resolve({ ...page, cursor })
			})
		]);
		const state = out.firstScreen?.queries[0]?.state.data as {
			pages: unknown[];
			pageParams: unknown[];
		};
		expect(state.pages).toEqual([{ ...page, cursor: undefined }]);
		expect(state.pageParams).toEqual([undefined]);
	});
});

describe('a failed first-screen read is logged on the server', () => {
	const logged = () => warn.mock.calls.map((call) => call.join(' '));

	it('names the route, the query and the answer (status, problem code, trace id), never the body or the URL', async () => {
		const fetch = vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ error: 'scope_changed', message: 'secret body text' }), {
				status: 409,
				headers: { 'content-type': 'application/json', 'x-correlation-id': 'trace-9' }
			})
		);
		await loadFirstScreen(event(fetch), ({ via }) => [seedQuery(read(via))]);
		expect(warn).toHaveBeenCalledTimes(1);
		expect(warn.mock.calls[0]![1]).toEqual({
			route: '/(app)/thing',
			query: 'thing',
			outcome: 'status',
			status: 409,
			code: 'scope_changed',
			traceId: 'trace-9'
		});
		expect(logged().join('\n')).not.toMatch(/secret|x=1|fp-1/);
	});

	it("keeps the typed error when Kit guards the response's headers on the server", async () => {
		// Kit throws for a response header the page does not serialise (`load_response_header_not_serialized`)
		const response = new Response(JSON.stringify({ error: 'forbidden' }), {
			status: 403,
			headers: { 'x-correlation-id': 'trace-4' }
		});
		response.headers.get = () => {
			throw new Error('load_response_header_not_serialized');
		};
		await loadFirstScreen(event(vi.fn().mockResolvedValue(response)), ({ via }) => [
			seedQuery(read(via))
		]);
		expect(warn.mock.calls[0]![1]).toMatchObject({
			outcome: 'status',
			status: 403,
			code: 'forbidden',
			traceId: 'trace-4'
		});
	});

	it('names a read that ran out of time', async () => {
		vi.useFakeTimers();
		const pending = loadFirstScreen(event(hanging()), ({ via }) => [seedQuery(read(via))]);
		await vi.advanceTimersByTimeAsync(FIRST_SCREEN_BUDGET_MS);
		await pending;
		expect(warn.mock.calls[0]![1]).toEqual({
			route: '/(app)/thing',
			query: 'thing',
			outcome: 'timeout'
		});
	});

	it('names an answer that does not match the contract', async () => {
		await loadFirstScreen(event(vi.fn().mockResolvedValue(json(200, { n: 'x' }))), ({ via }) => [
			seedQuery(read(via))
		]);
		expect(warn.mock.calls[0]![1]).toMatchObject({ query: 'thing', outcome: 'parse' });
	});

	it('logs nothing when every read answered', async () => {
		await loadFirstScreen(event(vi.fn().mockResolvedValue(json(200, { n: 1 }))), ({ via }) => [
			seedQuery(read(via))
		]);
		expect(warn).not.toHaveBeenCalled();
	});
});

describe('a plan that throws', () => {
	it('seeds nothing, logs the route, and never fails the page', async () => {
		const fetch = vi.fn();
		const out = await loadFirstScreen(event(fetch), () => {
			throw new TypeError('no tenant');
		});
		expect(out).toEqual({});
		expect(fetch).not.toHaveBeenCalled();
		expect(warn.mock.calls[0]![1]).toEqual({
			route: '/(app)/thing',
			outcome: 'plan',
			error: 'TypeError'
		});
	});
});

describe('a slow Go turns the server-rendered reads off for a while', () => {
	async function timedOutLoad() {
		const pending = loadFirstScreen(event(hanging()), ({ via }) => [seedQuery(read(via))]);
		await vi.advanceTimersByTimeAsync(FIRST_SCREEN_BUDGET_MS);
		return pending;
	}

	it(`after ${seedBreaker.threshold} loads in a row run out of time, a load reads nothing until the cool-off ends, then one tries`, async () => {
		vi.useFakeTimers();
		for (let i = 0; i < seedBreaker.threshold; i++) await timedOutLoad();

		const skipped = vi.fn();
		expect(await loadFirstScreen(event(skipped), ({ via }) => [seedQuery(read(via))])).toEqual({});
		expect(skipped).not.toHaveBeenCalled();

		vi.advanceTimersByTime(seedBreaker.coolOffMs);
		const probe = vi.fn().mockResolvedValue(json(200, { n: 1 }));
		const out = await loadFirstScreen(event(probe), ({ via }) => [seedQuery(read(via))]);
		expect(probe).toHaveBeenCalledTimes(1);
		expect(out.firstScreen?.queries).toHaveLength(1);
	});

	it('a load that answers within the budget starts the count again', async () => {
		vi.useFakeTimers();
		for (let i = 0; i < seedBreaker.threshold - 1; i++) await timedOutLoad();
		await loadFirstScreen(event(vi.fn().mockResolvedValue(json(200, { n: 1 }))), ({ via }) => [
			seedQuery(read(via))
		]);
		await timedOutLoad();
		const next = vi.fn().mockResolvedValue(json(200, { n: 1 }));
		await loadFirstScreen(event(next), ({ via }) => [seedQuery(read(via))]);
		expect(next).toHaveBeenCalledTimes(1);
	});
});

describe("a load's transport", () => {
	it('is for reads only', async () => {
		const via: LoadTransport = {
			fetch: vi.fn(),
			scopeContext: 'fp',
			signal: new AbortController().signal
		};
		await expect(api.post('/v1/x', {}, { via })).rejects.toThrow(/reads only/);
		expect(via.fetch).not.toHaveBeenCalled();
	});
});

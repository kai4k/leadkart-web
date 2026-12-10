import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

// The server side of the first screen: a page's load reads through Kit's fetch, within the budget, and never throws.
vi.mock('$app/env', () => ({ browser: false, building: false, dev: false }));
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast: { error: vi.fn() } }));

import { api, type LoadTransport } from '#lib/api/client.ts';
import {
	FIRST_SCREEN_BUDGET_MS,
	loadFirstScreen,
	seedList,
	seedQuery
} from '#lib/api/first-screen.ts';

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
		url: new URL('http://localhost/thing?x=1'),
		params: { view: 'all' }
	};
}

const globalFetch = vi.fn();
beforeEach(() => vi.stubGlobal('fetch', globalFetch));
afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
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
		const fetch = vi
			.fn()
			.mockImplementation(
				(_url: string, init: RequestInit) =>
					new Promise((_resolve, reject) =>
						init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
					)
			);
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

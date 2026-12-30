/**
 * The Home reads: the summary of each Home is asked by its kind, the cache entry is keyed by it, the query waits
 * while the kind is not known, and a refusal is neither polled nor re-asked on a return to the tab.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ options: undefined as undefined | (() => Record<string, any>) }));
vi.mock('@tanstack/svelte-query', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	createQuery: (fn: () => Record<string, unknown>) => {
		h.options = fn;
		return {};
	}
}));

import { AuthError } from '#lib/api/api-errors.ts';
import { getHomeSummary } from '#lib/features/home/api.ts';
import { homeSummaryQuery, purchaseSummaryQuery } from '#lib/features/home/queries.ts';
import { fakeHomeSummary } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());
beforeEach(() => {
	h.options = undefined;
});

describe('the summary gateway', () => {
	it('asks Go for the Home of one kind and parses it', async () => {
		const f = vi.fn().mockResolvedValue(
			new Response(JSON.stringify(fakeHomeSummary()), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);
		vi.stubGlobal('fetch', f);
		await getHomeSummary('owner');
		expect(String(f.mock.calls[0]![0])).toBe('/api/v1/home/summary?kind=owner&period=this_month');
	});

	it('a body that breaks the contract is an error, not a half Home', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(
				new Response(JSON.stringify({ widgets: 'none' }), {
					status: 200,
					headers: { 'content-type': 'application/json' }
				})
			)
		);
		await expect(getHomeSummary('owner')).rejects.toThrow();
	});
});

describe('homeSummaryQuery', () => {
	it('is keyed by the kind of Home and reads that kind with the signal', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(
				new Response(JSON.stringify(fakeHomeSummary()), {
					status: 200,
					headers: { 'content-type': 'application/json' }
				})
			)
		);
		homeSummaryQuery(() => 'rep');
		const options = h.options!();
		expect(options.queryKey).toEqual(['home', 'summary', 'rep', 'this_month']);
		expect(options.enabled).toBe(true);
		await options.queryFn({ signal: new AbortController().signal });
		expect(String((fetch as ReturnType<typeof vi.fn>).mock.calls[0]![0])).toBe(
			'/api/v1/home/summary?kind=rep&period=this_month'
		);
	});

	it('waits while there is no Home kind yet (and is keyed as the owner one)', () => {
		homeSummaryQuery(() => null);
		const options = h.options!();
		expect(options.enabled).toBe(false);
		expect(options.queryKey).toEqual(['home', 'summary', 'owner', 'this_month']);
	});

	it('does not refetch on a return to the tab once the access was refused', () => {
		homeSummaryQuery(() => 'owner');
		const options = h.options!();
		const refused = { state: { error: new AuthError(403) } };
		const fine = { state: { error: null } };
		expect(options.refetchInterval(refused)).toBe(false);
		expect(options.refetchOnWindowFocus(refused)).toBe(false);
		expect(options.refetchInterval(fine)).toBe(60_000);
		expect(options.refetchOnWindowFocus(fine)).toBe(true);
	});
});

describe('purchaseSummaryQuery', () => {
	it('is the Purchase derived entry, fresh for half a minute', () => {
		purchaseSummaryQuery();
		const options = h.options!();
		expect(options.queryKey).toEqual(['purchase', 'derived', 'summary']);
		expect(options.staleTime).toBe(30_000);
	});
});

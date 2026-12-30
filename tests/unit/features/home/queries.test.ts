/**
 * The Home summary keeps itself live every minute, but only while asking again may change the answer: a refusal
 * (403) or another answer about the access is final, so it is not re-polled every 60 s.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthError, NetworkError, ServerError } from '#lib/api/api-errors.ts';
import { sharedKeys } from '#lib/api/query-keys.ts';
import { leadsKeys } from '#lib/features/leads/queries.ts';
import { getMyReminders, getPurchaseSummary } from '#lib/features/home/api.ts';
import { homeRefetchInterval } from '#lib/features/home/queries.ts';

afterEach(() => vi.unstubAllGlobals());

describe("Home's Purchase card read", () => {
	it('asks Go for the purchase summary and parses it with Purchase’s own schema', async () => {
		const f = vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ orders_late: 2, bills_held: 1 }), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);
		vi.stubGlobal('fetch', f);
		expect(await getPurchaseSummary()).toMatchObject({ orders_late: 2, bills_held: 1 });
		expect(new URL(String(f.mock.calls[0]![0]), 'http://x').pathname).toBe(
			'/api/v1/purchase/summary'
		);
	});

	it('keeps its cache entry under Purchase’s derived views, so every purchase write re-reads it', () => {
		expect(sharedKeys.purchaseSummary()).toEqual(['purchase', 'derived', 'summary']);
	});
});

describe("Home's own read of the reminders", () => {
	const json = (body: unknown) =>
		new Response(JSON.stringify(body), {
			status: 200,
			headers: { 'content-type': 'application/json' }
		});

	it('asks Go for the reminders that remind me, the first page_size of them', async () => {
		const f = vi.fn().mockResolvedValue(json({ items: [], has_more: false, sort: 'due:asc' }));
		vi.stubGlobal('fetch', f);
		await getMyReminders(5);
		const url = new URL(String(f.mock.calls[0]![0]), 'http://x');
		expect(url.pathname).toBe('/api/v1/crm/reminders');
		expect(url.searchParams.get('responsible')).toBe('me');
		expect(url.searchParams.get('page_size')).toBe('5');
	});

	it('keeps the reminders under the Leads reminders, so every reminder write re-reads them', () => {
		expect(sharedKeys.myReminders(5).slice(0, 2)).toEqual(leadsKeys.remindersRoot());
	});
});

const at = (error: unknown) => ({ state: { error } });

describe('homeRefetchInterval', () => {
	it('polls every minute while the summary answers', () => {
		expect(homeRefetchInterval(at(null))).toBe(60_000);
	});
	it('keeps polling after a failure that may pass (network, 5xx)', () => {
		expect(homeRefetchInterval(at(new NetworkError(new TypeError('fetch failed'))))).toBe(60_000);
		expect(homeRefetchInterval(at(new ServerError(503, null)))).toBe(60_000);
	});
	it('stops polling once Go refuses the summary (403)', () => {
		expect(homeRefetchInterval(at(new AuthError(403)))).toBe(false);
	});
});

import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

// The browser side of the first screen: it replays the server's answers while the first page hydrates, and does
// nothing once the app has started (a later navigation reads as it always did).
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast: { error: vi.fn() } }));

import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { markAppStarted } from '#lib/api/app-started.ts';
import { loadFirstScreen, seedQuery } from '#lib/api/first-screen.ts';

const read = (via: LoadTransport) => ({
	queryKey: ['thing'] as const,
	queryFn: ({ signal }: { signal: AbortSignal }) =>
		api.get('/v1/thing', z.object({ n: z.number() }), { signal, via })
});
const event = (
	fetch: typeof globalThis.fetch,
	parent = vi.fn(() => Promise.resolve({ scopeContext: 'fp' }))
) => ({
	fetch,
	parent,
	url: new URL('http://localhost/thing'),
	params: {},
	route: { id: '/(app)/thing' }
});

describe('loadFirstScreen in the browser', () => {
	it('while hydrating, only a replay may answer: the read goes out already aborted', async () => {
		let signal: AbortSignal | undefined;
		// Kit's load fetch answers from the response the server inlined, whatever the signal
		const fetch = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
			signal = init.signal ?? undefined;
			return Promise.resolve(new Response(JSON.stringify({ n: 3 }), { status: 200 }));
		});
		const out = await loadFirstScreen(event(fetch), ({ via }) => [seedQuery(read(via))]);
		expect(signal?.aborted).toBe(true);
		expect(out.firstScreen?.queries[0]?.state.data).toEqual({ n: 3 });
	});

	it("dates the answers by this browser's clock, so a skewed clock never makes them stale on arrival", async () => {
		// the server's clock says 12:00; this browser's runs an hour ahead
		vi.useFakeTimers({ now: new Date('2026-12-10T13:00:00Z'), toFake: ['Date'] });
		try {
			const fetch = vi.fn().mockResolvedValue(
				new Response(JSON.stringify({ n: 3 }), {
					status: 200,
					headers: { date: 'Thu, 10 Dec 2026 12:00:00 GMT' }
				})
			);
			const out = await loadFirstScreen(event(fetch), ({ via }) => [seedQuery(read(via))]);
			expect(out.firstScreen?.queries[0]?.state.dataUpdatedAt).toBe(Date.now());
		} finally {
			vi.useRealTimers();
		}
	});

	it('with nothing to replay, reads nothing (the page renders as the server did)', async () => {
		// the browser's fetch refuses an aborted request
		const fetch = vi
			.fn()
			.mockImplementation((_url: string, init: RequestInit) =>
				init.signal?.aborted
					? Promise.reject(init.signal.reason)
					: Promise.resolve(new Response('{}'))
			);
		const out = await loadFirstScreen(event(fetch), ({ via }) => [seedQuery(read(via))]);
		expect(out.firstScreen?.queries).toEqual([]);
	});

	it('once the app has started, does nothing: no parent, no read', async () => {
		markAppStarted();
		const fetch = vi.fn();
		const parent = vi.fn(() => Promise.resolve({ scopeContext: 'fp' }));
		const plan = vi.fn().mockReturnValue([]);
		expect(await loadFirstScreen(event(fetch, parent), plan)).toEqual({});
		expect(parent).not.toHaveBeenCalled();
		expect(plan).not.toHaveBeenCalled();
		expect(fetch).not.toHaveBeenCalled();
	});
});

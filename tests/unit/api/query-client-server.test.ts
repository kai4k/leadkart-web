import { describe, expect, it, vi } from 'vitest';

// Server side of renderQueryClient: one client per render, dropped at the end.
const destroyCallbacks = vi.hoisted(() => [] as Array<() => void>);

vi.mock('$app/env', () => ({ browser: false, building: false, dev: false }));
vi.mock('svelte', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	onDestroy: (fn: () => void) => destroyCallbacks.push(fn)
}));
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast: { error: vi.fn() } }));
vi.mock('#lib/api/bff-client.ts', () => ({ api: { delete: vi.fn() } }));
const pageState = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
vi.mock('$app/state', () => ({ page: pageState }));

import { dehydrate, QueryClient } from '@tanstack/svelte-query';
import { renderQueryClient } from '#lib/api/query-client.ts';

describe('renderQueryClient on the server', () => {
	it('gives every render its own client, never a shared one', () => {
		const first = renderQueryClient();
		first.setQueryData(['me', 'capabilities'], { email: 'alice@example.com' });
		const second = renderQueryClient();
		expect(second).not.toBe(first);
		expect(second.getQueryData(['me', 'capabilities'])).toBeUndefined();
	});

	it("starts with the first screen the page's load read (first-screen.ts)", async () => {
		const loaded = new QueryClient();
		await loaded.prefetchQuery({
			queryKey: ['home', 'summary'],
			queryFn: () => Promise.resolve({ n: 1 })
		});
		pageState.data = { firstScreen: dehydrate(loaded) };
		try {
			expect(renderQueryClient().getQueryData(['home', 'summary'])).toEqual({ n: 1 });
		} finally {
			pageState.data = {};
		}
	});

	it('clears the request client when the render is destroyed', () => {
		destroyCallbacks.length = 0;
		const client = renderQueryClient();
		client.setQueryData(['me', 'capabilities'], { email: 'alice@example.com' });
		expect(destroyCallbacks).toHaveLength(1);
		destroyCallbacks[0]();
		expect(client.getQueryCache().getAll()).toHaveLength(0);
	});
});

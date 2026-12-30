import { describe, expect, it, vi } from 'vitest';
import { inRoot } from './root.svelte.ts';

type Captured = {
	queryFn: (ctx: { pageParam: string | undefined; signal: AbortSignal }) => Promise<unknown>;
	getNextPageParam: (
		last: unknown,
		all: unknown[],
		lastParam: string | undefined,
		allParams: (string | undefined)[]
	) => string | undefined;
	initialPageParam: undefined;
};
const captured = vi.hoisted(() => ({
	opts: undefined as unknown,
	/** the options function itself: a test re-reads it as a list does when its filters change */
	reread: undefined as undefined | (() => unknown),
	data: undefined as unknown
}));
vi.mock('@tanstack/svelte-query', () => ({
	createInfiniteQuery: (fn: () => unknown) => {
		captured.reread = fn;
		captured.opts = fn();
		return {
			get data() {
				return captured.data;
			},
			isPending: true,
			hasNextPage: false
		};
	}
}));

import { createInfiniteList } from '#lib/hooks/use-infinite-list.svelte.ts';

describe('createInfiniteList', () => {
	it('forwards the TanStack signal and cursor to queryFn', async () => {
		const queryFn = vi.fn().mockResolvedValue({ items: [1], has_more: false });
		const { dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t'], queryFn }) })
		);
		const opts = captured.opts as Captured;
		const signal = new AbortController().signal;
		await opts.queryFn({ pageParam: 'c2', signal });
		expect(queryFn).toHaveBeenCalledWith({ cursor: 'c2', signal });
		dispose();
	});

	it("takes a feature's read (the key and page read a first screen seeds) as one piece", async () => {
		const queryFn = vi.fn().mockResolvedValue({ items: [1], has_more: false });
		const { dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t', 'all'], queryFn }) })
		);
		const opts = captured.opts as Captured & { queryKey: unknown };
		expect(opts.queryKey).toEqual(['t', 'all']);
		const signal = new AbortController().signal;
		await opts.queryFn({ pageParam: 'c2', signal });
		expect(queryFn).toHaveBeenCalledWith({ cursor: 'c2', signal });
		dispose();
	});

	it("exposes the first page's meta (the chips' counts Go sends with it): no second request for them", () => {
		const { value, dispose } = inRoot(() =>
			createInfiniteList<number, { active: number }>({
				read: () => ({ queryKey: ['t'], queryFn: vi.fn() })
			})
		);
		expect(value.meta).toBeUndefined();
		captured.data = {
			pages: [
				{ items: [1], has_more: true, next_cursor: 'c', meta: { active: 40 } },
				{ items: [2], has_more: false }
			]
		};
		expect(value.meta).toEqual({ active: 40 });
		captured.data = undefined;
		dispose();
	});

	it('a list that is switched off has asked nothing: it is empty, not loading for ever', () => {
		const off = inRoot(() =>
			createInfiniteList<number>({
				read: () => ({ queryKey: ['t'], queryFn: vi.fn() }),
				enabled: () => false
			})
		);
		expect(off.value.state).toBe('empty');
		off.dispose();
		const on = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t'], queryFn: vi.fn() }) })
		);
		expect(on.value.state).toBe('pending');
		on.dispose();
	});

	it('getNextPageParam uses the shared nextCursor rule', () => {
		const { dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t'], queryFn: vi.fn() }) })
		);
		const { getNextPageParam } = captured.opts as Captured;
		const first = (last: unknown) => getNextPageParam(last, [], undefined, [undefined]);
		expect(first({ items: [], has_more: true, next_cursor: 'n' })).toBe('n');
		expect(first({ items: [], has_more: false, next_cursor: 'n' })).toBeUndefined();
		expect(first({ items: [], has_more: true })).toBeUndefined();
		dispose();
	});

	it('getNextPageParam stops on a cursor it already requested (an echo, or A -> B -> A)', () => {
		const err = vi.spyOn(console, 'error').mockImplementation(() => {});
		const { dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t'], queryFn: vi.fn() }) })
		);
		const { getNextPageParam } = captured.opts as Captured;
		const more = (c: string) => ({ items: [], has_more: true, next_cursor: c });
		// echo: asked for X, Go answers next_cursor X
		expect(getNextPageParam(more('X'), [], 'X', [undefined, 'X'])).toBeUndefined();
		// A -> B -> A
		expect(getNextPageParam(more('A'), [], 'B', [undefined, 'A', 'B'])).toBeUndefined();
		// a new cursor still advances
		expect(getNextPageParam(more('C'), [], 'B', [undefined, 'A', 'B'])).toBe('C');
		err.mockRestore();
		dispose();
	});
});

describe('createInfiniteList and a refused cursor (cursor v2, spec §4.3)', () => {
	type WithClient = (ctx: {
		pageParam: string | undefined;
		signal: AbortSignal;
		client: { resetQueries: (f: { queryKey: unknown; exact: boolean }) => Promise<void> };
	}) => Promise<unknown>;

	const refused = async () => {
		const { ValidationError } = await import('#lib/api/api-errors.ts');
		const err = new ValidationError({}, 400, 'cursor of another sort');
		err.code = 'invalid_cursor';
		return err;
	};

	it('createInfiniteList restarts once on invalid_cursor', async () => {
		const err = await refused();
		const queryFn = vi.fn().mockRejectedValue(err);
		const { dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t', 'deep'], queryFn }) })
		);
		const run = (captured.opts as { queryFn: WithClient }).queryFn;
		const client = { resetQueries: vi.fn().mockResolvedValue(undefined) };
		const signal = new AbortController().signal;
		// a next page refused after a deploy: the list goes back to its first page, silently
		const page = await run({ pageParam: 'old', signal, client });
		expect(page).toEqual({ items: [], has_more: false });
		await Promise.resolve();
		expect(client.resetQueries).toHaveBeenCalledTimes(1);
		expect(client.resetQueries).toHaveBeenCalledWith({ queryKey: ['t', 'deep'], exact: true });
		dispose();
	});

	it('createInfiniteList shows the error on a second invalid_cursor', async () => {
		const err = await refused();
		const queryFn = vi.fn().mockRejectedValue(err);
		const { dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t', 'twice'], queryFn }) })
		);
		const run = (captured.opts as { queryFn: WithClient }).queryFn;
		const client = { resetQueries: vi.fn().mockResolvedValue(undefined) };
		const signal = new AbortController().signal;
		await run({ pageParam: 'old', signal, client });
		await expect(run({ pageParam: 'old-again', signal, client })).rejects.toBe(err);
		await Promise.resolve();
		expect(client.resetQueries).toHaveBeenCalledTimes(1);
		dispose();
	});

	it('the restart budget comes back once a page after the first lands (a tab living through two deploys)', async () => {
		const err = await refused();
		const queryFn = vi
			.fn()
			.mockRejectedValueOnce(err)
			.mockResolvedValueOnce({ items: [1], has_more: true, next_cursor: 'new' })
			.mockResolvedValueOnce({ items: [2], has_more: true, next_cursor: 'newer' })
			.mockRejectedValueOnce(err);
		const { dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t', 'deploys'], queryFn }) })
		);
		const run = (captured.opts as { queryFn: WithClient }).queryFn;
		const client = { resetQueries: vi.fn().mockResolvedValue(undefined) };
		const signal = new AbortController().signal;
		await run({ pageParam: 'old', signal, client });
		await run({ pageParam: undefined, signal, client });
		// the restarted list reads on: a page after the first lands, so the budget is back
		await run({ pageParam: 'new', signal, client });
		// the next deploy refuses the next cursor: a fresh refusal, a fresh restart
		expect(await run({ pageParam: 'newer', signal, client })).toEqual({
			items: [],
			has_more: false
		});
		await Promise.resolve();
		expect(client.resetQueries).toHaveBeenCalledTimes(2);
		dispose();
	});

	it('Go refusing a different cursor on every second page restarts once, then the error', async () => {
		const err = await refused();
		// every list read: a first page that offers a new cursor, then a next page that Go refuses
		let n = 0;
		const queryFn = vi.fn(({ cursor }: { cursor?: string }) =>
			cursor !== undefined
				? Promise.reject(err)
				: Promise.resolve({ items: [1], has_more: true, next_cursor: `c${++n}` })
		);
		const { dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t', 'drift'], queryFn }) })
		);
		const run = (captured.opts as { queryFn: WithClient }).queryFn;
		const client = { resetQueries: vi.fn().mockResolvedValue(undefined) };
		const signal = new AbortController().signal;
		await run({ pageParam: undefined, signal, client });
		await run({ pageParam: 'c1', signal, client }); // refused: the one restart
		await run({ pageParam: undefined, signal, client }); // the restarted first page
		await expect(run({ pageParam: 'c2', signal, client })).rejects.toBe(err);
		await run({ pageParam: undefined, signal, client });
		await expect(run({ pageParam: 'c3', signal, client })).rejects.toBe(err);
		await Promise.resolve();
		expect(client.resetQueries).toHaveBeenCalledTimes(1);
		dispose();
	});

	it('a restart keeps the rows on screen until the new first page lands, then replaces them and scrolls to the top', async () => {
		const err = await refused();
		const page = (items: number[]) => ({ pages: [{ items, has_more: true, next_cursor: 'n' }] });
		const queryFn = vi.fn().mockRejectedValue(err);
		captured.data = page([1, 2, 3]);
		const { value: list, dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t', 'keep'], queryFn }) })
		);
		// the list's scroller, scrolled down
		const scroller = document.createElement('div');
		scroller.style.overflowY = 'auto';
		Object.defineProperty(scroller, 'scrollHeight', { value: 900 });
		Object.defineProperty(scroller, 'clientHeight', { value: 300 });
		scroller.scrollTop = 600;
		document.body.append(scroller);
		list.rootRef = scroller;
		let settle!: () => void;
		const client = {
			resetQueries: vi.fn(() => new Promise<void>((resolve) => (settle = resolve)))
		};
		const run = (captured.opts as { queryFn: WithClient }).queryFn;
		await run({ pageParam: 'old', signal: new AbortController().signal, client });
		await Promise.resolve();
		// the reset emptied the query: no blank flash, the rows stay and the list is still ready
		captured.data = undefined;
		expect(list.items).toEqual([1, 2, 3]);
		expect(list.state).toBe('ready');
		expect(scroller.scrollTop).toBe(600);
		// the first page lands: it replaces them, and the scroll is at the top
		captured.data = page([9]);
		settle();
		await vi.waitFor(() => expect(list.items).toEqual([9]));
		await vi.waitFor(() => expect(scroller.scrollTop).toBe(0));
		scroller.remove();
		dispose();
		captured.data = undefined;
	});

	it('another list identity (filters, sort, search) has its own restart', async () => {
		const err = await refused();
		let key = 'a';
		const queryFn = vi.fn().mockRejectedValue(err);
		const { dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t', 'identity', key], queryFn }) })
		);
		const client = { resetQueries: vi.fn().mockResolvedValue(undefined) };
		const signal = new AbortController().signal;
		const run = () => (captured.opts as { queryFn: WithClient }).queryFn;
		await run()({ pageParam: 'x', signal, client });
		// the person changes a filter: the list is another one, its budget is whole
		key = 'b';
		captured.opts = captured.reread!();
		await run()({ pageParam: 'y', signal, client });
		// and back to the first: it is a new identity again, so it may restart again
		key = 'a';
		captured.opts = captured.reread!();
		await run()({ pageParam: 'z', signal, client });
		await Promise.resolve();
		expect(client.resetQueries).toHaveBeenCalledTimes(3);
		dispose();
	});

	it('a cursor refused twice is the error, even after a first page landed (never the same cursor again)', async () => {
		const err = await refused();
		const queryFn = vi
			.fn()
			.mockRejectedValueOnce(err)
			.mockResolvedValueOnce({ items: [1], has_more: true, next_cursor: 'old' })
			.mockRejectedValueOnce(err);
		const { dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t', 'same'], queryFn }) })
		);
		const run = (captured.opts as { queryFn: WithClient }).queryFn;
		const client = { resetQueries: vi.fn().mockResolvedValue(undefined) };
		const signal = new AbortController().signal;
		await run({ pageParam: 'old', signal, client });
		await run({ pageParam: undefined, signal, client });
		await expect(run({ pageParam: 'old', signal, client })).rejects.toBe(err);
		await Promise.resolve();
		expect(client.resetQueries).toHaveBeenCalledTimes(1);
		dispose();
	});

	it('a refused first page, or another refusal, is the error state as before', async () => {
		const err = await refused();
		const other = new Error('boom');
		const queryFn = vi.fn().mockRejectedValueOnce(err).mockRejectedValueOnce(other);
		const { dispose } = inRoot(() =>
			createInfiniteList<number>({ read: () => ({ queryKey: ['t', 'first'], queryFn }) })
		);
		const run = (captured.opts as { queryFn: WithClient }).queryFn;
		const client = { resetQueries: vi.fn().mockResolvedValue(undefined) };
		const signal = new AbortController().signal;
		await expect(run({ pageParam: undefined, signal, client })).rejects.toBe(err);
		await expect(run({ pageParam: 'c', signal, client })).rejects.toBe(other);
		expect(client.resetQueries).not.toHaveBeenCalled();
		dispose();
	});
});

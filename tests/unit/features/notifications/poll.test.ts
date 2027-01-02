/**
 * The bell polls (W3 lists 4, Task 5): the unread count is read again every minute while the tab is open and visible,
 * not while it is hidden, and an inbox that is open reads its list again when the count rises.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { focusManager, QueryClient, QueryObserver } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	qc: undefined as unknown,
	options: undefined as unknown as () => ConstructorParameters<typeof QueryObserver>[1]
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	useQueryClient: () => h.qc,
	createQuery: (fn: typeof h.options) => {
		h.options = fn;
		return {};
	}
}));
const gw = vi.hoisted(() => ({ getUnreadCount: vi.fn(), listNotifications: vi.fn() }));
vi.mock('#lib/features/notifications/api.ts', () => gw);

import { unreadCountQuery } from '#lib/features/notifications/queries.ts';

const MINUTE = 60_000;
const setVisibility = (state: 'visible' | 'hidden') => {
	Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
	document.dispatchEvent(new Event('visibilitychange'));
};

let qc: QueryClient;
let unsubscribe: () => void;
beforeEach(() => {
	vi.useFakeTimers();
	vi.clearAllMocks();
	setVisibility('visible');
	focusManager.setFocused(undefined);
	qc = new QueryClient();
	h.qc = qc;
	gw.getUnreadCount.mockResolvedValue(2);
	unreadCountQuery(() => true);
	unsubscribe = new QueryObserver(qc, h.options()).subscribe(() => {});
});
afterEach(() => {
	unsubscribe();
	qc.clear();
	vi.useRealTimers();
	setVisibility('visible');
});

describe('unreadCountQuery polls', () => {
	it('reads again every minute while the tab is visible', async () => {
		await vi.advanceTimersByTimeAsync(0);
		expect(gw.getUnreadCount).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(MINUTE);
		expect(gw.getUnreadCount).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(MINUTE);
		expect(gw.getUnreadCount).toHaveBeenCalledTimes(3);
	});

	it('does not read while the tab is hidden, and picks up when it is shown again', async () => {
		await vi.advanceTimersByTimeAsync(0);
		setVisibility('hidden');
		await vi.advanceTimersByTimeAsync(3 * MINUTE);
		expect(gw.getUnreadCount).toHaveBeenCalledTimes(1);
		setVisibility('visible');
		await vi.advanceTimersByTimeAsync(MINUTE);
		expect(gw.getUnreadCount.mock.calls.length).toBeGreaterThan(1);
	});

	it('reads the inbox list again when the count rises, and not when it falls or stays', async () => {
		const refresh = vi.spyOn(qc, 'invalidateQueries');
		const listKey = ['notifications', 'list'];
		const listRefreshes = () =>
			refresh.mock.calls.filter(([f]) => JSON.stringify(f?.queryKey) === JSON.stringify(listKey))
				.length;
		await vi.advanceTimersByTimeAsync(0); // 2: the first read has nothing to compare with
		expect(listRefreshes()).toBe(0);
		gw.getUnreadCount.mockResolvedValue(5);
		await vi.advanceTimersByTimeAsync(MINUTE);
		expect(listRefreshes()).toBe(1);
		gw.getUnreadCount.mockResolvedValue(5);
		await vi.advanceTimersByTimeAsync(MINUTE);
		gw.getUnreadCount.mockResolvedValue(1);
		await vi.advanceTimersByTimeAsync(MINUTE);
		expect(listRefreshes()).toBe(1);
	});
});

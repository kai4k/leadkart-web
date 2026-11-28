/**
 * A refused read (429): the store asks once more after the Retry-After. A read that is still refused did not answer,
 * so it is told as it is (RR2-I1): a shown banner stays shown and says it could not refresh, and "none" never stands
 * on a read that did not answer, the indicator says the status could not be checked. Every page load asks the
 * server: nothing of the list is kept in the browser for the next one.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
	startImpersonation: vi.fn(),
	endImpersonation: vi.fn(),
	listImpersonationSessions: vi.fn()
}));
vi.mock('#lib/features/operator/impersonation/api.ts', () => api);
vi.mock('#lib/features/operator/impersonation/api', () => api);

import {
	createImpersonation,
	type Impersonation
} from '#lib/features/operator/impersonation/stores/impersonation.svelte.ts';
import { RateLimitError, ServerError } from '#lib/api/errors.ts';
import { fakeImpersonationSession } from '../../../../support/fake/vitest.ts';

const dto = (id: string) =>
	fakeImpersonationSession(
		{ session_id: id, tenant_display_name: `Company ${id}`, expires_at: '2099-01-01T00:00:00Z' },
		{ seed: `session:${id}`, lenient: true }
	);

let store: Impersonation;
beforeEach(() => {
	vi.resetAllMocks();
	window.localStorage.clear();
	window.sessionStorage.clear();
	store = createImpersonation({ personId: () => 'A' });
});
afterEach(() => {
	store.dispose();
	vi.useRealTimers();
});

describe('a refused read', () => {
	it('is asked once more after the Retry-After', async () => {
		vi.useFakeTimers();
		api.listImpersonationSessions
			.mockRejectedValueOnce(new RateLimitError(2))
			.mockResolvedValueOnce({ sessions: [dto('s1')] });
		const read = store.reconcile();
		await vi.advanceTimersByTimeAsync(1_999);
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);
		await read;
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(2);
		expect(store.active?.session_id).toBe('s1');
		expect(store.readError).toBeNull();
	});

	it('waits at most the cap, whatever the server asks', async () => {
		vi.useFakeTimers();
		api.listImpersonationSessions
			.mockRejectedValueOnce(new RateLimitError(600))
			.mockResolvedValueOnce({ sessions: [] });
		const read = store.reconcile();
		await vi.advanceTimersByTimeAsync(10_000);
		await read;
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(2);
	});

	it('refused again after a shown session: the banner stays shown and says it could not refresh', async () => {
		api.listImpersonationSessions.mockResolvedValueOnce({ sessions: [dto('s1')] });
		await store.reconcile();
		api.listImpersonationSessions.mockRejectedValue(new RateLimitError(0));
		await store.reconcile();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(3); // the first, the refused one and its one retry
		expect(store.active?.session_id).toBe('s1');
		expect(store.readError).toContain('Too many requests');
		expect(store.unknown).toBe(false);
		expect(store.status).toBe('active');
	});

	it('refused again after "none": the indicator says it could not check, never the old "none"', async () => {
		api.listImpersonationSessions.mockResolvedValueOnce({ sessions: [] });
		await store.reconcile();
		api.listImpersonationSessions.mockRejectedValue(new RateLimitError(0));
		await store.reconcile();
		expect(store.active).toBeNull();
		expect(store.readError).toContain('Too many requests');
		expect(store.unknown).toBe(true);
	});

	it('with nothing known yet, is told as it is (the status could not be checked)', async () => {
		api.listImpersonationSessions.mockRejectedValue(new RateLimitError(0));
		await store.reconcile();
		expect(store.readError).toContain('Too many requests');
		expect(store.unknown).toBe(true);
	});

	it('another failure is not kept quiet: a 5xx after a read says it could not check', async () => {
		api.listImpersonationSessions.mockResolvedValueOnce({ sessions: [] });
		await store.reconcile();
		api.listImpersonationSessions.mockRejectedValue(new ServerError(503, null));
		await store.reconcile();
		expect(store.readError).not.toBeNull();
		expect(store.unknown).toBe(true);
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(2); // no retry for a 5xx here
	});
});

describe('a tab that comes back to the front', () => {
	it('reads again only when the last read is older than the freshness window: no read per focus', async () => {
		let clock = 1_000_000;
		store.dispose();
		store = createImpersonation({ personId: () => 'A', now: () => clock });
		api.listImpersonationSessions.mockResolvedValue({ sessions: [] });
		await store.reconcile();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(1);
		for (let i = 0; i < 5; i++) await store.reconcileIfStale();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(1);
		clock += 31_000;
		await store.reconcileIfStale();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(2);
	});

	it('a failed read is not fresh: the next focus asks again', async () => {
		api.listImpersonationSessions.mockRejectedValueOnce(new ServerError(503, null));
		await store.reconcile();
		api.listImpersonationSessions.mockResolvedValue({ sessions: [] });
		await store.reconcileIfStale();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(2);
		expect(store.unknown).toBe(false);
	});
});

describe('a new page load (a fresh store) always asks the server', () => {
	const UUID = '0190a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2b';

	it('a load moments after another one reads the list again: nothing is reused from the last load', async () => {
		const first = createImpersonation({ personId: () => 'A' });
		api.listImpersonationSessions.mockResolvedValue({ sessions: [] });
		await first.reconcile();
		first.dispose();

		api.listImpersonationSessions.mockResolvedValue({ sessions: [dto(UUID)] });
		const second = createImpersonation({ personId: () => 'A' });
		await second.reconcileIfStale();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(2);
		expect(second.active?.session_id).toBe(UUID);
		second.dispose();
	});

	it('keeps nothing of the list in the browser', async () => {
		api.listImpersonationSessions.mockResolvedValue({ sessions: [dto(UUID)] });
		await store.reconcile();
		expect(window.sessionStorage.length).toBe(0);
		expect(Object.keys(window.localStorage)).not.toContain('lk_read:impersonation');
	});
});

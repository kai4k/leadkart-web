/**
 * A refused read (429) is not "could not check": the store asks once more after the Retry-After, and a read that is
 * still refused keeps what the last answer said (a banner that was shown stays, "none" stays none) instead of
 * turning the banner into "Could not check impersonation status". Only a person nothing is known for yet sees it.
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

	it('refused again after a shown session: the banner stays, with no "could not check"', async () => {
		api.listImpersonationSessions.mockResolvedValueOnce({ sessions: [dto('s1')] });
		await store.reconcile();
		api.listImpersonationSessions.mockRejectedValue(new RateLimitError(0));
		await store.reconcile();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(3); // the first, the refused one and its one retry
		expect(store.active?.session_id).toBe('s1');
		expect(store.readError).toBeNull();
		expect(store.unknown).toBe(false);
		expect(store.status).toBe('active');
	});

	it('refused again after "none": still none, and nothing says it could not be checked', async () => {
		api.listImpersonationSessions.mockResolvedValueOnce({ sessions: [] });
		await store.reconcile();
		api.listImpersonationSessions.mockRejectedValue(new RateLimitError(0));
		await store.reconcile();
		expect(store.active).toBeNull();
		expect(store.readError).toBeNull();
		expect(store.unknown).toBe(false);
		expect(store.status).toBe('idle');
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
});

const UUID = '0190a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2b';

describe('a new page load in the same tab (a fresh store)', () => {
	let clock = 1_000_000;
	const fresh = (person = 'A') => {
		const s = createImpersonation({ personId: () => person, now: () => clock });
		return s;
	};
	beforeEach(() => {
		window.sessionStorage.clear();
		clock = 1_000_000;
	});

	it('shows what the server listed a moment ago without asking again: one read per window, not per load', async () => {
		const first = fresh();
		api.listImpersonationSessions.mockResolvedValue({ sessions: [dto(UUID)] });
		await first.reconcileIfStale();
		first.dispose();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(1);

		clock += 5_000;
		const second = fresh();
		await second.reconcileIfStale();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(1);
		expect(second.active?.session_id).toBe(UUID);
		second.dispose();
	});

	it('asks again once the window has passed', async () => {
		const first = fresh();
		api.listImpersonationSessions.mockResolvedValue({ sessions: [] });
		await first.reconcileIfStale();
		first.dispose();
		clock += 31_000;
		const second = fresh();
		await second.reconcileIfStale();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(2);
		second.dispose();
	});

	it('never shows another person the list read for someone else', async () => {
		const first = fresh('A');
		api.listImpersonationSessions.mockResolvedValue({ sessions: [dto(UUID)] });
		await first.reconcileIfStale();
		first.dispose();
		const other = fresh('B');
		api.listImpersonationSessions.mockResolvedValue({ sessions: [] });
		await other.reconcileIfStale();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(2);
		expect(other.active).toBeNull();
		other.dispose();
	});

	it('a forced reconcile (retry, another tab said so) always asks', async () => {
		const first = fresh();
		api.listImpersonationSessions.mockResolvedValue({ sessions: [] });
		await first.reconcileIfStale();
		await first.reconcile();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(2);
		first.dispose();
	});

	it('forget() drops it: the next person or session starts clean', async () => {
		const first = fresh();
		api.listImpersonationSessions.mockResolvedValue({ sessions: [dto(UUID)] });
		await first.reconcileIfStale();
		first.forget();
		first.dispose();
		const second = fresh();
		await second.reconcileIfStale();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(2);
		second.dispose();
	});
});

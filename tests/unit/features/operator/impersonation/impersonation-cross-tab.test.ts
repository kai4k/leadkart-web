/**
 * RR2-I1: two tabs of one browser, the same operator. A session started in tab A is never "none" in tab B: B shows it
 * or says it could not check, whether B reloads, misses A's signal, or has its read refused twice. Each tab is a store
 * over the same `localStorage`; the `storage` event another tab's signal fires is dispatched by hand (a document never
 * receives its own).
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
	StartOutcomeUnknownError,
	type Impersonation
} from '#lib/features/operator/impersonation/stores/impersonation.svelte.ts';
import { RateLimitError } from '#lib/api/errors.ts';
import { IMPERSONATION_SIGNAL_KEY } from '#lib/utils/impersonation-session-key.ts';
import { fakeImpersonationSession } from '../../../../support/fake/vitest.ts';

const UUID = '0190a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2b';
const TENANT = '0190a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2c';
const START = { target_tenant_id: TENANT, reason: 'a reason that is long enough' } as never;
const session = fakeImpersonationSession(
	{ session_id: UUID, tenant_display_name: 'Alpha', expires_at: '2099-01-01T00:00:00Z' },
	{ seed: 'session:alpha', lenient: true }
);
const created = {
	session_id: UUID,
	tenant_display_name: 'Alpha',
	expires_at_utc: '2099-01-01T00:00:00Z'
};
const listsNone = { sessions: [] };
const listsIt = { sessions: [session] };
const refused = () => new RateLimitError(0);

let clock = 1_000_000;
let tabs: Impersonation[] = [];
function tab(opts: Partial<Parameters<typeof createImpersonation>[0]> = {}): Impersonation {
	const t = createImpersonation({ personId: () => 'OP', now: () => clock, ...opts });
	tabs.push(t);
	return t;
}
/** The `storage` event the other tabs get when a tab writes the signal. */
function deliverSignal() {
	window.dispatchEvent(new StorageEvent('storage', { key: IMPERSONATION_SIGNAL_KEY }));
}
/** What a person sees: the session, or the "could not check" banner. Never neither. */
function neverNone(t: Impersonation) {
	expect(
		t.active !== null || t.unknown,
		'the indicator shows the session or that it could not check'
	).toBe(true);
}

beforeEach(() => {
	vi.resetAllMocks();
	window.localStorage.clear();
	window.sessionStorage.clear();
	clock = 1_000_000;
});
afterEach(() => {
	for (const t of tabs) {
		t.forget();
		t.dispose();
	}
	tabs = [];
});

/** Tab B has read "none"; then tab A starts a session the server takes. */
async function startInA(): Promise<{ a: Impersonation; b: Impersonation }> {
	api.listImpersonationSessions.mockResolvedValue(listsNone);
	const b = tab();
	await b.reconcile();
	const a = tab();
	await a.reconcile();
	clock += 10_000;
	api.startImpersonation.mockResolvedValueOnce(created);
	api.listImpersonationSessions.mockResolvedValueOnce(listsNone); // A's own check before the POST
	api.listImpersonationSessions.mockResolvedValueOnce(listsIt); // A's refining read
	await a.start(START, 'Alpha');
	expect(a.active?.session_id).toBe(UUID);
	return { a, b };
}

describe('a session started in tab A, seen from tab B', () => {
	it('B reloads: its new page asks the server and shows the session', async () => {
		const { b } = await startInA();
		b.dispose(); // the reload: B's old document is gone
		clock += 2_000;
		api.listImpersonationSessions.mockResolvedValue(listsIt);
		const reloaded = tab();
		await reloaded.reconcile(); // the banner's mount read
		expect(reloaded.active?.session_id).toBe(UUID);
	});

	it('B reloads and its read is refused twice: it says it could not check, never "none"', async () => {
		const { b } = await startInA();
		b.dispose();
		clock += 2_000;
		api.listImpersonationSessions.mockRejectedValue(refused());
		const reloaded = tab();
		await reloaded.reconcile();
		neverNone(reloaded);
		expect(reloaded.unknown).toBe(true);
	});

	it('B gets the signal and its read is refused twice: it says it could not check, never the old "none"', async () => {
		const { b } = await startInA();
		api.listImpersonationSessions.mockRejectedValue(refused());
		deliverSignal();
		await b.reconcile(); // the signal's read (a read already queued is the one returned)
		neverNone(b);
		expect(b.unknown).toBe(true);
	});

	it('B missed the signal (frozen in the back/forward cache): the next focus asks, though its last read is recent', async () => {
		const { b } = await startInA(); // the signal is written to localStorage; B never hears it
		expect(window.localStorage.getItem(IMPERSONATION_SIGNAL_KEY)).not.toBeNull();
		clock += 2_000; // well inside the freshness window of B's last read
		api.listImpersonationSessions.mockResolvedValue(listsIt);
		await b.reconcileIfStale(); // the focus / visibility read
		expect(b.active?.session_id).toBe(UUID);
	});

	it('a focus inside the window with no signal since the last read does not ask (the window still holds)', async () => {
		api.listImpersonationSessions.mockResolvedValue(listsNone);
		const b = tab();
		await b.reconcile();
		clock += 2_000;
		await b.reconcileIfStale();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(1);
	});

	it('a signal value that is not a stamp is no signal (an older build wrote it): the window holds', async () => {
		api.listImpersonationSessions.mockResolvedValue(listsNone);
		const b = tab();
		await b.reconcile();
		window.localStorage.setItem(IMPERSONATION_SIGNAL_KEY, 'not-a-stamp');
		clock += 2_000;
		await b.reconcileIfStale();
		expect(api.listImpersonationSessions).toHaveBeenCalledTimes(1);
	});
});

describe('a start in tab A whose deadline passes (it may still commit)', () => {
	it('still signals the other tabs, so they read for themselves', async () => {
		api.listImpersonationSessions.mockResolvedValue(listsNone);
		const a = tab({ mutationDeadlineMs: 20, followUpDelaysMs: [10_000] });
		api.startImpersonation.mockReturnValueOnce(new Promise(() => {})); // the POST never answers here
		await expect(a.start(START, 'Alpha')).rejects.toBeInstanceOf(StartOutcomeUnknownError);
		expect(window.localStorage.getItem(IMPERSONATION_SIGNAL_KEY)).not.toBeNull();
	});

	it('signals again when a follow-up read finds the session the start left', async () => {
		api.listImpersonationSessions.mockResolvedValue(listsNone);
		const a = tab({ mutationDeadlineMs: 20, followUpDelaysMs: [30, 60] });
		api.startImpersonation.mockReturnValueOnce(new Promise(() => {}));
		await expect(a.start(START, 'Alpha')).rejects.toBeInstanceOf(StartOutcomeUnknownError);
		const atDeadline = window.localStorage.getItem(IMPERSONATION_SIGNAL_KEY);
		clock += 1;
		api.listImpersonationSessions.mockResolvedValue(listsIt); // the POST committed late
		await vi.waitFor(() => expect(a.active?.session_id).toBe(UUID));
		expect(window.localStorage.getItem(IMPERSONATION_SIGNAL_KEY)).not.toBe(atDeadline);
	});
});

describe('an end in tab A whose deadline passes', () => {
	it('still signals the other tabs', async () => {
		api.listImpersonationSessions.mockResolvedValue(listsIt);
		const a = tab({ mutationDeadlineMs: 20, followUpDelaysMs: [10_000] });
		await a.reconcile();
		window.localStorage.clear();
		api.endImpersonation.mockReturnValueOnce(new Promise(() => {}));
		await expect(a.end()).rejects.toBeTruthy();
		expect(window.localStorage.getItem(IMPERSONATION_SIGNAL_KEY)).not.toBeNull();
	});
});

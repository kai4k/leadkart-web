import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import {
	MutationObserver,
	notifyManager,
	QueryClient,
	QueryObserver
} from '@tanstack/svelte-query';
import { mutationInRoot } from '../helpers/real-binding.svelte.ts';
import { drained } from '../helpers/wait.ts';

const goto = vi.hoisted(() => vi.fn(() => Promise.resolve()));
const apiDelete = vi.hoisted(() => vi.fn(() => Promise.resolve({ scope_context: 'fp-none' })));

vi.mock('$app/navigation', () => ({ goto, invalidate: vi.fn(() => Promise.resolve()) }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast: { error: vi.fn() } }));
vi.mock('#lib/api/bff-client.ts', () => ({ api: { deleteJson: apiDelete } }));

import {
	AuthError,
	ConflictError,
	NetworkError,
	NotFoundError,
	RateLimitError,
	ScopeInvalidError,
	SESSION_EXPIRED_CODE,
	TimeoutError
} from '#lib/api/api-errors.ts';
import { createQueryClient, renderQueryClient, sessionGuardOf } from '#lib/api/query-client.ts';
import { RATE_LIMIT_RETRY_CAP_SECONDS, RATE_LIMIT_RETRY_SPACING_MS } from '#lib/api/rate-limit.ts';

beforeEach(() => vi.clearAllMocks());

describe('scope guard wiring: operator already on /operator/tenants', () => {
	it('after the scope exit leaves by a FULL navigation (even when already there): nothing follows the new context in place', async () => {
		sessionStorage.clear();
		const replace = vi.fn();
		vi.stubGlobal('location', { pathname: '/operator/tenants', search: '', replace });
		vi.stubGlobal('navigator', { onLine: true });
		const queryFn = vi.fn(() => Promise.reject(new ScopeInvalidError('expired')));
		const client = createQueryClient();
		const observer = new QueryObserver(client, {
			queryKey: ['operator', 'tenants'],
			queryFn,
			retry: false
		});
		const unsubscribe = observer.subscribe(() => {});

		await vi.waitFor(() => expect(replace).toHaveBeenCalledWith('/operator/tenants'));
		expect(apiDelete).toHaveBeenCalledTimes(1);
		expect(goto).not.toHaveBeenCalled(); // never an in-place follow
		expect(JSON.parse(sessionStorage.getItem('lk_reload_reason') ?? 'null')).toMatchObject({
			reason: 'scope'
		});
		unsubscribe();
		vi.unstubAllGlobals();
	});
});

describe('sessionGuardOf: the guard for a call that goes to Go without TanStack (an import dry run)', () => {
	it("hands a session error to the client's own guard: an ended session leaves for sign-in", () => {
		vi.stubGlobal('location', { pathname: '/settings/import', search: '' });
		const client = createQueryClient();
		const ended = new AuthError(401);
		ended.code = SESSION_EXPIRED_CODE;
		expect(sessionGuardOf(client)(ended)).toBe(true);
		expect(goto).toHaveBeenCalledWith(`/signin?next=${encodeURIComponent('/settings/import')}`);
		expect(sessionGuardOf(client)(new NetworkError(new TypeError('x')))).toBe(false);
		vi.unstubAllGlobals();
	});

	it('a client this module did not make has no guard: nothing is handled', () => {
		expect(sessionGuardOf(new QueryClient())(new AuthError(401))).toBe(false);
	});
});

describe('renderQueryClient', () => {
	it('returns the one tab-wide client in the browser', () => {
		expect(renderQueryClient()).toBe(renderQueryClient());
	});

	it('createQueryClient builds an independent cache each call', () => {
		const a = createQueryClient();
		const b = createQueryClient();
		a.setQueryData(['me', 'capabilities'], { email: 'a@example.com' });
		expect(b.getQueryData(['me', 'capabilities'])).toBeUndefined();
	});
});

describe('notification order (the credit-hold hang)', () => {
	// The Svelte adapter applies each observer result it is told about on the notify manager's schedule, as the
	// snapshot taken when it happened. On timers (TanStack's default) a later snapshot can be applied first: a timer
	// set during a click can come due after one set when the answer arrived (a test clock does that), and the
	// stale `pending` then lands over the `error` for good: a confirm that stays busy with no request in flight.
	it('delivers them in the order they happened, on microtasks, never on a timer', async () => {
		// timers stand still: a notification on one would never arrive
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		try {
			const applied: string[] = [];
			const observer = new MutationObserver(createQueryClient(), {
				mutationFn: () => Promise.reject(new ConflictError('credit_hold'))
			});
			const unsubscribe = observer.subscribe((r) =>
				notifyManager.batchCalls(() => applied.push(r.status))()
			);
			await observer.mutate(undefined).catch(() => {});
			for (let i = 0; i < 5; i++) await Promise.resolve();
			expect(applied).toEqual(['pending', 'error']);
			unsubscribe();
		} finally {
			vi.useRealTimers();
		}
	});

	// FWR-M1: the binding's own path. In svelte-query 6.1.33 only `createMutation` applies its result through
	// `notifyManager.batchCalls`; re-check this at the next adapter upgrade.
	it("the real createMutation lands on 'error' with timers standing still", async () => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		const m = mutationInRoot(createQueryClient(), () =>
			Promise.reject(new ConflictError('credit_hold'))
		);
		try {
			m.mutate();
			for (let i = 0; i < 10; i++) await Promise.resolve();
			flushSync();
			expect(m.status).toBe('error');
		} finally {
			m.dispose();
			vi.useRealTimers();
		}
	});
});

describe("a write that answers 404 (ADR 0076 W1-W3: the record left this person's view)", () => {
	it('re-reads what is on screen, so the detail shows its not-found state and the list drops the row', async () => {
		const client = createQueryClient();
		const queryFn = vi.fn(() => Promise.resolve({ ok: true }));
		const observer = new QueryObserver(client, {
			queryKey: ['orders', 'detail', 'o1'],
			queryFn,
			retry: false
		});
		const unsubscribe = observer.subscribe(() => {});
		await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(1));

		const mutation = client.getMutationCache().build(client, {
			mutationFn: () => Promise.reject(new NotFoundError('/api/v1/orders/orders/o1/confirm'))
		});
		await mutation.execute(undefined).catch(() => {});

		await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2));
		unsubscribe();
	});

	it('a 404 that is not about a record on screen (tenant_not_found) leaves the cache alone', async () => {
		const client = createQueryClient();
		const queryFn = vi.fn(() => Promise.resolve({ ok: true }));
		const observer = new QueryObserver(client, { queryKey: ['x'], queryFn, retry: false });
		const unsubscribe = observer.subscribe(() => {});
		await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(1));
		const notFound = new NotFoundError('/api/operator/scope');
		notFound.code = 'tenant_not_found';
		await client
			.getMutationCache()
			.build(client, { mutationFn: () => Promise.reject(notFound) })
			.execute(undefined)
			.catch(() => {});
		await drained();
		expect(queryFn).toHaveBeenCalledTimes(1);
		unsubscribe();
	});

	it('any other failure leaves the cache alone', async () => {
		const client = createQueryClient();
		const queryFn = vi.fn(() => Promise.resolve({ ok: true }));
		const observer = new QueryObserver(client, { queryKey: ['x'], queryFn, retry: false });
		const unsubscribe = observer.subscribe(() => {});
		await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(1));
		await client
			.getMutationCache()
			.build(client, { mutationFn: () => Promise.reject(new NetworkError(new TypeError('x'))) })
			.execute(undefined)
			.catch(() => {});
		await drained();
		expect(queryFn).toHaveBeenCalledTimes(1);
		unsubscribe();
	});
});

describe('retry policy', () => {
	const retry = () => {
		const r = createQueryClient().getDefaultOptions().queries?.retry;
		if (typeof r !== 'function') throw new Error('retry must be a function');
		return r;
	};
	it('retries a TimeoutError once for queries', () => {
		expect(retry()(0, new TimeoutError())).toBe(true);
		expect(retry()(1, new TimeoutError())).toBe(false);
	});
	it('still retries network faults twice and never retries 4xx', () => {
		expect(retry()(1, new NetworkError(new TypeError('x')))).toBe(true);
		expect(retry()(2, new NetworkError(new TypeError('x')))).toBe(false);
		expect(retry()(0, new ScopeInvalidError('x'))).toBe(false);
	});
	it('never retries mutations', () => {
		expect(createQueryClient().getDefaultOptions().mutations?.retry).toBe(false);
	});
	it('retries a rate-limited read once', () => {
		expect(retry()(0, new RateLimitError(2))).toBe(true);
		expect(retry()(1, new RateLimitError(2))).toBe(false);
	});
});

describe('rate-limit back-off', () => {
	const delayOf = (client: ReturnType<typeof createQueryClient>) => {
		const d = client.getDefaultOptions().queries?.retryDelay;
		if (typeof d !== 'function') throw new Error('retryDelay must be a function');
		return d;
	};
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
	});
	afterEach(() => vi.useRealTimers());

	it('waits the Retry-After the server sent', () => {
		expect(delayOf(createQueryClient())(0, new RateLimitError(3))).toBe(3000);
	});
	it('waits at most the cap, whatever the server asks', () => {
		expect(RATE_LIMIT_RETRY_CAP_SECONDS).toBeLessThanOrEqual(10);
		expect(delayOf(createQueryClient())(0, new RateLimitError(600))).toBe(
			RATE_LIMIT_RETRY_CAP_SECONDS * 1000
		);
	});
	it('waits one second when the server did not say', () => {
		expect(delayOf(createQueryClient())(0, new RateLimitError())).toBe(1000);
	});
	it('spreads reads that were all refused at once: no retry storm', () => {
		const delay = delayOf(createQueryClient());
		const delays = Array.from({ length: 12 }, () => delay(0, new RateLimitError(2)));
		expect(delays[0]).toBe(2000);
		for (let i = 1; i < delays.length; i++) {
			expect(delays[i]! - delays[i - 1]!).toBeGreaterThanOrEqual(RATE_LIMIT_RETRY_SPACING_MS);
		}
	});
	it('a later refusal after the gate has passed waits only its own Retry-After', () => {
		const delay = delayOf(createQueryClient());
		delay(0, new RateLimitError(1));
		vi.advanceTimersByTime(20_000);
		expect(delay(0, new RateLimitError(1))).toBe(1000);
	});
	it('other failures keep the default exponential back-off', () => {
		const d = delayOf(createQueryClient());
		expect(d(0, new NetworkError(new TypeError('x')))).toBe(1000);
		expect(d(1, new NetworkError(new TypeError('x')))).toBe(2000);
	});
	it('re-fires a refused read once after the wait, and shows the error if it is refused again', async () => {
		vi.useRealTimers();
		const queryFn = vi
			.fn<() => Promise<string>>()
			.mockRejectedValueOnce(new RateLimitError(0))
			.mockResolvedValueOnce('ok');
		const client = createQueryClient();
		const observer = new QueryObserver(client, { queryKey: ['rl'], queryFn });
		const off = observer.subscribe(() => {});
		await vi.waitFor(() => expect(observer.getCurrentResult().data).toBe('ok'));
		expect(queryFn).toHaveBeenCalledTimes(2);
		off();

		const refused = vi.fn(() => Promise.reject(new RateLimitError(0)));
		const second = new QueryObserver(client, { queryKey: ['rl2'], queryFn: refused });
		const off2 = second.subscribe(() => {});
		await vi.waitFor(() => expect(second.getCurrentResult().isError).toBe(true));
		expect(refused).toHaveBeenCalledTimes(2);
		off2();
	});
});

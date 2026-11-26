import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryObserver } from '@tanstack/svelte-query';

const goto = vi.hoisted(() => vi.fn(() => Promise.resolve()));
const apiDelete = vi.hoisted(() => vi.fn(() => Promise.resolve({ scope_context: 'fp-none' })));

vi.mock('$app/navigation', () => ({ goto, invalidate: vi.fn(() => Promise.resolve()) }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast: { error: vi.fn() } }));
vi.mock('#lib/api/client.ts', () => ({ api: { deleteJson: apiDelete } }));

import { NetworkError, NotFoundError, ScopeInvalidError, TimeoutError } from '#lib/api/errors.ts';
import { createQueryClient, renderQueryClient } from '#lib/api/query-client.ts';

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
		await new Promise((r) => setTimeout(r, 20));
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
		await new Promise((r) => setTimeout(r, 20));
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
});

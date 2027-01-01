import type { QueryKey } from '@tanstack/svelte-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const CHANGED = { scope_context: 'fp-new' };
const apiDelete = vi.hoisted(() =>
	vi.fn((_path: string, _body?: unknown, _schema?: unknown) =>
		Promise.resolve({ scope_context: 'fp-new' })
	)
);
const apiPost = vi.hoisted(() =>
	vi.fn((_path: string, _body?: unknown, _schema?: unknown) =>
		Promise.resolve({ scope_context: 'fp-new' })
	)
);
const logoutRequest = vi.hoisted(() => vi.fn(() => Promise.resolve()));
const goto = vi.hoisted(() => vi.fn(() => Promise.resolve()));

vi.mock('#lib/api/bff-client.ts', () => ({ api: { deleteJson: apiDelete, postJson: apiPost } }));
vi.mock('#lib/api/csrf.ts', () => ({ getCsrfToken: () => 'csrf' }));
vi.mock('$app/navigation', () => ({ goto, invalidate: vi.fn(() => Promise.resolve()) }));
vi.mock('$app/state', () => ({ page: { data: {} } }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast: { error: vi.fn() } }));
vi.mock('#lib/features/auth/api.ts', () => ({ logout: logoutRequest }));

import { AuthError, ScopeInvalidError, SESSION_EXPIRED_CODE } from '#lib/api/api-errors.ts';
import { exitOperatorScope } from '#lib/api/operator-scope.ts';
import {
	clearUserBrowserState,
	createQueryClient,
	renderQueryClient
} from '#lib/api/query-client.ts';
import { enterScope } from '#lib/features/operator/scope/api.ts';
import { session } from '#lib/features/auth/stores/session.svelte.ts';

beforeEach(() => {
	vi.clearAllMocks();
	vi.unstubAllGlobals();
});

describe('browser state clearing triggers (the worker stores nothing private: no cache to drop)', () => {
	it('session guard: an expired session (401) clears the browser state', () => {
		vi.stubGlobal('location', { pathname: '/leads', search: '' });
		const expired = new AuthError(401);
		expired.code = SESSION_EXPIRED_CODE;
		const client = renderQueryClient();
		client.setQueryData(['me', 'capabilities'], { email: 'previous@example.com' });
		createQueryClient()
			.getQueryCache()
			.config.onError?.(
				expired,
				client.getQueryCache().build(client, { queryKey: ['x'] as QueryKey })
			);
		expect(client.getQueryData(['me', 'capabilities'])).toBeUndefined();
	});

	it('session guard: scope_invalid exits the scope', async () => {
		const replace = vi.fn();
		vi.stubGlobal('location', { pathname: '/operator/scope/members', search: '', replace });
		const client = createQueryClient();
		client
			.getQueryCache()
			.config.onError?.(
				new ScopeInvalidError('expired'),
				client.getQueryCache().build(client, { queryKey: ['x'] as QueryKey })
			);
		await vi.waitFor(() =>
			expect(apiDelete).toHaveBeenCalledWith('/operator/scope', undefined, expect.anything())
		);
		await vi.waitFor(() => expect(replace).toHaveBeenCalledWith('/operator/tenants'));
	});

	it('scope exit is one DELETE through the API client', async () => {
		await expect(exitOperatorScope()).resolves.toBe(CHANGED.scope_context);
		expect(apiDelete).toHaveBeenCalledWith('/operator/scope', undefined, expect.anything());
	});

	it('scope enter goes through the one API client and surfaces a failure', async () => {
		const req = { slug: 'acme', reason: 'Customer support request' };
		await expect(enterScope(req)).resolves.toBe(CHANGED.scope_context);
		// the reason travels in the POST body (never the URL): the BFF signs it into the scope cookie
		expect(apiPost).toHaveBeenCalledWith('/operator/scope', req, expect.anything());
		apiPost.mockRejectedValueOnce(new Error('not found'));
		await expect(enterScope({ ...req, slug: 'nope' })).rejects.toBeInstanceOf(Error);
	});

	it('logout stays when the request fails: the session is still there', async () => {
		const loc = { href: '/home' };
		vi.stubGlobal('window', { location: loc });
		logoutRequest.mockRejectedValueOnce(new Error('offline'));
		await session.logout();
		expect(loc.href).toBe('/home');
	});

	it('logout redirects on success', async () => {
		const loc = { href: '/home' };
		vi.stubGlobal('window', { location: loc });
		await session.logout();
		expect(loc.href).toBe('/signin');
	});

	it('clearUserBrowserState drops the query cache', () => {
		const client = renderQueryClient();
		client.setQueryData(['me', 'capabilities'], { email: 'previous@example.com' });
		clearUserBrowserState();
		expect(client.getQueryData(['me', 'capabilities'])).toBeUndefined();
	});

	it('clearUserBrowserState forgets what this tab already read in the session (every lk_read: entry)', () => {
		window.sessionStorage.setItem('lk_read:prefs', 'p1');
		window.sessionStorage.setItem('lk_read:other', '{}');
		clearUserBrowserState();
		expect(window.sessionStorage.getItem('lk_read:prefs')).toBeNull();
		expect(window.sessionStorage.getItem('lk_read:other')).toBeNull();
	});

	it('the marketplace cart clears with the rest: sign-out never leaves a cart for the next person', () => {
		window.sessionStorage.setItem('lk_mkt_cart:co-1', '["a"]');
		window.sessionStorage.setItem('lk_mkt_cart:co-2', '["b"]');
		clearUserBrowserState();
		expect(window.sessionStorage.getItem('lk_mkt_cart:co-1')).toBeNull();
		expect(window.sessionStorage.getItem('lk_mkt_cart:co-2')).toBeNull();
	});

	it('logout clears the browser query cache too', async () => {
		const client = renderQueryClient();
		client.setQueryData(['me', 'capabilities'], { email: 'previous@example.com' });
		vi.stubGlobal('window', { location: { href: '/home' } });
		await session.logout();
		expect(client.getQueryData(['me', 'capabilities'])).toBeUndefined();
	});
});

/**
 * Final review D-M11: the `(app)/[...missing]` catch-all turned every unknown direct hit into a signed-in shell
 * render: the (app) layout load (a Go capabilities call), a token refresh when one is due, and an SSR of the shell.
 * Browsers and tools probe paths no page owns on their own (Safari's `/apple-touch-icon-precomposed.png`, Chrome's
 * `/.well-known/appspecific/com.chrome.devtools.json`, a stale chunk, a source map). A file-shaped path or one under
 * `/.well-known/` that only the catch-all would answer is a plain 404 from the hooks, before anything reads a cookie
 * or calls Go. App paths (no file extension), every other route (the BFF proxy too) and Kit's data and remote
 * requests still reach `resolve`.
 */
import type { RequestEvent } from '@sveltejs/kit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handle } from '../../../src/hooks.server.ts';
import { CATCH_ALL_ROUTE, isProbePath } from '#lib/server/probe-paths.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

// Kit's `sequence` needs a live request store; run the handles in order instead.
vi.mock('@sveltejs/kit/hooks', () => ({
	sequence:
		(...handles: Array<(i: { event: unknown; resolve: (e: unknown) => unknown }) => unknown>) =>
		({ event, resolve }: { event: unknown; resolve: (e: unknown) => unknown }) => {
			const step = (i: number, ev: unknown): unknown =>
				i === handles.length
					? resolve(ev)
					: handles[i]({ event: ev, resolve: (e) => step(i + 1, e ?? ev) });
			return step(0, event);
		}
}));

afterEach(() => vi.unstubAllGlobals());

function jar(values: Record<string, string> = {}) {
	const store = new Map(Object.entries(values));
	return cookiesFrom({
		get: (n: string) => store.get(n),
		set: vi.fn((n: string, v: string) => void store.set(n, v)),
		delete: vi.fn((n: string) => void store.delete(n)),
		getAll: () => [],
		serialize: () => ''
	});
}

let tokens = 0;
/**
 * One request through the real hooks: an expired session (a refresh cookie only, a new one each time: the refresh
 * remembers a token it has just rotated), so a refresh WOULD be due.
 */
async function request(
	pathname: string,
	routeId: string | null = CATCH_ALL_ROUTE,
	flags: { isDataRequest?: boolean } = {}
) {
	const fetch = vi.fn(() =>
		Promise.resolve(
			Response.json({ access_token: 'fresh', refresh_token: 'next' }, { status: 200 })
		)
	);
	vi.stubGlobal('fetch', fetch);
	const resolve = vi.fn(() => Promise.resolve(new Response('page')));
	const event = {
		cookies: jar({ lk_refresh: `rt-${++tokens}` }),
		url: new URL(`http://x${pathname}`),
		route: { id: routeId as RequestEvent['route']['id'] },
		request: new Request(`http://x${pathname}`),
		locals: {} as Partial<App.Locals>,
		isDataRequest: flags.isDataRequest ?? false,
		isRemoteRequest: false
	};
	const res = await handle({ event: eventFrom(event), resolve });
	return { res, resolve, fetch };
}

describe('the public share link', () => {
	it('never refreshes a session on /d/', async () => {
		const { resolve, fetch } = await request(`/d/${'a'.repeat(43)}`, '/d/[token]');
		expect(resolve).toHaveBeenCalled();
		expect(fetch).not.toHaveBeenCalled();
	});
});

describe('probe paths are a plain 404 before the session or the app is touched', () => {
	it.each([
		'/apple-touch-icon-precomposed.png',
		'/robots.txt.bak',
		'/.well-known/appspecific/com.chrome.devtools.json',
		'/.well-known/change-password',
		'/settings/old-chunk.js.map',
		'/wp-login.php'
	])('%s: 404, no refresh, no Go call, no render', async (path) => {
		const { res, resolve, fetch } = await request(path);
		expect(res.status).toBe(404);
		expect(await res.text()).toBe('Not Found');
		expect(res.headers.get('content-type')).toContain('text/plain');
		// the security headers still stamp it
		expect(res.headers.get('x-content-type-options')).toBe('nosniff');
		expect(resolve).not.toHaveBeenCalled();
		expect(fetch).not.toHaveBeenCalled();
	});

	it.each([
		['/home', '/(app)/home'],
		['/settings/users/0b8c5a62-6a4b-4f43-9f3e-6d2f4f1d2a10', '/(app)/settings/users/[id]'],
		['/no-such-app', CATCH_ALL_ROUTE],
		['/', '/']
	])('%s: an app path still reaches the app (and the due refresh runs)', async (path, routeId) => {
		const { res, resolve, fetch } = await request(path, routeId);
		expect(res.status).toBe(200);
		expect(resolve).toHaveBeenCalledTimes(1);
		expect(fetch).toHaveBeenCalledTimes(1);
	});

	it('a client navigation data request reaches the app (Kit strips its __data.json suffix)', async () => {
		const { resolve } = await request('/settings/users', CATCH_ALL_ROUTE, { isDataRequest: true });
		expect(resolve).toHaveBeenCalledTimes(1);
	});
});

describe('isProbePath', () => {
	it.each([
		['/favicon-48x48.png', CATCH_ALL_ROUTE, true],
		['/.well-known/security.txt', CATCH_ALL_ROUTE, true],
		['/x/y/z.webmanifest', null, true],
		['/no-such-app', CATCH_ALL_ROUTE, false],
		['/operator/scope/settings', '/(app)/operator/scope/settings', false],
		// another route owns it whatever its shape: the BFF proxy forwards it, Go answers
		['/api/v1/exports/report.csv', '/api/[...path]', false],
		['/auth/logout', '/auth/logout', false]
	] as const)('%s (route %s) -> %s', (path, routeId, probe) => {
		expect(isProbePath(path, routeId)).toBe(probe);
	});
});

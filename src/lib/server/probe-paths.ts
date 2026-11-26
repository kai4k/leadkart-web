/**
 * Requests for files no page owns, answered before the app runs (final review D-M11).
 *
 * Browsers, crawlers and tools fetch paths on their own: Safari's `/apple-touch-icon-precomposed.png`, Chrome's
 * `/.well-known/appspecific/com.chrome.devtools.json`, a stale chunk or source map, `/wp-login.php`. Files that do
 * exist (`static/`, the build) are served by adapter-node before the hooks run, and Kit answers a missing asset of
 * its own (`/_app/...`) itself. Everything else would land on the `(app)/[...missing]` catch-all, which renders the
 * signed-in shell: the session refresh, the (app) layout's Go capabilities call and an SSR, all to say "not found".
 *
 * A probe is a request only the catch-all (or no route) would answer whose path is file-shaped (its last segment
 * has an extension) or under `/.well-known/`: no page of this app has such a path. Every other route (the BFF
 * proxy and endpoints included) is never a probe, whatever its path. Kit strips the `__data.json` / `__route.js`
 * suffix of a client navigation before the hooks, and the handle passes data and remote requests through.
 */
import type { Handle } from '@sveltejs/kit/hooks';

/** The signed-in catch-all: it answers every path no other route owns. */
export const CATCH_ALL_ROUTE = '/(app)/[...missing]';

/** The last segment of the path has a file extension: `name.ext`. */
const FILE_SHAPED = /\/[^/]*\.[A-Za-z0-9]+$/;

export function isProbePath(pathname: string, routeId: string | null): boolean {
	if (!pathname.startsWith('/.well-known/') && !FILE_SHAPED.test(pathname)) return false;
	return routeId === null || routeId === CATCH_ALL_ROUTE;
}

/** A plain 404 for a probe, before the session refresh and the app; every other request goes on. */
export const probeNotFoundHandle: Handle = ({ event, resolve }) => {
	if (
		event.isDataRequest ||
		event.isRemoteRequest ||
		!isProbePath(event.url.pathname, event.route.id)
	) {
		return resolve(event);
	}
	return new Response('Not Found', {
		status: 404,
		headers: { 'content-type': 'text/plain; charset=utf-8' }
	});
};

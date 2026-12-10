/**
 * The first-load measure of the size policy's one hard cap (docs/performance/size-budget-policy.md): for each key route
 * (scripts/size/key-routes.mjs), the gzip bytes of its critical path (scripts/size/areas.mjs `criticalPath`). Pure:
 * `scripts/check-bundle-size.mjs` reads the build and applies the cap.
 */
import { criticalPath } from './areas.mjs';

/**
 * @typedef {import('./areas.mjs').Manifest} Manifest
 * @typedef {import('./areas.mjs').RoutePage} RoutePage
 * @typedef {{ id: string, pattern: RegExp, page?: RoutePage | null }} KitRoute
 */

/**
 * Each key route's JS and CSS bytes, in the key routes' order. Throws when a key route is gone from Kit's routes, when
 * its path no longer matches the route, or when a piece of its path is missing from the client manifest.
 * @param {Manifest} manifest Vite's client manifest
 * @param {ReadonlyArray<KitRoute>} routes Kit's server manifest routes
 * @param {ReadonlyArray<{ path: string, id: string }>} keyRoutes
 * @param {(file: string) => number} sizeOf gzip bytes of a built file
 * @returns {Array<{ path: string, js: number, css: number }>}
 */
export function measureKeyRoutes(manifest, routes, keyRoutes, sizeOf) {
	return keyRoutes.map(({ path, id }) => {
		const route = routes.find((r) => r.id === id);
		if (!route?.page) throw new Error(`key route ${id} (${path}) is not a page of this build`);
		if (!route.pattern.test(path)) throw new Error(`key route ${path} does not match ${id}`);
		const { js, css } = criticalPath(manifest, route.page);
		/** @param {string[]} files */
		const sum = (files) => files.reduce((total, f) => total + sizeOf(f), 0);
		return { path, js: sum(js), css: sum(css) };
	});
}

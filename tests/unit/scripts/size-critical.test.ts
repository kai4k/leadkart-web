import { describe, expect, it } from 'vitest';
import { measureKeyRoutes } from '../../../scripts/size/critical.mjs';
import { KEY_ROUTES } from '../../../scripts/size/key-routes.mjs';

/**
 * The first-load measure of the key routes: Kit's server manifest says which nodes a route renders, the client manifest
 * which files they load. Sizes are given per file (gzip bytes).
 */
const entry = (name: string, file: string, extra: Record<string, unknown> = {}) => ({
	[name]: { file, name, isEntry: true, ...extra }
});
const manifest = {
	...entry('entry/start', 'entry/start.js'),
	...entry('entry/app', 'entry/app.js'),
	...entry('nodes/0', 'nodes/0.js', { css: ['assets/0.css'] }),
	...entry('nodes/1', 'nodes/1.js'),
	...entry('nodes/2', 'nodes/2.js', { css: ['assets/2.css'] }),
	...entry('nodes/3', 'nodes/3.js'),
	...entry('nodes/4', 'nodes/4.js'),
	...entry('nodes/5', 'nodes/5.js')
};
const SIZES: Record<string, number> = {
	'entry/start.js': 1_000,
	'entry/app.js': 2_000,
	'nodes/0.js': 10_000,
	'nodes/1.js': 500,
	'nodes/2.js': 20_000,
	'nodes/3.js': 3_000,
	'nodes/4.js': 4_000,
	'nodes/5.js': 5_000,
	'assets/0.css': 30_000,
	'assets/2.css': 700
};
const sizeOf = (file: string) => SIZES[file] ?? 0;
// signin: root + (auth) layout 1 + page 3; home: root + (app) layout 2 + page 4; leads: root + (app) + page 5
const routes = [
	{ id: '/(auth)/signin', pattern: /^\/signin\/?$/, page: { layouts: [0, 1], leaf: 3 } },
	{ id: '/(app)/home', pattern: /^\/home\/?$/, page: { layouts: [0, 2], leaf: 4 } },
	{
		id: '/(app)/leads/[view=leadview]/[[id=uuid]]',
		pattern: /^\/leads\/([^/]+?)(?:\/([^/]+))?\/?$/,
		page: { layouts: [0, 2], leaf: 5 }
	}
];

describe('size critical: the first load of each key route', () => {
	it('measures JS and CSS per route, in the key routes’ order', () => {
		expect(measureKeyRoutes(manifest, routes, KEY_ROUTES, sizeOf)).toEqual([
			{ path: '/signin', js: 1_000 + 2_000 + 10_000 + 500 + 3_000, css: 30_000 },
			{ path: '/home', js: 1_000 + 2_000 + 10_000 + 20_000 + 4_000, css: 30_700 },
			{ path: '/leads/all', js: 1_000 + 2_000 + 10_000 + 20_000 + 5_000, css: 30_700 }
		]);
	});

	it('fails when a key route is gone from the build', () => {
		expect(() => measureKeyRoutes(manifest, routes.slice(1), KEY_ROUTES, sizeOf)).toThrow(
			/\/\(auth\)\/signin/
		);
	});

	it('fails when a key route’s path no longer matches its route (the Lighthouse URL and the cap disagree)', () => {
		const moved = routes.map((r) =>
			r.id === '/(app)/home' ? { ...r, pattern: /^\/dashboard\/?$/ } : r
		);
		expect(() => measureKeyRoutes(manifest, moved, KEY_ROUTES, sizeOf)).toThrow(/\/home/);
	});

	it('fails when a node of a key route is missing from the client manifest', () => {
		const without = Object.fromEntries(Object.entries(manifest).filter(([k]) => k !== 'nodes/2'));
		expect(() => measureKeyRoutes(without, routes, KEY_ROUTES, sizeOf)).toThrow(/nodes\/2/);
	});
});

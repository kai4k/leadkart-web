import { describe, expect, it } from 'vitest';
import { areaFiles, areaOfRoute, criticalPath } from '../../../scripts/size/areas.mjs';

/**
 * A Vite client manifest in the shape SvelteKit builds: Kit's start entry (`entry/start`, which loads Kit's client at
 * once), the app entry (`entry/app`), the route nodes (`nodes/N.js`, each reading its route's `+page.svelte` /
 * `+layout.svelte`: 0 the root layout, 4 the `(app)` group layout, 2 and 3 pages), the bulk import's lazy entries, and
 * the chunks they import.
 */
const START = 'node_modules/@sveltejs/kit/src/runtime/client/entry.js';
const CLIENT = 'node_modules/@sveltejs/kit/src/runtime/client/client-entry.js';
const GEN = '.svelte-kit/generated/build/client-optimized';
const node = (n: number, file: string, extra: Record<string, unknown> = {}) => ({
	[`${GEN}/nodes/${n}.js`]: {
		file,
		name: `nodes/${n}`,
		src: `${GEN}/nodes/${n}.js`,
		isEntry: true,
		...extra
	}
});
const chunk = (key: string, file: string, extra: Record<string, unknown> = {}) => ({
	[key]: { file, ...extra }
});

const manifest = {
	[START]: {
		file: 'entry/start.js',
		name: 'entry/start',
		src: START,
		isEntry: true,
		imports: ['_runtime.js', '_payload.js'],
		dynamicImports: [CLIENT]
	},
	...chunk('_payload.js', 'entry/payload.js', { name: 'entry/payload', isEntry: true }),
	// Kit's client: a dynamic import of the start entry that it loads at once (Kit preloads it on every page)
	...chunk(CLIENT, 'chunks/client-entry.js', { isDynamicEntry: true, imports: ['_navigation.js'] }),
	...chunk('_navigation.js', 'chunks/navigation.js'),
	[`${GEN}/app.js`]: {
		file: 'entry/app.js',
		name: 'entry/app',
		src: `${GEN}/app.js`,
		isEntry: true,
		imports: ['_core.js'],
		dynamicImports: [`${GEN}/nodes/0.js`, `${GEN}/nodes/2.js`, `${GEN}/nodes/3.js`]
	},
	...chunk('_core.js', 'chunks/core.js', { imports: ['_runtime.js'] }),
	...chunk('_runtime.js', 'chunks/runtime.js'),
	// the root layout: every page links its stylesheet
	...node(0, 'nodes/0.js', {
		imports: ['_shell.js', '_core.js'],
		dynamicImports: ['_palette.js'],
		css: ['assets/0.css']
	}),
	...chunk('_shell.js', 'chunks/shell.js', { imports: ['_dock.js'], css: ['assets/shell.css'] }),
	...chunk('_dock.js', 'chunks/dock.js'),
	// the root layout's lazy piece: loaded after the first render, so not on the critical path
	...chunk('_palette.js', 'chunks/palette.js'),
	// the (app) group layout: every signed-in page renders it
	...node(4, 'nodes/4.js', { imports: ['_app-shell.js'], css: ['assets/4.css'] }),
	...chunk('_app-shell.js', 'chunks/app-shell.js', { css: ['assets/app-shell.css'] }),
	// leads and home share a chunk; each has its own
	...node(2, 'nodes/2.js', { imports: ['_list.js', '_leads-own.js'] }),
	...node(3, 'nodes/3.js', { imports: ['_list.js', '_home-own.js'] }),
	...chunk('_list.js', 'chunks/list.js'),
	...chunk('_leads-own.js', 'chunks/leads-own.js'),
	...chunk('_home-own.js', 'chunks/home-own.js', {
		dynamicImports: ['src/lib/features/users/import-app.ts']
	}),
	// the bulk import: the wizard and one kind's page, lazy entries; a chunk both reach is the import's own
	...chunk('src/lib/features/imports/imports-screens.ts', 'chunks/wizard.js', {
		isDynamicEntry: true,
		src: 'src/lib/features/imports/imports-screens.ts',
		imports: ['_import-common.js']
	}),
	...chunk('src/lib/features/users/import-app.ts', 'chunks/team-import.js', {
		isDynamicEntry: true,
		src: 'src/lib/features/users/import-app.ts',
		imports: ['_import-common.js'],
		dynamicImports: ['src/lib/features/imports/imports-screens.ts']
	}),
	...chunk('_import-common.js', 'chunks/import-common.js'),
	// the dev-only catalogue: its own chunks are no area
	...node(9, 'nodes/9.js', { imports: ['_catalogue-own.js', '_list.js'] }),
	...chunk('_catalogue-own.js', 'chunks/catalogue-own.js')
};

const sources: Record<string, string> = {
	[`${GEN}/nodes/0.js`]: `import c from '../../../../src/routes/+layout.svelte';`,
	[`${GEN}/nodes/4.js`]: `import c from '../../../../src/routes/(app)/+layout.svelte';`,
	[`${GEN}/nodes/2.js`]: `import c from '../../../../src/routes/(app)/leads/[view]/+page.svelte';`,
	[`${GEN}/nodes/3.js`]: `import c from '../../../../src/routes/(app)/home/+page.svelte';`,
	[`${GEN}/nodes/9.js`]: `import c from '../../../../src/routes/(dev)/styleguide/+page.svelte';`
};
const readSource = (src: string) => sources[src] ?? '';

describe('size areas: which app a route belongs to', () => {
	it('the longest route prefix wins', () => {
		expect(areaOfRoute('(app)/operator/persons/+page.svelte')).toBe('people');
		expect(areaOfRoute('(app)/operator/tenants/+page.svelte')).toBe('companies');
		expect(areaOfRoute('(app)/settings/users/+page.svelte')).toBe('team');
		expect(areaOfRoute('(app)/settings/company/+page.svelte')).toBe('settings');
	});
	it('a route outside every app is shared', () => {
		expect(areaOfRoute('+layout.svelte')).toBe('shared');
	});
});

describe('size areas: the files each area owns', () => {
	const areas = areaFiles(manifest, readSource);

	it('an app owns the chunks only its routes reach', () => {
		expect(areas.get('leads')).toEqual(['nodes/2.js', 'chunks/leads-own.js']);
		expect(areas.get('home')).toEqual(['nodes/3.js', 'chunks/home-own.js']);
	});

	it('the entry, the root layout and what two apps reach are shared', () => {
		expect(areas.get('shared')?.sort()).toEqual(
			[
				'entry/app.js',
				'chunks/core.js',
				'chunks/runtime.js',
				'nodes/0.js',
				'chunks/shell.js',
				'chunks/dock.js',
				'entry/start.js',
				'entry/payload.js',
				'chunks/client-entry.js',
				'chunks/navigation.js',
				'nodes/4.js',
				'chunks/app-shell.js',
				'chunks/palette.js',
				'chunks/list.js'
			].sort()
		);
	});

	it('the bulk import is split by kind: the wizard and what kinds share, then each kind’s page', () => {
		expect(areas.get('imports')?.sort()).toEqual(['chunks/import-common.js', 'chunks/wizard.js']);
		expect(areas.get('imports/users')).toEqual(['chunks/team-import.js']);
	});

	it('the dev catalogue’s own chunks are in no area', () => {
		expect([...areas.values()].flat()).not.toContain('chunks/catalogue-own.js');
		expect(areas.has('catalogue')).toBe(false);
	});
});

describe('size areas: the critical path of a route', () => {
	/** Leads: the root layout, the (app) group layout, the page (Kit's server manifest `page`). */
	const LEADS = { layouts: [0, 4], leaf: 2 };
	const sorted = (path: { js: string[]; css: string[] }) => ({
		js: [...path.js].sort(),
		css: [...path.css].sort()
	});

	it('is everything needed to show the first page: Kit (start, its client), the app entry, every layout on the route and the page, each with its static imports, and their stylesheets', () => {
		expect(sorted(criticalPath(manifest, LEADS))).toEqual({
			js: [
				'entry/start.js',
				'chunks/runtime.js',
				'entry/payload.js',
				'chunks/client-entry.js',
				'chunks/navigation.js',
				'entry/app.js',
				'chunks/core.js',
				'nodes/0.js',
				'chunks/shell.js',
				'chunks/dock.js',
				'nodes/4.js',
				'chunks/app-shell.js',
				'nodes/2.js',
				'chunks/list.js',
				'chunks/leads-own.js'
			].sort(),
			css: ['assets/0.css', 'assets/shell.css', 'assets/4.css', 'assets/app-shell.css'].sort()
		});
	});

	it('counts each file once, and leaves out what a layout loads lazily and other routes’ pages', () => {
		const { js } = criticalPath(manifest, LEADS);
		expect(new Set(js).size).toBe(js.length);
		expect(js).not.toContain('chunks/palette.js');
		expect(js).not.toContain('chunks/home-own.js');
	});

	it('moving an import from the root layout into a group layout does not lower the measure', () => {
		const entries: Record<string, { file: string; imports?: string[] }> = manifest;
		const root = `${GEN}/nodes/0.js`;
		const group = `${GEN}/nodes/4.js`;
		const moved = {
			...entries,
			[root]: { ...entries[root]!, imports: ['_core.js'] },
			[group]: { ...entries[group]!, imports: ['_app-shell.js', '_shell.js'] }
		};
		// the move happened: the root layout no longer reaches the shell, the group layout does
		expect(moved[root].imports).not.toContain('_shell.js');
		expect(sorted(criticalPath(moved, LEADS))).toEqual(sorted(criticalPath(manifest, LEADS)));
	});

	it('a hole in the layout list (a level without a layout) is skipped', () => {
		expect(criticalPath(manifest, { layouts: [0, undefined, 4], leaf: 2 })).toEqual(
			criticalPath(manifest, LEADS)
		);
	});

	it.each([
		['the root layout', `${GEN}/nodes/0.js`, /nodes\/0/],
		['a group layout', `${GEN}/nodes/4.js`, /nodes\/4/],
		['the page', `${GEN}/nodes/2.js`, /nodes\/2/],
		['Kit’s start entry', START, /entry\/start/],
		['the app entry', `${GEN}/app.js`, /entry\/app/]
	])(
		'fails rather than measure without %s (a piece must never fall out of the cap)',
		(_, key, error) => {
			const without = Object.fromEntries(Object.entries(manifest).filter(([k]) => k !== key));
			expect(() => criticalPath(without, LEADS)).toThrow(error);
		}
	);
});

import { describe, expect, it } from 'vitest';
import { areaFiles, areaOfRoute, criticalPath } from '../../../scripts/size/areas.mjs';

/**
 * A Vite client manifest in the shape SvelteKit builds: the entry (`app.js`), the route nodes (`nodes/N.js`, each
 * reading its route's `+page.svelte` / `+layout.svelte`), the bulk import's lazy entries, and the chunks they import.
 */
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
	// leads and home share a chunk; each has its own
	...node(2, 'nodes/2.js', { imports: ['_list.js', '_leads-own.js'] }),
	...node(3, 'nodes/3.js', { imports: ['_list.js', '_home-own.js'] }),
	...chunk('_list.js', 'chunks/list.js'),
	...chunk('_leads-own.js', 'chunks/leads-own.js'),
	...chunk('_home-own.js', 'chunks/home-own.js', {
		dynamicImports: ['src/lib/features/users/import-app.ts']
	}),
	// the bulk import: the wizard and one kind's page, lazy entries; a chunk both reach is the import's own
	...chunk('src/lib/features/imports/app.ts', 'chunks/wizard.js', {
		isDynamicEntry: true,
		src: 'src/lib/features/imports/app.ts',
		imports: ['_import-common.js']
	}),
	...chunk('src/lib/features/users/import-app.ts', 'chunks/team-import.js', {
		isDynamicEntry: true,
		src: 'src/lib/features/users/import-app.ts',
		imports: ['_import-common.js'],
		dynamicImports: ['src/lib/features/imports/app.ts']
	}),
	...chunk('_import-common.js', 'chunks/import-common.js'),
	// the dev-only catalogue: its own chunks are no area
	...node(9, 'nodes/9.js', { imports: ['_catalogue-own.js', '_list.js'] }),
	...chunk('_catalogue-own.js', 'chunks/catalogue-own.js')
};

const sources: Record<string, string> = {
	[`${GEN}/nodes/0.js`]: `import c from '../../../../src/routes/+layout.svelte';`,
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

describe('size areas: the critical path', () => {
	it('is every JS the first page needs before hydration (the entry and the root layout, with their static imports, each once) and the stylesheets every page links', () => {
		expect(criticalPath(manifest)).toEqual({
			js: [
				'entry/app.js',
				'chunks/core.js',
				'chunks/runtime.js',
				'nodes/0.js',
				'chunks/shell.js',
				'chunks/dock.js'
			],
			css: ['assets/0.css', 'assets/shell.css']
		});
	});

	it('leaves out what the root layout loads lazily', () => {
		expect(criticalPath(manifest).js).not.toContain('chunks/palette.js');
	});

	it('fails rather than measure without the root layout (its chunks must never fall out of the cap)', () => {
		const withoutRoot = Object.fromEntries(
			Object.entries(manifest).filter(([key]) => key !== `${GEN}/nodes/0.js`)
		);
		expect(() => criticalPath(withoutRoot)).toThrow(/nodes\/0/);
	});
});

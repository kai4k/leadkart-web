import { describe, expect, it } from 'vitest';
import {
	preloadWhatIsMissing,
	withoutLoadedDeps,
	type OutputBundle
} from '../../../scripts/bundle/preload-deps.mjs';

/**
 * A client build in the shape Vite hands `generateBundle`: the app entry imports the shared `ui` chunk, which imports
 * `cn`; a page node imports `ui` and `query`; the lazy tray imports `ui`, `alert` and `words`; `alert` imports `cn`.
 * `dyn-only` is a chunk the node loads only by `import()` (not in its static chain); `cycle-a` and `cycle-b` import
 * each other.
 */
const chunk = (...imports: string[]) => ({ type: 'chunk' as const, imports });
const BUNDLE: OutputBundle = {
	'app.js': chunk('ui.js'),
	'node.js': chunk('ui.js', 'query.js'),
	'ui.js': chunk('cn.js'),
	'cn.js': chunk(),
	'query.js': chunk(),
	'tray.js': chunk('ui.js', 'alert.js', 'words.js'),
	'alert.js': chunk('cn.js'),
	'words.js': chunk(),
	'dyn-only.js': chunk(),
	'cycle-a.js': chunk('cycle-b.js'),
	'cycle-b.js': chunk('cycle-a.js', 'cn.js'),
	'style.css': { type: 'asset' }
};

/** The static import chain of `host`, by brute force: the chunks loaded before any `import()` in it runs. */
function staticChain(bundle: OutputBundle, host: string): Set<string> {
	const seen = new Set<string>();
	const todo = [host];
	while (todo.length > 0) {
		const file = todo.pop()!;
		if (seen.has(file)) continue;
		seen.add(file);
		const out = bundle[file];
		if (out?.type === 'chunk') todo.push(...out.imports);
	}
	return seen;
}

describe('withoutLoadedDeps: a lazy import preloads only what is not loaded yet', () => {
	it('drops the chunks the importing chunk imports statically, directly or further down', () => {
		// the tray from the page node: `ui` (a direct import of the node) and `cn` (imported by `ui`) are loaded
		const deps = ['tray.js', 'ui.js', 'cn.js', 'alert.js', 'words.js'];
		expect(withoutLoadedDeps('tray.js', deps, 'node.js', BUNDLE)).toEqual([
			'tray.js',
			'alert.js',
			'words.js'
		]);
	});

	it('keeps the imported chunk and every chunk outside the static chain, in their order', () => {
		const deps = ['tray.js', 'alert.js', 'words.js', 'dyn-only.js'];
		expect(withoutLoadedDeps('tray.js', deps, 'node.js', BUNDLE)).toEqual(deps);
	});

	it('never drops a chunk that is not loaded: every dropped chunk is in the static chain', () => {
		const files = Object.keys(BUNDLE).filter((f) => f.endsWith('.js'));
		for (const host of files) {
			const loaded = staticChain(BUNDLE, host);
			for (const target of files) {
				const deps = files.filter((f) => f !== host);
				const kept = withoutLoadedDeps(target, deps, host, BUNDLE);
				const dropped = deps.filter((d) => !kept.includes(d));
				for (const d of dropped) expect(loaded.has(d), `${d} dropped from ${host}`).toBe(true);
				for (const k of kept) expect(loaded.has(k), `${k} kept in ${host}`).toBe(false);
				expect(kept).toEqual(deps.filter((d) => kept.includes(d)));
			}
		}
	});

	it('follows an import cycle to its end', () => {
		const deps = ['tray.js', 'cycle-a.js', 'cycle-b.js', 'cn.js', 'alert.js'];
		expect(withoutLoadedDeps('tray.js', deps, 'cycle-a.js', BUNDLE)).toEqual([
			'tray.js',
			'alert.js'
		]);
	});

	it('returns the list as it is when the bundle does not hold the importing chunk', () => {
		const deps = ['tray.js', 'ui.js'];
		expect(withoutLoadedDeps('tray.js', deps, 'gone.js', BUNDLE)).toBe(deps);
		expect(withoutLoadedDeps('tray.js', deps, 'style.css', BUNDLE)).toBe(deps);
		expect(withoutLoadedDeps('tray.js', deps, 'node.js', undefined)).toBe(deps);
	});
});

describe('preloadWhatIsMissing: the build hook', () => {
	const capture = (plugin: ReturnType<typeof preloadWhatIsMissing>['plugin'], bundle: unknown) => {
		const hook = plugin.generateBundle as {
			order: string;
			handler: (o: unknown, b: unknown) => void;
		};
		expect(hook.order).toBe('pre');
		hook.handler({}, bundle);
	};

	it('keeps every dependency until it has read the client build', () => {
		const { resolveDependencies } = preloadWhatIsMissing();
		const deps = ['tray.js', 'ui.js'];
		expect(resolveDependencies('tray.js', deps, { hostId: 'node.js', hostType: 'js' })).toEqual(
			deps
		);
	});

	it('trims a JS host once the bundle is read; an HTML host keeps its list', () => {
		const { plugin, resolveDependencies } = preloadWhatIsMissing();
		capture(plugin, BUNDLE);
		const deps = ['tray.js', 'ui.js', 'alert.js'];
		expect(resolveDependencies('tray.js', deps, { hostId: 'node.js', hostType: 'js' })).toEqual([
			'tray.js',
			'alert.js'
		]);
		expect(resolveDependencies('tray.js', deps, { hostId: 'node.js', hostType: 'html' })).toEqual(
			deps
		);
	});

	it('runs on the client build only', () => {
		const { plugin } = preloadWhatIsMissing();
		const applies = plugin.applyToEnvironment as (env: { name: string }) => boolean;
		expect(applies({ name: 'client' })).toBe(true);
		expect(applies({ name: 'ssr' })).toBe(false);
		expect(plugin.apply).toBe('build');
	});
});

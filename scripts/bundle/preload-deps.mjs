/**
 * A lazy import's preload list without what is already loaded (`build.modulePreload.resolveDependencies`, vite.config.ts).
 *
 * Vite wraps every dynamic `import()` in `__vitePreload(() => import(x), __vite__mapDeps([...]))`: the list names the
 * chunk `x` and every chunk it imports, so they are fetched in parallel instead of one import at a time. The list is
 * code in the importing chunk (its file names are strings in `__vite__mapDeps`), so it ships with that chunk. Vite
 * leaves out only the importing chunk itself; a chunk the importing chunk imports statically stays in the list,
 * although it is already loaded: an ES module runs only once every module it imports statically has been fetched and
 * run, so by the time its `import()` runs, the importing chunk's whole static import chain is loaded. At run time the
 * helper skips those (a `<link>` for each is already in the document), so they only cost their bytes in the list.
 *
 * `withoutLoadedDeps` drops exactly those: the chunks in the importing chunk's static import chain. Every other chunk
 * stays, the imported chunk included, and the CSS list is not passed here (Vite keeps it whole).
 */

/**
 * @typedef {{ type: 'chunk', imports: string[] } | { type: 'asset' }} OutputFile
 * @typedef {Record<string, OutputFile>} OutputBundle the files of the client build, by file name
 */

/**
 * The preload list of `import(filename)` in `hostId` without the chunks `hostId` imports statically (it, its imports,
 * their imports, and so on), which are loaded before that `import()` can run. When the bundle does not hold `hostId` as
 * a chunk, the list is returned as it is.
 * @param {string} filename the chunk the dynamic import loads
 * @param {string[]} deps its JS preload list as Vite made it (`filename` and the chunks it imports)
 * @param {string} hostId the chunk that holds the `import()`
 * @param {OutputBundle | undefined} bundle
 * @returns {string[]}
 */
export function withoutLoadedDeps(filename, deps, hostId, bundle) {
	const host = bundle?.[hostId];
	if (host?.type !== 'chunk') return deps;
	/** @type {Set<string>} */
	const loaded = new Set();
	/** @param {string} file */
	const visit = (file) => {
		if (loaded.has(file)) return;
		loaded.add(file);
		const chunk = bundle?.[file];
		if (chunk?.type === 'chunk') chunk.imports.forEach(visit);
	};
	visit(hostId);
	return deps.filter((dep) => !loaded.has(dep));
}

/**
 * The plugin that reads the client build's files and the `resolveDependencies` that uses them. Vite rewrites the
 * preload lists in its own `generateBundle`; this plugin's runs first (`order: 'pre'`) and keeps the bundle.
 * @returns {{ plugin: import('vite').Plugin, resolveDependencies: (filename: string, deps: string[], context: { hostId: string, hostType: 'html' | 'js' }) => string[] }}
 */
export function preloadWhatIsMissing() {
	/** @type {OutputBundle | undefined} */
	let bundle;
	return {
		plugin: {
			name: 'leadkart:preload-what-is-missing',
			apply: 'build',
			applyToEnvironment: (environment) => environment.name === 'client',
			generateBundle: {
				order: 'pre',
				handler(_options, output) {
					bundle = /** @type {OutputBundle} */ (/** @type {unknown} */ (output));
				}
			}
		},
		resolveDependencies: (filename, deps, { hostId, hostType }) =>
			hostType === 'js' ? withoutLoadedDeps(filename, deps, hostId, bundle) : deps
	};
}

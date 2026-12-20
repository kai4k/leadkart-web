/**
 * Which built files belong to which area, read from Vite's client manifest (`.svelte-kit/output/client/.vite/
 * manifest.json`). Pure: the CLIs (`scripts/size-report.mjs`, `scripts/check-bundle-size.mjs`) read the files.
 * The size policy: docs/performance/size-budget-policy.md.
 *
 * An AREA is a dock app's own route chunks (the chunks only that app's routes reach, statically or by a lazy import),
 * `shared` (the chunks two or more apps reach: the shell, the design system, the contract, the libraries), the
 * sign-in pages (`auth`), and the bulk import's own lazy chunks (`imports`: the wizard and what its kinds share;
 * `imports/<feature>`: each kind's own page). Which app a route belongs to is its folder under `src/routes` (the
 * dock's app, as `src/lib/config/nav.ts` groups them); which chunks a route reaches is the manifest.
 */

/**
 * One entry of Vite's client manifest (the fields read here).
 * @typedef {{ file: string, name?: string, src?: string, isEntry?: boolean, isDynamicEntry?: boolean,
 *   imports?: string[], dynamicImports?: string[], css?: string[] }} ManifestEntry
 * @typedef {Record<string, ManifestEntry>} Manifest
 */

/**
 * The dock's apps by route folder (the longest prefix wins), plus the sign-in pages and the dev catalogue.
 * @type {Array<[string, string]>}
 */
const AREAS = [
	['(app)/home/', 'home'],
	['(app)/leads/', 'leads'],
	['(app)/orders/', 'orders'],
	['(app)/payments/', 'payments'],
	['(app)/inventory/', 'stock'],
	['(app)/dispatch/', 'dispatch'],
	['(app)/tasks/', 'tasks'],
	['(app)/purchase/', 'purchase'],
	['(app)/reports/', 'reports'],
	['(app)/settings/users/', 'team'],
	['(app)/settings/roles/', 'team'],
	['(app)/operator/persons/', 'people'],
	['(app)/operator/email-change-requests/', 'people'],
	['(app)/operator/', 'companies'],
	['(app)/approvals/', 'settings'],
	['(app)/settings/', 'settings'],
	['(auth)/', 'auth'],
	['(dev)/', 'catalogue']
];

/** The dev-only style catalogue (/styleguide answers 404 in production, owner 2026-12-03): it never ships. */
const CATALOGUE = 'catalogue';

/**
 * The bulk import's lazy entries: the wizard (under `src/lib/features/imports/`) and each kind's import page (a
 * feature's `import-app.ts`, which only import routes load). It is loaded lazily by more than one app (Team, the
 * operator's company scope), so its chunks are areas of their own; a route's walk stops at them as it does at
 * another route's node.
 */
const IMPORT_ENTRY = /^src\/lib\/features\/(?:imports\/|([^/]+)\/import-app\.ts$)/;

/**
 * The app a route (its path under `src/routes/`) belongs to, or `shared` outside every app.
 * @param {string} route
 * @returns {string}
 */
export function areaOfRoute(route) {
	/** @type {[string, string] | undefined} */
	let best;
	for (const [prefix, area] of AREAS) {
		if (route.startsWith(prefix) && (!best || prefix.length > best[0].length))
			best = [prefix, area];
	}
	return best ? best[1] : 'shared';
}

/**
 * The import area of a lazy entry's source, or undefined when it is not one.
 * @param {string} src
 * @returns {string | undefined}
 */
function importAreaOf(src) {
	const match = IMPORT_ENTRY.exec(src);
	if (!match) return undefined;
	return match[1] ? `imports/${match[1]}` : 'imports';
}

/**
 * The JS files (paths under `build/client/`) each area owns: `Map<area, string[]>`. `readSource(src)` answers the
 * source of a route node (`nodes/N.js`), which names its route's `src/routes/...` component.
 * @param {Manifest} manifest
 * @param {(src: string) => string} readSource
 * @returns {Map<string, string[]>}
 */
export function areaFiles(manifest, readSource) {
	/** @type {Map<string, Set<string>>} */
	const reachedBy = new Map();
	// a route reaches what it imports and what it loads lazily; Kit's own entry loads every route lazily, so a walk
	// never enters another route's node (else every route would read as shared)
	/** @param {string} key */
	const isNode = (key) => manifest[key]?.name?.startsWith('nodes/') ?? false;
	/** @param {string} key */
	const importArea = (key) => {
		const entry = manifest[key];
		return entry?.isDynamicEntry ? importAreaOf(entry.src ?? key) : undefined;
	};
	/** @param {string} key */
	const isArea = (key) => isNode(key) || importArea(key) !== undefined;
	/**
	 * @param {string} key
	 * @param {string} area
	 * @param {Set<string>} seen
	 */
	const walk = (key, area, seen) => {
		const entry = manifest[key];
		if (!entry || seen.has(key)) return;
		seen.add(key);
		if (entry.file.endsWith('.js')) {
			const reached = reachedBy.get(entry.file) ?? new Set();
			reachedBy.set(entry.file, reached.add(area));
		}
		for (const next of [...(entry.imports ?? []), ...(entry.dynamicImports ?? [])]) {
			if (!isArea(next)) walk(next, area, seen);
		}
	};
	for (const [key, entry] of Object.entries(manifest)) {
		const imports = importArea(key);
		if (imports) {
			walk(key, imports, new Set());
			continue;
		}
		if (!entry.isEntry) continue;
		const route = isNode(key)
			? /src\/routes\/([^"']+)/.exec(readSource(entry.src ?? key))?.[1]
			: undefined;
		walk(key, route ? areaOfRoute(route) : 'shared', new Set());
	}
	/** @type {Map<string, string[]>} */
	const files = new Map();
	for (const [file, reached] of reachedBy) {
		// the catalogue shows every app's pieces: what it shares with one app is that app's, and its own chunks are in
		// no area (it never ships)
		const areas = [...reached].filter((a) => a !== CATALOGUE);
		if (areas.length === 0) continue;
		const [only] = areas;
		const area =
			areas.length === 1 && only
				? only
				: areas.every((a) => a.startsWith('imports'))
					? 'imports'
					: 'shared';
		files.set(area, [...(files.get(area) ?? []), file]);
	}
	return files;
}

/**
 * The static-import chain of a manifest key (the key itself first), each key once.
 * @param {Manifest} manifest
 * @param {string} key
 * @param {Set<string>} [seen]
 * @returns {Set<string>}
 */
function staticChain(manifest, key, seen = new Set()) {
	const entry = manifest[key];
	if (seen.has(key) || !entry) return seen;
	seen.add(key);
	for (const next of entry.imports ?? []) staticChain(manifest, next, seen);
	return seen;
}

/**
 * A route's page in Kit's server manifest (`.svelte-kit/output/server/manifest.js`, `routes[].page`): the node indexes
 * of its layouts, root first (a level without a layout is a hole), and of its page.
 * @typedef {{ layouts: Array<number | undefined | null>, leaf: number }} RoutePage
 */

/**
 * The critical path of a route: everything needed to show its first page, as Kit loads it before hydration.
 *   - JS: Kit's start entry (`entry/start`) and the client it loads at once (its dynamic imports), the app entry
 *     (`entry/app`), every layout on the route (root, then group layouts) and the page node, each with its static
 *     imports, each file once. What those load lazily is not in it. This is the list Kit modulepreloads.
 *   - CSS: the render-blocking stylesheets of that chain.
 * A missing entry or node throws: no piece may fall out of the cap unnoticed.
 * @param {Manifest} manifest
 * @param {RoutePage} page
 * @returns {{ js: string[], css: string[] }}
 */
export function criticalPath(manifest, page) {
	/** @param {string} name */
	const keyOf = (name) => {
		const key = Object.entries(manifest).find(([, e]) => e.name === name)?.[0];
		if (!key) throw new Error(`the manifest has no \`${name}\``);
		return key;
	};
	const start = keyOf('entry/start');
	const nodes = [...page.layouts, page.leaf].filter((n) => n !== undefined && n !== null);
	const roots = [
		start,
		...(manifest[start]?.dynamicImports ?? []),
		keyOf('entry/app'),
		...nodes.map((n) => keyOf(`nodes/${n}`))
	];
	const chain = roots.reduce((seen, key) => staticChain(manifest, key, seen), new Set());
	const entries = [...chain].flatMap((k) => manifest[k] ?? []);
	return {
		js: entries.map((e) => e.file).filter((f) => f.endsWith('.js')),
		css: [...new Set(entries.flatMap((e) => e.css ?? []))]
	};
}

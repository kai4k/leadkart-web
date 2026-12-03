/**
 * Bundle budgets for `npm run size` (after `npm run build`). The critical path (entry + its static imports) has its
 * own gate, `npm run size:critical` (scripts/check-bundle-size.mjs, 120 KB gzip).
 *
 * The cacheable JS is budgeted PER APP (owner, 2026-11-30): each app's own route chunks (the chunks only that app's
 * routes reach, statically or by a lazy import), one entry for the chunks two or more apps share (the shell, the
 * design system, the contract, the libraries), and the sign-in pages as their own entry (the dev catalogue has none: it never ships). A new
 * app or a growing one moves its own number, not one shared total. Which app a route belongs to is its folder under
 * `src/routes` (the dock's app, as `src/lib/config/nav.ts` groups them); which chunks a route reaches is Vite's
 * manifest of the build.
 *
 * Every limit is the size measured when it was set, rounded up to the next 5 kB. ONLY RATCHET DOWN: a budget is
 * lowered when its app shrinks, never raised to let a build through; an app that must grow says why in its own change.
 */
import { existsSync, readFileSync } from 'node:fs';

const MANIFEST = '.svelte-kit/output/client/.vite/manifest.json';
const BUILT = 'build/client';

/** The dock's apps by route folder (the longest prefix wins), plus the sign-in pages and the unbudgeted dev catalogue. */
const AREAS = [
	['(app)/home/', 'home'],
	['(app)/leads/', 'leads'],
	['(app)/orders/', 'orders'],
	['(app)/payments/', 'payments'],
	['(app)/inventory/', 'stock'],
	['(app)/dispatch/', 'dispatch'],
	['(app)/purchase/', 'purchase'],
	['(app)/reports/', 'reports'],
	['(app)/settings/users/', 'team'],
	['(app)/settings/roles/', 'team'],
	['(app)/operator/persons/', 'people'],
	['(app)/operator/', 'companies'],
	['(app)/approvals/', 'settings'],
	['(app)/settings/', 'settings'],
	['(auth)/', 'auth'],
	['(dev)/', 'catalogue']
];

/**
 * gzip kB, measured 2026-11-30 on int/backlog and rounded up to the next 5. Only ratchet down. Re-measured 2026-12-03
 * (the barrel split): the barrels other apps read no longer carry an app (`<feature>/app.ts`), so each app's own code
 * left the shared chunks: shared 525 -> 485, and leads, orders, payments, stock and team took their own code back
 * (the sum of the budgets is unchanged).
 *
 * Re-measured 2026-12-04 (the shared diet): the component barrels drop their one-reader pieces, the sign-in forms
 * (`auth/app.ts`) and the company profile sections (`tenant/app.ts`) leave the barrels the shell reads, and the
 * generated contract splits by OpenAPI tag (`contract/<tag>.ts`): shared 485 -> 470, while Settings (20 -> 25) and the
 * sign-in pages (10 -> 15) take their own code back. Every limit is re-set to its measurement rounded up to the next
 * 5; the sum of the budgets falls 680 -> 675.
 */
const LIMITS = {
	shared: '470 kB', // 467.61 (was 485: 484.35)
	home: '20 kB', // 18.72 (its own Home contract)
	leads: '10 kB', // 9.54
	orders: '15 kB', // 13.88
	payments: '20 kB', // 18.06
	stock: '10 kB', // 9.49
	dispatch: '10 kB', // 5.35
	purchase: '40 kB', // 39.25
	reports: '10 kB', // 8.87
	team: '10 kB', // 5.88
	companies: '15 kB', // 13.57
	people: '5 kB', // 3.99
	settings: '25 kB', // 20.68 (was 20: the company profile sections and its own contract left the shared chunks)
	auth: '15 kB' // 10.42 (was 10: the sign-in forms left the shared chunks)
	// no catalogue entry: the dev-only style catalogue (/styleguide) answers 404 in production (owner, 2026-12-03)
};

const LABELS = {
	shared: 'Shared chunks: shell, design system, contract, libraries',
	auth: 'Sign-in pages'
};

function areaOf(nodeSource) {
	const route = /src\/routes\/([^"']+)/.exec(nodeSource)?.[1];
	if (!route) return 'shared';
	let best;
	for (const [prefix, area] of AREAS) {
		if (route.startsWith(prefix) && (!best || prefix.length > best[0].length))
			best = [prefix, area];
	}
	return best ? best[1] : 'shared';
}

/** The JS files each area reaches, and the files no single app owns. */
function plan() {
	if (!existsSync(MANIFEST)) throw new Error(`${MANIFEST} not found: run \`npm run build\` first.`);
	const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
	const reachedBy = new Map();
	// a route reaches what it imports and what it loads lazily; Kit's own entry loads every route lazily, so a walk
	// never enters another route's node (else every route would read as shared)
	const isNode = (key) => manifest[key]?.name?.startsWith('nodes/') ?? false;
	const walk = (key, area, seen) => {
		const entry = manifest[key];
		if (!entry || seen.has(key)) return;
		seen.add(key);
		if (entry.file.endsWith('.js')) {
			if (!reachedBy.has(entry.file)) reachedBy.set(entry.file, new Set());
			reachedBy.get(entry.file).add(area);
		}
		for (const next of [...(entry.imports ?? []), ...(entry.dynamicImports ?? [])]) {
			if (!isNode(next)) walk(next, area, seen);
		}
	};
	for (const [key, entry] of Object.entries(manifest)) {
		if (!entry.isEntry) continue;
		const area = isNode(key) ? areaOf(readFileSync(entry.src ?? key, 'utf8')) : 'shared';
		walk(key, area, new Set());
	}
	const files = new Map();
	for (const [file, reached] of reachedBy) {
		// the catalogue shows every app's pieces: what it shares with one app is that app's
		const apps = [...reached].filter((a) => a !== 'catalogue');
		// the catalogue has no budget (dev-only, 404 in production, owner 2026-12-03): its own chunks are left out
		// here, so they are not counted inside `shared` or any app
		if (apps.length === 0) continue;
		const area = apps.length === 1 ? apps[0] : 'shared';
		if (!files.has(area)) files.set(area, []);
		files.get(area).push(`${BUILT}/${file}`);
	}
	return files;
}

const files = plan();
const unknown = [...files.keys()].filter((area) => !(area in LIMITS));
if (unknown.length) throw new Error(`no budget for: ${unknown.join(', ')} (add it to LIMITS)`);

export default [
	{
		name: 'Total CSS bundle (gzip)',
		path: `${BUILT}/_app/immutable/**/*.css`,
		limit: '60 KB',
		gzip: true,
		running: false
	},
	...Object.keys(LIMITS)
		.filter((area) => files.has(area))
		.map((area) => ({
			name: `JS: ${LABELS[area] ?? `${area} app, own route chunks`} (gzip)`,
			path: files.get(area),
			limit: LIMITS[area],
			gzip: true,
			running: false
		}))
];

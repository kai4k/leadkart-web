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
import { existsSync, readdirSync, readFileSync } from 'node:fs';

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
	['(app)/operator/email-change-requests/', 'people'],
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
 * (`auth/app.ts`) and the company profile sections (`tenant/app.ts`) leave the barrels the shell reads, the generated
 * contract gets one module per schema (`contract/schema/<Name>.ts`, read through `contract/<tag>.ts`), Home reads the
 * purchase summary with the contract, and the credit account form leaves payments/schemas.ts. svelte 5.57.3 -> 5.59.2
 * adds its own client runtime to shared (+6.38 kB, every route loads it) and tailwind-merge 3.7.3 a little more, so
 * shared goes 484.35 -> 468.85 (about 22 kB of app code out) and its limit 485 -> 470. Settings (20 -> 25),
 * the sign-in pages (10 -> 15) and Purchase (40 -> 45) take their own code back. Every limit is re-set to its
 * measurement rounded up to the next 5; the sum of the JS budgets stays 680.
 */
const LIMITS = {
	// measured 2026-12-04 on Linux (node:22, as CI) and Windows alike, after the operator app.ts entries
	// owner 2026-12-10: team import (Plan 2 T12); zod/mini size pass in backlog
	shared: '495 kB', // 490.49 (2026-12-10, Plan 2 T12 fix round 1, NODE_ENV=production: the team import pages' lazy loader and the imports gateway Team's Import filter reads); 487.79 (2026-12-08, Plan 1 fix wave, NODE_ENV=production: +0.81 the regenerated contract, the signed-in-elsewhere notice that opens the member as page state, the activation leave guard; over 485, so 490 stays, the ratchet waits for 485.00 or less); 486.98 before it (2026-12-07, Tasks 11-13 fix round: +0.40 the activation result returns focus to its opener's place and the member pane's Activate is busy while its chunk loads); 486.58 before it (2026-12-07, +0.53 company picker / switch company); 486.05 (2026-12-07, activate members: the activation sheet, result dialog, csv writer and PickTable are reached by Team and the operator's Companies scope; owner raised 485 -> 490 for the rest of Plan 1, ratchet down after it lands); 480.92 before it (2026-12-07, fix round: SwitchOffDialog is a thin wrapper over the shared ReasonConfirmDialog, still over 480, so the limit stays 485); 480.87 (2026-12-07, account states: the member pane's switch-off / activate / mark-as-left actions and the lazy SwitchOffDialog are read by Team and the operator's Companies; owner raised 480 -> 485 for Plan 1, ratchet down after it lands); 479.24 before it; 478.94 (2026-12-05, account recovery: the recovery actions and their two lazy dialogs are read by Team, People and Companies, the email-change pane by People and Approvals, +3.7); 471.24 before it (the dock and section-nav scroll cue is shell code every app loads)
	home: '20 kB', // 19.07
	leads: '10 kB', // 9.54
	orders: '15 kB', // 13.93
	payments: '20 kB', // 19.00 (its cheque and receivable schemas left the shared chunks)
	stock: '10 kB', // 9.52
	dispatch: '10 kB', // 5.36
	purchase: '45 kB', // 41.72 (was 40: its schemas and contract left the shared chunks; Home read them for one summary)
	reports: '10 kB', // 9.04
	team: '10 kB', // 5.89
	// owner 2026-12-10: team import (Plan 2 T12); zod/mini size pass in backlog
	companies: '20 kB', // 15.26 (2026-12-10: the operator's scope team import page); 14.63 (13.81 before its pages read app.ts entries: a page loads less, the app sums more chunks)
	people: '10 kB', // 6.18 (was 5 at 4.13: its own staff queue of email-change requests and the staff gateway calls)
	settings: '25 kB', // 20.98 (was 20: the company profile sections and its own contract left the shared chunks)
	auth: '10 kB', // 7.18 (was 15 at 10.43: the email-link pages are gone, account recovery is admin-managed)
	// the bulk import wizard's own lazy chunks (an area of its own: `plan()`). First real measurement 2026-12-09 (Plan 2
	// Task 11, NODE_ENV=production): 14.42, the wizard itself (its five steps, the past imports table, EditableCell and
	// FileDropZone by file, the draft, dry-run checker, chunk runner and reader client), measured with a probe route that
	// loads `imports/app.ts` lazily as Task 12's pages do. Task 8's 5 kB was a placeholder over the reader client
	// alone (0.41). Task 12 mounts it from the team import pages, with the team kind's own lazy entry: 17.77
	// measured (2026-12-10, NODE_ENV=production)
	// owner 2026-12-10: team import (Plan 2 T12); zod/mini size pass in backlog
	imports: '20 kB'
	// no catalogue entry: the dev-only style catalogue (/styleguide) answers 404 in production (owner, 2026-12-03)
};

const LABELS = {
	shared: 'Shared chunks: shell, design system, contract, libraries',
	auth: 'Sign-in pages',
	imports: 'Bulk import wizard, its own lazy chunks'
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
	// the bulk import is loaded lazily by more than one app (Team, the operator's company scope): its own chunks are one
	// area of their own, `imports`, walked from each lazy entry of the import: the wizard's (under
	// src/lib/features/imports/) and each kind's import page (a feature's `import-app.ts`, which only import routes
	// load). A route's walk stops at them as it does at another route's node
	const IMPORT_ENTRY = /^src\/lib\/features\/(imports\/|[^/]+\/import-app\.ts$)/;
	const isImports = (key) =>
		(manifest[key]?.isDynamicEntry && IMPORT_ENTRY.test(manifest[key].src ?? key)) ?? false;
	const isArea = (key) => isNode(key) || isImports(key);
	const walk = (key, area, seen) => {
		const entry = manifest[key];
		if (!entry || seen.has(key)) return;
		seen.add(key);
		if (entry.file.endsWith('.js')) {
			if (!reachedBy.has(entry.file)) reachedBy.set(entry.file, new Set());
			reachedBy.get(entry.file).add(area);
		}
		for (const next of [...(entry.imports ?? []), ...(entry.dynamicImports ?? [])]) {
			if (!isArea(next)) walk(next, area, seen);
		}
	};
	for (const [key, entry] of Object.entries(manifest)) {
		if (isImports(key)) {
			walk(key, 'imports', new Set());
			continue;
		}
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
/**
 * The import file reader's worker (SheetJS CE, the one maintained reader of legacy .xls): a bundle of its own that Vite
 * builds outside the manifest, so outside `plan()`. Only an import view starts it, and the service worker leaves it out
 * of the install (`isPrecachedBuildPath`). Budgeted once a build holds it, like an area.
 */
const WORKERS = `${BUILT}/_app/immutable/workers`;
const workers = existsSync(WORKERS)
	? readdirSync(WORKERS)
			.filter((f) => f.endsWith('.js'))
			.map((f) => `${WORKERS}/${f}`)
	: [];
const unknown = [...files.keys()].filter((area) => !(area in LIMITS));
if (unknown.length) throw new Error(`no budget for: ${unknown.join(', ')} (add it to LIMITS)`);

export default [
	{
		name: 'Total CSS bundle (gzip)',
		path: `${BUILT}/_app/immutable/**/*.css`,
		// 37.53 measured 2026-12-04, rounded up to the next 5 (was 60, CLAUDE.md's ceiling: the budget ratchets under it)
		limit: '40 KB',
		gzip: true,
		running: false
	},
	...(workers.length
		? [
				{
					name: 'JS: import file reader worker (gzip)',
					path: workers,
					// 121.37 measured 2026-12-09 (Plan 2 Task 8, NODE_ENV=production, xlsx 0.20.3: `read` + `utils.sheet_to_json`
					// from xlsx.mjs) with a probe route reaching the reader, rounded up to the next 5
					limit: '125 kB',
					gzip: true,
					running: false
				}
			]
		: []),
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

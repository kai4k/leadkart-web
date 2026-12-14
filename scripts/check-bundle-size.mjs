#!/usr/bin/env node
/**
 * `npm run size:critical` (after `npm run build`): the ONE hard byte cap of the size policy
 * (docs/performance/size-budget-policy.md). For each key route (scripts/size/key-routes.mjs: the routes Lighthouse CI
 * loads) it sums the gzip size of everything needed to show its first page (scripts/size/areas.mjs `criticalPath`):
 *   - JS: Kit's start entry and the client it loads at once, the app entry, every layout on the route and the page
 *     node, each with its static imports (the list Kit modulepreloads). Lazy chunks are not in it.
 *   - CSS: the render-blocking stylesheets of that chain.
 * The largest route's total is capped. Everything else is reported per PR, not capped (`npm run size:report`).
 * It reads the build in the current directory. kB = 1000 bytes, as the size report and the PR diff.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { measureKeyRoutes } from './size/critical.mjs';
import { KEY_ROUTES } from './size/key-routes.mjs';

const ROOT = process.cwd();
const BUILD_DIR = join(ROOT, 'build/client');
const MANIFEST = join(ROOT, '.svelte-kit/output/client/.vite/manifest.json');
const SERVER_MANIFEST = join(ROOT, '.svelte-kit/output/server/manifest.js');

// owner 2026-12-10: true critical path, capped at today; perf task targets JS <= 170 KB and lowers this cap.
// Measured 2026-12-10 (NODE_ENV=production, Windows; re-measured on the first CI run): /leads/all 406.28 kB JS +
// 35.08 kB CSS = 441.36 kB (/home 432.02, /signin 323.96); after the import wizard merge (shared query states, DataTable): /leads/all 442.62 (/home 433.31, /signin 324.01). Rounded up to the next whole kB.
// Lowered by the first-load task (owner 2026-12-10: "cut waste, drop 170 KB"; the server-rendered first screen, lazy
// shell overlays and toaster, barrel diet), measured NODE_ENV=production on Windows: /leads/all 442.62 -> 407.64,
// /home 433.31 -> 328.55, /signin 324.01 -> 323.25. Rounded up to the next whole kB.
const MAX_CRITICAL_KB = 408;

if (!existsSync(MANIFEST) || !existsSync(SERVER_MANIFEST)) {
	console.error('Manifest not found. Run `npm run build` first.');
	process.exit(1);
}

const { manifest: server } = await import(pathToFileURL(SERVER_MANIFEST).href);
const measured = measureKeyRoutes(
	JSON.parse(readFileSync(MANIFEST, 'utf8')),
	server.routes,
	KEY_ROUTES,
	(file) => gzipSync(readFileSync(join(BUILD_DIR, file))).length
);
/** @param {number} bytes */
const kB = (bytes) => (bytes / 1000).toFixed(2);
const totals = measured.map((r) => r.js + r.css);
const max = Math.max(...totals);
const over = max / 1000 > MAX_CRITICAL_KB;

console.log(
	'\nCritical path of each key route (everything needed to show its first page), gzip kB:'
);
console.log('─'.repeat(60));
measured.forEach((r, i) =>
	console.log(
		`  ${r.path.padEnd(12)} JS ${kB(r.js).padStart(7)} + CSS ${kB(r.css).padStart(6)} = ${kB(totals[i] ?? 0).padStart(7)}`
	)
);
console.log('─'.repeat(60));
console.log(`  Largest: ${kB(max)} kB  (cap: ${MAX_CRITICAL_KB} kB) ${over ? 'OVER' : 'ok'}\n`);

if (over) {
	console.error(
		`The critical path is ${(max / 1000 - MAX_CRITICAL_KB).toFixed(2)} kB over its cap. Defer what the first render ` +
			'does not need (a lazy import, manualChunks in vite.config.ts); the cap moves only by an owner-reviewed edit ' +
			'(docs/performance/size-budget-policy.md).\n'
	);
	process.exit(1);
}

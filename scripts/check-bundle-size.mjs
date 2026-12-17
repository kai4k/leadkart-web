#!/usr/bin/env node
/**
 * `npm run size:critical` (after `npm run build`): the first load of the key routes, REPORT ONLY
 * (docs/performance/size-budget-policy.md; owner 2026-12-17: no byte caps). For each key route (scripts/size/key-routes.mjs: the routes Lighthouse CI
 * loads) it sums the gzip size of everything needed to show its first page (scripts/size/areas.mjs `criticalPath`):
 *   - JS: Kit's start entry and the client it loads at once, the app entry, every layout on the route and the page
 *     node, each with its static imports (the list Kit modulepreloads). Lazy chunks are not in it.
 *   - CSS: the render-blocking stylesheets of that chain.
 * The largest route's total is printed, not capped. Every area is reported per PR (`npm run size:report`).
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
console.log(`  Largest: ${kB(max)} kB\n`);

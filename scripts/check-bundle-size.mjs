#!/usr/bin/env node
/**
 * `npm run size:critical` (after `npm run build`): the ONE hard byte cap of the size policy
 * (docs/performance/size-budget-policy.md). It sums the gzip size of the critical path every page pays before it
 * renders and starts (scripts/size/areas.mjs `criticalPath`):
 *   - JS: the SvelteKit entry (`entry/app`) and the chunks it imports statically. Route nodes, the vendor chunks
 *     vite.config.ts defers and the lazy compounds are dynamic imports, so not in it.
 *   - CSS: the render-blocking stylesheets every page links, the entry chain's and the root layout's.
 * Everything else is reported per PR, not capped (`npm run size:report`, scripts/size-diff.mjs).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { criticalPath } from './size/areas.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BUILD_DIR = join(ROOT, 'build/client');
const MANIFEST = join(ROOT, '.svelte-kit/output/client/.vite/manifest.json');

// owner 2026-12-10: critical path +25% headroom (web.dev ≤ 170 KB); raise only by owner-reviewed edit.
// Measured 2026-12-10 (NODE_ENV=production): 40.88 KB JS + 33.95 KB CSS = 74.83 KB; × 1.25 = 93.54, rounded up.
const MAX_CRITICAL_KB = 94;

if (!existsSync(MANIFEST)) {
	console.error('Manifest not found. Run `npm run build` first.');
	process.exit(1);
}

const path = criticalPath(JSON.parse(readFileSync(MANIFEST, 'utf8')));
const files = [...path.js, ...path.css]
	.map((file) => ({ file, size: gzipSync(readFileSync(join(BUILD_DIR, file))).length }))
	.sort((a, b) => b.size - a.size);
/** @param {number} bytes */
const kb = (bytes) => bytes / 1024;
/** @param {string} ext */
const sum = (ext) =>
	files.filter((f) => f.file.endsWith(ext)).reduce((total, f) => total + f.size, 0);
const totalKb = kb(sum('.js') + sum('.css'));
const over = totalKb > MAX_CRITICAL_KB;

console.log('\nCritical path (entry + static imports, render-blocking CSS), gzip:');
console.log('─'.repeat(60));
for (const f of files) console.log(`  ${kb(f.size).toFixed(1).padStart(6)} KB  ${f.file}`);
console.log('─'.repeat(60));
console.log(
	`  JS ${kb(sum('.js')).toFixed(2)} KB + CSS ${kb(sum('.css')).toFixed(2)} KB = ${totalKb.toFixed(2)} KB` +
		`  (cap: ${MAX_CRITICAL_KB} KB) ${over ? 'OVER' : 'ok'}\n`
);

if (over) {
	console.error(
		`The critical path is ${(totalKb - MAX_CRITICAL_KB).toFixed(2)} KB over its cap. Defer what the first render ` +
			'does not need (a lazy import, manualChunks in vite.config.ts); the cap is raised only by an ' +
			'owner-reviewed edit (docs/performance/size-budget-policy.md).\n'
	);
	process.exit(1);
}

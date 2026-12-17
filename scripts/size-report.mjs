#!/usr/bin/env node
/**
 * `npm run size:report` (after `npm run build`): the gzip size of every area of the build, REPORT ONLY. It writes
 * `size-report.json` (`{ areas: { [key]: { label, gzip } } }`, bytes) and `size-report.md`, and prints the table.
 * CI compares the PR's report with the base branch's (`scripts/size-diff.mjs`); the key routes' first load is printed by
 * `npm run size:critical`. No size is capped. Policy: docs/performance/size-budget-policy.md.
 *
 * Areas (scripts/size/areas.mjs): `shared`, each dock app's own route chunks, the sign-in pages, the bulk import
 * (the wizard, then each kind's page), the import file reader's worker, and the total CSS.
 *
 * It reads the build in the CURRENT directory, so CI can run this (the PR's) script over a base commit's build.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { areaFiles } from './size/areas.mjs';

const ROOT = process.cwd();
const MANIFEST = join(ROOT, '.svelte-kit/output/client/.vite/manifest.json');
const BUILT = join(ROOT, 'build/client');

/** @type {Record<string, string>} */
const LABELS = {
	shared: 'Shared chunks: shell, design system, contract, libraries',
	auth: 'Sign-in pages',
	imports: 'Bulk import wizard (lazy)',
	worker: 'Import file reader worker',
	css: 'Total CSS'
};
/** @param {string} area */
const labelOf = (area) =>
	LABELS[area] ??
	(area.startsWith('imports/')
		? `Bulk import, ${area.slice('imports/'.length)} kind page (lazy)`
		: `${area} app, own route chunks`);

if (!existsSync(MANIFEST)) {
	console.error(`${MANIFEST} not found: run \`npm run build\` first.`);
	process.exit(1);
}

/** @param {string} file */
const gzip = (file) => gzipSync(readFileSync(join(BUILT, file))).length;
/**
 * @param {string} dir
 * @param {string} ext
 */
const filesUnder = (dir, ext) =>
	existsSync(join(BUILT, dir))
		? readdirSync(join(BUILT, dir), { recursive: true })
				.map((f) => `${dir}/${String(f).replaceAll('\\', '/')}`)
				.filter((f) => f.endsWith(ext))
		: [];

const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const files = areaFiles(manifest, (src) => readFileSync(join(ROOT, src), 'utf8'));
// The import file reader's worker (SheetJS CE): a bundle Vite builds outside the manifest. Only an import view starts it.
files.set('worker', filesUnder('_app/immutable/workers', '.js'));
files.set('css', filesUnder('_app/immutable', '.css'));

// shared first, then the apps by name, then the import, the worker and the CSS: a stable order for the diff
/** @param {string} area */
const GROUP = (area) =>
	area === 'shared' ? 0 : area.startsWith('imports') ? 2 : ['worker', 'css'].includes(area) ? 3 : 1;
const order = [...files.keys()].sort((a, b) => GROUP(a) - GROUP(b) || a.localeCompare(b));
/** @type {Record<string, { label: string, gzip: number }>} */
const areas = {};
for (const area of order) {
	const list = files.get(area) ?? [];
	if (list.length === 0) continue;
	areas[area] = { label: labelOf(area), gzip: list.reduce((sum, f) => sum + gzip(f), 0) };
}

const markdown = [
	'| Area | gzip (kB) |',
	'| --- | ---: |',
	...Object.values(areas).map((a) => `| ${a.label} | ${(a.gzip / 1000).toFixed(2)} |`)
].join('\n');
writeFileSync(join(ROOT, 'size-report.json'), `${JSON.stringify({ areas }, null, '\t')}\n`);
writeFileSync(join(ROOT, 'size-report.md'), `${markdown}\n`);
console.log(markdown);

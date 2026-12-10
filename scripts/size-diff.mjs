#!/usr/bin/env node
/**
 * `node scripts/size-diff.mjs <base size-report.json> <PR size-report.json> [--base-ref main] [--out file.md]`
 *
 * Prints the PR's size diff against the base branch as markdown (the sticky PR comment CI posts) and writes it to
 * `--out` when given. Exits 1 only when an area fails (above +10% or +10 kB) and `SIZE_APPROVED=1` is not set (CI sets
 * it from the owner's `size-approved` label); 2 on a bad call. Thresholds: scripts/size/diff.mjs.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { compareReports, renderMarkdown } from './size/diff.mjs';

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: { 'base-ref': { type: 'string', default: 'main' }, out: { type: 'string' } }
});
const [basePath, prPath] = positionals;
if (positionals.length !== 2 || !basePath || !prPath) {
	console.error(
		'usage: size-diff.mjs <base size-report.json> <PR size-report.json> [--base-ref main] [--out file.md]'
	);
	process.exit(2);
}

/** @param {string} path */
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const result = compareReports(read(basePath), read(prPath), {
	approved: process.env.SIZE_APPROVED === '1'
});
const markdown = renderMarkdown(result, values['base-ref']);
if (values.out) writeFileSync(values.out, markdown);
console.log(markdown);
process.exit(result.failed ? 1 : 0);

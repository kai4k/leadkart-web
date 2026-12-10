#!/usr/bin/env node
/**
 * `node scripts/size-diff.mjs <base size-report.json> <PR size-report.json> [--base-ref main] [--out file.md]`
 *
 * Prints the PR's size diff against the base branch as markdown (the sticky PR comment CI posts) and writes it to
 * `--out` when given. Exits 1 only when an area fails (above +10% or +10 kB) and `SIZE_APPROVED=1` is not set (CI sets
 * it from the owner's `size-approved` label); 2 when it cannot run (a bad call, an unreadable report). Thresholds:
 * scripts/size/diff.mjs.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { compareReports, renderMarkdown } from './size/diff.mjs';

const USAGE =
	'usage: size-diff.mjs <base size-report.json> <PR size-report.json> [--base-ref main] [--out file.md]';

/** @param {string} path */
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** Exit 1 means only "an area failed"; anything that keeps the diff from running exits 2. */
function main() {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: { 'base-ref': { type: 'string', default: 'main' }, out: { type: 'string' } }
	});
	const [basePath, prPath] = positionals;
	if (positionals.length !== 2 || !basePath || !prPath) throw new Error(USAGE);
	let result;
	try {
		result = compareReports(read(basePath), read(prPath), {
			approved: process.env.SIZE_APPROVED === '1'
		});
	} catch (error) {
		throw new Error(
			`cannot compare the reports: ${error instanceof Error ? error.message : error}`,
			{ cause: error }
		);
	}
	const markdown = renderMarkdown(result, values['base-ref']);
	if (values.out) writeFileSync(values.out, markdown);
	console.log(markdown);
	return result.failed ? 1 : 0;
}

try {
	process.exitCode = main();
} catch (error) {
	console.error(`size-diff: ${error instanceof Error ? error.message : error}`);
	process.exitCode = 2;
}

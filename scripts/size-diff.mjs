#!/usr/bin/env node
/**
 * `node scripts/size-diff.mjs <base size-report.json> <PR size-report.json> [--base-ref main] [--out file.md]`
 *
 * Prints the PR's size diff against the base branch as markdown (the sticky PR comment CI posts) and writes it to
 * `--out` when given. Report only (owner 2026-12-17): exits 0 whatever the growth; 2 when it cannot run (a bad call, an
 * unreadable report). Markers: scripts/size/diff.mjs.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { compareReports, renderMarkdown } from './size/diff.mjs';

const USAGE =
	'usage: size-diff.mjs <base size-report.json> <PR size-report.json> [--base-ref main] [--out file.md]';

/** @param {string} path */
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** Exit 0 is any diff, however large; anything that keeps the diff from running exits 2. */
function main() {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: { 'base-ref': { type: 'string', default: 'main' }, out: { type: 'string' } }
	});
	const [basePath, prPath] = positionals;
	if (positionals.length !== 2 || !basePath || !prPath) throw new Error(USAGE);
	let result;
	try {
		result = compareReports(read(basePath), read(prPath));
	} catch (error) {
		throw new Error(
			`cannot compare the reports: ${error instanceof Error ? error.message : error}`,
			{ cause: error }
		);
	}
	const markdown = renderMarkdown(result, values['base-ref']);
	if (values.out) writeFileSync(values.out, markdown);
	console.log(markdown);
	return 0;
}

try {
	process.exitCode = main();
} catch (error) {
	console.error(`size-diff: ${error instanceof Error ? error.message : error}`);
	process.exitCode = 2;
}

/**
 * What the source-rule gates share (the rules oxlint cannot run): one parse for .svelte and TS files, a tree walk,
 * the `lint-allow <rule> -- <reason>` comment (on the line above, or on the line itself) and the CLI report.
 */
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'svelte/compiler';
import { parseSync } from 'vite';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));

export function parseSource(source, filename) {
	if (filename.endsWith('.svelte')) return parse(source, { modern: true, filename });
	const result = parseSync(filename, source);
	if (result.errors.length) throw new Error(`${filename}: ${result.errors[0].message}`);
	return result.program;
}

/** Calls `visit(node, parent)` for every node of the tree. */
export function walk(node, visit, parent = null) {
	if (Array.isArray(node)) {
		for (const child of node) walk(child, visit, parent);
		return;
	}
	if (!node || typeof node !== 'object') return;
	const isNode = typeof node.type === 'string';
	if (isNode) visit(node, parent);
	for (const [key, child] of Object.entries(node)) {
		if (key !== 'parent' && child && typeof child === 'object')
			walk(child, visit, isNode ? node : parent);
	}
}

const lineOf = (source, offset) => source.slice(0, offset).split('\n').length;

const ALLOW = /lint-allow ([\w-]+) -- \S/g;

/** `hits` are `{ rule, start }`. Returns `{ rule, line }` less the allowed ones, plus every allow that allowed nothing. */
export function report(source, hits, rules) {
	const allows = [...source.matchAll(ALLOW)]
		.filter((m) => rules.includes(m[1]))
		.map((m) => ({ rule: m[1], line: lineOf(source, m.index), used: false }));
	const out = [];
	for (const { rule, start } of hits) {
		const line = lineOf(source, start);
		const allow = allows.find((a) => a.rule === rule && (a.line === line || a.line === line - 1));
		if (allow) allow.used = true;
		else out.push({ rule, line });
	}
	for (const a of allows) if (!a.used) out.push({ rule: 'unused-lint-allow', line: a.line });
	return out;
}

/** Runs `violations(source, path)` over the files of `pattern` under src/ and exits 0 or 1. */
export function runGate(gate, pattern, violations, fix) {
	const files = globSync(pattern, { cwd: ROOT })
		.map((f) => f.replaceAll('\\', '/'))
		.filter((f) => !f.startsWith('src/lib/api/generated/') && !/\.stories\.(ts|svelte)$/.test(f));
	const found = files.flatMap((rel) =>
		violations(readFileSync(join(ROOT, rel), 'utf8'), rel).map((v) => `${rel}:${v.line} ${v.rule}`)
	);
	if (found.length === 0) {
		console.log(`✓ ${gate}: ${files.length} file(s), clean.`);
		process.exit(0);
	}
	console.error(`✗ ${gate}: ${found.length} violation(s):\n`);
	for (const v of found) console.error(`  ${v}`);
	console.error(`\nFix: ${fix}`);
	process.exit(1);
}

#!/usr/bin/env node
/**
 * No hardcoded px gate (owner rule, 2026-12-10: "No hardcoded px size should be there").
 *
 * Sizes, gaps and type come from tokens (`--space-*`, `--space-fit-*`, `--size-fit-*`, `--text-*`, the container
 * steps `--container-*`) or relative units (rem, %, fr, viewport units within a clamp()). A 1 px hairline is
 * `var(--border-thin)` (or a `border` utility). Stylelint's `unit-disallowed-list` reads CSS declarations; this gate
 * reads everything else a px literal can hide in:
 *
 *   - Tailwind arbitrary values and container steps in markup and class strings (`h-[123px]`, `@min-[760px]/x:`)
 *   - inline `style` attributes and `style:` directives
 *   - `.ts` style strings
 *   - `@container` / `@media` conditions in CSS and `<style>` blocks (Stylelint does not read their px)
 *
 * Scanned: `src/lib/**` and `src/routes/**` (`.svelte`, `.ts`, `.css`; tests excluded), `src/app.css` and
 * `src/styles/**` except the token sources (`tokens.css`, `theme/materials.css`, `theme/materials-fallbacks.css`),
 * whose job is to hold the literals. Comments are not read. There is no allowlist: a length that must stay a fixed
 * px becomes a token. A measured px written at runtime (`${height}px` from a measurement) is not a literal and is not
 * matched.
 *
 * Exit code: 0 on clean, 1 on any px literal.
 */
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

export const SCAN_GLOBS = [
	'src/lib/**/*.{svelte,ts,css}',
	'src/routes/**/*.{svelte,ts,css}',
	'src/app.css',
	'src/styles/**/*.css'
];

/** The token sources: they define the product's px lengths (hairlines, shadow offsets, blur radii). */
export const TOKEN_SOURCES = [
	'src/styles/tokens.css',
	'src/styles/theme/materials.css',
	'src/styles/theme/materials-fallbacks.css'
];

const SKIP = [/\.(test|spec)\.ts$/, /^src\/lib\/api\/generated\//, /\.d\.ts$/];

/** A px literal: a number then `px`, not part of a longer word (`px-2`, `h-px` and `${n}px` never match). */
const PX = /(?<![A-Za-z0-9.$}])-?(?:\d+(?:\.\d+)?|\.\d+)px(?![A-Za-z0-9])/g;

/** The text with its comments blanked (newlines kept, so line numbers hold). */
export function withoutComments(src) {
	const blank = (m) => m.replace(/[^\n]/g, ' ');
	return (
		src
			.replace(/<!--[\s\S]*?-->/g, blank)
			.replace(/\/\*[\s\S]*?\*\//g, blank)
			// a line comment: `//` at a line's start or after whitespace (never the `//` of a URL, which follows `:`)
			.replace(/(^|[\s;{}(),])\/\/[^\n]*/gm, (m, lead) => lead + blank(m.slice(lead.length)))
	);
}

/** @returns {Array<{ line: number, literal: string }>} */
export function findPx(rel, src) {
	const norm = rel.replaceAll('\\', '/');
	if (TOKEN_SOURCES.includes(norm) || SKIP.some((re) => re.test(norm))) return [];
	const text = withoutComments(src);
	const found = [];
	for (const m of text.matchAll(PX))
		found.push({ line: text.slice(0, m.index).split('\n').length, literal: m[0] });
	return found;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	const paths = [
		...new Set(
			SCAN_GLOBS.flatMap((g) => globSync(g, { cwd: ROOT })).map((p) => p.replaceAll('\\', '/'))
		)
	].sort();
	const violations = [];
	for (const p of paths)
		for (const hit of findPx(p, readFileSync(join(ROOT, p), 'utf8')))
			violations.push(`${p}:${hit.line}  ${hit.literal}`);
	if (violations.length === 0) {
		console.log(
			`✓ check-no-px: ${paths.length} file(s), no hardcoded px outside the ${TOKEN_SOURCES.length} token source(s).`
		);
		process.exit(0);
	}
	console.error(`✗ check-no-px: ${violations.length} hardcoded px literal(s):\n`);
	for (const v of violations) console.error(`  ${v}`);
	console.error(
		'\nFix: read a token (--space-*, --space-fit-*, --size-fit-*, --text-*, --container-*, --border-thin) or a relative unit (rem, %, fr, a viewport unit in a clamp()). A length that must stay fixed becomes a token in src/styles/tokens.css.'
	);
	process.exit(1);
}

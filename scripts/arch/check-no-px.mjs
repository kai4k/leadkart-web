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
 *   - px built in code from a literal number: `{320}px`, `\`${320}px\``, `12 + 'px'` (any case: `12PX`)
 *   - an icon sized by a number (`<Check size={16} />`): an icon takes a class or the `Icon` size token
 *
 * Scanned: `src/app.html`, `src/*.{ts,js}` (the hooks), `src/lib/**` and `src/routes/**` (`.svelte`, `.ts`, `.js`,
 * `.css`; tests excluded), `src/app.css` and `src/styles/**`. In the token sources (`tokens.css`,
 * `theme/materials.css`, `theme/materials-fallbacks.css`) only their custom-property declarations (`--*: …`) may
 * hold a px: that is their job; a selector rule there is read like any other. Comments are not read (a `//` or `/*`
 * inside a string is not a comment). There is no allowlist: a length that must stay a fixed px becomes a token. A
 * measured px written at runtime (`${height}px`, `width + 'px'` from a measurement) is not a literal and is not
 * matched.
 *
 * Exit code: 0 on clean, 1 on any px literal.
 */
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

export const SCAN_GLOBS = [
	'src/app.html',
	'src/*.{ts,js}',
	'src/lib/**/*.{svelte,ts,js,css}',
	'src/routes/**/*.{svelte,ts,js,css}',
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

const NUM = String.raw`-?(?:\d+(?:\.\d+)?|\.\d+)`;
/** A px literal: a number then `px`, not part of a longer word (`px-2`, `h-px` and `${n}px` never match). */
const PX = new RegExp(`(?<![A-Za-z0-9.$}])${NUM}px(?![A-Za-z0-9])`, 'gi');
/** A literal number interpolated before `px`: `{320}px` (Svelte), `${320}px` (a template). */
const BUILT = new RegExp(`\\$?\\{\\s*${NUM}\\s*\\}px(?![A-Za-z0-9])`, 'gi');
/** A literal number added to a `'px'` string. */
const SUM = new RegExp(`(?<![A-Za-z0-9.$_])${NUM}\\s*\\+\\s*(['"\`])px\\1`, 'gi');
/**
 * A component (a capitalised tag) given a numeric `size`: an icon is sized by a class or the `Icon` size token. The tag's
 * `{…}` expressions and quoted values are stepped over whole, so a `>` inside one (`onclick={() => x}`) does not end it.
 */
const NUMERIC_SIZE =
	/<[A-Z][\w.]*\b(?:\{[^}]*\}|"[^"]*"|'[^']*'|[^>{"'])*?\b(size=(?:\{\s*[\d.]+\s*\}|"[\d.]+"|'[\d.]+'))/dg;

const blank = (m) => m.replace(/[^\n]/g, ' ');

/**
 * The text with its comments blanked (newlines kept, so line numbers hold). Strings are read as strings: a `//` or
 * `/*` inside quotes is not a comment. A `'` or `"` string ends at its line (markup text may hold a lone
 * apostrophe), a template at its backtick. A `//` after `:` is a URL's (`url(https://…)`), not a comment.
 */
export function withoutComments(src) {
	const text = src.replace(/<!--[\s\S]*?-->/g, blank);
	let out = '';
	let i = 0;
	while (i < text.length) {
		const c = text[i];
		const next = text[i + 1];
		let end = i + 1;
		if (c === '"' || c === "'" || c === '`') {
			while (end < text.length && text[end] !== c && (c === '`' || text[end] !== '\n'))
				end += text[end] === '\\' ? 2 : 1;
			out += text.slice(i, end + 1);
			i = end + 1;
			continue;
		}
		if (c === '/' && next === '*') {
			const close = text.indexOf('*/', i + 2);
			end = close < 0 ? text.length : close + 2;
			out += blank(text.slice(i, end));
		} else if (c === '/' && next === '/' && text[i - 1] !== ':') {
			const eol = text.indexOf('\n', i);
			end = eol < 0 ? text.length : eol;
			out += blank(text.slice(i, end));
		} else out += c;
		i = end;
	}
	return out;
}

/** A token source with its custom-property values blanked: the one place a px may stand. */
const withoutCustomProperties = (text) =>
	text.replace(
		/(^|[;{\s])(--[\w-]+\s*:)([^;}]*)/g,
		(m, lead, name, value) => lead + name + blank(value)
	);

/** @returns {Array<{ line: number, literal: string }>} */
export function findPx(rel, src) {
	const norm = rel.replaceAll('\\', '/');
	if (SKIP.some((re) => re.test(norm))) return [];
	let text = withoutComments(src);
	if (TOKEN_SOURCES.includes(norm)) text = withoutCustomProperties(text);
	const hits = [];
	for (const re of [PX, BUILT, SUM]) for (const m of text.matchAll(re)) hits.push([m.index, m[0]]);
	for (const m of text.matchAll(NUMERIC_SIZE)) hits.push([m.indices[1][0], m[1]]);
	return hits
		.sort((a, b) => a[0] - b[0])
		.map(([at, literal]) => ({ line: text.slice(0, at).split('\n').length, literal }));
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

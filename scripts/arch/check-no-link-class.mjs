#!/usr/bin/env node
/**
 * No-`.link`-class gate. There is no `.link` rule in any stylesheet: `class="link"` renders an unstyled anchor.
 * A link in text is the shared link Button (`<Button variant="link" href={...}>`), which carries the look, the focus
 * ring and the target size.
 *
 * Scans every .svelte file under src/ for a `class` attribute (static, or an expression such as `class={cn('link')}` or `class="x {on ? 'link' : ''}"`) with the word `link` in it, and for `class:link` (`skip-link` and
 * `linked-row` are other names and pass). Exit code: 0 on clean, 1 on any violation.
 */
import { readFileSync, globSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

const LINK = /(?<![\w.-])link(?![\w-])/;

/** Where the value of an attribute that starts at `i` ends: past its quotes, or its balanced `{…}` (strings inside count). */
function valueEnd(src, i) {
	const open = src[i];
	if (open === '"' || open === "'") {
		// a quoted value may hold `{… 'x' …}` expressions with quotes of their own
		let depth = 0;
		for (let j = i + 1; j < src.length; j++) {
			const c = src[j];
			if (c === '{') depth++;
			else if (c === '}') depth = Math.max(0, depth - 1);
			else if (c === open && depth === 0) return j + 1;
		}
		return src.length;
	}
	if (open === '{') {
		let depth = 0;
		for (let j = i; j < src.length; j++) {
			if (src[j] === '{') depth++;
			else if (src[j] === '}' && --depth === 0) return j + 1;
		}
	}
	return i;
}

/** The class attributes of `src` that name `link` (a static class, an expression of it, or `class:link`), with their line. */
export function linkClassUses(src) {
	const uses = [];
	const at = (index) => uses.push({ line: src.slice(0, index).split('\n').length });
	for (const m of src.matchAll(/\bclass:link(?![\w-])/g)) at(m.index);
	for (const m of src.matchAll(/\bclass\s*=\s*/g)) {
		const start = m.index + m[0].length;
		const value = src.slice(start, valueEnd(src, start));
		if (LINK.test(value)) at(m.index);
	}
	return uses;
}

function main() {
	const files = globSync('src/**/*.svelte', { cwd: ROOT });
	const violations = [];
	for (const rel of files) {
		for (const u of linkClassUses(readFileSync(join(ROOT, rel), 'utf8'))) {
			violations.push(`${rel.replaceAll('\\', '/')}:${u.line}`);
		}
	}
	if (violations.length === 0) {
		console.log(`✓ check-no-link-class: ${files.length} .svelte file(s), no class="link".`);
		process.exit(0);
	}
	console.error(
		`✗ check-no-link-class: ${violations.length} use(s) of the undefined .link class:\n`
	);
	for (const v of violations) console.error(`  ${v}`);
	console.error('\nFix: `<Button variant="link" href={...}>` (the shared link Button).');
	process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();

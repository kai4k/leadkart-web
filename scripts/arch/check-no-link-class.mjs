#!/usr/bin/env node
/**
 * No-`.link`-class gate. There is no `.link` rule in any stylesheet: `class="link"` renders an unstyled anchor.
 * A link in text is the shared link Button (`<Button variant="link" href={...}>`), which carries the look, the focus
 * ring and the target size.
 *
 * Scans every .svelte file under src/ for a static `class` attribute with the word `link` in it (`skip-link` and
 * `linked-row` are other names and pass). Exit code: 0 on clean, 1 on any violation.
 */
import { readFileSync, globSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** The static class attributes of `src` that name `link`, with their line. */
export function linkClassUses(src) {
	const uses = [];
	for (const m of src.matchAll(/\bclass\s*=\s*(["'])([^"']*)\1/g)) {
		if (!/(?<![\w-])link(?![\w-])/.test(m[2])) continue;
		uses.push({ line: src.slice(0, m.index).split('\n').length });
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

#!/usr/bin/env node
/**
 * Banned-packages gate (Phase 2 spec, plan Task 7).
 *
 * One library per concern (CLAUDE.md). These were replaced and must not come back:
 *   - `vaul-svelte`   → `ui/sheet` (the Drawer is a shim over it)
 *   - `lucide-svelte` → `@lucide/svelte`, only through the `#lib/icons` registry
 *   - `mode-watcher`  → the preferences store (`<html data-mode>`)
 *   - `tailwind-variants` → `class-variance-authority` (CLAUDE.md: cva is the one variants library)
 * It is a violation to import any of them under `src/`, `tests/` or `scripts/`, or to list one in
 * `package.json` (dependencies, devDependencies, peerDependencies, optionalDependencies).
 * The axe scanner has a single owner, `tests/e2e/helpers/axe.ts`, which holds the rule set and the blocking impacts:
 * no other file names `axe-core` or `@axe-core/*` in a string (import, require, resolve) or the path of the script a
 * page could be injected with.
 *
 * Exit code: 0 on clean, 1 on any import or dependency entry.
 */
import { readFileSync, globSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importSpecifiers, isPackage, stringLiterals } from './lib/import-specifiers.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
export const BANNED = ['vaul-svelte', 'lucide-svelte', 'mode-watcher', 'tailwind-variants'];
const AXE_OWNER = 'tests/e2e/helpers/axe.ts';
const AXE =
	/^(?:(?:.*node_modules\/)?(?:@axe-core\/[\w-]+|axe-core)(?:\/.*)?|.*\baxe(?:\.min)?\.js)$/;
const DEP_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];

/**
 * @param {string} src
 * @param {string} [rel] the file's repo-relative path, with forward slashes
 * @returns {Array<{ line: number, specifier: string }>}
 */
export function findImportViolations(src, rel) {
	const found = importSpecifiers(src, rel)
		.filter((i) => BANNED.some((b) => isPackage(i.specifier, b)))
		.map(({ line, specifier }) => ({ line, specifier }));
	if (rel === AXE_OWNER) return found;
	for (const { line, value } of stringLiterals(src, rel))
		if (AXE.test(value)) found.push({ line, specifier: value });
	return found;
}

/** @returns {string[]} the banned names listed in a package.json text. */
export function findManifestViolations(packageJson) {
	const pkg = JSON.parse(packageJson);
	return DEP_FIELDS.flatMap((field) =>
		BANNED.filter((b) => Object.hasOwn(pkg[field] ?? {}, b)).map((b) => `${field}.${b}`)
	);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	const files = globSync('{src,tests,scripts}/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,svelte}', {
		cwd: ROOT,
		exclude: ['**/node_modules/**']
	});
	const violations = [];
	for (const file of files) {
		const rel = file.replaceAll('\\', '/');
		for (const v of findImportViolations(readFileSync(join(ROOT, rel), 'utf8'), rel))
			violations.push(`${rel}:${v.line}  imports '${v.specifier}'`);
	}
	for (const entry of findManifestViolations(readFileSync(join(ROOT, 'package.json'), 'utf8')))
		violations.push(`package.json  ${entry}`);

	if (violations.length === 0) {
		console.log(
			`✓ check-banned-packages: ${files.length} file(s) and package.json, none of ${BANNED.join(', ')}.`
		);
		process.exit(0);
	}
	console.error(`✗ check-banned-packages: ${violations.length} use(s) of a banned package:\n`);
	for (const v of violations) console.error(`  ${v}`);
	process.exit(1);
}

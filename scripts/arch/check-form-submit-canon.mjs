#!/usr/bin/env node
/**
 * Form-submit canon gate (Layer D of Session 0 — UI canon rebuild).
 *
 * Every `<Button type="submit">` (or `<button type="submit">`) inside a
 * `<form>` MUST be a descendant of an element with `class="form-footer"`
 * (or that includes `form-footer` in its class list).
 *
 * Why this exists:
 *   - The `<form class="stack">` (flex-column with `align-items: stretch`)
 *     causes any direct-child Button to stretch full-width — breaks the
 *     canonical "submit button right-aligned on desktop, full-width on
 *     mobile" pattern that every other form ships with.
 *   - Real bug: ChangeEmailForm's submit button stretched full-width
 *     while ChangePasswordForm's didn't, because the former wasn't
 *     wrapped. ESLint can't catch this; arch gates can.
 *
 * The canonical wrapper is `.form-footer` (defined in src/styles/layout.css).
 * Pre-existing forms using the inline `flex flex-col gap-2 sm:flex-row
 * sm:justify-end` recipe are ALSO accepted during the migration window —
 * the gate matches either form. Once Session 3 (Forms canon) ships,
 * `.form-footer` becomes the only accepted form.
 *
 * Exit code: 0 on clean, 1 on any submit button without a canonical wrapper.
 */
import { readFileSync, globSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'svelte/compiler';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

// Canonical submit-button containers — four accepted patterns:
//
//   1. `.form-footer`            — preferred (src/styles/layout.css class)
//   2. `sm:justify-end`           — legacy inline Tailwind pattern (kept
//                                   during Session 0→3 migration window)
//   3. `<Button fullWidth>`       — AuthCard pattern (signin/forgot/reset).
//                                   Single-action surfaces intentionally
//                                   render a full-width button — that IS
//                                   the canon for narrow card forms.
//   4. `<ActionFooter>`           — the canon component (renders `.form-footer`).
//      `<Drawer.Footer>` / `<Dialog.Footer>` — primitive slots already
//                                   bake in `justify-end` + border-top.
//                                   Buttons inside these slots are
//                                   correctly right-aligned without an
//                                   extra wrapper.
//
// In Session 3 (Forms canon), patterns 2 + 3 may tighten to require an
// explicit `<FormFooter>` primitive call. Today, the four-pattern
// allowance reflects the in-flight migration.
const CLASS_WRAPPERS = ['form-footer', 'sm:justify-end'];
const SLOT_WRAPPERS = [
	'<ActionFooter',
	'<Drawer.Footer',
	'<Dialog.Footer',
	'<DrawerFooter',
	'<DialogFooter'
];

// Submit-button patterns. Match Svelte template `<Button>` (primitive)
// AND raw HTML `<button>`. Heuristic: looking for `type="submit"` near
// the element opening; capture the entire opening tag so the gate can
// inspect attributes like `fullWidth`.
const SUBMIT_PATTERNS = [
	/<Button[^>]*\stype=["']submit["'][^>]*>/,
	/<button[^>]*\stype=["']submit["'][^>]*>/
];

function findSubmitButtons(src) {
	const hits = [];
	for (const re of SUBMIT_PATTERNS) {
		const global = new RegExp(re.source, 'g');
		for (const m of src.matchAll(global)) {
			const lineNo = src.slice(0, m.index).split('\n').length;
			hits.push({ line: lineNo, index: m.index, tag: m[0] });
		}
	}
	return hits;
}

function hasFullWidthAttr(tag) {
	// Matches the prop forms Svelte 5 accepts:
	//   fullWidth         (shorthand boolean true)
	//   fullWidth={true}
	//   fullWidth="true"
	// and, since the Button's `fullWidth` prop became a class (Task 5), `class="… w-full …"`.
	return (
		/\sfullWidth(?:\s|=|>|\/)/.test(tag) || /\sclass=(?:"[^"]*|'[^']*|\{[^}]*)\bw-full\b/.test(tag)
	);
}

const SLOT_NAMES = SLOT_WRAPPERS.map((s) => s.slice(1));

/** Every submit button element of the parsed template, with the elements that enclose it (outermost first). */
function submitElements(ast) {
	const found = [];
	const visit = (node, ancestors) => {
		if (Array.isArray(node)) {
			for (const n of node) visit(n, ancestors);
			return;
		}
		if (!node || typeof node !== 'object') return;
		const isElement = node.type === 'RegularElement' || node.type === 'Component';
		if (
			isElement &&
			(node.name === 'button' || node.name === 'Button') &&
			node.attributes?.some(
				(a) =>
					a.type === 'Attribute' &&
					a.name === 'type' &&
					Array.isArray(a.value) &&
					a.value.length === 1 &&
					a.value[0].type === 'Text' &&
					a.value[0].data === 'submit'
			)
		) {
			found.push({ node, ancestors });
		}
		const next = isElement || node.type === 'SvelteElement' ? [...ancestors, node] : ancestors;
		for (const [key, value] of Object.entries(node)) {
			if (key === 'metadata' || key === 'loc' || key === 'name_loc') continue;
			if (value && typeof value === 'object') visit(value, next);
		}
	};
	visit(ast.fragment, []);
	return found;
}

/**
 * A submit button is canonical when it is full width itself, or one of the elements that ENCLOSE it, inside its
 * form, is an `ActionFooter` / `Dialog.Footer` slot or carries `form-footer` / `sm:justify-end` in its class. Read
 * from the parsed template, so a footer that has already been closed before the button does not count (a text
 * search backwards from the button cannot tell an open wrapper from a closed one).
 */
function isCanonical(src, { node, ancestors }) {
	if (hasFullWidthAttr(`${src.slice(node.start, node.end).split('>')[0]  }>`)) return true;
	let upTo = ancestors.findLastIndex((a) => a.type === 'RegularElement' && a.name === 'form');
	if (upTo < 0) upTo = -1;
	return ancestors.slice(upTo + 1).some((a) => {
		if (a.type === 'Component' && SLOT_NAMES.includes(a.name)) return true;
		return (a.attributes ?? []).some(
			(attr) =>
				attr.type === 'Attribute' &&
				attr.name === 'class' &&
				CLASS_WRAPPERS.some((c) => src.slice(attr.start, attr.end).includes(c))
		);
	});
}

/** The submit buttons of one file's source that have no canonical wrapper: `{ line }` each (exported for the gate's own test). */
export function violationsIn(src) {
	if (!src.includes('<form')) return [];
	const ast = parse(src, { modern: true });
	return submitElements(ast)
		.filter((submit) => !isCanonical(src, submit))
		.map(({ node }) => ({ line: src.slice(0, node.start).split('\n').length }));
}

function main() {
	// Only scan files that contain a <form. Saves time over scanning all
	// .svelte files.
	const files = globSync('src/**/*.svelte', { cwd: ROOT });

	const violations = [];
	let formsScanned = 0;

	for (const rel of files) {
		const abs = join(ROOT, rel);
		const src = readFileSync(abs, 'utf8');
		if (!src.includes('<form')) continue;
		if (findSubmitButtons(src).length === 0) continue;
		formsScanned += 1;
		for (const v of violationsIn(src))
			violations.push({ file: rel.replaceAll('\\', '/'), line: v.line });
	}
	report(violations, formsScanned);
}

function report(violations, formsScanned) {
	if (violations.length === 0) {
		console.log(
			`✓ check-form-submit-canon: ${formsScanned} form(s) scanned, all submit buttons wrapped in .form-footer or sm:justify-end.`
		);
		process.exit(0);
	}

	console.error(
		`✗ check-form-submit-canon: ${violations.length} submit button(s) without canonical wrapper:\n`
	);
	for (const v of violations) console.error(`  ${v.file}:${v.line}`);
	console.error(
		'\nFix: wrap the submit button in `<ActionFooter>…</ActionFooter>` (or `<div class="form-footer">`). The class is defined in src/styles/layout.css and provides the canon footer layout (mobile-stacked → desktop right-aligned). The transitional pattern `class="flex flex-col gap-2 sm:flex-row sm:justify-end"` is also accepted during Session 0→3 migration window.'
	);
	process.exit(1);
}

// run as the arch gate (`node scripts/arch/check-form-submit-canon.mjs`), not when a test imports it
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();

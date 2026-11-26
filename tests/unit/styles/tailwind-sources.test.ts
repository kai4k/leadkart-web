import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Tailwind reads class names out of the files it scans, and a utility-shaped word in any of them (a spec naming
 * `material-surface-tokens` to prove it is private, CLAUDE.md naming dozens of utilities) is emitted into the shipped
 * stylesheet. The product's classes are written in `src/` only, so `src/` is the one place scanned: an allowlist,
 * not a denylist that must grow with every new folder of prose.
 */
const css = readFileSync('src/app.css', 'utf8');
const importLine = css.split('\n').find((line) => line.startsWith("@import 'tailwindcss'")) ?? '';

describe('the stylesheet the shipped CSS is built from', () => {
	it('scans src/ and nothing else: the import names its source', () => {
		// `source('.')` is relative to this file (src/app.css), so it is src/
		expect(importLine).toBe("@import 'tailwindcss' source('.');");
	});

	it('has no @source not: no folder is excluded by name', () => {
		expect(css).not.toMatch(/^@source\s+not\b/m);
	});

	it('adds no further @source: nothing outside src/ is scanned', () => {
		expect(css).not.toMatch(/^@source\s+(?!not)/m);
	});
});

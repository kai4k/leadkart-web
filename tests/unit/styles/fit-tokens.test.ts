/**
 * The auth frame's fit tokens (AF): block-size clamps on the SMALL viewport unit, so a phone's collapsing URL bar
 * does not re-lay-out the page while it scrolls (on a desktop svh is dvh, so the fit promise is unchanged), and no
 * magic ratio at a call site: the wordmark size is a token derived from the mark.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const tokens = readFileSync('src/styles/tokens.css', 'utf8');
const fitDeclarations = tokens
	.split('\n')
	.filter((l) => /^\s*--(space|size|text)-fit-[\w-]+:/.test(l));

describe('fit tokens', () => {
	it('exist, and every one that follows the block size uses svh', () => {
		expect(fitDeclarations.length).toBeGreaterThanOrEqual(7);
		for (const l of fitDeclarations) expect(l, l.trim()).not.toMatch(/\bdvh\b/);
		expect(fitDeclarations.filter((l) => /svh/.test(l)).length).toBeGreaterThanOrEqual(7);
	});

	it('the wordmark size is a token derived from the mark, not a ratio at the call site', () => {
		expect(tokens).toMatch(/--size-fit-wordmark:\s*calc\(var\(--size-fit-mark\)\s*\*\s*0\.4\)/);
		const panel = readFileSync('src/lib/layouts/AuthBrandPanel.svelte', 'utf8');
		expect(panel).toContain('h-(--size-fit-wordmark)');
		expect(panel).not.toMatch(/calc\(var\(--size-fit-mark\)\s*\*/);
	});
});

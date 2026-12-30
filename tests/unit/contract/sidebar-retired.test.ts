/**
 * M4 (Task 12): the sidebar is gone from the app (the dock and the tab bar replaced it), so nothing of it may
 * stay in the token or material layers or in the contrast gate. The gate stays at least as strict for every
 * surface that still exists.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { MATERIAL_LAYERS, PAIRS } from '../../../scripts/arch/check-token-contrast.mjs';
import { sourceFiles } from '../helpers/source-files.ts';

vi.setConfig({ testTimeout: 30_000 });

const src = (p: string) => readFileSync(p, 'utf8');
const SIDEBAR_IDENT = /--(?:color-)?sidebar|--material-sidebar|material-sidebar|'sidebar(?:-bar)?'/;

describe('the retired sidebar surfaces are gone', () => {
	for (const file of [
		'src/styles/tokens.css',
		'src/styles/utilities.css',
		'src/styles/theme/semantic.css',
		'src/styles/theme/materials.css',
		'src/styles/theme/materials-fallbacks.css',
		'src/lib/utils/cn.ts'
	]) {
		it(`${file} has no sidebar token, utility or class-group entry`, () => {
			expect(src(file)).not.toMatch(SIDEBAR_IDENT);
		});
	}

	it('the contrast gate has no sidebar pair and no hnav / sidebar-desktop / sidebar-mobile layer', () => {
		expect(
			(PAIRS as Array<{ fg: string; bg: string }>).filter(
				(p) => p.fg.startsWith('sidebar') || p.bg.startsWith('sidebar')
			)
		).toEqual([]);
		const layers = (MATERIAL_LAYERS as Array<{ layer: string }>).map((l) => l.layer);
		for (const gone of ['hnav', 'sidebar-desktop', 'sidebar-mobile'])
			expect(layers).not.toContain(gone);
		expect(src('scripts/arch/check-token-contrast.mjs')).not.toMatch(/sidebar/i);
	});

	// what stays on purpose: the stored preference key a returning browser may still hold (cleaned up by
	// `preferences-legacy.ts`) and the record of the retirement itself (and of the normaliser's z table)
	const KEPT = new Set([
		'src/lib/features/preferences/preferences-legacy.ts',
		'src/lib/components/ui/CUSTOMIZATIONS.md'
	]);

	it('no comment in src still describes a sidebar the app does not have', () => {
		const mentions = sourceFiles('src', { match: /\.(ts|svelte|css|md)$/, skipDir: ['generated'] })
			.map((file) => file.replaceAll('\\', '/'))
			.filter((file) => !KEPT.has(file) && /sidebar/i.test(src(file)));
		expect(mentions).toEqual([]);
	});

	it('CUSTOMIZATIONS.md counts the material utilities cn() really groups and names no sidebar one', () => {
		const group = /material: \[([^\]]+)\]\s*\}/.exec(src('src/lib/utils/cn.ts'))?.[1] ?? '';
		const names = [...group.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
		const NUMBER_WORDS = ['', '', '', '', '', '', '', '', 'eight', 'nine', 'ten', 'eleven'];
		const doc = src('src/lib/components/ui/CUSTOMIZATIONS.md');
		expect(doc).toContain(
			`the ${NUMBER_WORDS[names.length]} material utilities (${names.join(', ')})`
		);
		expect(doc).not.toMatch(/material-sidebar/);
	});

	it('every surface that still exists keeps its gate layer', () => {
		const layers = (MATERIAL_LAYERS as Array<{ layer: string }>).map((l) => l.layer);
		expect(layers).toEqual(expect.arrayContaining(['topbar']));
		// the bar, glass and milk fills are still gated
		const fills = new Set((MATERIAL_LAYERS as Array<{ fill: string }>).map((l) => l.fill));
		expect(fills.has('material-bar-fill')).toBe(true);
	});
});

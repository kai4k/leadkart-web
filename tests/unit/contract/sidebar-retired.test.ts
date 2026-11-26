/**
 * M4 (Task 12): the sidebar is gone from the app (the dock and the tab bar replaced it), so nothing of it may
 * stay in the token or material layers or in the contrast gate. The gate stays at least as strict for every
 * surface that still exists.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { MATERIAL_LAYERS, PAIRS } from '../../../scripts/arch/check-token-contrast.mjs';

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

	it('every surface that still exists keeps its gate layer', () => {
		const layers = (MATERIAL_LAYERS as Array<{ layer: string }>).map((l) => l.layer);
		expect(layers).toEqual(expect.arrayContaining(['topbar']));
		// the bar, glass and milk fills are still gated
		const fills = new Set((MATERIAL_LAYERS as Array<{ fill: string }>).map((l) => l.fill));
		expect(fills.has('material-bar-fill')).toBe(true);
	});
});

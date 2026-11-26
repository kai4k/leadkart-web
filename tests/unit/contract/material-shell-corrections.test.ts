/**
 * Corrections after looking at the glass shell (controller review of fix round D):
 *  a. the light bar is never duller than the page beneath it;
 *  b. the active item: a shape cue (the dock and the tab bar carry it; the sidebar and its gate layers are retired,
 *     see sidebar-retired.test.ts).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error culori ships no types
import { wcagLuminance, converter } from 'culori';
import {
	AXES,
	layerCorners,
	MATERIAL_LAYERS,
	parseRules,
	propertiesFor,
	resolveColor,
	themeFiles
} from '../../../scripts/arch/check-token-contrast.mjs';

vi.setConfig({ testTimeout: 30_000 });

const src = (p: string) => readFileSync(p, 'utf8');
const toRgb = converter('rgb') as (c: never) => never;
type Rules = Parameters<typeof propertiesFor>[0];
const rules = (): Rules => {
	let all: Array<Record<string, unknown>> = [];
	for (const f of themeFiles()) {
		const parsed = parseRules(src(f), f, { lenient: f.endsWith('/layouts.css') }).rules;
		all = all.concat(parsed.map((r: object, i: number) => ({ ...r, order: all.length + i })));
	}
	return all as unknown as Rules;
};
const lum = (c: unknown) => wcagLuminance(toRgb(c as never));

describe('a. the light bar is a bright frosted sheet', () => {
	it('over the page colour the bar composite is at least as light as the page, on every palette (light)', () => {
		const all = rules();
		const layer = {
			...(MATERIAL_LAYERS as unknown as Array<{ layer: string }>).find(
				(l) => l.layer === 'topbar'
			)!,
			backdrops: ['background']
		};
		for (const palette of AXES.palette)
			for (const mode of ['light'] as const) {
				const props = propertiesFor(all, { palette, mode, transparency: 'glass' });
				const page = lum(resolveColor('background', props, mode));
				for (const { color } of layerCorners(props, mode, layer as never)) {
					const bar = lum(resolveColor('material-bar-fill', props, mode, color));
					expect(bar, `${palette}/${mode}`).toBeGreaterThanOrEqual(page - 1e-9);
				}
			}
	});
	it('the bar fill is still glass (below the 0.90 limit)', () => {
		const m = /--material-bar-fill: light-dark\(\s*color-mix\(in srgb, var\(--card\) (\d+)%/.exec(
			src('src/styles/theme/materials.css')
		)!;
		expect(Number(m[1])).toBeLessThan(90);
		expect(Number(m[1])).toBe(86);
	});
});

describe('b. the active nav item: a shape cue, not colour alone', () => {
	it('successor of the nav item and horizontal-nav assertions: the dock and the tab bar mark the current app by SHAPE (a trough) and by name (aria-current), not by colour alone', () => {
		for (const file of ['Dock', 'TabBar']) {
			const s = src(`src/lib/layouts/${file}.svelte`);
			expect(s, file).toContain('aria-current={app.key === current ?');
			expect(s, file).toContain('aria-[current=page]:material-trough');
		}
		// the retired sidebar parts are gone
		for (const gone of ['NavItem', 'HorizontalNav', 'Sidebar'])
			expect(() => src(`src/lib/layouts/${gone}.svelte`), gone).toThrow();
	});
});

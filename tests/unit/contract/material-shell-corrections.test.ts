/**
 * Corrections after looking at the glass shell (controller review of fix round D):
 *  a. the light bar is never duller than the page beneath it;
 *  b. the active item: a shape cue and a translucent chip, both gated where they are painted (the sidebar tokens
 *     and layers stay in the gate; the dock and the tab bar carry the cue today);
 *  c. the sidebar logo tokens retired with the sidebar.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error culori ships no types
import { wcagLuminance, converter } from 'culori';
import {
	AXES,
	PAIRS,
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

describe('b. the active nav item: a shape cue and a tint gated where they are painted', () => {
	it('there is no token-against-token pair for the chip (it is translucent: only the glass composites mean anything)', () => {
		expect(
			(PAIRS as Array<{ label: string }>).some((x) =>
				x.label.startsWith('sidebar-accent on sidebar')
			)
		).toBe(false);
		// the text pair on the chip, over the sidebar, and the indicator pairs are gated
		const labels = PAIRS.map((x: { label: string }) => x.label);
		expect(labels).toContain('sidebar-accent-foreground on sidebar-accent (over sidebar)');
		expect(labels).toContain('sidebar-indicator on sidebar [active item indicator bar]');
		expect(labels).toContain(
			'sidebar-indicator on sidebar-accent (over sidebar) [indicator on the chip]'
		);
	});
	it('every sidebar layer gates the chip as a mark on its glass composite, the indicator as a mark, and text on the chip', () => {
		for (const name of ['hnav', 'sidebar-desktop', 'sidebar-mobile']) {
			const layer = MATERIAL_LAYERS.find((l: { layer: string }) => l.layer === name)!;
			const marks = layer.marks.map((m: string | { token: string }) =>
				typeof m === 'string' ? m : m.token
			);
			expect(marks, name).toContain('sidebar-accent');
			expect(marks, name).toContain('sidebar-indicator');
			const on = layer.onControl!.find((o: { control: string }) => o.control === 'sidebar-accent')!;
			expect(on.text, name).toEqual(
				expect.arrayContaining([
					'sidebar-accent-foreground',
					'sidebar-foreground',
					'sidebar-indicator'
				])
			);
		}
	});
	it('the chip is a translucent tint of the accent text (never an opaque mix); the indicator is the accent text', () => {
		const css = src('src/styles/theme/semantic.css');
		expect(css).not.toMatch(/--sidebar-accent: color-mix\(in oklab/); // no opaque chip mixed into --sidebar
		expect(css).toMatch(
			/--sidebar-accent: light-dark\(\s*color-mix\(in srgb, var\(--sidebar-accent-foreground\) \d+%, transparent\)/
		);
		expect(css).toContain('--sidebar-indicator: var(--sidebar-accent-foreground);');
		// inactive icons are the muted sidebar text
		expect(css).toContain('--sidebar-icon: var(--sidebar-muted-foreground);');
		// the four other sidebar colours are gone with the axis
		expect(css).not.toContain('data-sidebar-colors');
	});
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

describe('c. the sidebar logo tokens retire with the sidebar (successor of "brand and sky have their own logo frame")', () => {
	it('light sidebar fill is still 84% (the material utility stays until the materials are next audited)', () => {
		expect(src('src/styles/theme/materials.css')).toMatch(
			/--material-sidebar-fill: light-dark\(\s*color-mix\(in srgb, var\(--sidebar\) 84%/
		);
	});
	it('no sidebar logo token, no data-sidebar-colors block and no --swatch-sidebar-* is left', () => {
		const css = src('src/styles/theme/semantic.css') + src('src/styles/theme/palettes.css');
		expect(css).not.toContain('--sidebar-brand-');
		expect(css).not.toContain('data-sidebar-colors');
		expect(css).not.toContain('--swatch-sidebar-');
	});
});

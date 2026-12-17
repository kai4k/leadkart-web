import { describe, expect, it } from 'vitest';
import en from '#lib/i18n/locales/en.json';
import { DEFAULT_PREFERENCES, PREFERENCE_VALUES } from '#lib/features/preferences/index.ts';
import { CUSTOMIZER_GROUPS } from '#lib/layouts/customizer-config.ts';

const dig = (key: string): unknown =>
	key
		.split('.')
		.reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], en);

describe('the look settings are exactly seven axes (spec 5, and WCAG 2.1.4)', () => {
	it('PREFERENCE_VALUES has exactly palette, mode, dock, autoHideDock, density, transparency, shortcuts', () => {
		expect(Object.keys(PREFERENCE_VALUES)).toEqual([
			'palette',
			'mode',
			'dock',
			'autoHideDock',
			'density',
			'transparency',
			'shortcuts'
		]);
	});
	it('the retired axes are gone from the defaults too', () => {
		for (const k of ['layout', 'navType', 'contentWidth', 'sidebar', 'sidebarColors'])
			expect(DEFAULT_PREFERENCES, k).not.toHaveProperty(k);
	});
});

describe('the customizer config is the preference schema', () => {
	it('has exactly one group per key of PREFERENCE_VALUES, in the panel order', () => {
		const schemaKeys = Object.keys(PREFERENCE_VALUES).sort();
		expect(CUSTOMIZER_GROUPS.map((g) => g.key).sort()).toEqual(schemaKeys);
		expect(CUSTOMIZER_GROUPS.map((g) => g.key)).toEqual([
			'palette',
			'mode',
			'dock',
			'autoHideDock',
			'density',
			'transparency',
			'shortcuts'
		]);
	});

	it('offers every value of its axis exactly once', () => {
		for (const g of CUSTOMIZER_GROUPS) {
			const offered = g.options.map((o) => o.value);
			expect(offered).toEqual([...PREFERENCE_VALUES[g.key]]);
			expect(new Set(offered).size).toBe(offered.length);
		}
	});

	it('every title and label exists in en.json (English only for now)', () => {
		for (const g of CUSTOMIZER_GROUPS) {
			expect(typeof dig(g.titleKey), g.titleKey).toBe('string');
			if (g.hintKey) expect(typeof dig(g.hintKey), g.hintKey).toBe('string');
			for (const o of g.options) expect(typeof dig(o.labelKey), o.labelKey).toBe('string');
		}
	});

	it('the transparency group is labelled Glass, Tinted, Solid and the hint names only Chrome and Edge for the system setting', () => {
		const g = CUSTOMIZER_GROUPS.find((x) => x.key === 'transparency')!;
		expect(g.kind).toBe('wireframe');
		expect(g.options.map((o) => o.value)).toEqual(['glass', 'reduced', 'off']);
		expect(g.options.map((o) => dig(o.labelKey))).toEqual(['Glass', 'Tinted', 'Solid']);
		expect(dig(g.titleKey)).toBe('Transparency');
		expect(g.hintKey).toBe('customizer.transparency.hint');
		expect(dig(g.hintKey!)).toMatch(/Chrome and Edge/);
		expect(dig(g.hintKey!)).toMatch(/Reduce transparency/);
		expect(dig(g.hintKey!)).not.toMatch(/iPhone|iOS|Safari/);
	});

	it('no option is hidden at any width: nothing here needs room to be chosen', () => {
		for (const g of CUSTOMIZER_GROUPS) expect(g.options.some((o) => 'hideBelow' in o)).toBe(false);
	});
});

describe('the kinds of group', () => {
	it('the palette is a swatch group; dock, auto-hide, density and transparency are wireframe groups', () => {
		const kind = (k: string) => CUSTOMIZER_GROUPS.find((g) => g.key === k)!.kind;
		expect(kind('palette')).toBe('swatch');
		for (const k of ['dock', 'autoHideDock', 'density', 'transparency'])
			expect(kind(k)).toBe('wireframe');
		// the keyboard has no picture in the shell: its tiles are their labels
		expect(kind('shortcuts')).toBe('plain');
	});
	it('no group offers a removed axis or value', () => {
		const groupKeys = CUSTOMIZER_GROUPS.map((g) => g.key) as string[];
		for (const k of ['darkPalette', 'colors', 'layout', 'navType', 'contentWidth', 'sidebar'])
			expect(groupKeys).not.toContain(k);
		const mode = CUSTOMIZER_GROUPS.find((g) => g.key === 'mode')!;
		expect(mode.options.map((o) => o.value)).toEqual(['light', 'dark', 'auto']);
	});
});

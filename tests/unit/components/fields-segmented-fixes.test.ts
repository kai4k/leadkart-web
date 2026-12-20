/**
 * Fix wave A: one field look (fieldSurface / fieldFrame / fieldControlClass), the one segmented control
 * (`ui/segmented/segmented.ts`), and the cascade defects the first class-string tests could not see. The computed-style
 * twins of these live in `tests/e2e/materials-computed.spec.ts`; these read the sources and the built class strings, and each
 * can fail on the defect named in its title.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fieldSurface, fieldFrame } from '#lib/components/ui/field/field-surface.ts';
import { toggleVariants } from '#lib/components/ui/toggle/index.ts';
import * as segmented from '#lib/components/ui/segmented/segmented.ts';

const src = (p: string) => readFileSync(`src/lib/${p}`, 'utf8');
const words = (s: string) => s.split(/\s+/);
/** Whole class tokens of a source file: split on whitespace and on the string delimiters around a class list. */
const classTokens = (s: string) => s.split(/[\s"`,]+/).map((t) => t.replace(/^'|'$/g, ''));

describe('I-F1 the segmented toggle is a clay thumb, never the grey pressed fill', () => {
	it('the segmented variant carries no bg-muted rule that could out-order material-clay-sm', () => {
		const cls = words(toggleVariants({ variant: 'segmented' }));
		expect(cls.filter((c) => /bg-muted/.test(c))).toEqual([]);
		expect(cls).toContain('data-[state=on]:material-clay-sm');
	});
	it('the default and outline variants keep the pressed and hover fill', () => {
		for (const variant of ['default', 'outline'] as const) {
			const cls = words(toggleVariants({ variant }));
			expect(cls, variant).toContain('data-[state=on]:bg-muted');
			expect(cls, variant).toContain('aria-pressed:bg-muted');
		}
	});
});

describe('I-F3 border-field is not claimed where it is a no-op', () => {
	it.each([
		'components/ui/checkbox/checkbox.svelte',
		'components/ui/radio-group/radio-group-item.svelte',
		'components/ui/switch/switch.svelte',
		'components/ui/command/command-input.svelte'
	])('%s has no border-field', (file) => {
		expect(src(file)).not.toMatch(/border-field/);
	});
	it('fieldSurface and fieldFrame draw the edge with the trough, not border-field', () => {
		expect(words(fieldSurface)).not.toContain('border-field');
		expect(words(fieldFrame)).not.toContain('border-field');
		expect(src('components/ui/field/field-surface.ts')).not.toMatch(/the real border/);
	});
});

describe('I-F2 one field look', () => {
	it('fieldFrame is the wrapper twin: the trough, with focus read from the child', () => {
		expect(words(fieldFrame)).toEqual(
			expect.arrayContaining([
				'material-trough',
				'has-[:focus-visible]:border-focus',
				'has-[:focus-visible]:ring-3',
				'has-[:focus-visible]:ring-focus'
			])
		);
	});
	it.each([
		'components/form/TagInput.svelte',
		'components/ui/command/command-input.svelte',
		'components/ui/calendar/calendar-month-select.svelte',
		'components/ui/calendar/calendar-year-select.svelte',
		'components/ui/range-calendar/range-calendar-month-select.svelte',
		'components/ui/range-calendar/range-calendar-year-select.svelte'
	])('%s is a fieldFrame, with no hand-rolled field border or bare focus ring', (file) => {
		const s = src(file);
		expect(s).toContain('fieldFrame');
		expect(s).not.toMatch(/border-input|has-focus:|focus-within:/);
	});
	it('the filter checklist trigger is a fieldControlClass and its faux checkbox is a trough', () => {
		// FilterBar's checklist lives in MultiSelect
		expect(src('components/data/FilterBar.svelte')).toContain('<MultiSelect');
		const s = src('components/form/MultiSelect.svelte');
		expect(s).toContain('fieldControlClass');
		expect(s).toContain('checkboxBox');
		expect(s).not.toMatch(/border-input/);
	});
});

describe('M-F2 a checked choice control drops the trough edge under its brand fill', () => {
	it.each([
		'components/ui/checkbox/checkbox-box.ts',
		'components/ui/radio-group/radio-group-item.svelte',
		'components/ui/switch/switch.svelte'
	])('%s', (file) => {
		expect(src(file)).toContain('data-checked:shadow-none');
	});
});

describe('M-F4 / M-F5 / M-F6 focus colour, slider width and the dark range hover', () => {
	it('the slider thumb and the tab trigger ring in ring-focus', () => {
		expect(src('components/ui/slider/Slider.svelte')).not.toContain('ring-ring');
		expect(src('components/ui/tabs/tabs-trigger.svelte')).not.toContain('ring-ring');
	});
	it('the vertical slider track is as thick as the horizontal one', () => {
		const tokens = classTokens(src('components/ui/slider/Slider.svelte'));
		expect(tokens).toContain("data-[orientation='vertical']:h-full");
		expect(tokens).toContain("data-[orientation='vertical']:w-1.5");
		expect(tokens).toContain("data-[orientation='vertical']:flex-col");
	});
	it('the tab trigger keeps its focus outline colour and its disabled rules as whole tokens', () => {
		const tokens = classTokens(src('components/ui/tabs/tabs-trigger.svelte'));
		expect(tokens).toContain('focus-visible:outline-focus');
		expect(tokens).toContain('disabled:pointer-events-none');
	});
	it('the range hover stays on primary-soft in dark mode', () => {
		expect(src('components/ui/range-calendar/range-calendar-cell.svelte')).not.toContain(
			'hover:bg-accent'
		);
	});
});

describe('N-M4 one checkbox box recipe, used by the checkbox and the FilterBar checklist', () => {
	it('checkboxBox is a trough that fills with the brand indicator when checked and draws no shadow layer', async () => {
		const { checkboxBox } = await import('#lib/components/ui/checkbox/checkbox-box.ts');
		const tokens = words(checkboxBox);
		for (const t of [
			'material-trough',
			'data-checked:bg-primary-indicator',
			'data-checked:text-primary-indicator-foreground',
			'data-checked:border-primary-indicator',
			'data-checked:shadow-none'
		])
			expect(tokens).toContain(t);
	});
	it('checkboxBox rounds with the radius token, not a pixel literal', async () => {
		const { checkboxBox } = await import('#lib/components/ui/checkbox/checkbox-box.ts');
		const tokens = words(checkboxBox);
		expect(tokens).toContain('rounded-xs');
		expect(tokens.filter((t) => /\[\d+px\]/.test(t))).toEqual([]);
	});
	it.each(['components/ui/checkbox/checkbox.svelte', 'components/form/MultiSelect.svelte'])(
		'%s uses it and does not retype the fill',
		(file) => {
			expect(src(file)).toContain('checkboxBox');
			expect(src(file)).not.toContain('data-checked:bg-primary-indicator');
		}
	);
});

describe('M-F1 the date segment explains its focus: background', () => {
	it('carries a comment saying it marks the active segment and the ring stays focus-visible', () => {
		expect(src('components/ui/date-field/date-field-segment.svelte')).toMatch(
			/active segment[\s\S]{0,200}focus-visible/i
		);
	});
});

describe('I-L2 one segmented control', () => {
	it('exports the track, the item and the thumb', () => {
		expect(words(segmented.segmentedTrack)).toEqual(
			expect.arrayContaining(['material-tray', 'rounded-full', 'p-1'])
		);
		expect(words(segmented.segmentedItemOn)).toContain('material-clay-sm');
		expect(segmented.segmentedItem).toContain('rounded-full');
		expect(segmented.segmentedOnWhen.tab).toContain('material-clay-sm');
		expect(segmented.segmentedOnWhen.toggle).toContain('material-clay-sm');
	});
	it.each([
		'components/ui/tabs/tabs-list.svelte',
		'components/ui/toggle-group/toggle-group.svelte',
		'layouts/SectionNav.svelte'
	])('%s reads segmentedTrack and has no hand-written tray or trough', (file) => {
		const s = src(file);
		expect(s).toContain('segmentedTrack');
		expect(s).not.toMatch(/material-tray|material-trough/);
	});
	it.each(['components/ui/tabs/tabs-trigger.svelte', 'components/ui/toggle/toggle.svelte'])(
		'%s reads the shared on-state, not its own clay string',
		(file) => {
			const s = src(file);
			expect(s).toMatch(/segmentedOnWhen/);
			expect(s).not.toMatch(/material-clay-sm/);
		}
	);
	it('SectionNav links read segmentedItem / segmentedItemOn', () => {
		const s = src('layouts/SectionNav.svelte');
		expect(s).toContain('segmentedItem');
		expect(s).toContain('segmentedItemOn');
		expect(s).not.toMatch(/material-clay-sm/);
	});
});

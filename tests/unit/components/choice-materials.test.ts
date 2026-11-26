/**
 * Pebble World fields and choice controls (spec 7.1): a field is a trough with the 3:1 field border; a checkbox box,
 * radio and switch track are troughs (clay knob on the switch); tabs and toggle groups default to the segmented tray with a clay thumb.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { readFileSync } from 'node:fs';
import ChoiceHost from '../stubs/ChoiceHost.svelte';
import { fieldSurface } from '#lib/components/ui/field/field-surface.ts';
import { fieldControlClass } from '#lib/components/form/field-control.ts';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});
function render() {
	component = mount(ChoiceHost, {
		target: document.body.appendChild(document.createElement('div'))
	});
	flushSync();
}
const classes = (sel: string) => document.querySelector(sel)!.className.split(/\s+/);

describe('fields are troughs with the field border', () => {
	it.each(['[data-slot="input"]', '[data-slot="textarea"]'])('%s', (sel) => {
		render();
		expect(classes(sel)).toEqual(
			expect.arrayContaining(['material-trough', 'focus-visible:ring-focus'])
		);
		expect(classes(sel)).not.toContain('border-input');
		expect(classes(sel)).not.toContain('border-field');
	});
	it('the select trigger, the combobox/date-picker control class and the shared surface say the same', () => {
		const trigger = readFileSync('src/lib/components/ui/select/select-trigger.svelte', 'utf8');
		expect(trigger).toContain('fieldSurface');
		expect(fieldSurface.split(' ')).toContain('material-trough');
		expect(fieldControlClass.split(' ')).toContain('material-trough');
	});
	it('the command input and the date field read the trough too', () => {
		expect(readFileSync('src/lib/components/ui/command/command-input.svelte', 'utf8')).toContain(
			'fieldFrame'
		);
		expect(readFileSync('src/lib/components/form/DatePicker.svelte', 'utf8')).toContain(
			'fieldControlClass'
		);
	});
});

describe('choice controls', () => {
	it('checkbox box, radio and switch track are troughs (the trough draws the field edge)', () => {
		render();
		for (const sel of [
			'[data-slot="checkbox"]',
			'[data-slot="radio-group-item"]',
			'[data-slot="switch"]'
		]) {
			expect(classes(sel), sel).toContain('material-trough');
			expect(classes(sel), sel).not.toContain('border-field');
		}
	});
	it('the switch knob is clay and the slider track is a trough', () => {
		render();
		expect(classes('[data-slot="switch-thumb"]')).toContain('material-clay-sm');
		expect(readFileSync('src/lib/components/ui/slider/Slider.svelte', 'utf8')).toContain(
			'material-trough'
		);
	});
	it('tabs default to the segmented tray with a clay active thumb', () => {
		render();
		const list = document.querySelector('[data-slot="tabs-list"]')!;
		expect(list.getAttribute('data-variant')).toBe('segmented');
		expect(list.className).toContain('material-tray');
		const trigger = document.querySelector('[data-slot="tabs-trigger"]')!.className;
		expect(trigger).toContain('data-active:material-clay-sm');
	});
	it('a segmented toggle group is a tray with clay on-items', () => {
		render();
		const group = document.querySelector('[data-slot="toggle-group"]')!;
		expect(group.className).toContain('material-tray');
		expect(document.querySelector('[data-slot="toggle-group-item"]')!.className).toContain(
			'data-[state=on]:material-clay-sm'
		);
	});
});

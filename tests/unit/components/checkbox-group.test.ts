// CheckboxGroup: pick any number from a list, one fieldset named by its legend (reuse-first, review I-2)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { computeAccessibleName, computeAccessibleDescription } from 'dom-accessibility-api';
import CheckboxGroup from '#lib/components/form/CheckboxGroup.svelte';
import { checkboxNamed } from '../helpers/checkbox.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

const OPTIONS = [
	{ id: 'a', label: 'Acme Pharma', meta: 'Owner' },
	{ id: 'b', label: 'Beta Labs', aside: '₹ 500' }
];

function setup(props: Record<string, unknown> = {}) {
	const onValueChange = vi.fn();
	const p = reactiveProps({
		label: 'Companies',
		options: OPTIONS,
		value: ['a'],
		onValueChange,
		...props
	});
	component = mount(CheckboxGroup, { target, props: p });
	flushSync();
	const boxes = () => [...target.querySelectorAll<HTMLButtonElement>('[role="checkbox"]')];
	return { onValueChange, boxes };
}

describe('CheckboxGroup', () => {
	it('is a fieldset named by its legend, one checkbox per option named by its own visible label', () => {
		const { boxes } = setup();
		expect(target.querySelector('fieldset legend')?.textContent).toContain('Companies');
		// WCAG 2.5.3: the accessible name IS the visible label, never an override.
		expect(boxes().map((b) => computeAccessibleName(b))).toEqual(['Acme Pharma', 'Beta Labs']);
		expect(boxes().some((b) => b.hasAttribute('aria-label'))).toBe(false);
		expect(checkboxNamed('Beta Labs')).toBe(boxes()[1]);
	});

	it('describes each checkbox by its secondary line and its trailing figure', () => {
		const { boxes } = setup();
		const [a, b] = boxes();
		expect(computeAccessibleDescription(a!)).toBe('Owner');
		expect(computeAccessibleDescription(b!)).toBe('₹ 500');
	});

	it('ticks the picked ids and reports every change', () => {
		const { boxes, onValueChange } = setup();
		const [a, b] = boxes();
		expect(a!.getAttribute('aria-checked')).toBe('true');
		expect(b!.getAttribute('aria-checked')).toBe('false');
		b!.click();
		flushSync();
		expect(onValueChange).toHaveBeenLastCalledWith(['a', 'b']);
		a!.click();
		flushSync();
		expect(onValueChange).toHaveBeenLastCalledWith(['b']);
	});

	it('describes the group by its hint and its error, and marks it invalid', () => {
		setup({ hint: 'Pick the companies.', error: 'Tick at least one company.' });
		const set = target.querySelector('fieldset')!;
		expect(set.getAttribute('aria-invalid')).toBe('true');
		const described = (set.getAttribute('aria-describedby') ?? '')
			.split(' ')
			.map((id) => document.getElementById(id)?.textContent?.trim());
		expect(described).toEqual(['Tick at least one company.', 'Pick the companies.']);
	});

	it('disables every checkbox', () => {
		const { boxes } = setup({ disabled: true });
		expect(boxes().every((b) => b.disabled)).toBe(true);
	});
});

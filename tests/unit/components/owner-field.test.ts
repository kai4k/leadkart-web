/**
 * OwnerField: the one "pick a member" field of every hand-over surface. The picker owns what is typed and offered;
 * the field forwards typing to it, shows its empty state, and says so when the search itself failed.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import OwnerField from '#lib/components/form/OwnerField.svelte';
import {
	comboboxOptions,
	comboboxTrigger,
	pickComboboxOption,
	searchCombobox,
	stubScrollIntoView
} from '../helpers/combobox.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const picker = (over: Partial<ComponentProps<typeof OwnerField>['picker']> = {}) => ({
	setQuery: vi.fn(),
	options: [
		{ value: 'm1', label: 'Asha Rao' },
		{ value: 'm2', label: 'Dev Mehta' }
	],
	loading: false,
	failed: false,
	emptyState: 'Type at least two characters',
	...over
});

function render(props: Partial<ComponentProps<typeof OwnerField>> = {}) {
	stubScrollIntoView();
	target = document.body.appendChild(document.createElement('div'));
	const onValueChange = vi.fn();
	component = mount(OwnerField, {
		target,
		props: {
			label: 'New owner',
			name: 'owner',
			value: '',
			onValueChange,
			picker: picker(),
			...props
		}
	});
	flushSync();
	return onValueChange;
}

describe('OwnerField', () => {
	it('offers the options the picker holds and reports the one chosen', async () => {
		const onValueChange = render();
		comboboxTrigger('New owner').click();
		flushSync();
		await vi.waitFor(() => expect(comboboxOptions()).toEqual(['Asha Rao', 'Dev Mehta']));
		await pickComboboxOption('Dev Mehta');
		expect(onValueChange).toHaveBeenCalledWith('m2');
	});

	it('hands what is typed to the picker', async () => {
		const p = picker();
		render({ picker: p });
		await searchCombobox(comboboxTrigger('New owner'), 'as');
		expect(p.setQuery).toHaveBeenCalledWith('as');
	});

	it('has no failure banner while the search works', () => {
		render();
		expect(target.querySelector('[role="alert"]')).toBeNull();
	});

	it('says the search failed, so an empty list is not read as "nobody"', () => {
		render({ picker: picker({ failed: true, options: [] }) });
		expect(target.querySelector('[role="alert"]')?.textContent).toMatch(/search/i);
	});

	it('shows the error it was given and the chosen value', () => {
		render({ value: 'm1', error: 'Pick an owner' });
		expect(target.textContent).toContain('Pick an owner');
		expect(comboboxTrigger('New owner').textContent).toContain('Asha Rao');
	});
});

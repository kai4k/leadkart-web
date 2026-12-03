/**
 * LineAdder (FWR-I4): the one "add a line of the other document" control (a credit note's invoice lines, a return's bill
 * lines). A closed native select changes its value on each arrow key or typed letter, so choosing never adds: the Add
 * button does, once, with what is chosen.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import LineAdder from '#lib/components/form/LineAdder.svelte';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const OPTIONS = [
	{ value: '0', label: 'Amoxil 500 · 10 × ₹125.00' },
	{ value: '1', label: 'Paracip 650 · 4 × ₹40.00' },
	{ value: '2', label: 'Cetzine · 2 × ₹15.00' }
];

function render(extra: Record<string, unknown> = {}) {
	const onAdd = vi.fn();
	const props = reactiveProps({
		label: 'Add a line of the invoice',
		placeholder: 'Choose an invoice line',
		options: OPTIONS,
		onAdd,
		...extra
	});
	component = mount(LineAdder as never, {
		target: document.body.appendChild(document.createElement('div')),
		props: props as never
	});
	flushSync();
	return { onAdd, props };
}
const select = () => document.querySelector('select')!;
const add = () =>
	[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Add')!;
const choose = (value: string) => {
	select().value = value;
	select().dispatchEvent(new Event('change', { bubbles: true }));
	select().dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};

describe('LineAdder', () => {
	it('choosing a line adds nothing (arrowing through a closed select would add each line passed)', () => {
		const { onAdd } = render();
		choose('0');
		choose('1');
		expect(onAdd).not.toHaveBeenCalled();
	});

	it('Add adds the chosen line once, then the choice is cleared', () => {
		const { onAdd } = render();
		expect(add().disabled).toBe(true);
		choose('1');
		add().click();
		flushSync();
		expect(onAdd).toHaveBeenCalledExactlyOnceWith('1');
		expect(select().value).toBe('');
		expect(add().disabled).toBe(true);
	});

	it('is labelled, and disabled as a whole while it has nothing to offer', () => {
		render({ disabled: true });
		expect(document.querySelector('label')?.textContent).toContain('Add a line of the invoice');
		expect(select().disabled).toBe(true);
		expect(add().disabled).toBe(true);
	});
});

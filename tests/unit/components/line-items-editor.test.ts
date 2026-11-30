import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

interface Line extends Record<string, unknown> {
	label: string;
	qty: number;
	rate: number;
	batch: string;
	expiry?: string;
}

const COLUMNS = [
	{ key: 'qty', label: 'Quantity', kind: 'integer' },
	{ key: 'rate', label: 'Rate', kind: 'money' },
	{ key: 'batch', label: 'Batch', kind: 'text', optional: true },
	{ key: 'expiry', label: 'Expiry', kind: 'date', optional: true }
] as const;

function render(lines: Line[], extra: Record<string, unknown> = {}) {
	const props = reactiveProps({
		lines,
		columns: COLUMNS,
		label: 'Order lines',
		title: (l: Line) => l.label,
		sub: (l: Line) => `batch ${l.batch}`,
		...extra
	});
	target = document.body.appendChild(document.createElement('div'));
	component = mount(LineItemsEditor as never, { target, props: props as never });
	flushSync();
	return props;
}

const rows = () => target.querySelectorAll('[data-testid="line-items-row"]');

describe('LineItemsEditor', () => {
	it('is a named group with one tray per line, titled by the caller', () => {
		render([
			{ label: 'Paracetamol 500', qty: 10, rate: 12.5, batch: 'B1' },
			{ label: 'Amoxicillin 250', qty: 5, rate: 40, batch: 'B2' }
		]);
		expect(target.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Order lines');
		expect(rows()).toHaveLength(2);
		expect(rows()[0]?.textContent).toContain('Paracetamol 500');
		expect(rows()[1]?.textContent).toContain('batch B2');
	});

	it('shows a field per column, labelled, with money in rupees', () => {
		render([{ label: 'Paracetamol 500', qty: 10, rate: 12.5, batch: 'B1' }]);
		const text = rows()[0]?.textContent ?? '';
		for (const name of ['Quantity', 'Rate', 'Batch', 'Expiry']) expect(text, name).toContain(name);
		const rate = [...target.querySelectorAll<HTMLInputElement>('input')].find(
			(i) => Number(i.value.replace(/[^\d.]/g, '')) === 12.5
		);
		expect(rate).toBeDefined();
	});

	it('removing a line takes it out of the caller’s array', () => {
		const props = render([
			{ label: 'A', qty: 1, rate: 1, batch: 'x' },
			{ label: 'B', qty: 1, rate: 1, batch: 'y' }
		]);
		target.querySelector<HTMLButtonElement>('button[aria-label="Remove A"]')?.click();
		flushSync();
		expect(props.lines.map((l: Line) => l.label)).toEqual(['B']);
		expect(rows()).toHaveLength(1);
	});

	it('a document built from another keeps its lines: no remove button when it is not removable', () => {
		render([{ label: 'A', qty: 1, rate: 1, batch: 'x' }], { removable: false });
		expect(target.querySelector('button[aria-label^="Remove"]')).toBeNull();
	});

	it('a column applies only to the lines it is for (a batch means nothing on a packing material)', () => {
		render(
			[
				{ label: 'Tablet', qty: 1, rate: 1, batch: 'B1' },
				{ label: 'Carton', qty: 1, rate: 1, batch: '' }
			],
			{
				columns: COLUMNS.map((c) =>
					c.key === 'batch' ? { ...c, when: (l: Line) => l.batch !== '' } : c
				)
			}
		);
		expect(rows()[0]?.textContent).toContain('Batch');
		expect(rows()[1]?.textContent).not.toContain('Batch');
	});

	it('a removed line takes its own inputs with it: the next line keeps its value', () => {
		render([
			{ label: 'A', qty: 1, rate: 1, batch: 'first' },
			{ label: 'B', qty: 1, rate: 1, batch: 'second' }
		]);
		const batchOf = (row: Element | undefined) =>
			[...(row?.querySelectorAll<HTMLInputElement>('input') ?? [])].find(
				(i) => i.value === 'second'
			);
		const survivor = batchOf(rows()[1]);
		expect(survivor).toBeDefined();
		target.querySelector<HTMLButtonElement>('button[aria-label="Remove A"]')?.click();
		flushSync();
		// the same input element, not a recycled one that happens to show the same text
		expect(batchOf(rows()[0])).toBe(survivor);
	});

	it('a field the other document fixed cannot be changed (readonly reaches every kind)', () => {
		render([{ label: 'A', qty: 4, rate: 1, batch: 'x' }], {
			columns: COLUMNS.map((c) => (c.key === 'qty' ? { ...c, readonly: true } : c))
		});
		const qty = [...target.querySelectorAll<HTMLInputElement>('input')].find(
			(i) => i.value === '4'
		);
		expect(qty?.disabled).toBe(true);
	});

	it('shows the form’s error for the group', () => {
		render([], { error: 'Add at least one line.' });
		expect(target.querySelector('[role="alert"]')?.textContent).toContain('Add at least one line');
	});
});

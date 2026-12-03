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
		// one name for the group: its legend (FWR-M6)
		expect(target.querySelector('fieldset > legend')?.textContent).toBe('Order lines');
		expect(target.querySelector('fieldset')?.hasAttribute('aria-label')).toBe(false);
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
		render([], { name: 'lines', errors: { lines: 'Add at least one line.' } });
		expect(target.querySelector('[role="alert"]')?.textContent).toContain('Add at least one line');
	});

	// a refusal of the whole list (Go's code, or a line it names) is a field the form renders: said here, not in the banner
	it('is the form field its name says, described by its error', () => {
		render([{ label: 'A', qty: 1, rate: 1, batch: 'x' }], {
			name: 'lines',
			errors: { lines: 'More than the bill owes.' }
		});
		const group = target.querySelector<HTMLFieldSetElement>('fieldset[name="lines"]');
		expect(group).not.toBeNull();
		const said = document.getElementById(group!.getAttribute('aria-describedby') ?? '');
		expect(said?.textContent).toContain('More than the bill owes.');
	});

	// FWR-I1: one mechanism for every line form; a line's error is said once, on that line
	it("a line's error (`<name>.<index>`) is said on that line's first field, and not again under the lines", () => {
		render(
			[
				{ label: 'A', qty: 1, rate: 1, batch: 'x' },
				{ label: 'B', qty: 0, rate: 1, batch: 'y' }
			],
			{ name: 'lines', errors: { lines: 'Enter 1 or more.', 'lines.1': 'Enter 1 or more.' } }
		);
		expect(rows()[0]?.textContent).not.toContain('Enter 1 or more.');
		expect(rows()[1]?.textContent).toContain('Enter 1 or more.');
		const qty = rows()[1]?.querySelector('input');
		expect(qty?.getAttribute('aria-invalid')).toBe('true');
		// said once: on the line, not in the list's alert as well
		expect(target.textContent?.split('Enter 1 or more.').length).toBe(2);
		expect(target.querySelector('fieldset[name="lines"]')?.hasAttribute('aria-describedby')).toBe(
			false
		);
	});

	it("the list's own error that no line carries is still said under the lines", () => {
		render([{ label: 'A', qty: 0, rate: 1, batch: 'x' }], {
			name: 'lines',
			errors: { lines: 'At most 200 lines.', 'lines.0': 'Enter 1 or more.' }
		});
		expect(target.querySelector('[role="alert"]')?.textContent).toContain('At most 200 lines.');
		expect(rows()[0]?.textContent).toContain('Enter 1 or more.');
	});

	// a quotation's lines: a discount in percent, a rate typed in place of it, a line above the caller's limit
	describe('per-line rules (a quote line)', () => {
		const inputOf = (row: Element | undefined, label: string) => {
			const id = [...(row?.querySelectorAll('label') ?? [])]
				.find((l) => l.textContent?.trim().startsWith(label))
				?.getAttribute('for');
			return id ? (row?.querySelector<HTMLInputElement>(`#${CSS.escape(id)}`) ?? null) : null;
		};

		it('a percent column reads as a percent', () => {
			render([{ label: 'A', qty: 1, rate: 12.5, batch: 'x' }], {
				columns: [{ key: 'rate', label: 'Discount', kind: 'percent', max: 99.99 }]
			});
			expect(rows()[0]?.textContent).toContain('%');
		});

		it('a field may be fixed for some lines only (a discount while a rate is typed)', () => {
			render(
				[
					{ label: 'A', qty: 1, rate: 0, batch: 'x' },
					{ label: 'B', qty: 1, rate: 5, batch: 'y' }
				],
				{
					columns: [
						{ key: 'qty', label: 'Quantity', kind: 'integer', readonly: (l: Line) => l.rate > 0 }
					]
				}
			);
			expect(inputOf(rows()[0], 'Quantity')?.disabled).toBe(false);
			expect(inputOf(rows()[1], 'Quantity')?.disabled).toBe(true);
		});

		it('a line’s own error shows on its field (above the caller’s limit)', () => {
			render(
				[
					{ label: 'A', qty: 1, rate: 1, batch: 'x' },
					{ label: 'B', qty: 30, rate: 1, batch: 'y' }
				],
				{
					columns: [
						{
							key: 'qty',
							label: 'Quantity',
							kind: 'integer',
							error: (l: Line) => (l.qty > 20 ? 'Above your limit' : undefined)
						}
					]
				}
			);
			expect(rows()[0]?.textContent).not.toContain('Above your limit');
			expect(rows()[1]?.textContent).toContain('Above your limit');
			expect(inputOf(rows()[1], 'Quantity')?.getAttribute('aria-invalid')).toBe('true');
		});

		it('a figure that is off until typed shows blank for zero, is not required, and a blank stores zero', () => {
			const props = render([{ label: 'A', qty: 1, rate: 0, batch: 'x' }], {
				columns: [{ key: 'rate', label: 'Rate', kind: 'money', zeroIsBlank: true }]
			});
			const rate = inputOf(rows()[0], 'Rate');
			expect(rate?.value).toBe('');
			expect(rate?.required).toBe(false);
			expect(props.lines[0].rate).toBe(0);
		});

		it('a change to one field may settle another of the line (a typed rate clears the discount)', () => {
			const props = render([{ label: 'A', qty: 3, rate: 0, batch: 'x' }], {
				columns: [
					{
						key: 'rate',
						label: 'Rate',
						kind: 'money',
						zeroIsBlank: true,
						onChange: (l: Line) => {
							if (l.rate > 0) l.qty = 0;
						}
					}
				]
			});
			const rate = inputOf(rows()[0], 'Rate')!;
			rate.value = '12';
			rate.dispatchEvent(new Event('input', { bubbles: true }));
			rate.dispatchEvent(new Event('change', { bubbles: true }));
			rate.dispatchEvent(new Event('blur', { bubbles: true }));
			flushSync();
			expect(props.lines[0].rate).toBe(12);
			expect(props.lines[0].qty).toBe(0);
		});

		it('three fields to a row when the document asks for it', () => {
			render([{ label: 'A', qty: 1, rate: 1, batch: 'x' }], { fieldsPerRow: 3 });
			expect(rows()[0]?.querySelector('.grid-cols-3')).not.toBeNull();
		});
	});
});

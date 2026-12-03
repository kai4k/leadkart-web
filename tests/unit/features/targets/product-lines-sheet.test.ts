/**
 * A member's product targets: the lines start as the grid holds them, a product is added from the catalogue search
 * (once), a line can be removed, boxes must be at least 1, and Apply hands the lines to the grid, which sends them
 * with the plan.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	hits: [] as { id: string; name: string }[],
	failed: false,
	queries: [] as string[]
}));
vi.mock('#lib/features/inventory/index.ts', () => ({
	createProductPicker: () => ({
		get hits() {
			return h.hits;
		},
		get options() {
			return h.hits.map((p) => ({ value: p.id, label: p.name }));
		},
		loading: false,
		get failed() {
			return h.failed;
		},
		emptyState: undefined,
		setQuery: (q: string) => h.queries.push(q)
	})
}));

import ProductLinesSheet from '#lib/features/targets/components/ProductLinesSheet.svelte';

const P1 = '00000000-0000-4000-8000-0000000000e1';
const P2 = '00000000-0000-4000-8000-0000000000e2';
const onApply = vi.fn();
const onOpenChange = vi.fn();

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeAll(() => {
	// jsdom has no scrollIntoView; the combobox scrolls the highlighted option into view
	Element.prototype.scrollIntoView = vi.fn();
});
beforeEach(() => {
	vi.clearAllMocks();
	h.hits = [{ id: P2, name: 'Cefixime 200' }];
	h.failed = false;
	h.queries = [];
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

function open(lines = [{ product_id: P1, name: 'Amoxicillin 500', quantity: 10 }]) {
	component = mount(ProductLinesSheet as never, {
		target,
		props: { open: true, onOpenChange, member: 'Priya Nair', lines, onApply }
	});
	flushSync();
}
const submit = () => {
	document.querySelector<HTMLFormElement>('#target-product-lines-form')!.requestSubmit();
	flushSync();
};
const boxes = () =>
	[...document.querySelectorAll<HTMLInputElement>('input')].filter(
		// a required field's label carries its required mark after the name
		(i) => i.labels?.[0]?.textContent?.trim().startsWith('Boxes')
	);
const pick = async (name: string) => {
	document.querySelector<HTMLButtonElement>('button[role="combobox"]')!.click();
	flushSync();
	await vi.waitFor(() =>
		expect(
			[...document.querySelectorAll('[role="option"]')].some((o) => o.textContent?.includes(name))
		).toBe(true)
	);
	[...document.querySelectorAll<HTMLElement>('[role="option"]')]
		.find((o) => o.textContent?.includes(name))!
		.click();
	flushSync();
};

describe('the lines', () => {
	it('names the member and starts with the lines the grid holds', () => {
		open();
		expect(document.body.textContent).toContain('Product targets: Priya Nair');
		expect(document.body.textContent).toContain('Amoxicillin 500');
		expect(boxes().map((i) => i.value)).toEqual(['10']);
	});

	it('Apply hands the lines (id, name, boxes) to the grid', async () => {
		open();
		submit();
		await vi.waitFor(() => expect(onApply).toHaveBeenCalledTimes(1));
		expect(onApply).toHaveBeenCalledWith([
			{ product_id: P1, name: 'Amoxicillin 500', quantity: 10 }
		]);
	});

	it('removing a line takes it out of what is applied', async () => {
		open();
		document
			.querySelector<HTMLButtonElement>('button[aria-label="Remove Amoxicillin 500"]')!
			.click();
		flushSync();
		expect(document.body.textContent).not.toContain('Amoxicillin 500');
		submit();
		await vi.waitFor(() => expect(onApply).toHaveBeenCalledWith([]));
	});
});

describe('adding a product', () => {
	it('picks from the catalogue search and adds it with one box, clearing the search', async () => {
		open();
		await pick('Cefixime 200');
		expect(document.body.textContent).toContain('Cefixime 200');
		expect(boxes().map((i) => i.value)).toEqual(['10', '1']);
		expect(h.queries.at(-1)).toBe('');
		submit();
		await vi.waitFor(() => expect(onApply).toHaveBeenCalledTimes(1));
		expect(onApply.mock.calls[0]![0]).toEqual([
			{ product_id: P1, name: 'Amoxicillin 500', quantity: 10 },
			{ product_id: P2, name: 'Cefixime 200', quantity: 1 }
		]);
	});

	it('a product already in the lines is not added twice', async () => {
		h.hits = [{ id: P1, name: 'Amoxicillin 500' }];
		open();
		await pick('Amoxicillin 500');
		expect(boxes()).toHaveLength(1);
	});

	it('a failed search says so', () => {
		h.failed = true;
		open();
		expect(document.body.textContent).toContain('The product search could not be completed');
	});
});

describe('boxes', () => {
	it('under one is refused on that line’s Boxes field, and nothing is applied', async () => {
		open([
			{ product_id: P1, name: 'Amoxicillin 500', quantity: 0 },
			{ product_id: P2, name: 'Cefixime 200', quantity: 4 }
		]);
		submit();
		const [short, fine] = boxes();
		await vi.waitFor(() => expect(short!.getAttribute('aria-invalid')).toBe('true'));
		const said = (i: HTMLInputElement) =>
			(i.getAttribute('aria-describedby') ?? '')
				.split(' ')
				.map((id) => document.getElementById(id)?.textContent ?? '')
				.join(' ');
		expect(said(short!)).toContain('Boxes must be at least 1');
		expect(fine!.getAttribute('aria-invalid')).not.toBe('true');
		expect(said(fine!)).not.toContain('Boxes must be at least 1');
		// said once, on the line (the shared line editor, FWR-I1), and not in the form's banner
		expect(document.body.textContent?.split('Boxes must be at least 1').length).toBe(2);
		expect(document.querySelector('[data-form-error]')).toBeNull();
		expect(onApply).not.toHaveBeenCalled();
	});
});

describe('the list', () => {
	it('is the shared line editor: one named group, the form field `lines`', () => {
		open();
		expect(document.querySelector('fieldset[name="lines"] > legend')).not.toBeNull();
	});

	it('more than 200 products is said under the lines, not lost (FWR-I1)', async () => {
		open(
			Array.from({ length: 201 }, (_, i) => ({
				product_id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
				name: `Product ${i}`,
				quantity: 1
			}))
		);
		submit();
		await vi.waitFor(() =>
			expect(
				document.querySelector('fieldset[name="lines"] [role="alert"]')?.textContent
			).toContain('At most 200 products')
		);
		expect(onApply).not.toHaveBeenCalled();
	});
});

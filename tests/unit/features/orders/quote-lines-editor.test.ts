/**
 * The quote line editor and a typed rate (pricing.rate_override): only a caller who may type one sees the Rate field;
 * a typed rate clears and disables the discount, the line says what it sells at and the discount it makes, and a rate
 * whose discount is above the caller's limit says the order then needs an approval.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

// the one product picker is the catalogue's (inventory barrel)
vi.mock('#lib/features/inventory/index.ts', () => ({
	createProductPicker: () => ({
		hits: [],
		options: [],
		loading: false,
		failed: false,
		emptyState: undefined,
		setQuery: () => {}
	})
}));

// no QueryClient here: the editor's scheme offers are empty
vi.mock('#lib/features/orders/queries.ts', () => ({
	applicableSchemesQuery: () => ({ data: undefined })
}));

import QuoteLinesEditor from '#lib/features/orders/components/QuoteLinesEditor.svelte';
import type { QuotationLineForm } from '#lib/features/orders/schemas.ts';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';

const FORM_LINE: QuotationLineForm = {
	product_id: '00000000-0000-4000-8000-000000000050',
	sku: 'AMX-500',
	description: 'Amoxicillin 500',
	quantity: 2,
	discount_pct: 0,
	list_rate_paise: 9_000,
	gst_rate_bps: 1200,
	rate_rupees: 0
};

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let props: { lines: QuotationLineForm[]; limitBps?: number; mayTypeRate?: boolean };
beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

function render(mayTypeRate: boolean, limitBps?: number) {
	props = reactiveProps({ lines: [{ ...FORM_LINE }], limitBps, mayTypeRate });
	component = mount(QuoteLinesEditor as never, { target, props });
	flushSync();
}
const field = (label: string) =>
	[...target.querySelectorAll<HTMLInputElement>('input')].find(
		(i) => i.labels?.[0]?.textContent?.trim().startsWith(label) ?? false
	);
const type = (el: HTMLInputElement, value: string) => {
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	el.dispatchEvent(new Event('change', { bubbles: true }));
	el.dispatchEvent(new Event('blur', { bubbles: true }));
	flushSync();
};

// the form puts a line Go refuses (a product with no HSN, `items[i].product_id`) on `items`: the lines are that field
it("the lines are the quotation form's items field, so a refused line is said under them", () => {
	render(false);
	expect(target.querySelector('fieldset[name="items"]')).not.toBeNull();
});

describe('a typed rate on a quote line', () => {
	it('is offered only to a caller who may type one', () => {
		render(false);
		expect(field('Rate')).toBeUndefined();
		unmount(component!);
		component = undefined;
		render(true);
		expect(field('Rate')).toBeDefined();
	});

	it('takes the place of the discount, and says what the line sells at and the discount it makes', () => {
		render(true, 500);
		type(field('Rate')!, '82.80');
		expect(props.lines[0]!.rate_rupees).toBe(82.8);
		expect(props.lines[0]!.discount_pct).toBe(0);
		expect(field('Discount')!.disabled).toBe(true);
		expect(target.textContent).toContain('sells at ₹82.80');
		expect(target.textContent).toContain('(8% off)');
		expect(target.textContent).toContain('Above your limit: the order needs an approval');
	});
});

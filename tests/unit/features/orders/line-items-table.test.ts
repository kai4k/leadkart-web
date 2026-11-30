/**
 * The lines of a record (RW2-M13): Go does not forbid two lines of the same product, so the table must draw both
 * (a key on the product id is Svelte's `each_key_duplicate`, which takes the whole detail down). The table is the shared
 * `LinesTable`; the orders view-model says which columns and rows an order's lines have.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import LinesTable from '#lib/components/data/LinesTable.svelte';
import {
	LINE_TABLE_COLUMNS,
	lineTableFooter,
	lineTableRows
} from '#lib/features/orders/view-models.ts';
import { fakeOrderLine } from '../../../support/fake/vitest.ts';

const line = fakeOrderLine(
	{
		product_id: '00000000-0000-4000-8000-000000000050',
		sku: 'AMX-500',
		quantity: 10,
		unit_sale_paise: 12_500,
		gst_rate_bps: 1200
	},
	{ seed: 'line-items-table' }
);

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

describe('an order’s lines in the shared LinesTable', () => {
	it('draws two lines of the same product', () => {
		const target = document.body.appendChild(document.createElement('div'));
		component = mount(LinesTable, {
			target,
			props: {
				heading: 'Lines',
				hideHeading: true,
				columns: LINE_TABLE_COLUMNS,
				rows: lineTableRows([line, { ...line, quantity: 2 }]),
				footer: lineTableFooter({
					subtotal_paise: 150_000,
					tax_paise: 18_000,
					grand_total_paise: 168_000
				})
			}
		});
		flushSync();
		expect(target.querySelectorAll('tbody tr')).toHaveLength(2);
		// the item names itself and its SKU on a second line
		expect(target.querySelector('tbody tr')?.textContent).toContain('AMX-500');
		// Go's totals are shown as sent, never re-added from the lines
		expect(target.querySelector('tfoot')?.textContent).toContain('1,680');
		// the table names itself (its caption, and its scroll region when it scrolls sideways): the block around it is
		// no second landmark of the same name (axe landmark-unique, a bill's seven columns scroll)
		expect(target.querySelector('section[aria-label], section[aria-labelledby]')).toBeNull();
		expect(target.querySelector('caption')?.textContent).toBe('Lines');
	});
});

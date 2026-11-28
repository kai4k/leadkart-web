/**
 * The lines of a record (RW2-M13): Go does not forbid two lines of the same product, so the table must draw both
 * (a key on the product id is Svelte's `each_key_duplicate`, which takes the whole detail down).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import LineItemsTable from '#lib/features/orders/components/LineItemsTable.svelte';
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

describe('LineItemsTable', () => {
	it('draws two lines of the same product', () => {
		const target = document.body.appendChild(document.createElement('div'));
		component = mount(LineItemsTable, {
			target,
			props: {
				items: [line, { ...line, quantity: 2 }],
				caption: 'Lines',
				totals: { subtotal_paise: 150_000, tax_paise: 18_000, grand_total_paise: 168_000 }
			}
		});
		flushSync();
		expect(target.querySelectorAll('tbody tr')).toHaveLength(2);
		// Go's totals are shown as sent, never re-added from the lines
		expect(target.querySelector('tfoot')?.textContent).toContain('1,680');
	});
});

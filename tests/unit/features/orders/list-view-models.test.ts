import { describe, expect, it } from 'vitest';
import {
	ORDER_STATE_OPTIONS,
	orderListBadge,
	orderListRow
} from '#lib/features/orders/view-models.ts';
import { orderStateSchema, type OrderListItem } from '#lib/features/orders/schemas.ts';

const ITEM: OrderListItem = {
	id: '33333333-3333-4333-8333-333333333333',
	tenant_id: '11111111-1111-4111-8111-111111111111',
	approved_quotation_id: '44444444-4444-4444-8444-444444444444',
	customer_lead_id: '22222222-2222-4222-8222-222222222222',
	state: 'packed',
	items: [
		{ product_id: 'p1', sku: 'A', quantity: 1, unit_sale_paise: 100, gst_rate_bps: 500 },
		{ product_id: 'p2', sku: 'B', quantity: 2, unit_sale_paise: 100, gst_rate_bps: 500 }
	],
	subtotal_paise: 90000,
	tax_paise: 10800,
	grand_total_paise: 100800,
	created_at: '2026-11-26T10:00:00Z'
};

describe('orders list view model', () => {
	it('a row shows the total in rupees from paise, the item count and a short reference', () => {
		const row = orderListRow(ITEM);
		expect(row.id).toBe(ITEM.id);
		expect(row.ref).toBe('#33333333');
		expect(row.total).toContain('1,008.00');
		expect(row.itemsLabel).toBe('2 items');
		expect(row.state).toBe('packed');
	});

	it('every state Go names has a badge and a filter option', () => {
		for (const state of orderStateSchema.options) {
			expect(orderListBadge(state).label).not.toBe('');
			expect(ORDER_STATE_OPTIONS.map((o) => o.value)).toContain(state);
		}
	});
});

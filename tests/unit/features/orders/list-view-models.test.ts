import { describe, expect, it } from 'vitest';
import {
	ORDER_STATE_OPTIONS,
	orderListBadge,
	orderListParams,
	orderListRow,
	shortDate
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

	it('a row carries its badge and its created date, so the template only reads row fields', () => {
		const row = orderListRow(ITEM);
		expect(row.badge).toEqual(orderListBadge('packed'));
		expect(row.createdLabel).toBe(shortDate(ITEM.created_at));
	});

	it('every state Go names has a badge and a filter option', () => {
		for (const state of orderStateSchema.options) {
			expect(orderListBadge(state).label).not.toBe('');
			expect(ORDER_STATE_OPTIONS.map((o) => o.value)).toContain(state);
		}
	});
});

describe('orderListParams: the URL filters as the list call', () => {
	const LEAD = '22222222-2222-4222-8222-222222222222';

	it('an empty filter set asks for everything', () => {
		expect(orderListParams({})).toEqual({
			status: undefined,
			customer_lead_id: undefined,
			placed_from: undefined,
			placed_to: undefined
		});
	});

	it('passes a real state, a real customer id and a placed range through', () => {
		expect(
			orderListParams({
				status: 'packed',
				customer_lead_id: LEAD,
				placed_from: '2026-11-01',
				placed_to: '2026-11-30'
			})
		).toEqual({
			status: 'packed',
			customer_lead_id: LEAD,
			placed_from: '2026-11-01',
			placed_to: '2026-11-30'
		});
	});

	it('a status that is no state is no status', () => {
		expect(orderListParams({ status: 'bogus' }).status).toBeUndefined();
	});

	it('a customer that is no uuid is dropped (Go would answer 400 invalid_customer_lead_id)', () => {
		expect(orderListParams({ customer_lead_id: 'not-a-lead' }).customer_lead_id).toBeUndefined();
	});

	it('an inverted placed range is dropped whole (Go would answer 400 invalid_placed_range)', () => {
		const p = orderListParams({ placed_from: '2026-12-01', placed_to: '2026-11-01' });
		expect(p.placed_from).toBeUndefined();
		expect(p.placed_to).toBeUndefined();
	});

	it('a one-sided range and a same-day range stand', () => {
		expect(orderListParams({ placed_from: '2026-11-01' }).placed_from).toBe('2026-11-01');
		const same = orderListParams({ placed_from: '2026-11-01', placed_to: '2026-11-01' });
		expect(same.placed_from).toBe('2026-11-01');
		expect(same.placed_to).toBe('2026-11-01');
	});

	it('a list value (a repeated query key) is no value', () => {
		expect(orderListParams({ status: ['packed', 'confirmed'] }).status).toBeUndefined();
	});
});

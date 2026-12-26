/**
 * The reorder screen's bulk order: one order per supplier, shortages without one skipped, and a retry after a failure
 * sends only the failed supplier, under the same command id.
 */
import { describe, expect, it, vi } from 'vitest';
import { orderEach, planReorder } from '#lib/features/purchase/bulk-reorder.ts';
import type { ReorderSuggestion } from '#lib/features/purchase/schemas.ts';

const short = (item: string, supplier?: string, rate?: number): ReorderSuggestion => ({
	kind: 'product',
	item_id: item,
	name: item.toUpperCase(),
	on_hand: 1,
	reorder_level: 10,
	on_order: 0,
	suggested_qty: 9,
	...(supplier ? { last_supplier_id: supplier, last_supplier_name: `Sup ${supplier}` } : {}),
	...(rate === undefined ? {} : { last_rate_paise: rate })
});

describe('planReorder', () => {
	it('makes one order per supplier and skips the rows without one', () => {
		const plan = planReorder([
			short('a', 's1', 1250),
			short('b', 's2'),
			short('c'),
			short('d', 's1', 300)
		]);
		expect(plan.skipped).toEqual(['C']);
		expect(plan.orders.map((o) => [o.supplierId, o.unpriced])).toEqual([
			['s1', false],
			['s2', true]
		]);
		expect(plan.orders[0]?.body.lines).toEqual([
			{ kind: 'product', item_id: 'a', ordered_qty: 9, free_qty: 0, rate_paise: 1250 },
			{ kind: 'product', item_id: 'd', ordered_qty: 9, free_qty: 0, rate_paise: 300 }
		]);
	});
});

describe('orderEach', () => {
	it('carries on past a failed supplier, and the retry reuses only its command id', async () => {
		const { orders } = planReorder([short('a', 's1'), short('b', 's2'), short('c', 's3')]);
		const ids = new Map<string, string>();
		const idFor = (supplier: string) => {
			const id = ids.get(supplier) ?? crypto.randomUUID();
			ids.set(supplier, id);
			return id;
		};
		const send = vi.fn((body: { supplier_id: string }, _id: string) =>
			body.supplier_id === 's2' && send.mock.calls.length < 4
				? Promise.reject(new Error('lost'))
				: Promise.resolve()
		);

		const first = await orderEach(orders, idFor, send);
		expect(first.made.map((o) => o.supplierId)).toEqual(['s1', 's3']);
		expect(first.failed.map((f) => f.order.supplierId)).toEqual(['s2']);

		const again = await orderEach(
			first.failed.map((f) => f.order),
			idFor,
			send
		);
		expect(again.failed).toEqual([]);
		expect(send).toHaveBeenCalledTimes(4);
		expect(send.mock.calls[3]?.[1]).toBe(send.mock.calls[1]?.[1]);
		expect(new Set(send.mock.calls.map((c) => c[1])).size).toBe(3);
	});
});

import { describe, expect, it } from 'vitest';
import { stockTray } from '#lib/features/orders/stock.ts';

const stock = (over: Record<string, unknown>) => ({
	stock: { state: 'short', shortfalls: [], stalled: false, ...over } as never
});

describe('stockTray', () => {
	it.each(['none', 'held'])('says nothing for %s stock', (state) => {
		expect(stockTray(stock({ state }))).toBeNull();
	});

	it('says nothing when Go sends no stock', () => {
		expect(stockTray({ stock: undefined })).toBeNull();
	});

	it('is moving while the reservation is awaited, and says when it stalled', () => {
		expect(stockTray(stock({ state: 'awaiting', stalled: true }))).toEqual({
			kind: 'moving',
			stalled: true
		});
	});

	it('lists what is short, and names the batch that misses a field', () => {
		const vm = stockTray(
			stock({
				shortfalls: [
					{
						product_id: 'p1',
						sku: 'PCM-650',
						description: 'Paracetamol 650',
						requested_quantity: 20,
						available_quantity: 5
					}
				],
				gap: { batch_id: 'b1', batch_number: 'B-77', field: 'mfg_date' }
			})
		);
		expect(vm).toMatchObject({
			kind: 'short',
			lines: [{ label: 'PCM-650 Paracetamol 650', detail: '5 of 20 in stock' }]
		});
		expect(vm?.kind === 'short' && vm.gap).toContain('B-77');
	});
});

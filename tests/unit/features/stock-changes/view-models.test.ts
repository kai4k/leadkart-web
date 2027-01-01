import { describe, expect, it } from 'vitest';
import {
	stockChangeDecisionLine,
	stockChangePacks,
	stockChangeRow,
	stockChangeTitle
} from '#lib/features/stock-changes/view-models.ts';
import type { StockChange } from '#lib/features/stock-changes/schemas.ts';
import { StockChangeDto } from '#lib/api/generated/contract/schema/StockChangeDto.ts';
import { fake } from '../../../support/fake/vitest.ts';

const change = (over: Partial<StockChange> = {}) =>
	fake(StockChangeDto, {
		state: 'pending',
		type: 'write_off',
		quantity: 20,
		reason: 'Water damage',
		batch: { number: 'B123' },
		product: { name: 'Paracetamol' },
		requested_by_name: 'Asha',
		...over
	});

describe('stock changes', () => {
	it('names the change, the product and the batch; an adjustment says which way', () => {
		expect(stockChangeTitle(change())).toBe('Stock write-off · Paracetamol B123');
		expect(stockChangePacks(change())).toBe('20 packs');
		expect(stockChangePacks(change({ type: 'adjustment', direction: 'down', quantity: 1 }))).toBe(
			'−1 pack'
		);
		expect(stockChangePacks(change({ type: 'adjustment', direction: 'up' }))).toBe('+20 packs');
	});

	it('a manual stock in or out is named', () => {
		expect(stockChangeTitle(change({ type: 'inbound' }))).toBe('Stock in · Paracetamol B123');
		expect(stockChangeTitle(change({ type: 'outbound' }))).toBe('Stock out · Paracetamol B123');
	});

	it('the queue row says who asked; the own row does not', () => {
		expect(stockChangeRow(change(), 'queue').sub).toBe('Asha: 20 packs · Water damage');
		expect(stockChangeRow(change(), 'mine').sub).toBe('20 packs · Water damage');
	});

	it('a decided request says by whom, and why when rejected', () => {
		expect(stockChangeDecisionLine(change())).toBeNull();
		expect(
			stockChangeDecisionLine(
				change({ state: 'rejected', decided_by_name: 'Ravi', decision_reason: 'Recount' })
			)
		).toBe('Rejected by Ravi: Recount');
	});
});

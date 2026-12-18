import { describe, expect, it } from 'vitest';
import { buyerName, purchaseListParams } from '#lib/features/marketplace/view-models.ts';

describe('bought by', () => {
	const names = new Map([['m2', { display_name: 'Neha Verma' }]]);
	it('says You for the caller, a name from the directory, and A teammate without one', () => {
		expect(buyerName('m1', 'm1', names)).toBe('You');
		expect(buyerName('m2', 'm1', names)).toBe('Neha Verma');
		expect(buyerName('m3', 'm1', names)).toBe('A teammate');
		expect(buyerName('m2', 'm1', undefined)).toBe('A teammate');
	});
});

describe('the purchases request', () => {
	it('sends the filters, the search and the sort Go offers', () => {
		expect(
			purchaseListParams(
				{ state: ['failed'], pricing_mode: ['complimentary'], purchased_from: '2026-12-01' },
				'pune',
				'purchased_at:asc'
			)
		).toEqual({
			state: ['failed'],
			pricing_mode: ['complimentary'],
			purchased_from: '2026-12-01',
			q: 'pune',
			sort: 'purchased_at:asc'
		});
	});
});

import { describe, expect, it } from 'vitest';
import { pickingRows } from '#lib/features/orders/view-models.ts';
import { formatDate } from '#lib/utils/format.ts';

describe('pickingRows', () => {
	it('gives the packer the product, its batch and expiry, and how many to take', () => {
		const expiry = '2028-03-31T00:00:00Z';
		expect(
			pickingRows([
				{ product_name: 'Amox 500', batch_number: 'B7', expiry_date: expiry, quantity: 12 }
			])
		).toEqual([[{ text: 'Amox 500', sub: `Batch B7 · Exp ${formatDate(expiry)}` }, 12]]);
	});
});

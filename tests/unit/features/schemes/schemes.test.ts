import { describe, expect, it } from 'vitest';
import {
	itemToLineForm,
	lineFormToRequest,
	lineTableRows
} from '#lib/features/orders/view-models.ts';
import { toUpdateRequest } from '#lib/features/schemes/view-models.ts';
import { fakeOrderLine } from '../../../support/fake/vitest.ts';

const line = () => itemToLineForm({ ...fakeOrderLine(), quantity: 20 });

describe('free-quantity schemes', () => {
	it('sends a chosen scheme and drops "none"', () => {
		expect(lineFormToRequest({ ...line(), scheme_id: 's1' })).toMatchObject({ scheme_id: 's1' });
		expect(lineFormToRequest({ ...line(), scheme_id: 'none' })).not.toHaveProperty('scheme_id');
	});

	it('shows the free units apart, or as a discount on what ships', () => {
		const paid = { ...fakeOrderLine(), quantity: 10, unit_sale_paise: 100 };
		expect(lineTableRows([{ ...paid, free_quantity: 1 }])[0]![1]).toBe('10 + 1 free');
		const [row] = lineTableRows([
			{ ...paid, free_quantity: 1, display_quantity: 11, scheme_discount_paise: 100 }
		]);
		expect(row![1]).toBe(11);
		expect(row![4]).toMatchObject({ sub: expect.stringContaining('Scheme discount') });
	});

	it('removes the end date with an empty string', () => {
		const sent = toUpdateRequest(
			{
				name: 'n',
				product_id: 'p1',
				buy_quantity: 10,
				free_quantity: 1,
				applies_to: 'all',
				customers: [],
				valid_from: '2026-01-01'
			},
			3
		);
		expect(sent).toEqual({ name: 'n', valid_to: '', applies_to: 'all', expected_version: 3 });
	});
});

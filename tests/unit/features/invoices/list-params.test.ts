import { describe, expect, it } from 'vitest';
import { invoiceListParams } from '#lib/features/invoices/view-models.ts';

describe('invoiceListParams', () => {
	it('sends the URL filters, the sort and the search as the one field its shape names', () => {
		const url = { status: 'overdue', issued_from: '2026-01-01', issued_to: '2026-01-31' };
		expect(invoiceListParams(url, 'INV-12', 'issued_at:asc')).toEqual({
			...url,
			number: 'INV-12',
			sort: 'issued_at:asc'
		});
		expect(invoiceListParams({}, 'Gupta', 'issued_at:desc')).toEqual({
			customer: 'Gupta',
			sort: 'issued_at:desc'
		});
	});
});

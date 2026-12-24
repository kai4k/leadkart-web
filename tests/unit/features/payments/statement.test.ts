import { describe, expect, it } from 'vitest';
import { documentHref } from '#lib/features/documents/view-models.ts';
import { drCr, financialYearToDate, periodError } from '#lib/features/payments/statement.ts';

describe('customer statement', () => {
	it('says which side a balance is on', () => {
		expect(drCr(60000)).toContain('600.00 Dr');
		expect(drCr(-60000)).toContain('600.00 Cr');
		expect(drCr(0)).not.toMatch(/Dr|Cr/);
	});

	it('starts on 1 April of the financial year', () => {
		expect(financialYearToDate('2026-03-31')).toEqual({ start: '2025-04-01', end: '2026-03-31' });
		expect(financialYearToDate('2026-04-01')).toEqual({ start: '2026-04-01', end: '2026-04-01' });
	});

	it('holds back a range Go would refuse', () => {
		expect(periodError('2027-04-01', '2028-03-31')).toBeNull(); // 366 days
		expect(periodError('2027-04-01', '2028-04-01')).not.toBeNull();
		expect(periodError('2026-04-02', '2026-04-01')).not.toBeNull();
	});

	it('puts the range on the document link', () => {
		const source = {
			kind: 'customer-statement' as const,
			id: 'lead',
			period: { from: '2026-04-01', to: '2026-12-24' }
		};
		expect(documentHref(source, { variant: 'print' }, 'c1')).toBe(
			'/open/documents/customer-statement/lead?variant=print&from=2026-04-01&to=2026-12-24&ctx=c1'
		);
	});
});

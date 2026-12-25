import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import { rowHref } from '#lib/features/reports/row-href.ts';
import { sortValueOf, toReportView } from '#lib/features/reports/view-models.ts';
import { salesReport } from './fixture';

describe('report view model', () => {
	it('toReportView formats money from paise, rates from bps and dates once', () => {
		const view = toReportView(salesReport());
		expect(view.rows[0]?.text).toEqual({
			number: 'INV-1',
			date: '18 Nov 2026',
			rate: '18%',
			value: '₹1,500.00'
		});
		expect(view.periodLabel).toBe('1 Nov 2026 to 30 Nov 2026');
	});

	it('totals come from the envelope, not a client sum', () => {
		expect(toReportView(salesReport(2)).totals).toEqual([
			{ key: 'value', label: 'Value', priority: 1, text: '₹9,999.00' }
		]);
	});

	it('sortValueOf sorts money numerically and dates chronologically', () => {
		const row = (values: Record<string, unknown>) => ({ id: '', values, text: {} });
		const money = sortValueOf({ key: 'v', kind: 'money' });
		expect(money(row({ v: 900 }))).toBeLessThan(money(row({ v: 10_000 })) as number);
		const date = sortValueOf({ key: 'd', kind: 'date' });
		expect(String(date(row({ d: '2026-02-01' }))) < String(date(row({ d: '2026-11-01' })))).toBe(
			true
		);
	});

	it('rowHref links orders, bills and debit notes', () => {
		const id = 'x';
		expect(rowHref({ kind: 'order', id })).toContain('/orders/orders/x');
		expect(rowHref({ kind: 'bill', id })).toContain('/purchase/bills/x');
		expect(rowHref({ kind: 'debit_note', id })).toContain('/purchase/returns/x');
	});
});

import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import { rowHref } from '#lib/features/reports/row-href.ts';
import { REPORTS } from '#lib/features/reports/report-catalogue.ts';
import {
	drillOf,
	reportParams,
	sortValueOf,
	toReportView
} from '#lib/features/reports/view-models.ts';
import { groupedReport, salesReport } from './report-fixtures';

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

	it('reportParams sends compare only with a group, and only a sort the grouping has', () => {
		const entry = REPORTS['sales-register'];
		const read = (search: string) =>
			reportParams(entry, new URLSearchParams(search), {}, '2026-12-25');
		expect(read('compare=previous_year&sort=date:asc')).toMatchObject({ sort: 'date:asc' });
		expect(read('compare=previous_year')).not.toHaveProperty('compare');
		expect(read('group=customer&compare=previous_year&sort=total:desc')).toMatchObject({
			compare: 'previous_year',
			sort: 'total:desc'
		});
		expect(read('group=customer&sort=date:asc')).not.toHaveProperty('sort');
		expect(read('sort=:asc')).not.toHaveProperty('sort');
		// day-book is the same read without the framework
		expect(
			reportParams(REPORTS['day-book'], new URLSearchParams('sort=date:asc'), {}, '2026-12-25')
		).not.toHaveProperty('sort');
	});

	it('writes the earlier figure and the change beside a compared value', () => {
		const view = toReportView(groupedReport());
		expect(view.rows[0]?.text.value).toBe('₹1,500.00 (was ₹1,200.00, +25%)');
		expect(view.rows[1]?.text.value).toBe('₹1.00 (was ₹0.00, New)');
		expect(view.totals[0]?.was).toBe('was ₹1,200.00');
		expect(view.compareLabel).toBe('1 Oct 2026 to 31 Oct 2026');
	});

	it('drills a group into its filter: people in page state, the rest in the URL', () => {
		const entry = REPORTS['sales-register'];
		const url = new URLSearchParams('group=customer&compare=previous_year&sort=total:desc&to=x');
		const row = (values: Record<string, unknown>) => ({ values });
		const byCustomer = drillOf(entry, 'customer', row({ ids: { customer_lead_id: 'c1' } }), url);
		expect(byCustomer?.picked).toEqual({ key: 'customer_id', value: 'c1' });
		expect(String(byCustomer?.search)).toBe('to=x');
		expect(String(drillOf(entry, 'document', row({ key: 'invoice' }), url)?.search)).toBe(
			'to=x&kind=invoice'
		);
		expect(drillOf(entry, 'document', row({ key: 'cancellation_note' }), url)).toBeUndefined();
		expect(drillOf(entry, 'customer', row({}), url)).toBeUndefined();
		expect(drillOf(REPORTS['purchase-lines'], 'item', row({ key: 'x' }), url)).toBeUndefined();
		// a report with no picker for the id has nowhere to put it: no drill
		expect(drillOf(entry, 'product', row({ ids: { product_id: 'p1' } }), url)).toBeUndefined();
	});

	it('rowHref links orders, bills and debit notes', () => {
		const id = 'x';
		expect(rowHref({ kind: 'order', id })).toContain('/orders/orders/x');
		expect(rowHref({ kind: 'bill', id })).toContain('/purchase/bills/x');
		expect(rowHref({ kind: 'debit_note', id })).toContain('/purchase/returns/x');
	});
});

import { reportSchema } from '#lib/features/reports/schemas.ts';

const ID = '00000000-0000-4000-8000-000000000001';

export const salesReport = (rows = 1) =>
	reportSchema.parse({
		key: 'sales-register',
		title: 'Sales register',
		period: { from: '2026-11-01', to: '2026-11-30' },
		generated_at: '2026-12-01T10:00:00Z',
		columns: [
			{ key: 'number', label: 'Number', kind: 'text', total: false, priority: 1 },
			{ key: 'date', label: 'Date', kind: 'date', total: false, priority: 2 },
			{ key: 'rate', label: 'Rate', kind: 'rate', total: false, priority: 3 },
			{ key: 'value', label: 'Value', kind: 'money', total: true, priority: 1 }
		],
		rows: Array.from({ length: rows }, (_, i) => ({
			ref: { kind: 'order', id: ID },
			number: `INV-${i + 1}`,
			date: '2026-11-18',
			rate: 1800,
			value: 150000
		})),
		// Go's figure, deliberately not the sum of the rows
		totals: rows ? { value: 999900 } : {},
		row_count: rows,
		has_more: false
	});

/** Grouped by customer and compared with the period before. */
export const groupedReport = () =>
	reportSchema.parse({
		key: 'sales-register',
		title: 'Sales register',
		period: { from: '2026-11-01', to: '2026-11-30' },
		compare_period: { from: '2026-10-01', to: '2026-10-31' },
		generated_at: '2026-12-01T10:00:00Z',
		group: 'customer',
		sort: { key: 'value', dir: 'desc' },
		dimensions: [{ key: 'customer', label: 'Customer' }],
		columns: [
			{ key: 'customer', label: 'Customer', kind: 'text', total: false, priority: 1 },
			{ key: 'value', label: 'Value', kind: 'money', total: true, priority: 1, compare: true }
		],
		rows: [
			{
				key: ID,
				ids: { customer_lead_id: ID },
				customer: 'Acme Pharma',
				value: 150000,
				compare: { value: 120000 },
				delta: { value: 30000 },
				delta_bps: { value: 2500 }
			},
			{
				key: 'new',
				customer: 'New Buyer',
				value: 100,
				compare: { value: 0 },
				delta: { value: 100 },
				delta_bps: { value: null }
			}
		],
		totals: { value: 150100 },
		compare_totals: { value: 120000 },
		row_count: 2,
		has_more: false
	});

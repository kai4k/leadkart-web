/** Every report, once: its route, Go path, export permission and filters. The routes and the catalogue read this. */
import type { FilterBarField } from '#lib/components/data/FilterBar.svelte';
import { EXPORT_ACCESS } from '#lib/config/nav.ts';
import { GST_SLAB_OPTIONS } from '#lib/utils/gst-slabs.ts';
import { GST_STATE_OPTIONS } from '#lib/utils/gst-states.ts';
import { PERIOD_PRESETS, type PeriodPresetKey } from '#lib/utils/period-presets.ts';
import type { ReportEntry, ReportKey } from './view-models';

const PRESETS: readonly PeriodPresetKey[] = PERIOD_PRESETS.map((p) => p.key);

const select = (key: string, label: string, options: [string, string][]): FilterBarField => ({
	key,
	label,
	type: 'select',
	options: options.map(([value, text]) => ({ value, label: text }))
});

/** Report contract v1: group, compare, and the saved-view list key with Go's column keys. */
const framework = (
	listKey: string,
	groups: [string, string][],
	columns: string,
	totals: string
) => ({
	framework: { listKey, columns: columns.split(' '), totals: totals.split(' ') },
	grouping: [
		select('group', 'Group by', groups),
		select('compare', 'Compare with', [
			['previous_period', 'Previous period'],
			['previous_year', 'Previous year']
		])
	]
});

const salesRegister = framework(
	'reports.sales-register',
	[
		['customer', 'Customer'],
		['seller', 'Seller'],
		['place_of_supply', 'Place of supply'],
		['document', 'Document']
	],
	'date document number customer gstin place_of_supply seller taxable cgst sgst igst round_off total',
	'taxable cgst sgst igst round_off total'
);

const purchaseRegister = framework(
	'reports.purchase-register',
	[
		['supplier', 'Supplier'],
		['document', 'Document'],
		['rate', 'GST rate']
	],
	'date document number supplier gstin supplier_state invoice_number rate taxable cgst sgst igst tax itc_eligible itc held tcs',
	'taxable cgst sgst igst tax itc tcs'
);

const purchaseLines = framework(
	'reports.purchase-lines',
	[
		['item', 'Item'],
		['hsn', 'HSN']
	],
	'date supplier drug_licence invoice_number item hsn batch mfg expiry qty free_qty rate taxable tax',
	'qty free_qty taxable tax'
);

const sales = {
	group: 'sales',
	path: '/v1/orders/reports/sales-registers',
	exportAccess: EXPORT_ACCESS.salesReports,
	presets: PRESETS,
	filters: [
		select('kind', 'Kind', [
			['invoice', 'Invoice'],
			['credit_note', 'Credit note']
		]),
		{
			key: 'place_of_supply',
			label: 'Place of supply',
			type: 'select',
			options: [...GST_STATE_OPTIONS]
		},
		select('registered', 'Customer GSTIN', [
			['true', 'Registered'],
			['false', 'Unregistered']
		])
	],
	pickers: [
		{ key: 'customer_id', label: 'Customer' },
		{ key: 'seller_id', label: 'Sales person' }
	]
} satisfies Partial<ReportEntry>;

const supplier = [{ key: 'supplier_id', label: 'Supplier' }];

const purchase = {
	group: 'purchase',
	exportAccess: EXPORT_ACCESS.purchaseReports,
	presets: PRESETS,
	defaultPreset: 'this-month',
	pickers: supplier
} satisfies Partial<ReportEntry>;

/** GSTR-1 and GSTR-3B are read by return period (`ReturnPeriodField`), not the bar's presets. */
const gst = {
	group: 'gst',
	exportAccess: EXPORT_ACCESS.gstReports,
	presets: [],
	defaultPreset: 'last-month',
	filters: [],
	sortable: false
} satisfies Partial<ReportEntry>;

export const REPORTS: Record<ReportKey, ReportEntry> = {
	'sales-register': {
		...sales,
		framework: salesRegister.framework,
		filters: [...sales.filters, ...salesRegister.grouping],
		key: 'sales-register',
		route: 'reportsSalesRegister',
		defaultPreset: 'this-month'
	},
	'day-book': { ...sales, key: 'day-book', route: 'reportsDayBook', defaultPreset: 'today' },
	'gstr-1': {
		...gst,
		key: 'gstr-1',
		route: 'reportsGstr1',
		path: '/v1/orders/reports/gstr-1-returns',
		sortable: true
	},
	'gstr-3b': {
		...gst,
		key: 'gstr-3b',
		route: 'reportsGstr3b',
		path: '/v1/orders/reports/gstr-3b-returns'
	},
	'purchase-register': {
		...purchase,
		key: 'purchase-register',
		route: 'reportsPurchaseRegister',
		path: '/v1/purchase/reports/purchase-registers',
		filters: [
			select('kind', 'Kind', [
				['bill', 'Bill'],
				['debit_note', 'Debit note']
			]),
			select('itc', 'Input tax credit', [
				['eligible', 'Eligible'],
				['ineligible', 'Ineligible']
			]),
			{ key: 'rate_bps', label: 'GST rate', type: 'select', options: [...GST_SLAB_OPTIONS] },
			...purchaseRegister.grouping
		],
		framework: purchaseRegister.framework
	},
	'purchase-lines': {
		...purchase,
		key: 'purchase-lines',
		route: 'reportsPurchaseLines',
		path: '/v1/purchase/reports/purchase-lines',
		filters: [
			select('item_kind', 'Item', [
				['product', 'Product'],
				['material', 'Material']
			]),
			...purchaseLines.grouping
		],
		framework: purchaseLines.framework
	},
	'itc-summary': {
		...gst,
		key: 'itc-summary',
		group: 'purchase',
		route: 'reportsItcSummary',
		path: '/v1/purchase/reports/itc-summaries',
		presets: ['this-fy', 'last-fy', 'this-quarter', 'last-quarter'],
		defaultPreset: 'this-fy'
	}
};

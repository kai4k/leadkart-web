/** Every report, once: its route, Go path, export permission and filters. The routes and the catalogue read this. */
import type { FilterBarField } from '#lib/components/data/FilterBar.svelte';
import { EXPORT_ACCESS } from '#lib/config/nav.ts';
import { CALL_OUTCOME_LABEL } from '#lib/utils/wire-labels.ts';
import { GST_SLAB_OPTIONS } from '#lib/utils/gst-slabs.ts';
import { GST_STATE_OPTIONS } from '#lib/utils/gst-states.ts';
import { PERIOD_PRESETS, type PeriodPresetKey } from '#lib/utils/period-presets.ts';
import type { ReportEntry, ReportKey, ReportPath } from './view-models';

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
	totals: string,
	compare = true
) => ({
	framework: { listKey, columns: columns.split(' '), totals: totals.split(' ') },
	grouping: [
		...(groups.length ? [select('group', 'Group by', groups)] : []),
		...(groups.length && compare
			? [
					select('compare', 'Compare with', [
						['previous_period', 'Previous period'],
						['previous_year', 'Previous year']
					])
				]
			: [])
	]
});

const itcSummary = framework(
	'reports.itc-summary',
	[],
	'month taxable eligible_cgst eligible_sgst eligible_igst reversed_cgst reversed_sgst reversed_igst net_itc held_itc',
	'taxable eligible_cgst eligible_sgst eligible_igst reversed_cgst reversed_sgst reversed_igst net_itc held_itc'
);

const toggle = (key: string, label: string): FilterBarField => ({ key, label, type: 'boolean' });

type Extra = Pick<ReportEntry, 'key' | 'route' | 'defaultPreset'> &
	Partial<Pick<ReportEntry, 'filters' | 'pickers'>>;

/** A framework report: its own filters come first, then group and compare. */
const report = (
	family: Pick<ReportEntry, 'group' | 'exportAccess'> & { api: string },
	extra: Extra,
	shape: ReturnType<typeof framework>
): ReportEntry => ({
	group: family.group,
	exportAccess: family.exportAccess,
	path: `/v1/${family.api}/reports/${extra.key}` as ReportPath,
	presets: PRESETS,
	framework: shape.framework,
	...extra,
	filters: [...(extra.filters ?? []), ...shape.grouping]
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
			['credit_note', 'Credit or debit note']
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

/** The day book is the sales register over one day. */
const register = {
	...sales,
	framework: salesRegister.framework,
	filters: [...sales.filters, ...salesRegister.grouping]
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

const salesFamily = {
	api: 'orders',
	group: 'sales',
	exportAccess: EXPORT_ACCESS.salesReports
} as const;
const stockFamily = {
	api: 'inventory',
	group: 'stock',
	exportAccess: EXPORT_ACCESS.stockReports
} as const;
const crmFamily = { api: 'crm', group: 'crm', exportAccess: EXPORT_ACCESS.crmReports } as const;

const customer = { key: 'customer_id', label: 'Customer' };
const salesPeople = sales.pickers;
const product = [{ key: 'product_id', label: 'Product' }];
const rep = [{ key: 'rep', label: 'Rep' }];
const manufacturer: FilterBarField = {
	key: 'manufacturer',
	label: 'Manufacturer',
	type: 'text',
	maxLength: 200
};
const source = select('source', 'Source', [
	['purchased', 'Purchased'],
	['manual', 'Manual'],
	['imported', 'Imported']
]);
const CUSTOMER: [string, string] = ['customer', 'Customer'];
const PRODUCT: [string, string] = ['product', 'Product'];
const BATCH: [string, string] = ['batch', 'Batch'];

const CALL_OUTCOMES = Object.entries(CALL_OUTCOME_LABEL);
const batchColumns = 'date number customer product batch expiry quantity returned_quantity';

export const REPORTS: Record<ReportKey, ReportEntry> = {
	'sales-lines': report(
		salesFamily,
		{
			key: 'sales-lines',
			route: 'reportsSalesLines',
			defaultPreset: 'this-month',
			pickers: salesPeople
		},
		framework(
			'reports.sales-lines',
			[
				CUSTOMER,
				['seller', 'Seller'],
				['territory', 'District'],
				['place_of_supply', 'Place of supply'],
				PRODUCT,
				['hsn', 'HSN'],
				['scheme', 'Scheme']
			],
			'date document number customer district place_of_supply seller product sku hsn scheme quantity free_quantity returned_quantity taxable cgst sgst igst total',
			'quantity free_quantity returned_quantity taxable cgst sgst igst total'
		)
	),
	'sales-batches': report(
		salesFamily,
		{
			key: 'sales-batches',
			route: 'reportsSalesBatches',
			defaultPreset: 'this-month',
			pickers: salesPeople
		},
		framework(
			'reports.sales-batches',
			[BATCH, PRODUCT, CUSTOMER],
			batchColumns,
			'quantity returned_quantity'
		)
	),
	'scheduled-drug-sales': report(
		salesFamily,
		{
			key: 'scheduled-drug-sales',
			route: 'reportsScheduledDrugSales',
			defaultPreset: 'this-month',
			pickers: salesPeople
		},
		framework(
			'reports.scheduled-drug-sales',
			[PRODUCT, BATCH, CUSTOMER],
			`${batchColumns} address drug_licences manufacturer drug_schedule`,
			'quantity returned_quantity'
		)
	),
	collections: report(
		salesFamily,
		{
			key: 'collections',
			route: 'reportsCollections',
			defaultPreset: 'this-month',
			pickers: salesPeople
		},
		framework(
			'reports.collections',
			[CUSTOMER, ['method', 'Method']],
			'date number customer method amount applied on_account refunded recorded_by',
			'amount applied on_account refunded'
		)
	),
	'receivable-ageings': report(
		salesFamily,
		// Go reads no seller filter here
		{
			key: 'receivable-ageings',
			route: 'reportsReceivableAgeings',
			defaultPreset: 'today',
			pickers: [customer]
		},
		framework(
			'reports.receivable-ageings',
			[CUSTOMER, ['bucket', 'Age']],
			'number customer issued due not_due days_1_30 days_31_60 days_61_90 over_90 outstanding',
			'not_due days_1_30 days_31_60 days_61_90 over_90 outstanding'
		)
	),
	'discounts-write-offs': report(
		salesFamily,
		{
			key: 'discounts-write-offs',
			route: 'reportsDiscountsWriteOffs',
			defaultPreset: 'this-month',
			pickers: salesPeople
		},
		framework(
			'reports.discounts-write-offs',
			[CUSTOMER, ['kind', 'Kind'], ['state', 'State']],
			'date kind customer number discount write_off_asked written_off requested_by decided_by state',
			'write_off_asked written_off'
		)
	),
	'cheque-bounces': report(
		salesFamily,
		{
			key: 'cheque-bounces',
			route: 'reportsChequeBounces',
			defaultPreset: 'this-month',
			pickers: salesPeople
		},
		framework(
			'reports.cheque-bounces',
			[CUSTOMER],
			'number customer bank amount presentation memo_date reason section_138 notice_due notice_sent settled complaint_filed',
			'amount presentation'
		)
	),
	'msme-outstandings': report(
		{ api: 'purchase', group: 'purchase', exportAccess: EXPORT_ACCESS.purchaseReports },
		{
			key: 'msme-outstandings',
			route: 'reportsMsmeOutstandings',
			defaultPreset: 'today',
			pickers: supplier,
			filters: [
				select('category', 'MSME category', [
					['micro', 'Micro'],
					['small', 'Small']
				]),
				toggle('overdue_only', 'Overdue only')
			]
		},
		framework(
			'reports.msme-outstandings',
			[
				['supplier', 'Supplier'],
				['category', 'MSME category']
			],
			'msme_due supplier category udyam bill_number bill_date agreed_due days_past_msme_due outstanding at_risk_43bh',
			'outstanding at_risk_43bh'
		)
	),
	'stock-summaries': report(
		stockFamily,
		{
			key: 'stock-summaries',
			route: 'reportsStockSummaries',
			defaultPreset: 'this-month',
			pickers: product,
			filters: [manufacturer, toggle('with_movement', 'Only batches that moved')]
		},
		framework(
			'reports.stock-summaries',
			[['manufacturer', 'Manufacturer'], PRODUCT],
			'product batch_number expiry opening in out adjusted closing opening_value closing_value value_known',
			'opening in out adjusted closing opening_value closing_value'
		)
	),
	'stock-positions': report(
		stockFamily,
		{
			key: 'stock-positions',
			route: 'reportsStockPositions',
			defaultPreset: 'today',
			pickers: product,
			filters: [
				manufacturer,
				{ key: 'expiry_from', label: 'Expiry from', type: 'date' },
				{ key: 'expiry_to', label: 'Expiry to', type: 'date' }
			]
		},
		framework(
			'reports.stock-positions',
			[['manufacturer', 'Manufacturer'], PRODUCT],
			'product batch_number expiry closing value_cost value_mrp value_known',
			'closing value_cost value_mrp'
		)
	),
	'near-expiries': report(
		stockFamily,
		// the period's last day is the expiry cut-off
		{
			key: 'near-expiries',
			route: 'reportsNearExpiries',
			defaultPreset: 'this-fy',
			pickers: product,
			filters: [manufacturer]
		},
		framework(
			'reports.near-expiries',
			[
				['expiry_month', 'Expiry month'],
				['manufacturer', 'Manufacturer']
			],
			'expiry product batch_number days_left quantity quarantined value_cost value_mrp value_known',
			'quantity quarantined value_cost value_mrp'
		)
	),
	'dispatch-registers': report(
		{ api: 'dispatch', group: 'dispatch', exportAccess: EXPORT_ACCESS.dispatchReports },
		{
			key: 'dispatch-registers',
			route: 'reportsDispatchRegisters',
			defaultPreset: 'this-month',
			filters: [
				{ key: 'carrier', label: 'Carrier', type: 'text', maxLength: 200 },
				select('status', 'Status', [
					['pending', 'Pending'],
					['dispatching', 'Dispatching'],
					['dispatch_failed', 'Dispatch failed'],
					['dispatched', 'Dispatched'],
					['in_transit', 'In transit'],
					['delivered', 'Delivered'],
					['failed', 'Failed'],
					['withdrawn', 'Withdrawn']
				]),
				toggle('late_only', 'Late only')
			]
		},
		framework(
			'reports.dispatch-registers',
			[['carrier', 'Carrier'], CUSTOMER, ['status', 'Status']],
			'created order_number customer city carrier docket boxes weight_grams packed dispatched expected delivered days_in_transit late status',
			'boxes weight_grams'
		)
	),
	funnels: report(
		crmFamily,
		{
			key: 'funnels',
			route: 'reportsFunnels',
			defaultPreset: 'this-month',
			pickers: rep,
			filters: [
				source,
				{ key: 'state', label: 'State', type: 'select', options: [...GST_STATE_OPTIONS] }
			]
		},
		framework(
			'reports.crm-funnels',
			[],
			'stage reached to_next_bps median_days_to_next lost_here',
			'lost_here'
		)
	),
	'lost-reasons': report(
		crmFamily,
		{
			key: 'lost-reasons',
			route: 'reportsLostReasons',
			defaultPreset: 'this-month',
			pickers: rep,
			filters: [source]
		},
		framework(
			'reports.lost-reasons',
			[
				['rep', 'Rep'],
				['source', 'Source']
			],
			'reason leads share_bps median_days_to_lose',
			'leads'
		)
	),
	'lead-ageings': report(
		crmFamily,
		{
			key: 'lead-ageings',
			route: 'reportsLeadAgeings',
			defaultPreset: 'today',
			pickers: rep,
			filters: [
				select('basis', 'Age counted from', [
					['created', 'Created'],
					['last_contact', 'Last contact']
				]),
				select('stage', 'Stage', [
					['new', 'New'],
					['contacted', 'Contacted'],
					['interested', 'Interested'],
					['negotiation', 'Negotiation']
				]),
				select('temperature', 'Temperature', [
					['hot', 'Hot'],
					['warm', 'Warm'],
					['cold', 'Cold'],
					['dead', 'Dead']
				]),
				source
			]
		},
		framework(
			'reports.lead-ageings',
			[
				['rep', 'Rep'],
				['stage', 'Stage']
			],
			'bucket open_leads hot never_called',
			'open_leads hot never_called',
			false
		)
	),
	'hourly-calls': report(
		crmFamily,
		{
			key: 'hourly-calls',
			route: 'reportsHourlyCalls',
			defaultPreset: 'this-month',
			pickers: rep,
			filters: [select('outcome', 'Outcome', CALL_OUTCOMES)]
		},
		framework(
			'reports.hourly-calls',
			[],
			'weekday hour calls connected connected_bps',
			'calls connected'
		)
	),
	'sales-register': {
		...register,
		key: 'sales-register',
		route: 'reportsSalesRegister',
		defaultPreset: 'this-month'
	},
	'day-book': {
		...register,
		// no list key: the register's default saved view would replace the day book's "today"
		framework: { ...register.framework, listKey: undefined },
		key: 'day-book',
		route: 'reportsDayBook',
		defaultPreset: 'today'
	},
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
		defaultPreset: 'this-fy',
		sortable: true,
		framework: itcSummary.framework
	}
};

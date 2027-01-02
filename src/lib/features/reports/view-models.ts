/** The report envelope as the page reads it. Every number is Go's: nothing is added up here. */
import { endOfMonth, parseDate, startOfMonth } from '@internationalized/date';
import { filterAccept, type FilterBarField } from '#lib/components/data/FilterBar.svelte';
import type { AccessRule, NavRouteKey } from '#lib/config/nav.ts';
import { readUrlFilters, type UrlFiltersSchema } from '#lib/hooks/use-url-filters.svelte.ts';
import {
	formatBps,
	formatCount,
	formatDate,
	formatDateTime,
	formatMoney,
	formatPeriodLong
} from '#lib/utils/format.ts';
import { presetRange, quarterOf, type PeriodPresetKey } from '#lib/utils/period-presets.ts';
import type { Gstr1Section } from '#lib/api/generated/contract/orders.ts';
import type { ReportColumnDto, ReportDto, ReportRefDto } from './schemas';

export type ReportPath =
	| '/v1/orders/reports/sales-registers'
	| '/v1/orders/reports/gstr-1-returns'
	| '/v1/orders/reports/gstr-3b-returns'
	| '/v1/purchase/reports/purchase-registers'
	| '/v1/purchase/reports/purchase-lines'
	| '/v1/purchase/reports/itc-summaries'
	| '/v1/orders/reports/sales-lines'
	| '/v1/orders/reports/sales-batches'
	| '/v1/orders/reports/scheduled-drug-sales'
	| '/v1/orders/reports/collections'
	| '/v1/orders/reports/receivable-ageings'
	| '/v1/orders/reports/discounts-write-offs'
	| '/v1/orders/reports/cheque-bounces'
	| '/v1/purchase/reports/msme-outstandings'
	| '/v1/inventory/reports/stock-summaries'
	| '/v1/inventory/reports/stock-positions'
	| '/v1/inventory/reports/near-expiries'
	| '/v1/dispatch/reports/dispatch-registers'
	| '/v1/crm/reports/funnels'
	| '/v1/crm/reports/lost-reasons'
	| '/v1/crm/reports/lead-ageings'
	| '/v1/crm/reports/hourly-calls';

export type ReportKey =
	| 'sales-register'
	| 'day-book'
	| 'gstr-1'
	| 'gstr-3b'
	| 'purchase-register'
	| 'purchase-lines'
	| 'itc-summary'
	| 'sales-lines'
	| 'sales-batches'
	| 'scheduled-drug-sales'
	| 'collections'
	| 'receivable-ageings'
	| 'discounts-write-offs'
	| 'cheque-bounces'
	| 'msme-outstandings'
	| 'stock-summaries'
	| 'stock-positions'
	| 'near-expiries'
	| 'dispatch-registers'
	| 'funnels'
	| 'lost-reasons'
	| 'lead-ageings'
	| 'hourly-calls';

export interface ReportEntry {
	key: ReportKey;
	route: NavRouteKey;
	group: 'sales' | 'gst' | 'purchase' | 'stock' | 'dispatch' | 'crm';
	path: ReportPath;
	exportAccess: AccessRule;
	presets: readonly PeriodPresetKey[];
	defaultPreset: PeriodPresetKey;
	/** URL filters; the period is added by `reportFields` */
	filters: FilterBarField[];
	/** people and parties: page state, never the URL; the route injects each picker */
	pickers?: { key: string; label: string }[];
	/** false where Go's order is the answer (GSTR-3B boxes) */
	sortable?: boolean;
	/** report contract v1: Go sorts, groups and compares; views are saved under `listKey`, where Go has one */
	framework?: { listKey?: string; columns: string[]; totals: string[] };
}

export const periodField = (entry: ReportEntry): FilterBarField => ({
	key: 'period',
	label: 'Period',
	type: 'date-range',
	urlKeys: { from: 'from', to: 'to' },
	presets: entry.presets
});

/** Every URL key a report's bar may write; a typed constant, so the person-ids fence can read it. */
export const REPORT_URL_FILTERS: UrlFiltersSchema<Record<string, string | undefined>> = {
	from: { type: 'string', label: 'From' },
	to: { type: 'string', label: 'To' },
	kind: { type: 'string', label: 'Kind' },
	place_of_supply: { type: 'string', label: 'Place of supply' },
	registered: { type: 'string', label: 'Customer GSTIN' },
	itc: { type: 'string', label: 'Input tax credit' },
	rate_bps: { type: 'string', label: 'GST rate' },
	item_kind: { type: 'string', label: 'Item' },
	group: { type: 'string', label: 'Group by' },
	compare: { type: 'string', label: 'Compare with' },
	category: { type: 'string', label: 'MSME category' },
	overdue_only: { type: 'string', label: 'Overdue only' },
	manufacturer: { type: 'string', label: 'Manufacturer' },
	with_movement: { type: 'string', label: 'Only batches that moved' },
	expiry_from: { type: 'string', label: 'Expiry from' },
	expiry_to: { type: 'string', label: 'Expiry to' },
	carrier: { type: 'string', label: 'Carrier' },
	status: { type: 'string', label: 'Status' },
	late_only: { type: 'string', label: 'Late only' },
	source: { type: 'string', label: 'Source' },
	state: { type: 'string', label: 'State' },
	basis: { type: 'string', label: 'Age counted from' },
	stage: { type: 'string', label: 'Stage' },
	temperature: { type: 'string', label: 'Temperature' },
	outcome: { type: 'string', label: 'Outcome' }
};

/** What this report's bar accepts from the URL. */
export function reportAccept(entry: ReportEntry) {
	return filterAccept([periodField(entry), ...entry.filters]);
}

/** What Go is asked: the URL's filters, the picked ids, and the default period when the URL has no whole one. */
export function reportParams(
	entry: ReportEntry,
	params: Pick<URLSearchParams, 'get' | 'getAll'>,
	picked: Record<string, string | undefined>,
	today: string
): Record<string, string> {
	const url = readUrlFilters(REPORT_URL_FILTERS, params, { accept: reportAccept(entry) });
	let { from, to } = url;
	if (!from || !to) {
		const range = presetRange(entry.defaultPreset, parseDate(today));
		from = range.start.toString();
		to = range.end.toString();
	}
	const out: Record<string, string> = {};
	// only this report's own keys: a stray one typed into the URL is not sent
	const own = Object.fromEntries(entry.filters.map((f) => [f.key, url[f.key]]));
	for (const [key, value] of Object.entries({ ...own, ...picked, from, to }))
		if (value) out[key] = value;
	if (!out.group) delete out.compare;
	// a sort the grouping has no column for is not sent: Go refuses it
	const sort = params.get('sort') ?? '';
	const [column = '', dir] = sort.split(':');
	const sortable = out.group
		? [out.group, ...(entry.framework?.totals ?? [])]
		: (entry.framework?.columns ?? []);
	if ((dir === 'asc' || dir === 'desc') && sortable.includes(column)) out.sort = sort;
	return out;
}

/** Query keys that shape a report rather than narrow it: a drill down drops them. */
const SHAPE_KEYS = ['group', 'compare', 'sort'];

/** The filter each grouping drills into; `ids` names the groups picked in page state, never the URL. */
const DRILLS: Record<string, { key: string; id?: string }> = {
	customer: { key: 'customer_id', id: 'customer_lead_id' },
	seller: { key: 'seller_id', id: 'membership_id' },
	supplier: { key: 'supplier_id', id: 'supplier_id' },
	place_of_supply: { key: 'place_of_supply' },
	document: { key: 'kind' },
	rate: { key: 'rate_bps' },
	product: { key: 'product_id', id: 'product_id' },
	rep: { key: 'rep', id: 'rep_membership_id' },
	category: { key: 'category' },
	manufacturer: { key: 'manufacturer' },
	carrier: { key: 'carrier' },
	status: { key: 'status' },
	source: { key: 'source' },
	stage: { key: 'stage' }
};

/** What a grouped row opens: the same report ungrouped, narrowed to it. None where no filter takes the group. */
export function drillOf(
	entry: ReportEntry,
	group: string,
	row: Pick<ReportRowView, 'values'>,
	params: URLSearchParams
) {
	const drill = DRILLS[group];
	// an id the report takes no filter for would be dropped, opening the whole report
	if (!drill || (drill.id && !entry.pickers?.some((p) => p.key === drill.key))) return undefined;
	const ids = row.values.ids as Record<string, string> | undefined;
	const value = drill.id ? ids?.[drill.id] : String(row.values.key ?? '');
	if (!value || (!drill.id && !reportAccept(entry)[drill.key]?.(value))) return undefined;
	const search = new URLSearchParams(params);
	for (const key of SHAPE_KEYS) search.delete(key);
	if (drill.id) return { search, picked: { key: drill.key, value } };
	search.set(drill.key, value);
	return { search, picked: undefined };
}

function cellText(column: Pick<ReportColumnDto, 'kind'>, value: unknown): string {
	if (column.kind === 'flag') return value === true ? 'Yes' : '—';
	if (value === null || value === undefined || value === '') return '—';
	if (typeof value === 'number') {
		if (column.kind === 'money') return formatMoney(value);
		if (column.kind === 'rate') return formatBps(value);
		if (column.kind === 'quantity') return formatCount(value);
	}
	if (column.kind === 'date') return formatDate(String(value));
	return String(value);
}

export interface ReportRowView {
	id: string;
	ref?: ReportRefDto;
	values: Record<string, unknown>;
	text: Record<string, string>;
}

const periodWords = ({ from, to }: { from: string; to: string }) =>
	from === to ? formatDate(from) : `${formatDate(from)} to ${formatDate(to)}`;

/** "was ₹80, +25%"; Go sends no percentage when the earlier value is 0. */
function changeText(column: ReportColumnDto, values: Record<string, unknown>): string {
	const before = (values.compare as Record<string, number> | undefined)?.[column.key];
	if (before === undefined) return '';
	const bps = (values.delta_bps as Record<string, number | null> | undefined)?.[column.key];
	const change =
		typeof bps === 'number'
			? `${bps > 0 ? '+' : ''}${formatBps(bps)}`
			: values[column.key] !== 0
				? 'New'
				: '';
	return [`was ${cellText(column, before)}`, change].filter(Boolean).join(', ');
}

export function toReportView(report: ReportDto) {
	return {
		title: report.title,
		periodLabel: periodWords(report.period),
		compareLabel: report.compare_period ? periodWords(report.compare_period) : undefined,
		group: report.group,
		sort: report.sort,
		generatedLabel: formatDateTime(report.generated_at),
		columns: report.columns,
		rows: report.rows.map((row, index): ReportRowView => {
			const values = row as Record<string, unknown>;
			return {
				id: String(index),
				ref: row.ref,
				values,
				text: Object.fromEntries(
					report.columns.map((c) => {
						const now = cellText(c, values[c.key]);
						const change = c.compare ? changeText(c, values) : '';
						return [c.key, change ? `${now} (${change})` : now];
					})
				)
			};
		}),
		totals: report.columns
			.filter((c) => c.total && report.totals[c.key] !== undefined)
			.map((c) => ({
				key: c.key,
				label: c.label,
				priority: c.priority,
				text: cellText(c, report.totals[c.key]),
				was:
					report.compare_totals?.[c.key] === undefined
						? undefined
						: `was ${cellText(c, report.compare_totals[c.key])}`
			})),
		count: report.row_count
	};
}

export type ReportView = ReturnType<typeof toReportView>;

export const isNumeric = (kind: ReportColumnDto['kind']) =>
	kind === 'money' || kind === 'quantity' || kind === 'rate';

export const sortValueOf =
	(column: Pick<ReportColumnDto, 'key' | 'kind'>) =>
	(row: ReportRowView): string | number => {
		const value = row.values[column.key];
		if (column.kind === 'flag') return value === true ? 1 : 0;
		if (isNumeric(column.kind)) return typeof value === 'number' ? value : Number.MIN_SAFE_INTEGER;
		return typeof value === 'string' ? value : '';
	};

export type ReturnKind = 'month' | 'quarter';

/** A from..to longer than a month is a quarter's. */
export const returnKind = (from: string, to: string): ReturnKind =>
	parseDate(to).compare(parseDate(from)) > 31 ? 'quarter' : 'month';

/** The current month or quarter first, then back two years. */
export function returnPeriods(kind: ReturnKind, today: string) {
	const day = parseDate(today);
	const first = kind === 'month' ? startOfMonth(day) : quarterOf(day).start;
	const months = kind === 'month' ? 1 : 3;
	return Array.from({ length: 24 / months }, (_, i) => {
		const start = first.subtract({ months: i * months });
		return {
			from: start.toString(),
			to: endOfMonth(start.add({ months: months - 1 })).toString(),
			label:
				kind === 'month' ? formatPeriodLong(start.toString().slice(0, 7)) : quarterOf(start).label
		};
	});
}

/** The portal JSON and the Excel are the whole return; an offline CSV is one section's, so the summary has none. */
export function gstr1Files(query: Record<string, string>) {
	const { from = '', to = '', section } = query;
	const whole = { from, to };
	return [
		{ format: 'json' as const, params: whole },
		...(section && section !== 'summary' ? [{ format: 'csv' as const, params: query }] : []),
		{ format: 'xlsx' as const, params: whole }
	];
}

/** GSTR-1's section names, in Go's order. */
export const GSTR1_SECTION_KEYS = {
	summary: 'reports.gstr1.sections.summary',
	b2b: 'reports.gstr1.sections.b2b',
	b2cl: 'reports.gstr1.sections.b2cl',
	b2cs: 'reports.gstr1.sections.b2cs',
	cdnr: 'reports.gstr1.sections.cdnr',
	cdnur: 'reports.gstr1.sections.cdnur',
	nil: 'reports.gstr1.sections.nil',
	'hsn-b2b': 'reports.gstr1.sections.hsn-b2b',
	'hsn-b2c': 'reports.gstr1.sections.hsn-b2c',
	docs: 'reports.gstr1.sections.docs'
} as const satisfies Record<(typeof Gstr1Section.options)[number], string>;

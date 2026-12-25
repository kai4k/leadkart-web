/** The report envelope as the page reads it. Every number is Go's: nothing is added up here. */
import { parseDate } from '@internationalized/date';
import { resolve } from '$app/paths';
import type { ResolvedPathname } from '$app/types';
import { filterAccept, type FilterBarField } from '#lib/components/data/FilterBar.svelte';
import type { QueryParams } from '#lib/api/client.ts';
import type { AccessRule, NavRouteKey } from '#lib/config/nav.ts';
import { readUrlFilters, type UrlFiltersSchema } from '#lib/hooks/use-url-filters.svelte.ts';
import {
	formatBps,
	formatCount,
	formatDate,
	formatDateTime,
	formatMoney
} from '#lib/utils/format.ts';
import { presetRange, type PeriodPresetKey } from '#lib/utils/period-presets.ts';
import type { ReportPath } from './api';
import type { ReportColumnDto, ReportDto, ReportRefDto } from './schemas';

export type ReportKey =
	| 'sales-register'
	| 'day-book'
	| 'gstr-1'
	| 'gstr-3b'
	| 'purchase-register'
	| 'purchase-lines'
	| 'itc-summary';

export interface ReportEntry {
	key: ReportKey;
	route: NavRouteKey;
	group: 'sales' | 'gst' | 'purchase';
	path: ReportPath;
	exportAccess: AccessRule;
	presets: readonly PeriodPresetKey[];
	defaultPreset: PeriodPresetKey;
	/** URL filters; the period is added by `reportFields` */
	filters: FilterBarField[];
	/** people and parties: page state, never the URL; the route injects each picker */
	pickers?: { key: string; label: string }[];
	/** false where Go's order is the answer (GSTR-3B boxes, ITC months) */
	sortable?: boolean;
}

export const periodField = (entry: ReportEntry): FilterBarField => ({
	key: 'period',
	label: 'Period',
	type: 'date-range',
	urlKeys: { from: 'from', to: 'to' },
	presets: entry.presets
});

/** The URL keys a report's bar writes. */
export function reportUrlSchema(entry: ReportEntry) {
	const schema: UrlFiltersSchema<Record<string, string | undefined>> = {
		from: { type: 'string', label: 'From' },
		to: { type: 'string', label: 'To' }
	};
	for (const field of entry.filters) schema[field.key] = { type: 'string', label: field.label };
	return { schema, accept: filterAccept([periodField(entry), ...entry.filters]) };
}

/** What Go is asked: the URL's filters, the picked ids, and the default period when the URL has no whole one. */
export function reportParams(
	entry: ReportEntry,
	params: Pick<URLSearchParams, 'get' | 'getAll'>,
	picked: Record<string, string | undefined>,
	today: string
): QueryParams {
	const { schema, accept } = reportUrlSchema(entry);
	const url = readUrlFilters(schema, params, { accept });
	let { from, to } = url;
	if (!from || !to) {
		const range = presetRange(entry.defaultPreset, parseDate(today));
		from = range.start.toString();
		to = range.end.toString();
	}
	const out: Record<string, string> = {};
	for (const [key, value] of Object.entries({ ...url, ...picked, from, to }))
		if (value) out[key] = value;
	return out;
}

export function cellText(column: Pick<ReportColumnDto, 'kind'>, value: unknown): string {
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

export function toReportView(report: ReportDto) {
	const { from, to } = report.period;
	return {
		title: report.title,
		periodLabel: from === to ? formatDate(from) : `${formatDate(from)} to ${formatDate(to)}`,
		generatedLabel: formatDateTime(report.generated_at),
		columns: report.columns,
		rows: report.rows.map((row, index): ReportRowView => {
			const values = row as Record<string, unknown>;
			return {
				id: String(index),
				ref: row.ref,
				values,
				text: Object.fromEntries(report.columns.map((c) => [c.key, cellText(c, values[c.key])]))
			};
		}),
		totals: report.columns
			.filter((c) => c.total && report.totals[c.key] !== undefined)
			.map((c) => ({
				key: c.key,
				label: c.label,
				priority: c.priority,
				text: cellText(c, report.totals[c.key])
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

export function rowHref(ref: ReportRefDto): ResolvedPathname {
	if (ref.kind === 'bill') return resolve('/(app)/purchase/bills/[[id=uuid]]', { id: ref.id });
	if (ref.kind === 'debit_note')
		return resolve('/(app)/purchase/returns/[[id=uuid]]', { id: ref.id });
	return resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'orders', id: ref.id });
}

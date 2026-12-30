/**
 * The two company-wide Stock registers (W3 lists, rows L10a and L10b): Go's `inventory.batches` and
 * `inventory.movements` lists, their filter bars, sorts and columns.
 */
import {
	filterAccept,
	type FilterBarField,
	type ListConfig,
	type ListSortSpec
} from '#lib/components/data/index.ts';
import type { RegisterColumn } from '#lib/components/data/list-register-columns.ts';
import type { UrlFiltersSchema } from '#lib/hooks/index.ts';
import { formatExpiryMonth } from '#lib/utils/expiry-month.ts';
import { formatDate, formatDateTime } from '#lib/utils/format.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import type { BatchRegisterUrlFilters, MovementRegisterUrlFilters } from './register-view-models';
import type { BatchRegisterRow, MovementRegisterRow } from './schemas';
import { batchName, batchStatus, goText, MOVEMENT_OPTIONS, movementLine } from './view-models';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';

// ── Batches ─────────────────────────────────────────────────────────

const BATCH_SORT: ListSortSpec = {
	options: [
		{ value: 'expiry:asc', label: 'Expiring soonest first' },
		{ value: 'quantity:desc', label: 'Quantity high to low' },
		{ value: 'received:desc', label: 'Recently received first' }
	]
};

const BATCH_FIELDS: FilterBarField[] = [
	{
		key: 'status',
		label: 'Status',
		type: 'select',
		options: [
			{ value: 'sellable', label: 'Sellable' },
			{ value: 'quarantined', label: 'Held back' },
			{ value: 'expired', label: 'Expired' }
		]
	},
	{ key: 'has_stock', label: 'Has stock', type: 'boolean' },
	{
		key: 'expiring_within_days',
		label: 'Expiring within (days)',
		type: 'number',
		min: 0,
		max: 36500
	},
	{ key: 'expiry', label: 'Expiry date', type: 'date-range' },
	{ key: 'maker', label: 'Maker', type: 'text' }
];

const BATCH_URL: UrlFiltersSchema<BatchRegisterUrlFilters> = {
	product_id: { type: 'string', label: 'Medicine' },
	status: { type: 'string', label: 'Status' },
	has_stock: { type: 'string', label: 'Has stock' },
	expiring_within_days: { type: 'string', label: 'Expiring within (days)' },
	expiry_from: { type: 'string', label: 'Expiry from' },
	expiry_to: { type: 'string', label: 'Expiry to' },
	maker: { type: 'string', label: 'Maker' }
};

const BATCH_COLUMNS: RegisterColumn<BatchRegisterRow>[] = [
	{ id: 'product', header: 'Medicine', cell: (b) => b.product_name },
	{ id: 'batch', header: 'Batch', cell: batchName },
	{
		id: 'expiry',
		header: 'Expiry',
		cell: (b) => (b.expiry_month ? formatExpiryMonth(b.expiry_month) : '—'),
		sortValue: 'expiry:asc'
	},
	{ id: 'maker', header: 'Maker', cell: (b) => b.manufacturer_name ?? '—' },
	{
		id: 'on_hand',
		header: 'On hand',
		cell: (b) => b.quantity_on_hand,
		align: 'end',
		sortValue: 'quantity:desc',
		total: true
	},
	{
		id: 'received',
		header: 'Received',
		cell: (b) => formatDate(b.created_at),
		sortValue: 'received:desc'
	},
	{ id: 'status', header: 'Status', cell: (b) => batchStatus(b, new Date()).label }
];

export const BATCHES_LIST: ListConfig<
	BatchRegisterUrlFilters,
	Record<never, never>,
	BatchRegisterRow
> = {
	key: 'inventory.batches',
	fields: BATCH_FIELDS,
	url: BATCH_URL,
	accept: { ...filterAccept(BATCH_FIELDS), maker: goText(100), product_id: isUuid },
	saved: {
		url: ['product_id', 'status', 'has_stock', 'expiring_within_days', 'expiry_from', 'expiry_to']
	},
	sort: BATCH_SORT,
	register: BATCH_COLUMNS
};

// ── Movements ───────────────────────────────────────────────────────

const MOVEMENT_SORT: ListSortSpec = {
	options: [
		{ value: 'occurred:desc', label: 'Newest first' },
		{ value: 'occurred:asc', label: 'Oldest first' }
	]
};

const MOVEMENT_FIELDS: FilterBarField[] = [
	{ key: 'type', label: 'Type', type: 'multi-select', options: MOVEMENT_OPTIONS },
	{ key: 'occurred', label: 'Date', type: 'date-range', presets: DAY_PRESETS }
];

const MOVEMENT_URL: UrlFiltersSchema<MovementRegisterUrlFilters> = {
	type: { type: 'string[]', label: 'Type' },
	product_id: { type: 'string', label: 'Medicine' },
	batch_id: { type: 'string', label: 'Batch' },
	occurred_from: { type: 'string', label: 'From' },
	occurred_to: { type: 'string', label: 'To' }
};

/** `nameOf` reads who made a change; the names are fetched by the page, so the columns are built with them. */
export function movementColumns(
	nameOf: (membershipId: string) => string
): RegisterColumn<MovementRegisterRow>[] {
	const line = (m: MovementRegisterRow) => movementLine(m, nameOf);
	return [
		{
			id: 'at',
			header: 'When',
			cell: (m) => formatDateTime(m.occurred_at),
			sortValue: 'occurred:desc'
		},
		{ id: 'product', header: 'Medicine', cell: (m) => m.product_name },
		{ id: 'batch', header: 'Batch', cell: (m) => m.batch_number || '—' },
		{ id: 'what', header: 'What', cell: (m) => line(m).label },
		{ id: 'change', header: 'Change', cell: (m) => line(m).change, align: 'end' },
		{ id: 'after', header: 'Left', cell: (m) => line(m).after, align: 'end' },
		{ id: 'by', header: 'By', cell: (m) => line(m).by },
		{ id: 'reason', header: 'Reason', cell: (m) => m.reason }
	];
}

export const MOVEMENTS_LIST: ListConfig<
	MovementRegisterUrlFilters,
	Record<never, never>,
	MovementRegisterRow
> = {
	key: 'inventory.movements',
	fields: MOVEMENT_FIELDS,
	url: MOVEMENT_URL,
	accept: { ...filterAccept(MOVEMENT_FIELDS), product_id: isUuid, batch_id: isUuid },
	saved: { url: ['type', 'product_id', 'batch_id', 'occurred_from', 'occurred_to'] },
	sort: MOVEMENT_SORT,
	register: movementColumns(() => '—')
};

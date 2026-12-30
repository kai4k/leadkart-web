/**
 * The Medicines list's config (`ListConfig`, W3 lists spec §5): Go's `inventory.products` list. Its sorts and filters
 * are Go's, said back to it as query parameters; Go narrows no view of this list, so every stock view offers them all.
 */
import type { ListConfig, ListSortSpec } from '#lib/components/data/list-config.ts';
import { P, session } from '#lib/features/auth/index.ts';
import type { RegisterColumn } from '#lib/components/data/list-register-columns.ts';
import type { UrlFiltersSchema } from '#lib/hooks/index.ts';
import { formatDate } from '#lib/utils/format.ts';
import { productFilterAccept, productFilterFields } from './filter-fields';
import type { Product } from './schemas';
import type { ProductUrlFilters } from './view-models';

const SORT: ListSortSpec = {
	options: [
		{ value: 'created:desc', label: 'Newest first' },
		{ value: 'name:asc', label: 'Name A to Z' },
		{ value: 'on_hand:desc', label: 'Stock high to low' },
		{ value: 'on_hand:asc', label: 'Stock low to high' },
		{ value: 'nearest_expiry:asc', label: 'Expiring soonest first' },
		{ value: 'stock_value:desc', label: 'Stock value high to low' }
	]
};

/** Stock value is quantity times purchase price: Go refuses the order without `purchase.bills.read`. */
const sortFor = (): ListSortSpec =>
	session.canAny(P.purchaseBillsRead)
		? SORT
		: { options: SORT.options.filter((o) => o.value !== 'stock_value:desc') };

const URL_FILTERS: UrlFiltersSchema<ProductUrlFilters> = {
	category: { type: 'string[]', label: 'Category' },
	dosage_form: { type: 'string[]', label: 'Dosage form' },
	manufacturer: { type: 'string[]', label: 'Maker' },
	schedule: { type: 'string[]', label: 'Schedule' },
	gst_rate: { type: 'string[]', label: 'GST rate' },
	hsn: { type: 'string', label: 'HSN' },
	out_of_stock: { type: 'string', label: 'Out of stock' },
	quarantined: { type: 'string', label: 'Stock held back' },
	own_brand: { type: 'string', label: 'Own brand' },
	expiring_within_days: { type: 'string', label: 'Expiring within (days)' },
	missing: { type: 'string', label: 'Missing' }
};

/** Go answers no stock value on a row, so the register has no value column (the sort is still Go's). */
const REGISTER: RegisterColumn<Product>[] = [
	{ id: 'sku', header: 'SKU', cell: (p) => p.sku },
	{ id: 'name', header: 'Name', cell: (p) => p.name, sortValue: 'name:asc' },
	{
		id: 'on_hand',
		header: 'On hand',
		cell: (p) => p.stock_on_hand,
		align: 'end',
		sortValue: 'on_hand:desc',
		total: true
	},
	{
		id: 'nearest_expiry',
		header: 'Nearest expiry',
		cell: (p) => (p.earliest_expiry ? formatDate(p.earliest_expiry) : '—'),
		sortValue: 'nearest_expiry:asc'
	}
];

export const MEDICINES_LIST: ListConfig<ProductUrlFilters, Record<never, never>, Product> = {
	// Go's list registry key (`x-list-key`)
	key: 'inventory.products',
	fields: productFilterFields(),
	url: URL_FILTERS,
	accept: productFilterAccept,
	saved: {
		url: [
			'missing',
			'out_of_stock',
			'quarantined',
			'own_brand',
			'schedule',
			'gst_rate',
			'hsn',
			'expiring_within_days'
		]
	},
	sort: sortFor,
	register: REGISTER
};

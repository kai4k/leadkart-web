/**
 * The filter bar of the Medicines list: the category names, schedule classes and GST rates come from Go's reference
 * lists (schedule and GST rate filter by id); dosage forms and makers are typed.
 */
import type { FilterBarField, FilterBarOption } from '#lib/components/data/index.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import { goText, isProductMissingFilter, PRODUCT_MISSING_FILTERS } from './view-models';
import type { StockView } from './views';

/** The choices read when the bar is opened. */
export type MedicineFilterRefs = {
	categories?: readonly string[];
	schedules?: readonly { id: string; label: string }[];
	gstRates?: readonly { id: string; label: string }[];
};

const byId = (rows: readonly { id: string; label: string }[] = []): FilterBarOption[] =>
	rows.map((r) => ({ value: r.id, label: r.label }));

export function productFilterFields({
	categories = [],
	schedules,
	gstRates,
	view
}: MedicineFilterRefs & { view?: StockView } = {}): FilterBarField[] {
	const fields: FilterBarField[] = [
		{
			key: 'category',
			label: 'Category',
			type: 'multi-select',
			options: categories.map((c) => ({ value: c, label: c }))
		},
		{
			key: 'dosage_form',
			label: 'Dosage form',
			type: 'multi-select',
			freeEntry: true,
			placeholder: 'Tablet, Syrup'
		},
		// Go matches a maker's whole name, not its start
		{ key: 'manufacturer', label: 'Maker (full name)', type: 'multi-select', freeEntry: true },
		{ key: 'schedule', label: 'Schedule', type: 'multi-select', options: byId(schedules) },
		{ key: 'gst_rate', label: 'GST rate', type: 'multi-select', options: byId(gstRates) },
		{ key: 'hsn', label: 'HSN starts with', type: 'text' },
		{ key: 'out_of_stock', label: 'Out of stock', type: 'boolean' },
		{ key: 'quarantined', label: 'Stock held back', type: 'boolean' },
		{ key: 'own_brand', label: 'Own brand', type: 'boolean' },
		{
			key: 'expiring_within_days',
			label: 'Expiring within (days)',
			type: 'number',
			min: 0,
			max: 36500
		},
		{
			key: 'missing',
			label: 'Missing',
			type: 'select',
			options: [...PRODUCT_MISSING_FILTERS]
		}
	];
	// a view that sets one of these itself does not offer it: the choice would be ignored
	const overridden = view && OVERRIDDEN[view];
	return fields.filter((f) => f.key !== overridden);
}

/** The filter each view decides for itself (`productListParams`). */
const OVERRIDDEN: Partial<Record<StockView, string>> = {
	expiring: 'expiring_within_days',
	held: 'quarantined'
};

const isTrue = (value: string) => value === 'true';

/**
 * What the URL may hold for the Medicines list (`createUrlFilters`' `accept`): a hand-edited value Go would refuse is
 * read as absent. The reference choices are not known until the bar reads them, so they are held to their shape.
 */
export const productFilterAccept = {
	category: goText(64),
	dosage_form: goText(50),
	manufacturer: goText(200),
	schedule: isUuid,
	gst_rate: isUuid,
	hsn: (value: string) => /^\d{1,8}$/.test(value),
	out_of_stock: isTrue,
	quarantined: isTrue,
	own_brand: isTrue,
	expiring_within_days: (value: string) => /^\d+$/.test(value) && Number(value) <= 36500,
	missing: isProductMissingFilter
};

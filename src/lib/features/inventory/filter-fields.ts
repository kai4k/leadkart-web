/**
 * The filter bar of the Medicines list: the category names, schedule classes and GST rates come from Go's reference
 * lists (schedule and GST rate filter by id); dosage forms and makers are typed.
 */
import type { FilterBarField, FilterBarOption } from '#lib/components/data/index.ts';
import { goText, isProductMissingFilter, PRODUCT_MISSING_FILTERS } from './view-models';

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
	gstRates
}: MedicineFilterRefs = {}): FilterBarField[] {
	return [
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
		{ key: 'manufacturer', label: 'Maker', type: 'multi-select', freeEntry: true },
		{ key: 'schedule', label: 'Schedule', type: 'multi-select', options: byId(schedules) },
		{ key: 'gst_rate', label: 'GST rate', type: 'multi-select', options: byId(gstRates) },
		{ key: 'hsn', label: 'HSN starts with', type: 'text' },
		{ key: 'out_of_stock', label: 'Out of stock', type: 'boolean' },
		{ key: 'quarantined', label: 'Stock held back', type: 'boolean' },
		{ key: 'own_brand', label: 'Own brand', type: 'boolean' },
		{ key: 'expiring_within_days', label: 'Expiring within (days)', type: 'number', max: 36500 },
		{
			key: 'missing',
			label: 'Missing',
			type: 'select',
			options: [...PRODUCT_MISSING_FILTERS]
		}
	];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);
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
	expiring_within_days: (value: string) =>
		/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 36500,
	missing: isProductMissingFilter
};

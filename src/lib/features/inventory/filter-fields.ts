/** The filter bar of the products list: the category names come from Go's reference list, the dosage form is typed. */
import type { FilterBarField } from '#lib/components/data/index.ts';
import { PRODUCT_MISSING_FILTERS } from './schemas';
import { goText, isProductMissingFilter } from './view-models';

export function productFilterFields(categories: readonly string[]): FilterBarField[] {
	return [
		{
			key: 'category',
			label: 'Category',
			type: 'select',
			options: categories.map((c) => ({ value: c, label: c }))
		},
		{ key: 'dosage_form', label: 'Dosage form', type: 'text', placeholder: 'Tablet, Syrup' },
		{
			key: 'missing',
			label: 'Missing',
			type: 'select',
			options: PRODUCT_MISSING_FILTERS.map((m) => ({ value: m.value, label: m.label }))
		}
	];
}

/**
 * What the URL may hold for the products list (`createUrlFilters`' `accept`): a hand-edited value Go would refuse is
 * read as absent. The category names are not known until the filter bar reads them, so a category is held to the
 * shape of a name, not to the list.
 */
export const productFilterAccept = {
	category: goText(64),
	dosage_form: goText(50),
	missing: isProductMissingFilter
};

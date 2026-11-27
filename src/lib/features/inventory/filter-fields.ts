/** The filter bar of the products list: the category names come from Go's reference list, the dosage form is typed. */
import type { FilterBarField } from '#lib/components/data/index.ts';
import { SEARCH_MAX } from '#lib/utils/search-text.ts';

export function productFilterFields(categories: readonly string[]): FilterBarField[] {
	return [
		{
			key: 'category',
			label: 'Category',
			type: 'select',
			options: categories.map((c) => ({ value: c, label: c }))
		},
		{ key: 'dosage_form', label: 'Dosage form', type: 'text', placeholder: 'Tablet, Syrup' }
	];
}

/** A text Go reads: no NUL (Go's 400 `invalid_query`) and no longer than the field it filters on. */
const text = (max: number) => (value: string) =>
	!value.includes('\u0000') && [...value].length <= max;

/**
 * What the URL may hold for the products list (`createUrlFilters`' `accept`): a hand-edited value Go would refuse is
 * read as absent. The category names are not known until the filter bar reads them, so a category is held to the
 * shape of a name, not to the list.
 */
export const productFilterAccept = {
	q: text(SEARCH_MAX),
	category: text(64),
	dosage_form: text(50)
};

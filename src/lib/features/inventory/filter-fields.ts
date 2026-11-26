/** The filter bar of the products list: the category names come from Go's reference list, the dosage form is typed. */
import type { FilterBarField } from '#lib/components/data/index.ts';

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

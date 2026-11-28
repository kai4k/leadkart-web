/**
 * The "pick a product" state the quote editor's typeahead needs: what is typed, and the catalogue products Go's search
 * answers (`GET /inventory/products?search=`, from two characters, the first page). Same shape as the member, directory
 * and lead pickers (`createTypeahead`). Call it while a component initialises (it creates a query).
 */
import { createTypeahead } from '#lib/hooks/use-typeahead.svelte.ts';
import { productSearchQuery, type ProductHit } from './queries';
import { productOptions } from './view-models';

export function createProductPicker() {
	return createTypeahead(() => ({
		search: productSearchQuery,
		rows: (data: ProductHit[]) => data,
		toOptions: productOptions,
		noMatch: 'No product matches'
	}));
}

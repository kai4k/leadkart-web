/**
 * The "pick a product" state a document line's typeahead needs: what is typed, and the catalogue products Go's search
 * answers (`GET /inventory/products?search=`, from two characters, the first page). The ONE product picker: a quotation's
 * lines, a target's product lines and a purchase order's lines all read it (the product row as the catalogue reads it). The catalogue is this feature's, so the
 * picker lives here. Same shape as the member, directory and lead pickers (`createTypeahead`). Call it while a
 * component initialises (it creates a query).
 *
 * `saleRate` shows each product's default sale rate beside it (a selling document); a buying one leaves it out.
 */
import { createTypeahead } from '#lib/hooks/use-typeahead.svelte.ts';
import { productSearchQuery } from './queries';
import type { Product } from './schemas';
import { productOptions } from './view-models';

export function createProductPicker({ saleRate = false }: { saleRate?: boolean } = {}) {
	return createTypeahead(() => ({
		search: productSearchQuery,
		rows: (data: Product[]) => data,
		toOptions: (rows: Product[]) => productOptions(rows, { saleRate }),
		noMatch: 'No product matches'
	}));
}
